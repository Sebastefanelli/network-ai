import { expect, test } from 'vitest'
import example from '../../src/scenarios/branch-backup.json'
import { parseScenario } from '../../src/domain/scenario'

const parse = (changes: object) => parseScenario(JSON.stringify({ ...example, ...changes }))
const link = example.links[0]
const flow = example.flows[0]
test('acepta la referencia sin transformarla', () => expect(parse({})).toEqual(example))
test.each([
  { schemaVersion: 2 },
  { nodes: [...example.nodes, example.nodes[0]] },
  { nodes: Array(51).fill(example.nodes[0]) },
  { links: [{ ...link, a: 'z' }] },
  { links: [{ ...link, b: 'a' }] },
  { links: [link, { ...link, id: 'ba', a: 'b', b: 'a' }] },
  { links: [{ ...link, capacityMbps: 0 }] },
  { links: [{ ...link, delayMs: 10001 }] },
  { flows: [{ ...flow, profile: [] }] },
  { flows: [{ ...flow, profile: [{ t: 1, mbps: 2 }] }] },
  { flows: [{ ...flow, profile: [...flow.profile, ...flow.profile] }] },
  { events: [{ t: 600, kind: 'nodeState', id: 'b', up: false }] },
  { events: [{ t: 1, kind: 'capacity', id: 'missing', capacityMbps: 100 }] },
  { events: [2, 1].map((t) => ({ t, kind: 'linkState', id: 'ab', up: true })) },
])('rechaza entrada inválida %#', (changes) => expect(() => parse(changes)).toThrow())
test('indica el campo y limita bytes UTF-8', () => {
  expect(() => parse({ links: [{ ...link, b: 'z' }] })).toThrow(/links.0.b/)
  expect(() => parse({ name: 'á'.repeat(1048576) })).toThrow(/2 MiB/)
  expect(() => parseScenario(JSON.stringify(example).replace('"x":40', '"x":1e999'))).toThrow()
  expect(() => parseScenario('[')).toThrow(/JSON/)
})
test('acepta los máximos y el orden estable en t = 599', () => {
  const events = [true, false].map((up) => ({ t: 599, kind: 'linkState', id: 'ab', up }))
  expect(
    parse({ events, links: [{ ...link, capacityMbps: 100000, delayMs: 10000 }] }).events,
  ).toEqual(events)
})
