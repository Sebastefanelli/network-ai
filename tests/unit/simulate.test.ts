import { expect, test } from 'vitest'
import raw from '../../src/scenarios/branch-backup.json?raw'
import { parseScenario, type NetworkEvent } from '../../src/domain/scenario'
import { simulate } from '../../src/engine/simulate'

const base = parseScenario(raw)
const cut = (id: string): NetworkEvent => ({ kind: 'linkState', id, t: 0, up: false })
const failed = { ...base, events: [cut('ab')] }
test('N-01 principal', () => {
  const result = simulate(base)
  expect(result.flows[0]).toMatchObject({ path: ['a', 'b', 'd'], delayMs: 10, delivered: 80 })
  expect(result.totals.unmet).toBe(0)
})
test('N-02 respaldo', () => {
  const result = simulate(failed)
  expect(result.flows[0]).toMatchObject({ path: ['a', 'c', 'd'], delayMs: 24, delivered: 50 })
  expect(result.totals).toMatchObject({ unmet: 30, capacityLoss: 30, disconnected: 0 })
  expect(result.links[2].forward).toMatchObject({ load: 1.6, utilization: 1 })
  expect(result.links[0].forward.load).toBeNull()
})
test('N-03 ampliación aislada y reparación en el mismo segundo', () => {
  const events: NetworkEvent[] = [
    cut('ab'),
    { t: 0, kind: 'capacity', id: 'ac', capacityMbps: 100 },
  ]
  expect(simulate({ ...base, events }).totals.delivered).toBe(80)
  expect(simulate(failed).totals.delivered).toBe(50)
  expect(
    simulate({ ...base, events: [...events, { t: 0, id: 'ab', kind: 'linkState', up: true }] })
      .flows[0].delayMs,
  ).toBe(10)
})
test('N-04 aislamiento', () => {
  const result = simulate({ ...base, events: [cut('ab'), cut('ac')] })
  expect(result.flows[0]).toMatchObject({ path: [], delayMs: null, delivered: 0 })
  expect(result.totals).toMatchObject({ unmet: 80, disconnected: 80, capacityLoss: 0 })
})
test('N-05 reparto por sentido independiente del orden', () => {
  const flows = [60, 40, 50].map((mbps, i) => ({
    id: String(i),
    from: i === 2 ? 'c' : 'a',
    to: i === 2 ? 'a' : 'c',
    profile: [{ t: 0, mbps }],
  }))
  const result = simulate({ ...base, flows })
  expect(result.flows.map((f) => f.delivered)).toEqual([30, 20, 50])
  expect(simulate({ ...base, flows: flows.reverse() })).toEqual(result)
})
test('N-06 empate, coordenadas y perfil escalonado', () => {
  const scenario = {
    ...base,
    nodes: base.nodes.map((n) => ({ ...n, x: 0 })),
    links: base.links.map((l) => ({ ...l, delayMs: 5 })).reverse(),
    flows: [
      {
        ...base.flows[0],
        profile: [
          { t: 0, mbps: 80 },
          { t: 3, mbps: 0 },
        ],
      },
    ],
  }
  expect(simulate(scenario, 2).flows[0]).toMatchObject({ path: ['a', 'b', 'd'], demand: 80 })
  expect(simulate(scenario, 3).totals.unmetPercent).toBe(0)
  expect(simulate(scenario, 4).links[0].forward.load).toBe(0)
})
test('sin tránsito por clientes ni por equipos caídos', () => {
  const scenario = {
    ...base,
    nodes: base.nodes.map((n) => (n.id === 'b' ? { ...n, kind: 'client' as const } : n)),
  }
  expect(simulate(scenario).flows[0].delayMs).toBe(24)
  expect(
    simulate({ ...scenario, events: [{ kind: 'nodeState', id: 'c', up: false, t: 1 }] }, 2).totals
      .disconnected,
  ).toBe(80)
  expect(() => simulate(base, 600)).toThrow()
})
test('conservación y límites por sentido', () => {
  for (let i = 0; i < 50; i++) {
    const flows = base.nodes.flatMap((from, j) =>
      base.nodes
        .filter((n) => n !== from)
        .map((to) => ({
          id: from.id + to.id,
          from: from.id,
          to: to.id,
          profile: [{ t: 0, mbps: (i * 7 + j) / 3 }],
        })),
    )
    const {
      totals,
      links,
      flows: results,
    } = simulate({ ...base, flows, events: i % 2 ? [cut('ab')] : [] })
    expect(Math.abs(totals.demand - totals.delivered - totals.unmet)).toBeLessThan(1e-6)
    for (const f of results) expect(f.delivered >= 0 && f.delivered <= f.demand).toBe(true)
    for (const l of links)
      for (const dir of [l.forward, l.reverse])
        expect(dir.delivered).toBeLessThanOrEqual(l.capacityMbps + 1e-6)
  }
})
test('la reproducción conserva eventos y congela la instantánea sin tocar la base', () => {
  const events: NetworkEvent[] = [
    { ...cut('ab'), t: 2 },
    { kind: 'capacity', id: 'ac', capacityMbps: 60, t: 2 },
  ]
  const scenario = { ...base, events }
  const atTwo = simulate(scenario, 2)
  expect(atTwo.events).toEqual(events)
  expect(atTwo.totals.delivered).toBe(60)
  expect(Object.isFrozen(atTwo.links[0].forward)).toBe(true)
  expect(simulate(scenario, 3).events).toEqual([])
  expect(simulate(scenario, 3).totals.delivered).toBe(60)
  expect(simulate(scenario, 1).totals.delivered).toBe(80)
  expect(base.links[2].capacityMbps).toBe(50)
})
