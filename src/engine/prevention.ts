import { record } from '../domain/edit'
import type { Scenario } from '../domain/scenario'
import { HORIZON } from '../ml/windows'
import { simulate, type Snapshot, type LinkResult } from './simulate'

export const MAX_CAPACITY = 100000
export function proposedCapacity(link: LinkResult) {
  return Math.min(MAX_CAPACITY, link.capacityMbps * 2)
}

type Direction = 'forward' | 'reverse'
type Row = { t: number; before: number | null; after: number | null; gain: number }
function summarize(rows: Row[], side: 'before' | 'after') {
  const saturated = rows.filter((row) => (row[side] ?? 0) >= 1)
  const loads = rows.flatMap((row) => (row[side] === null ? [] : [row[side]]))
  return {
    first: saturated[0]?.t,
    seconds: saturated.length,
    peak: loads.length ? Math.max(...loads) : null,
  }
}

// Solo la prueba solicitada lee el programa futuro. No alimenta el historial de IA.
export function testCapacity(
  base: Scenario,
  t: number,
  id: string,
  direction: Direction,
  capacityMbps: number,
) {
  const original = Array.from({ length: HORIZON + 1 }, (_, i) => simulate(base, t + i))
  return capacityTrial(base, original, id, direction, capacityMbps).result
}

export function capacityTrial(
  base: Scenario,
  original: Snapshot[],
  id: string,
  direction: Direction,
  capacityMbps: number,
) {
  const t = original[0].t
  if (t + HORIZON > 599) throw new RangeError('No queda un horizonte completo.')
  const index = base.links.findIndex((link) => link.id === id)
  const current = original[0].links[index]
  if (
    !current?.up ||
    !Number.isFinite(capacityMbps) ||
    capacityMbps <= current.capacityMbps ||
    capacityMbps > MAX_CAPACITY
  )
    throw new RangeError('La prueba requiere un enlace activo y una ampliación válida.')
  const event = { kind: 'capacity', id, t, capacityMbps } as const
  const candidate = record(base, event)
  const end = t + HORIZON
  const override = base.events.find(
    (e) => e.kind === 'capacity' && e.id === id && e.t > t && e.t <= end,
  )?.t
  const rows: Row[] = []
  let remaining = 0
  let peakDemand = 0
  let opposite = false
  const expanded = original.map((s) => simulate(candidate, s.t))
  for (let i = 1; i < expanded.length; i++) {
    const trial = expanded[i]
    const link = trial.links[index]
    const after = link[direction].load
    rows.push({
      t: trial.t,
      before: original[i].links[index][direction].load,
      after,
      gain: trial.totals.delivered - original[i].totals.delivered,
    })
    remaining = Math.max(remaining, trial.totals.unmet)
    peakDemand = Math.max(peakDemand, link[direction].demand)
    if ((link[direction === 'forward' ? 'reverse' : 'forward'].load ?? 0) >= 1) opposite = true
  }
  const before = summarize(rows, 'before')
  const after = summarize(rows, 'after')
  const down = rows.filter((r) => r.before === null).length
  const outcome = down
    ? 'interrupted'
    : !before.seconds
      ? 'unneeded'
      : after.seconds
        ? 'insufficient'
        : 'prevented'
  const result = {
    event,
    end,
    before,
    after,
    down,
    override,
    outcome,
    rows,
    remaining,
    peakDemand,
    opposite,
  }
  return { result, expanded }
}
export type Prevention = ReturnType<typeof testCapacity>
