import { test, expect } from 'vitest'
import raw from '../../src/scenarios/branch-backup.json?raw'
import { parseScenario, type Scenario } from '../../src/domain/scenario'
import { ping } from '../../src/engine/ping'

const base = { ...parseScenario(raw), flows: [] }
const cuts: Scenario = {
  ...base,
  events: ['ab', 'ac'].map((id, t) => ({ id, t: t + 1, kind: 'linkState', up: false })),
}
test('ping independiente de demandas, con respaldo y aislamiento', () => {
  expect(ping(cuts, 0, 'a', 'd')).toMatchObject({
    rtt: 20,
    out: ['a', 'b', 'd'],
    back: ['d', 'b', 'a'],
  })
  expect(ping(cuts, 1, 'a', 'd')).toMatchObject({ rtt: 48, out: ['a', 'c', 'd'] })
  const result = ping(cuts, 2, 'a', 'd')
  expect(result).toMatchObject({
    rtt: null,
    broken: ['ab'],
    repair: { rtt: 20, delivered: 0 },
    off: [],
    back: [],
  })
  expect(cuts.links.every((l) => l.up)).toBe(true)
})
test('diferencia equipo apagado, cable cortado y topología sin tránsito', () => {
  const network: Scenario = {
    ...base,
    links: base.links.slice(0, 2),
    events: [
      { kind: 'nodeState', id: 'b', up: false, t: 0 },
      { kind: 'linkState', id: 'bd', up: false, t: 0 },
    ],
  }
  expect(ping(network, 0, 'a', 'd')).toMatchObject({ rtt: null, broken: ['bd'], off: ['b'] })
  expect(
    ping({ ...base, nodes: base.nodes.map((n) => ({ ...n, kind: 'client' })) }, 0, 'a', 'd'),
  ).toMatchObject({ rtt: null, broken: [], off: [] })
})
