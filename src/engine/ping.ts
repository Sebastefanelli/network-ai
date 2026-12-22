import { ipPing } from './ipAdvice'
import { type Endpoints, type Problem } from './ipPing'
import type { Scenario } from '../domain/scenario'
import { simulate, stateAt } from './simulate'
import { createRouter } from './routing'

export type Hop = { id: string; forward: boolean; from: string; to: string; leg: 'Ida' | 'Vuelta' }
export type Probe = {
  out: string[]
  back: string[]
  hops: Hop[]
  broken: string[]
  off: string[]
  rtt: number | null
  disconnected?: boolean
  problem?: Problem
  repair?: { rtt: number; previous: number; delivered: number; affected: string[] }
}
export function ping(
  base: Scenario,
  t: number,
  from: string,
  to: string,
  ports: Endpoints = {},
): Probe {
  if (base.advanced) return ipPing(base, t, from, to, ports)
  const { nodes, links } = stateAt(base, t)
  const route = createRouter(nodes, links)
  const request = route(from, to)
  const reply = route(to, from)
  const hops: Hop[] = []
  const broken: string[] = []
  const off: string[] = []
  function trace(path: string[], leg: Hop['leg']) {
    for (let i = 1; i < path.length; i++) {
      const from = path[i - 1],
        to = path[i]
      const link = links.find((l) => (l.a === from && l.b === to) || (l.a === to && l.b === from))!
      hops.push({ from, to, leg, id: link.id, forward: link.a === from })
    }
  }
  if (request && reply) {
    trace(request.path, 'Ida')
    trace(reply.path, 'Vuelta')
    return {
      out: request.path,
      back: reply.path,
      rtt: request.delayMs + reply.delayMs,
      hops,
      broken,
      off,
    }
  }
  // Cada reparación pesa más que el retardo máximo de una ruta simple.
  const penalty = nodes.length * 10000 + 1
  const down = new Set(nodes.filter((n) => !n.up).map((n) => n.id))
  const candidate = createRouter(
    nodes.map((n) => ({ ...n, up: true })),
    links.map((l) => ({
      ...l,
      up: true,
      delayMs:
        l.delayMs + penalty * (Number(!l.up) + Number(down.has(l.a)) + Number(down.has(l.b))),
    })),
  )(from, to)
  const out: string[] = []
  let repair
  if (candidate) {
    off.push(...candidate.path.filter((id) => down.has(id)))
    for (const { index } of candidate.hops) if (!links[index].up) broken.push(links[index].id)
    const copy = {
      ...base,
      events: [],
      nodes: nodes.map((n) => ({ ...n, up: n.up || off.includes(n.id) })),
      links: links.map((l) => ({ ...l, up: l.up || broken.includes(l.id) })),
    }
    const repaired = createRouter(copy.nodes, copy.links)
    const before = simulate(base, t)
    const after = simulate(copy, t)
    repair = {
      rtt: repaired(from, to)!.delayMs + repaired(to, from)!.delayMs,
      delivered: after.totals.delivered,
      previous: before.totals.delivered,
      affected: after.flows
        .filter((flow, i) => flow.delivered < before.flows[i].delivered)
        .map((f) => f.id),
    }
    if (!down.has(from)) {
      out.push(from)
      for (const { index, to } of candidate.hops) {
        if (!links[index].up || down.has(to)) break
        out.push(to)
      }
      trace(out, 'Ida')
    }
  } else off.push(...[from, to].filter((id) => down.has(id)))
  return { out, back: [], rtt: null, hops, broken, off, repair, disconnected: !candidate }
}
