import type { NetworkEvent, Scenario } from './scenario'
export type Collection = 'nodes' | 'links' | 'flows'
export type Device = Scenario['nodes'][number]
export type Flow = Scenario['flows'][number]

export function record(base: Scenario, ...events: NetworkEvent[]): Scenario {
  return { ...base, events: [...base.events, ...events].sort((a, b) => a.t - b.t) }
}
export function deviceState(base: Scenario, t: number) {
  const states = new Map<string, boolean>()
  for (const e of base.events) {
    if (e.t > t) break
    if (e.kind === 'nodeState') states.set(e.id, e.up)
  }
  return base.nodes.map((n) => ({ ...n, up: states.get(n.id) ?? n.up }))
}
export function remove(base: Scenario, key: Collection, id: string) {
  const node = key === 'nodes' ? id : null
  const links = base.links.filter(
    (l) => l.a === node || l.b === node || (key === 'links' && l.id === id),
  )
  const flows = base.flows.filter(
    (f) => f.from === node || f.to === node || (key === 'flows' && f.id === id),
  )
  const events = base.events.filter((e) =>
    e.kind === 'nodeState'
      ? e.id === node
      : links.some((l) => l.id === e.id) ||
        (e.kind === 'divert' && flows.some((f) => e.flows.includes(f.id))),
  )
  const interfaces: string[] = []
  const next = {
    ...base,
    nodes: base.nodes
      .filter((n) => n.id !== node)
      .map((n) => {
        if (n.ip?.kind !== 'router') return n
        const ports = n.ip.ports.filter((p) => {
          if (!links.some((l) => l.id === p.link)) return true
          interfaces.push(n.name + ' · ' + p.address)
          return false
        })
        return { ...n, ip: { ...n.ip, ports } }
      }),
    links: base.links.filter((l) => !links.includes(l)),
    flows: base.flows.filter((f) => !flows.includes(f)),
    events: base.events.filter((e) => !events.includes(e)),
  }
  const removed = [...links, ...flows]
    .map((item) => item.id)
    .concat(
      events.map((e) => eventText(e)),
      interfaces,
    )
  return { next, removed }
}
export function eventText(e: NetworkEvent) {
  if (e.kind === 'divert')
    return e.t + ' s · Desviar ' + e.flows.join(', ') + ' para evitar ' + e.id
  const change =
    e.kind === 'capacity' ? e.capacityMbps + ' Mbps' : e.up ? 'restaurado' : 'fuera de servicio'
  return e.t + ' s · ' + (e.kind === 'nodeState' ? 'Equipo ' : 'Enlace ') + e.id + ' · ' + change
}
export function newId(list: { id: string }[], prefix: string) {
  let n = 1
  while (list.some((x) => x.id === prefix + n)) n++
  return prefix + n
}
