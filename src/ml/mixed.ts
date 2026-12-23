import { saleProfile, type MixedSale } from '../domain/sale'
import type { Scenario } from '../domain/scenario'
import type { SaleRoute } from '../engine/sales'
import { networkPeak } from '../engine/peak'
import { simulate } from '../engine/simulate'
import { advanceForecast, type Forecast } from './forecast'
import type { Model } from './model'
import { diagnose } from './monitor'

export const previewSecond = 20

// Reproducir el mismo historial que Probar IA, en una copia sin tocar el reloj.
function predict(network: Scenario, model: Model) {
  let history: Forecast = new Map()
  for (let t = 0; t < previewSecond; t++)
    history = advanceForecast(history, simulate(network, t), model)
  const step = simulate(network, previewSecond)
  const { highest } = diagnose(step, advanceForecast(history, step, model))
  if (!highest) return null
  const link = step.links.find((l) => l.id === highest.id)!
  const forward = highest.direction === 'forward'
  return { ...highest, from: forward ? link.a : link.b, to: forward ? link.b : link.a }
}

export function previewMix(base: Scenario, route: SaleRoute, sale: MixedSale, model: Model | null) {
  const flow = { ...route, sale, profile: saleProfile(sale) }
  const network = { ...base, flows: [...base.flows.filter((f) => f.id !== route.id), flow] }
  const prediction = model ? predict(network, model) : null
  return { prediction, ...networkPeak(network, route.id) }
}
export type MixReport = ReturnType<typeof previewMix>
