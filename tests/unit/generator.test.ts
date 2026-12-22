import { expect, test } from 'vitest'
import { plan, generate, series } from '../../ml/generator'
import { parseScenario } from '../../src/domain/scenario'
test('partición previa por familia y semilla, incluidas las variantes', () => {
  const all = plan()
  for (const split of ['train', 'validation', 'test']) {
    const group = all.filter((r) => r.split === split)
    expect(new Set(group.map((r) => r.family)).size).toBe(split === 'train' ? 84 : 18)
    const seeds = new Set(group.map((r) => r.seed))
    expect(all.some((r) => r.split !== split && seeds.has(r.seed))).toBe(false)
    expect(group.length).toBe(seeds.size * 2)
  }
  for (const run of all) expect(() => parseScenario(JSON.stringify(generate(run)))).not.toThrow()
})
test('observaciones sintéticas reproducibles, con cambios y huecos', () => {
  const run = plan()[1]
  expect(series(run)).toEqual(series(run))
  expect(series(run).some((direction) => direction.loads.includes(null))).toBe(true)
  expect(series(run).some((direction) => direction.segments.at(-1)! > 0)).toBe(true)
})

test('se reservan redes nuevas con clientes que comparten enlace', () => {
  const fresh = plan().filter((r) => r.family >= 60 && r.split === 'test')
  expect(fresh).toHaveLength(36)
  for (const run of fresh) {
    const graph = generate(run)
    expect(graph.flows.length).toBeGreaterThan(1)
    expect(graph.flows.every((f) => f.to === graph.flows[0].to)).toBe(true)
  }
})
