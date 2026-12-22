import { expect, test } from 'vitest'
import { record } from '../../src/domain/edit'
import { simulate } from '../../src/engine/simulate'
import { peak } from '../../src/scenarios/peak'
import { advanceForecast, verdict, type Forecast } from '../../src/ml/forecast'
import { names } from '../../src/ml/windows'

const model = {
  gain: 1,
  offset: 0,
  version: 2 as const,
  window: 20 as const,
  horizon: 10 as const,
  names: [...names],
  means: Array(names.length).fill(0),
  scales: Array(names.length).fill(1),
  coefficients: Array(names.length).fill(0),
  intercept: 0,
  threshold: 0.5,
  preferred: 'logistic' as const,
}
const key = '["ad","forward"]'
function run(start: number, end: number) {
  let state: Forecast = new Map()
  for (let t = start; t <= end; t++) state = advanceForecast(state, simulate(peak, t), model)
  return state
}
test('sin historial futuro, no duplica ni reescribe al pausar o cambiar de método', () => {
  const state = run(0, 19)
  const first = state.get(key)!.records[0]
  expect(first).toEqual({ t: 19, score: 0.5, logistic: true, reference: false })
  const repeat = advanceForecast(state, simulate(peak, 19), null)
  expect(repeat.get(key)!.records).toEqual([first])
  let result = repeat
  for (let t = 20; t <= 30; t++) result = advanceForecast(result, simulate(peak, t), null)
  const [a, b] = result.get(key)!.records
  expect(verdict(a, 'logistic')).toBe('Fallida')
  expect(verdict(a, 'reference')).toBe('Cumplida')
  expect(b).toMatchObject({ t: 20, observed: true, reference: true, score: null })
  expect(first.observed).toBeUndefined()
  expect([...result.values()][1].records[1].observed).toBe(false)
})
test('si se corta o cambia la capacidad la predicción pendiente vence como no evaluable', () => {
  const state = run(0, 20)
  const network = record(peak, { kind: 'capacity', t: 20, id: 'ad', capacityMbps: 50 })
  let next = state
  for (let t = 20; t <= 40; t++) {
    next = advanceForecast(next, simulate(network, t), model)
    if (t === 28) expect(next.get(key)!.records[0].observed).toBeUndefined()
  }
  expect(next.get(key)!.records.map((r) => r.t)).toEqual([19, 20, 39, 40])
  expect(next.get(key)!.records[0].observed).toBeNull()
  expect(next.get(key)!.records[1].observed).toBeNull()
})
test('al final se cierran las ventanas incompletas sin inventar observaciones', () => {
  const records = run(570, 599).get(key)!.records
  expect(records[0].observed).toBe(true)
  expect(records.slice(1).every((r) => r.observed === null)).toBe(true)
})
