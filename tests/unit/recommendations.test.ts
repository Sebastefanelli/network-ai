import { expect, test } from 'vitest'
import raw from '../../src/scenarios/branch-backup.json?raw'
import { parseScenario } from '../../src/domain/scenario'
import { record } from '../../src/domain/edit'
import { simulate } from '../../src/engine/simulate'
import { recommendations, weightedDelay } from '../../src/engine/recommendations'

const base = parseScenario(raw)
const failed = record(
  base,
  { kind: 'linkState', id: 'ab', up: false, t: 2 },
  { kind: 'linkState', id: 'ab', up: true, t: 8 },
)
test('N-03 compara sin mutar, ordena por retardo y respeta el segundo de aplicación', () => {
  const original = structuredClone(failed)
  const before = simulate(failed, 2)
  const { options } = recommendations(failed, before)
  expect(options.map((o) => [o.event.id, o.gain, o.delayMs])).toEqual([
    ['ab', 30, 10],
    ['ac', 30, 24],
  ])
  expect(options[1].event).toEqual({ kind: 'capacity', id: 'ac', t: 2, capacityMbps: 100 })
  expect(options[1].totals.delivered).toBe(80)
  expect(options[1].changes[0].after.path).toEqual(['a', 'c', 'd'])
  expect(before.totals.delivered).toBe(50)
  expect(failed).toEqual(original)
  const applied = record(failed, options[1].event)
  expect(simulate(applied, 2).totals).toEqual(options[1].totals)
  expect(simulate(applied, 8).flows[0].delayMs).toBe(10)
  expect(recommendations(base, simulate(base)).options).toEqual([])
})
test('retardo ponderado por entrega, sin ruta y sin demanda', () => {
  const network = {
    ...base,
    flows: [...base.flows, { id: 'f2', from: 'a', to: 'c', profile: [{ t: 0, mbps: 20 }] }],
  }
  expect(weightedDelay(simulate(network))).toBe(10.4)
  expect(weightedDelay(simulate({ ...base, flows: [] }))).toBeNull()
})
test('desempata por ID, considera sentido inverso y descarta cambios sin ganancia', () => {
  const network = {
    ...base,
    links: base.links.map((l) => ({ ...l, delayMs: 5, capacityMbps: 50 })).reverse(),
    flows: [
      { id: 'a', from: 'b', to: 'a', profile: [{ t: 0, mbps: 70 }] },
      { id: 'b', from: 'd', to: 'b', profile: [{ t: 0, mbps: 70 }] },
    ],
  }
  expect(recommendations(network, simulate(network)).options.map((o) => o.event.id)).toEqual([
    'ab',
    'bd',
  ])
  const tied = { ...base, links: network.links }
  expect(recommendations(tied, simulate(tied)).options).toEqual([])
})
test('no ofrece duplicaciones que superen el máximo del esquema', () => {
  const network = {
    ...base,
    links: base.links.map((l) => ({ ...l, capacityMbps: 60000 })),
    flows: [{ ...base.flows[0], profile: [{ t: 0, mbps: 80000 }] }],
  }
  expect(recommendations(network, simulate(network))).toEqual({
    options: [],
    limited: ['ab', 'bd'],
  })
})
test('identifica el perjuicio a otro flujo aunque el total mejore', () => {
  const network = {
    ...failed,
    links: base.links.map((l) => (l.id === 'ab' ? { ...l, capacityMbps: 90 } : l)),
    flows: [...base.flows, { id: 'f2', from: 'b', to: 'd', profile: [{ t: 0, mbps: 40 }] }],
  }
  const repair = recommendations(network, simulate(network, 2)).options.find(
    (o) => o.event.id === 'ab',
  )!
  expect(repair.gain).toBeCloseTo(10)
  expect(repair.changes.find((c) => c.after.id === 'f2')?.after.delivered).toBeLessThan(40)
})
