import { expect, test } from 'vitest'
import { names } from '../../src/ml/windows'
import { parseModel, probability } from '../../src/ml/model'
const fixture = {
  gain: 1,
  offset: 0,
  version: 3,
  names,
  window: 20,
  horizon: 10,
  trees: [[[0, -1, 1, 2], [-1000], [0, 1, 3, 4], [0], [1000]]],
  intercept: 0,
  threshold: 0.5,
  preferred: 'reference',
}
test('rechaza artefactos incompatibles', () => {
  for (const patch of [
    { version: 1 },
    { gain: 0 },
    { offset: Infinity },
    { names: [...names].reverse() },
    { window: 10 },
    { horizon: 11 },
    { trees: [] },
    { trees: [[[NaN]]] },
    { trees: [[]] },
    { intercept: Infinity },
    { threshold: 1.1 },
  ]) {
    expect(parseModel({ ...fixture, ...patch })).toBeNull()
  }
  expect(parseModel(null)).toBeNull()
})
test('sigmoide estable en los extremos', () => {
  const model = parseModel(fixture)!
  expect(probability(model, Array(names.length).fill(0))).toBe(0.5)
  expect(probability(model, Array(names.length).fill(-1000))).toBe(0)
  expect(probability(model, Array(names.length).fill(1000))).toBe(1)
})

test('un árbol inválido no puede saltar fuera de rango ni volver al mismo nodo', () => {
  for (const root of [
    [0, 1, 0, 1],
    [0, 1, 1, 3],
    [names.length, 1, 1, 2],
    [0, Infinity, 1, 2],
  ]) {
    expect(parseModel({ ...fixture, trees: [[root, [0], [1]]] })).toBeNull()
  }
})
