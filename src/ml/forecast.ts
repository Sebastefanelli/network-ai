import type { Snapshot } from '../engine/simulate'
import { probability, type Model } from './model'
import { features, HORIZON, label, observe, sequence, WINDOW, type Observation } from './windows'

export type Method = 'logistic' | 'reference'
export type Prediction = {
  t: number
  score: number | null
  reference: boolean
  logistic: boolean | null
  // Ausente mientras el horizonte está abierto. Nulo si no puede evaluarse.
  observed?: boolean | null
}
type Track = { points: Observation[]; records: Prediction[]; invalidThrough: number }
export type Forecast = Map<string, Track>

export function verdict(entry: Prediction, method: Method) {
  if (entry[method] === null || entry.observed === null) return 'No evaluable'
  if (entry.observed === undefined) return 'Pendiente'
  return entry.observed === entry[method] ? 'Cumplida' : 'Fallida'
}

function update(previous: Track | undefined, point: Observation, model: Model | null): Track {
  const { t, load } = point
  const last = previous?.points.at(-1)
  const repeated = last?.t === t
  if (previous && repeated && last.signature === point.signature && last.load === load)
    return previous
  const points = sequence([...(previous?.points ?? []), point])
  // Una edición en el propio segundo de emisión tampoco debe reescribir el pronóstico.
  const invalidThrough = repeated ? t : (previous?.invalidThrough ?? -1)
  const records = previous?.records.slice() ?? []
  for (let i = records.length - 1; i >= 0; i--) {
    const issued = records[i]
    const due = issued.t + HORIZON
    if (due < t) break
    if (due === t || t === 599) {
      const observed =
        due === t && issued.t > invalidThrough ? label(points.slice(-HORIZON - 1)) : null
      records[i] = { ...issued, observed }
    }
  }
  if (points.length === WINDOW && load !== null && records.at(-1)?.t !== t) {
    const predicted = model ? probability(model, features(points.map((p) => p.load!))) : null
    const score = Number.isFinite(predicted) ? predicted : null
    records.push({
      t,
      score,
      reference: load >= 0.8,
      logistic: model && score !== null ? score >= model.threshold : null,
      ...(t === 599 ? { observed: null } : {}),
    })
  }
  return { points, records, invalidThrough }
}

export function advanceForecast(state: Forecast, step: Snapshot, model: Model | null) {
  const next: Forecast = new Map()
  for (const point of observe(step)) next.set(point.key, update(state.get(point.key), point, model))
  return next
}
