import { expect, test } from 'vitest'
import { names } from '../../src/ml/windows'
import { parseModel, probability } from '../../src/ml/model'
const fixture = {
  gain: 1,
  offset: 0,
  version: 2,
  names,
  window: 20,
  horizon: 10,
  coefficients: Array(names.length).fill(1),
  means: Array(names.length).fill(0),
  scales: Array(names.length).fill(1),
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
    { scales: [0, 1, 1, 1, 1, 1] },
    { means: [] },
    { coefficients: [NaN, 1, 1, 1, 1, 1] },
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
