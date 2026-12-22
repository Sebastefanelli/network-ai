import { record } from '../domain/edit'
import type { Scenario, NetworkEvent } from '../domain/scenario'
import { HORIZON } from '../ml/windows'
import { MAX_CAPACITY, capacityTrial } from './prevention'
import { distribute, planTraffic, simulate, type Snapshot } from './simulate'

type Direction = 'forward' | 'reverse'
type Plan = ReturnType<typeof planTraffic>
type Diversion = Extract<NetworkEvent, { kind: 'divert' }>

function summarize(steps: Snapshot[], at: number, selected: number) {
  let total = 0,
    weighted = 0,
    unmet = 0
  for (const step of steps.slice(1)) {
    total += step.totals.delivered
    unmet = Math.max(unmet, step.totals.unmet)
    for (const f of step.flows) weighted += f.delivered * (f.delayMs ?? 0)
  }
  const sample = steps[at]
  return {
    path: sample.flows[selected].path,
    delay: sample.flows[selected].delayMs,
    delivered: sample.totals.delivered,
    unmet,
    average: total / HORIZON,
    meanDelay: total ? weighted / total : null,
  }
}

// También comprobamos el instante de aplicación para no dañar un envío ya en curso.
function assess(
  normal: Plan[],
  alternative: Plan[],
  original: Snapshot[],
  event: Diversion,
  index: number,
  direction: Direction,
  at: number,
) {
  const chosen = new Set(event.flows)
  const steps = normal.map((plan, i) =>
    distribute({
      ...plan,
      routed: plan.routed.map((f, j) => (chosen.has(f.id) ? alternative[i].routed[j] : f)),
    }),
  )
  const selected = steps[at].flows.findIndex((f) => f.id === event.flows[0])
  const harm = new Set<string>()
  let bottleneck: { id: string; load: number; t: number; from: string; to: string } | undefined
  let targetPeak = 0
  for (const [i, step] of steps.entries()) {
    const before = original[i]
    for (const [j, flow] of step.flows.entries()) {
      if (flow.delivered + 1e-6 < before.flows[j].delivered) harm.add(flow.id)
    }
    targetPeak = Math.max(targetPeak, step.links[index][direction].load ?? 0)
    for (const [j, link] of step.links.entries()) {
      for (const side of ['forward', 'reverse'] as const) {
        const load = link[side].load ?? 0
        if (
          load >= 1 &&
          load > (before.links[j][side].load ?? 0) &&
          (!bottleneck || load > bottleneck.load)
        ) {
          const [from, to] = side === 'forward' ? [link.a, link.b] : [link.b, link.a]
          bottleneck = { id: link.id, load, t: step.t, from, to }
        }
      }
    }
  }
  const safe = targetPeak < 1 && !bottleneck && !harm.size && steps.every((s) => s.links[index].up)
  return {
    event,
    safe,
    harm: [...harm],
    bottleneck,
    targetPeak,
    before: summarize(original, at, selected),
    after: summarize(steps, at, selected),
  }
}

export function comparePrevention(
  base: Scenario,
  t: number,
  id: string,
  direction: Direction,
  capacityMbps: number,
) {
  const index = base.links.findIndex((l) => l.id === id)
  if (index < 0 || t + HORIZON > 599)
    throw new RangeError('Revisá el enlace y el tiempo de prueba.')
  const normal = Array.from({ length: HORIZON + 1 }, (_, i) => planTraffic(base, t + i))
  const original = normal.map(distribute)
  const link = original[0].links[index]
  const trial =
    link.capacityMbps === MAX_CAPACITY
      ? null
      : capacityTrial(base, original, id, direction, capacityMbps)
  const capacity = trial?.result ?? null
  const load = (s: Snapshot) => s.links[index][direction].load ?? 0
  const at = original.reduce(
    (best, s, i) => (i > 0 && load(s) > load(original[best]) ? i : best),
    1,
  )
  const peak = original[at]
  const [from, to] = direction === 'forward' ? [link.a, link.b] : [link.b, link.a]
  const uses = (path: string[]) => path.some((n, i) => n === from && path[i + 1] === to)
  const contributors = peak.flows.filter((f) => f.demand > 0 && uses(f.path))
  if (!contributors.length) return { capacity, route: null }
  const event: Diversion = { kind: 'divert', id, t, flows: contributors.map((f) => f.id) }
  const diverted = record(base, event)
  const avoid = simulate(diverted, peak.t)
  const eligible = contributors
    .filter((f) => {
      const other = avoid.flows.find((o) => o.id === f.id)!
      return other.path.length > 0 && !uses(other.path)
    })
    .sort((a, b) => b.demand - a.demand)
  if (!eligible.length) return { capacity, route: null }

  // Probar envíos completos, individualmente y en grupos por demanda descendente.
  // El límite evita una búsqueda combinatoria en redes de hasta 100 demandas.
  const ids = eligible.map((f) => f.id)
  const groups = ids.map((flow) => [flow])
  for (let n = 2; n <= ids.length; n++) groups.push(ids.slice(0, n))
  const alternative = normal.map((s) => planTraffic(diverted, s.t))
  const options = groups.map((flows) =>
    assess(normal, alternative, original, { ...event, flows }, index, direction, at),
  )
  options.sort(
    (a, b) =>
      Number(b.safe) - Number(a.safe) ||
      b.after.average - a.after.average ||
      (a.after.meanDelay ?? Infinity) - (b.after.meanDelay ?? Infinity) ||
      a.event.flows.length - b.event.flows.length,
  )
  const best = options[0]
  const selected = peak.flows.findIndex((f) => f.id === best.event.flows[0])
  const expanded = trial ? summarize(trial.expanded, at, selected) : null
  const needed = load(peak) >= 1
  return {
    capacity,
    route: { ...best, safe: best.safe && needed, needed, expanded, peakTime: peak.t },
  }
}
export type PreventionComparison = ReturnType<typeof comparePrevention>
export type RouteTrial = NonNullable<PreventionComparison['route']>
