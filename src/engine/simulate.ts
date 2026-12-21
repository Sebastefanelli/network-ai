import type { Scenario } from '../domain/scenario'
import { createRouter } from './routing.ts'

export function stateAt(base: Scenario, t: number) {
  const nodes = structuredClone(base.nodes)
  const links = structuredClone(base.links)
  const events = []
  for (const event of base.events) {
    if (event.t > t) break
    if (event.t === t) events.push({ ...event })
    if (event.kind === 'nodeState') nodes.find((n) => n.id === event.id)!.up = event.up
    else {
      const link = links.find((l) => l.id === event.id)!
      if (event.kind === 'capacity') link.capacityMbps = event.capacityMbps
      else link.up = event.up
    }
  }
  return { nodes, links, events }
}

function direction(capacity: number) {
  return { capacity, demand: 0, delivered: 0 }
}
function metrics({ capacity, demand, delivered }: ReturnType<typeof direction>, up: boolean) {
  return {
    demand,
    delivered,
    load: up ? demand / capacity : null,
    utilization: up ? Math.min(1, delivered / capacity) : null,
  }
}
function freeze<T extends object>(value: T): Readonly<T> {
  for (const item of Object.values(value)) if (item && typeof item === 'object') freeze(item)
  return Object.freeze(value)
}

export function simulate(base: Scenario, t = 0) {
  if (!Number.isInteger(t) || t < 0 || t >= 600)
    throw new RangeError('Usá un segundo entre 0 y 599')
  const { nodes, links, events } = stateAt(base, t)
  const down = new Set(nodes.filter((n) => !n.up).map((n) => n.id))
  for (const link of links) if (down.has(link.a) || down.has(link.b)) link.up = false
  const route = createRouter(nodes, links)
  const counters = links.map((l) => ({
    forward: direction(l.capacityMbps),
    reverse: direction(l.capacityMbps),
  }))
  const ordered = [...base.flows].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
  const routed = ordered.map(({ id, from, to, profile }) => {
    let demand = 0
    for (const point of profile) {
      if (point.t > t) break
      demand = point.mbps
    }
    const result = route(from, to)
    const directions =
      result?.hops.map(({ index, forward }) =>
        forward ? counters[index].forward : counters[index].reverse,
      ) ?? []
    for (const d of directions) d.demand += demand
    return { id, demand, result, directions }
  })

  // Repartir solo después de acumular toda la demanda ofrecida.
  const flows = routed.map(({ id, demand, result, directions }) => {
    let factor = result ? 1 : 0
    for (const d of directions) if (d.demand > 0) factor = Math.min(factor, d.capacity / d.demand)
    const delivered = demand * factor
    for (const d of directions) d.delivered += delivered
    return {
      id,
      demand,
      delivered,
      path: result?.path ?? [],
      delayMs: result?.delayMs ?? null,
      reason: !result ? 'Sin ruta' : factor < 1 ? 'Capacidad insuficiente' : null,
    }
  })
  const totals = {
    demand: 0,
    delivered: 0,
    capacityLoss: 0,
    disconnected: 0,
    unmet: 0,
    unmetPercent: 0,
  }
  for (const f of flows) {
    totals.demand += f.demand
    totals.delivered += f.delivered
    if (f.delayMs === null) totals.disconnected += f.demand
    else totals.capacityLoss += f.demand - f.delivered
  }
  totals.unmet = totals.disconnected + totals.capacityLoss
  if (totals.demand) totals.unmetPercent = (100 * totals.unmet) / totals.demand
  return freeze({
    t,
    events,
    flows,
    totals,
    links: links.map((l, i) => ({
      ...l,
      forward: metrics(counters[i].forward, l.up),
      reverse: metrics(counters[i].reverse, l.up),
    })),
  })
}
export type Snapshot = ReturnType<typeof simulate>
export type LinkResult = Snapshot['links'][number]
