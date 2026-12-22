import type { Diagnosis } from './monitor'
import type { Forecast } from './forecast'
import type { Snapshot } from '../engine/simulate'
import { HORIZON, WINDOW } from './windows'

export function planTrial(step: Snapshot, samples: number) {
  if (!step.links.length)
    return { message: 'Conectá dos equipos con Cable para poder probar la IA.' }
  if (!step.flows.length) return { create: true }
  if (step.flows.every((f) => f.problem && (f.partial?.length ?? 0) < 2))
    return {
      message: 'El tráfico no sale del origen. Revisá el diagnóstico IPv4 antes de probar la IA.',
    }
  if (step.flows.every((f) => !f.path.length && (f.partial?.length ?? 0) < 2))
    return { message: 'No hay una ruta activa. Revisá los equipos y cables antes de probar la IA.' }
  if (samples >= WINDOW && step.t + HORIZON <= 599) return { stop: step.t + HORIZON }
  const duration = WINDOW - Math.max(1, samples) + 1
  if (step.t + duration + HORIZON > 599)
    return {
      message:
        'Queda poco tiempo para otro pronóstico. Usá Reproducir desde 0 para conservar los eventos.',
    }
  return { stop: step.t + duration }
}

export type Trial = {
  start: number
  stop: number
  tracked?: { id: string; direction: 'forward' | 'reverse' }
}
export function startTrial(
  step: Snapshot,
  stop: number,
  diagnosis: Diagnosis,
  forecast: Forecast,
): Trial {
  const timing = { start: step.t, stop }
  if (stop - step.t !== HORIZON || !diagnosis.ready) return timing
  if (diagnosis.highest)
    return {
      ...timing,
      tracked: { id: diagnosis.highest.id, direction: diagnosis.highest.direction },
    }
  const candidates = step.links.flatMap(({ id, forward, reverse }) =>
    (['forward', 'reverse'] as const).flatMap((direction) => {
      const load = (direction === 'forward' ? forward : reverse).load
      const record = forecast.get(JSON.stringify([id, direction]))?.records.at(-1)
      return load && record?.t === step.t && record.observed === undefined
        ? [{ id, direction, load }]
        : []
    }),
  )
  return { ...timing, tracked: candidates.sort((a, b) => b.load - a.load)[0] }
}
export function trialResult(trial: Trial | undefined, step: Snapshot, forecast: Forecast) {
  if (!trial?.tracked || trial.stop !== step.t) return
  const { id, direction } = trial.tracked
  const link = step.links.find((l) => l.id === id)
  const track = forecast.get(JSON.stringify([id, direction]))
  const prediction = track?.records.find((r) => r.t === trial.start)
  if (!link || !track || !prediction || prediction.observed == null) return
  const start = track.points.find((p) => p.t === trial.start)
  const crossing = track.points.find((p) => p.t > trial.start && (p.load ?? 0) >= 1)
  const warned = prediction.logistic ?? prediction.reference
  const lead = warned && (start?.load ?? 1) < 1 && crossing ? crossing.t - trial.start : undefined
  return { link, direction, prediction, lead }
}
