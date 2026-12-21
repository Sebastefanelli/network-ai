import type { LinkResult, Snapshot } from './simulate'

export function trafficOn(link: LinkResult) {
  if (!link.up) return []
  return (['forward', 'reverse'] as const)
    .filter((direction) => link[direction].delivered > 0)
    .map((direction) => ({ direction, mbps: link[direction].delivered }))
}

// Sólo se comparan pasos de una misma red. Una pausa vuelve a emitir el mismo instante.
export function routeChange(before: Snapshot, after: Snapshot) {
  const previous = new Map(before.flows.map((flow) => [flow.id, flow]))
  const flows = after.flows.flatMap((flow) => {
    const old = previous.get(flow.id)
    if (!old || (!old.demand && !flow.demand)) return []
    if (old.path.length === flow.path.length && old.path.every((node, i) => node === flow.path[i]))
      return []
    return [{ before: old, after: flow }]
  })
  if (!flows.length) return
  return { t: after.t, flows }
}
export type RouteChange = NonNullable<ReturnType<typeof routeChange>>
