import { stateAt, simulate, type Snapshot } from './simulate'
import { compare } from './recommendations'
import { contains, freeAddress, ipv4, network, type IpConfig } from '../domain/ipv4'
import type { Scenario } from '../domain/scenario'
import { traceTraffic, traceIp, type Endpoints, type Problem } from './ipPing'
import type { Probe } from './ping'

type Option = { config: IpConfig; message: string }

// Generar hipótesis de un solo equipo.
function* hypotheses(
  base: Scenario,
  problem: Problem,
  destination: string,
  link?: string,
): Generator<Option> {
  const node = base.nodes.find((n) => n.id === problem.node)!
  const ip = node.ip
  const target = base.nodes.find((n) => n.id === destination)?.ip
  const dest =
    target?.kind === 'host' ? target : target?.ports.find((p) => !link || p.link === link)
  const interfaces = base.nodes.flatMap((n) =>
    n.ip?.kind === 'router'
      ? n.ip.ports
      : n.ip
        ? [{ address: n.ip.address, prefix: n.ip.prefix, link: '' }]
        : [],
  )
  const used = new Set(interfaces.map((n) => n.address))
  if (node.kind === 'switch' || problem.code === 'down') return
  if (node.kind !== 'router') {
    const current = ip?.kind === 'host' ? ip : undefined
    for (const peer of interfaces.sort((a, b) => Number(!!b.link) - Number(!!a.link))) {
      if (peer.address === current?.address && problem.code !== 'duplicate') continue
      const address =
        current && problem.code !== 'duplicate'
          ? current.address
          : freeAddress(peer.address, peer.prefix, used)
      if (!address || !contains(peer.address, peer.prefix, address)) continue
      const prefix = peer.prefix
      const gateway = peer.link ? peer.address : (current?.gateway ?? '')
      const config: IpConfig = { kind: 'host', address, prefix, gateway }
      const message =
        current?.address === address && current.prefix === prefix
          ? 'Usá ' + gateway + ' como gateway.'
          : 'Usá ' + address + '/' + prefix + (gateway ? ' con gateway ' + gateway : '') + '.'
      yield { config, message }
    }
    return
  }
  if (!dest || ip?.kind !== 'router') return
  const routes = ip.routes
    .filter((r) => contains(r.network, r.prefix, dest.address))
    .sort((a, b) => b.prefix - a.prefix)
  const existing = routes[0]
  const prefix = existing?.prefix ?? dest.prefix
  const subnet = existing?.network ?? network(dest.address, prefix)
  for (const other of interfaces) {
    if (
      !other.link ||
      !ip.ports.some(
        (p) => contains(p.address, p.prefix, other.address) && p.address !== other.address,
      )
    )
      continue
    const entry = { network: subnet, prefix, via: other.address }
    const updated = existing
      ? ip.routes.map((r) => (r === existing ? entry : r))
      : [...ip.routes, entry]
    yield {
      config: { ...ip, routes: updated },
      message:
        (existing ? 'Corregí' : 'Agregá') +
        ' la ruta ' +
        subnet +
        '/' +
        prefix +
        ' con siguiente salto ' +
        other.address +
        '.',
    }
  }
}

export function ipPing(
  base: Scenario,
  t: number,
  from: string,
  to: string,
  ports: Endpoints,
): Probe {
  const result = traceIp(base, t, from, to, ports)
  const problem = result.problem
  if (!problem) return result
  const out = problem.leg === 'Ida'
  const options = hypotheses(base, problem, out ? to : from, out ? ports.target : ports.source)
  for (const { config, message } of options) {
    if (!ipv4.safeParse(config).success) continue
    const copy = {
      ...base,
      nodes: base.nodes.map((n) => (n.id === problem.node ? { ...n, ip: config } : n)),
    }
    const trial = traceIp(copy, t, from, to, ports)
    if (trial.rtt === null) continue
    problem.verified = trial.rtt
    problem.suggestion = config
    problem.fix = message
    break
  }
  return result
}

// Una demanda prueba únicamente la ida. Medimos el efecto en las demás demandas
// antes de ofrecer la configuración, incluso cuando el ping de vuelta fallaría.
export function trafficRepair(base: Scenario, step: Snapshot, id: string) {
  const flow = base.flows.find((f) => f.id === id)
  const issue = step.flows.find((f) => f.id === id)?.problem
  if (!flow || !issue) return
  for (const { config, message } of hypotheses(base, issue, flow.to)) {
    if (!ipv4.safeParse(config).success) continue
    const candidate = {
      ...base,
      nodes: base.nodes.map((n) => (n.id === issue.node ? { ...n, ip: config } : n)),
    }
    if (traceTraffic(stateAt(candidate, step.t), flow.from, flow.to).delayMs === null) continue
    const after = simulate(candidate, step.t)
    const affected = compare(step, after).changes.filter((c) => c.before.id !== id)
    return {
      candidate,
      message,
      delivery: after.flows.find((f) => f.id === id)!.delivered,
      affected,
    }
  }
}
