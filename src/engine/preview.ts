import type { Scenario } from '../domain/scenario'
import { HORIZON } from '../ml/windows'
import { simulate } from './simulate'

type Sample = { t: number; demand: number; capacity: number; load: number }
// Consulta explícita del programa. El predictor nunca importa esta función.
export function preview(
  base: Scenario,
  t: number,
  linkId: string,
  direction: 'forward' | 'reverse',
) {
  const end = Math.min(599, t + HORIZON)
  let crossing: Sample | undefined
  let peak: Sample | undefined
  let down = 0
  for (let i = t + 1; i <= end; i++) {
    const link = simulate(base, i).links.find((l) => l.id === linkId)!
    const { load, demand } = link[direction]
    if (load === null) {
      down++
      continue
    }
    const point = { t: i, load, demand, capacity: link.capacityMbps }
    if (!peak || load > peak.load) peak = point
    if (!crossing && load >= 1) crossing = point
  }
  return { end, down, peak, crossing }
}
