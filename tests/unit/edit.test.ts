import { expect, test } from 'vitest'
import raw from '../../src/scenarios/branch-backup.json?raw'
import { parseScenario } from '../../src/domain/scenario'
import { record, remove, deviceState } from '../../src/domain/edit'
import { simulate } from '../../src/engine/simulate'
const base = parseScenario(raw)
const scenario = record(
  base,
  { kind: 'linkState', id: 'ab', t: 5, up: false },
  { kind: 'capacity', id: 'ac', t: 5, capacityMbps: 70 },
  { kind: 'nodeState', id: 'a', t: 4, up: false },
)
test('borrado en cascada sin referencias huérfanas ni mutación', () => {
  const { next, removed } = remove(scenario, 'nodes', 'a')
  expect(removed).toContain('f1')
  expect(next.events).toEqual([])
  expect(next.links.map((l) => l.id)).toEqual(['bd', 'cd'])
  expect(scenario.events).toHaveLength(3)
  expect(remove(scenario, 'links', 'ab').next.events).toHaveLength(2)
  expect(remove(scenario, 'flows', 'f1').next.links).toHaveLength(4)
})
test('N-07 exporta la base, mantiene orden e identifica el estado propio del nodo', () => {
  const copy = parseScenario(JSON.stringify(scenario))
  expect(copy.events.map((e) => e.id)).toEqual(['a', 'ab', 'ac'])
  expect(deviceState(copy, 4)[0].up).toBe(false)
  expect(copy.nodes[0].up).toBe(true)
  for (let t = 0; t < 10; t++) expect(simulate(copy, t)).toEqual(simulate(scenario, t))
})
