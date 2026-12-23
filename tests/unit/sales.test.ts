import { expect, test } from 'vitest'
import { saleDefaults, saleProfile, saleTraffic, saleSchema } from '../../src/domain/sale'
import { saleBudget, userLimit } from '../../src/engine/sales'
import { parseScenario } from '../../src/domain/scenario'
import { record } from '../../src/domain/edit'
import { simulate } from '../../src/engine/simulate'
import { store } from '../../src/scenarios/store'
import { campus } from '../../src/scenarios/campus'

const selection = { id: 'sales', from: 'buyers', to: 'shop' }
const budget = saleBudget.bind(null, store, selection)
test('el pico de tienda se descompone en navegación y compras y vuelve a carga normal', () => {
  expect(saleTraffic(saleDefaults)).toEqual({ browsing: 100, checkout: 20, total: 120 })
  expect(saleProfile(saleDefaults).map((p) => p.mbps)).toEqual([60, 95, 120, 60])
  expect(
    saleTraffic({
      ...saleDefaults,
      users: 500,
      orders: 0.5,
      pageKB: 100,
      interval: 10,
      orderKB: 500,
    }),
  ).toEqual({ browsing: 40, checkout: 2, total: 42 })
  expect(parseScenario(JSON.stringify(store)).flows[0].sale).toEqual(saleDefaults)
})
test('100 % ya es saturación, el límite entero queda un usuario por debajo', () => {
  const room = budget()
  expect(room).toMatchObject({ available: 100, from: 'buyers', to: 'primary', t: 25 })
  expect(userLimit(100, saleDefaults)).toBe(799)
  for (const users of [799, 800]) {
    const flow = { ...selection, profile: saleProfile({ ...saleDefaults, users }) }
    const load = simulate({ ...store, flows: [flow] }, 25).links[0].forward.load!
    expect(load < 1).toBe(users === 799)
  }
  expect(userLimit(20, saleDefaults)).toBe(0)
  expect(userLimit(20.11, saleDefaults)).toBe(1)
  expect(userLimit(100, { ...saleDefaults, orders: 0 })).toBe(999)
})
test('reemplaza la demanda editada, considera tráfico compartido, sentido y el peor segundo del pico', () => {
  const base = structuredClone(store)
  base.flows.push(
    {
      id: 'other',
      from: 'primary',
      to: 'shop',
      profile: [
        { t: 0, mbps: 0 },
        { t: 42, mbps: 140 },
      ],
    },
    { id: 'return', from: 'shop', to: 'buyers', profile: [{ t: 0, mbps: 90 }] },
  )
  const result = saleBudget(base, selection)
  expect(result).toMatchObject({ available: 60, from: 'primary', to: 'shop', t: 42, other: 140 })
  expect(userLimit(result.available, saleDefaults)).toBe(399)
  expect(saleBudget(base, { ...selection, id: 'new' }).available).toBe(0)
  expect(store.events).toHaveLength(0)
})
test('desvíos, ampliaciones, cortes e IPv4 modifican la estimación', () => {
  const diverted = record(store, { kind: 'divert', id: 'main', flows: ['sales'], t: 20 })
  expect(saleBudget(diverted, selection).available).toBe(150)
  expect(userLimit(150, saleDefaults)).toBe(1299)
  expect(
    saleBudget(record(store, { kind: 'capacity', id: 'main', t: 20, capacityMbps: 200 }), selection)
      .available,
  ).toBe(200)
  const down = record(store, { kind: 'nodeState', id: 'shop', up: false, t: 44 })
  expect(saleBudget(down, selection)).toMatchObject({ available: 0, disconnected: true, t: 44 })
  const ipv4 = { id: 'web', from: 'pc', to: 'web' }
  const broken = structuredClone(campus)
  expect(saleBudget(broken, ipv4).available).toBe(100)
  for (const node of broken.nodes) if (node.ip?.kind === 'router') node.ip.routes = []
  expect(saleBudget(broken, ipv4).disconnected).toBe(true)
})
test('valida los supuestos y rechaza perfiles importados contradictorios', () => {
  for (const change of [
    { orders: -1 },
    { users: 2.2 },
    { pageKB: 0 },
    { orderKB: Infinity },
    { interval: 0 },
    { users: 2e6 },
  ])
    expect(saleSchema.safeParse({ ...saleDefaults, ...change }).success).toBe(false)
  const invalid = structuredClone(store)
  invalid.flows[0].profile[2].mbps = 110
  expect(() => parseScenario(JSON.stringify(invalid))).toThrow(/sale/)
})

test.each([
  ['web', 1, 999],
  ['streaming', 50, 19],
  ['calls', 12, 83],
  ['downloads', 100, 9],
] as const)(
  'estima %s con usuarios, sin sumar operaciones del perfil anterior',
  (activity, total, limit) => {
    const sale = { activity, users: 10 }
    expect(saleTraffic(sale)).toEqual({ browsing: total, checkout: 0, total })
    expect(userLimit(100, sale)).toBe(limit)
    const flow = { ...selection, sale, profile: saleProfile(sale) }
    const parsed = parseScenario(JSON.stringify({ ...store, flows: [flow] }))
    expect(parsed.flows[0].sale).toEqual(sale)
    expect(simulate(parsed, 25).totals.demand).toBe(total)
    expect(simulate(parsed, 45).totals.demand).toBe(total / 2)
    expect(saleTraffic({ ...sale, users: 0 }).total).toBe(0)
  },
)
test('rechaza actividades desconocidas, valores fuera de rango y perfiles híbridos', () => {
  for (const settings of [
    { activity: 'invalid', users: 5 },
    { activity: 'streaming', users: 0.5 },
    { activity: 'web', users: -1 },
    { activity: 'downloads', users: 10001 },
    { ...saleDefaults, activity: 'calls' },
  ])
    expect(saleSchema.safeParse(settings).success).toBe(false)
  expect(saleSchema.safeParse({ activity: 'downloads', users: 10000 }).success).toBe(true)
})

const mixed = {
  activity: 'mixed' as const,
  counts: { web: 20, streaming: 10, calls: 10, downloads: 2 },
}
test('N-26 suma los cuatro usos en una demanda y conserva los grupos al importar', () => {
  const sale = saleSchema.parse(mixed)
  expect(saleTraffic(sale).total).toBe(84)
  const flow = { ...selection, sale, profile: saleProfile(sale) }
  const parsed = parseScenario(JSON.stringify({ ...store, flows: [flow] }))
  expect(parsed.flows[0].sale).toEqual(mixed)
  expect(simulate(parsed, 25).totals.demand).toBe(84)
  expect(simulate(parsed, 45).totals.demand).toBe(42)
  parsed.flows[0].profile[2].mbps = 80
  expect(() => parseScenario(JSON.stringify(parsed))).toThrow(/sale/)
})
test('valida cada grupo, el límite combinado y los campos de la mezcla', () => {
  for (const patch of [
    { web: -1 },
    { calls: 1.5 },
    { downloads: 10000 },
    { streaming: undefined },
    { video: 1 },
    { web: NaN },
  ])
    expect(saleSchema.safeParse({ ...mixed, counts: { ...mixed.counts, ...patch } }).success).toBe(
      false,
    )
  expect(saleSchema.safeParse({ ...mixed, orders: 1 }).success).toBe(false)
  expect(
    saleSchema.safeParse({ ...mixed, counts: { web: 0, calls: 0, downloads: 0, streaming: 0 } })
      .success,
  ).toBe(false)
})
