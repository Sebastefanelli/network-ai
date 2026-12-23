import type { Scenario } from '../domain/scenario'
import { peakTimes } from './sales'
import { distribute, planTraffic } from './simulate'

type Segment = { from: string; to: string; t: number }
export type PeakLoad = Segment & {
  load: number
  capacity: number
  demand: number
  shared: boolean
}

// Entre dos cambios de demanda o topología, el reparto se mantiene constante.
export function networkPeak(network: Scenario, selected: string) {
  const maxima = new Map<string, PeakLoad>()
  const failures = new Map<string, Segment>()
  const endpoints = new Map(network.flows.map((f) => [f.id, f]))
  for (const t of peakTimes(network)) {
    const plan = planTraffic(network, t)
    const { links, flows } = distribute(plan)
    const hops = plan.routed.find((f) => f.id === selected)!.hops
    for (const flow of flows) {
      if (flow.demand && flow.delayMs === null && !failures.has(flow.id)) {
        const { from, to } = endpoints.get(flow.id)!
        failures.set(flow.id, { from, to, t })
      }
    }
    for (const [index, link] of links.entries()) {
      for (const forward of [true, false]) {
        const { load, demand } = forward ? link.forward : link.reverse
        const key = index + ':' + forward
        if (load === null || load <= (maxima.get(key)?.load ?? 0)) continue
        maxima.set(key, {
          from: forward ? link.a : link.b,
          to: forward ? link.b : link.a,
          t,
          load,
          demand,
          capacity: link.capacityMbps,
          shared: hops.some((h) => h.index === index && h.forward === forward),
        })
      }
    }
  }
  const ordered = [...maxima.values()].sort((a, b) => b.load - a.load || a.t - b.t)
  return {
    busiest: ordered[0],
    saturated: ordered.filter((x) => x.load >= 1),
    disconnected: [...failures.values()],
  }
}
