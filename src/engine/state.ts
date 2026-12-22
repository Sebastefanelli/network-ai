import type { Scenario } from '../domain/scenario'

export function stateAt(base: Scenario, t: number) {
  const nodes = structuredClone(base.nodes)
  const links = structuredClone(base.links)
  const events = []
  const diversions = new Map<string, string>()
  for (const event of base.events) {
    if (event.t > t) break
    if (event.t === t) events.push(structuredClone(event))
    if (event.kind === 'divert') for (const flow of event.flows) diversions.set(flow, event.id)
    else if (event.kind === 'nodeState') nodes.find((n) => n.id === event.id)!.up = event.up
    else {
      const link = links.find((l) => l.id === event.id)!
      if (event.kind === 'capacity') link.capacityMbps = event.capacityMbps
      else link.up = event.up
    }
  }
  return { nodes, links, events, diversions }
}
