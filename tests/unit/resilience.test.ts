import { expect, test } from 'vitest'
import raw from '../../src/scenarios/branch-backup.json?raw'
import { parseScenario } from '../../src/domain/scenario'
import { record } from '../../src/domain/edit'
import { simulate } from '../../src/engine/simulate'
import { alternatives, failures } from '../../src/engine/resilience'

const base = parseScenario(raw)
const failed = record(base, { kind: 'linkState', id: 'ab', t: 1, up: false })
test('N-09 distingue aislamiento de reducción, prueba nodos y enlaces activos sin alterar la sesión', () => {
  const original = structuredClone(failed)
  const initial = failures(failed, simulate(failed))
  expect(initial).toHaveLength(8)
  expect(initial.find((r) => r.id === 'ab')).toMatchObject({
    isolated: [],
    lost: 30,
    reduced: ['f1'],
  })
  expect(initial.find((r) => r.id === 'c')).toMatchObject({ isolated: [], lost: 0 })
  const results = failures(failed, simulate(failed, 1))
  expect(results).toHaveLength(7)
  expect(results.some((r) => r.id === 'ab')).toBe(false)
  for (const id of ['ac', 'cd', 'a', 'c', 'd']) {
    expect(results.find((r) => r.id === id)).toMatchObject({
      isolated: [{ id: 'f1', demand: 80 }],
      demand: 80,
      reduced: [],
      lost: 0,
    })
  }
  expect(failed).toEqual(original)
})
test('excluye nodos apagados, enlaces inactivos y flujos ya aislados', () => {
  const off = record(failed, { kind: 'nodeState', id: 'c', t: 1, up: false })
  const results = failures(off, simulate(off, 1))
  expect(results.map((r) => r.id).sort()).toEqual(['a', 'b', 'bd', 'd'])
  expect(results.every((r) => !r.isolated.length && !r.reduced.length)).toBe(true)
})
test('agrupa el camino alternativo por secuencia de nodos incluso en sentido inverso', () => {
  for (const flow of [base.flows[0], { ...base.flows[0], from: 'd', to: 'a' }]) {
    const network = { ...base, flows: [flow] }
    const paths = alternatives(network, simulate(network), flow.id)
    expect(paths).toHaveLength(1)
    expect(paths[0].excluded.sort()).toEqual(['ab', 'bd'])
    expect(paths[0].flow).toMatchObject({
      path: [flow.from, 'c', flow.to],
      delayMs: 24,
      delivered: 50,
    })
    expect(paths[0].gain).toBe(-30)
  }
  expect(alternatives(failed, simulate(failed, 1), 'f1')).toEqual([])
  expect(alternatives(base, simulate(base), 'missing')).toEqual([])
})
test('conserva caminos distintos y cuantifica la demanda aislada de varios flujos', () => {
  const network = {
    ...base,
    links: [...base.links, { ...base.links[0], id: 'bc', a: 'b', b: 'c', delayMs: 1 }],
    flows: [...base.flows, { ...base.flows[0], id: 'f2' }],
  }
  expect(alternatives(network, simulate(network), 'f1').map((r) => r.flow.path)).toEqual([
    ['a', 'c', 'b', 'd'],
    ['a', 'b', 'c', 'd'],
  ])
  expect(failures(network, simulate(network)).find((r) => r.id === 'd')?.demand).toBe(160)
})
test('analiza 170 retiros individuales con los máximos de nodos, enlaces y flujos', () => {
  const nodes = Array.from({ length: 50 }, (_, i) => ({ ...base.nodes[1], id: String(i) }))
  const links = Array.from({ length: 120 }, (_, i) => ({
    ...base.links[0],
    id: 'l' + i,
    a: String(i % 50),
    b: String((i + 1 + Math.floor(i / 50)) % 50),
  }))
  const flows = Array.from({ length: 100 }, (_, i) => ({
    ...base.flows[0],
    id: 'f' + i,
    from: String(i % 50),
    to: String((i + 20) % 50),
  }))
  const network = parseScenario(JSON.stringify({ ...base, nodes, links, flows }))
  const results = failures(network, simulate(network))
  expect(results).toHaveLength(170)
  expect(results.find((r) => r.id === '0')?.isolated).toHaveLength(4)
  expect(results.filter((r) => r.kind === 'linkState' && r.isolated.length)).toHaveLength(0)
}, 15000)
