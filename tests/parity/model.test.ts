import { expect, test } from 'vitest'
import { readFileSync } from 'node:fs'
import { features } from '../../src/ml/windows'
import { parseModel, probability } from '../../src/ml/model'
import cases from '../../ml/parity.json'

test('N-08 paridad de atributos, probabilidad y alerta Python/TypeScript', () => {
  const model = parseModel(JSON.parse(readFileSync('public/ml/model.json', 'utf8')))!
  expect(model).toBeTruthy()
  expect(cases.length).toBeGreaterThanOrEqual(20)
  let maxError = 0
  for (const example of cases) {
    const vector = features(example.loads)
    vector.forEach((v, i) => expect(v).toBeCloseTo(example.features[i], 10))
    const score = probability(model, vector)
    expect(score >= model.threshold).toBe(example.alert)
    maxError = Math.max(maxError, Math.abs(score - example.probability))
  }
  console.log(cases.length, 'casos · error absoluto máximo', maxError)
  expect(maxError).toBeLessThanOrEqual(0.00001)
})
