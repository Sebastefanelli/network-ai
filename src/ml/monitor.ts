import type { Snapshot } from '../engine/simulate'
import type { Forecast } from './forecast'
import { WINDOW, HORIZON } from './windows'

export type Issue = {
  id: string
  direction: 'forward' | 'reverse'
  kind: 'down' | 'overload' | 'risk' | 'reference'
  load: number | null
  score: number | null
}
const priority = { overload: 0, down: 1, risk: 2, reference: 3 }

// Sólo observaciones y pronósticos del paso actual. No consulta perfiles futuros.
export function diagnose(step: Snapshot, forecast: Forecast) {
  const issues: Issue[] = []
  let monitored = 0,
    ready = 0
  for (const link of step.links) {
    const { id } = link
    if (!link.up) {
      issues.push({ id, kind: 'down', direction: 'forward', load: null, score: null })
      continue
    }
    for (const direction of ['forward', 'reverse'] as const) {
      const { load } = link[direction]
      if (load === null || load === 0) continue
      monitored++
      const track = forecast.get(JSON.stringify([id, direction]))
      const latest = track?.records.at(-1)
      const prediction =
        track?.points.length === WINDOW &&
        latest?.t === step.t &&
        latest.observed === undefined &&
        step.t + HORIZON <= 599
          ? latest
          : null
      if (prediction) ready++
      const kind =
        load >= 1
          ? 'overload'
          : prediction?.logistic
            ? 'risk'
            : prediction?.logistic === null && prediction.reference
              ? 'reference'
              : null
      if (kind) issues.push({ id, direction, kind, load, score: prediction?.score ?? null })
    }
  }
  issues.sort((a, b) => priority[a.kind] - priority[b.kind] || (b.load ?? 0) - (a.load ?? 0))
  return { issues, monitored, ready }
}
export type Diagnosis = ReturnType<typeof diagnose>
