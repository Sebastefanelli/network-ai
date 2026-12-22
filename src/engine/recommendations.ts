import { record } from '../domain/edit'
import type { NetworkEvent, Scenario } from '../domain/scenario'
import { simulate, type Snapshot } from './simulate'

export function weightedDelay(step: Snapshot) {
  if (!step.totals.delivered) return null
  return (
    step.flows.reduce((sum, f) => sum + f.delivered * (f.delayMs ?? 0), 0) / step.totals.delivered
  )
}

// Las corridas comparadas conservan los mismos flujos ordenados por ID.
export function compare(before: Snapshot, after: Snapshot) {
  const changes = before.flows
    .map((flow, i) => ({ before: flow, after: after.flows[i] }))
    .filter(
      ({ before: a, after: b }) =>
        a.delivered !== b.delivered ||
        a.delayMs !== b.delayMs ||
        a.path.length !== b.path.length ||
        a.path.some((id, i) => id !== b.path[i]),
    )
  return {
    changes,
    totals: after.totals,
    gain: after.totals.delivered - before.totals.delivered,
    delayMs: weightedDelay(after),
  }
}

type Action = Extract<NetworkEvent, { kind: 'linkState' | 'capacity' }>
export type Option = ReturnType<typeof compare> & { event: Action }
export function recommendations(base: Scenario, step: Snapshot) {
  const options: Option[] = []
  const limited: string[] = []
  const { t } = step
  if (step.totals.unmet > 0) {
    for (const link of step.links) {
      const { id, up, capacityMbps } = link
      if (up && Math.max(link.forward.load ?? 0, link.reverse.load ?? 0) < 1) continue
      if (up && capacityMbps * 2 > 100000) {
        limited.push(id)
        continue
      }
      const event: Action = up
        ? { kind: 'capacity', id, t, capacityMbps: capacityMbps * 2 }
        : { kind: 'linkState', id, t, up: true }
      const result = compare(step, simulate(record(base, event), t))
      if (result.gain > 0) options.push({ ...result, event })
    }
  }
  options.sort(
    (a, b) =>
      b.gain - a.gain ||
      (a.delayMs ?? Infinity) - (b.delayMs ?? Infinity) ||
      (a.event.id < b.event.id ? -1 : a.event.id > b.event.id ? 1 : 0),
  )
  return { options, limited }
}
