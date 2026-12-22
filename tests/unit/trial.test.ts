import { trialResult } from '../../src/ml/trial'
import { advanceForecast, type Forecast } from '../../src/ml/forecast'
import { parseModel } from '../../src/ml/model'
import raw from '../../public/ml/model.json'
import { expect, test } from 'vitest'
import { planTrial } from '../../src/ml/trial'
import { simulate } from '../../src/engine/simulate'
import { office } from '../../src/scenarios/office'
test('analiza la sesión en curso sin reemplazar escenarios, incluso después de una falla', () => {
  expect(planTrial(simulate(office), 1)).toEqual({ stop: 20 })
  expect(planTrial(simulate(office, 44), 1)).toEqual({ stop: 64 })
  expect(planTrial(simulate(office, 44), 20)).toEqual({ stop: 54 })
  expect(planTrial(simulate(office, 585), 1)).toHaveProperty('message')
  expect(planTrial(simulate({ ...office, flows: [] }), 0)).toEqual({ create: true })
  expect(planTrial(simulate({ ...office, links: [] }), 0)).toHaveProperty('message')
})
test('una red con historial suficiente se puede verificar hasta el último segundo', () => {
  expect(planTrial(simulate(office, 589), 20)).toEqual({ stop: 599 })
  expect(planTrial(simulate(office, 590), 20)).toHaveProperty('message')
})

test('el aviso de oficina da cinco segundos de margen y no cuenta la saturación en curso', () => {
  let state: Forecast = new Map()
  for (let t = 0; t <= 40; t++) {
    const step = simulate(office, t)
    state = advanceForecast(state, step, parseModel(raw))
    if (t === 30 || t === 40) {
      const result = trialResult(
        { start: t - 10, stop: t, tracked: { id: 'ra', direction: 'forward' } },
        step,
        state,
      )
      expect(result?.lead).toBe(t === 30 ? 5 : undefined)
    }
  }
})
