import type { Scenario } from '../domain/scenario'
import { contains, network, type IpConfig, type StaticRoute } from '../domain/ipv4.ts'
import { createRouter } from './routing.ts'
import { stateAt } from './state.ts'
import type { Hop, Probe } from './ping'

type Nic = { node: string; address: string; prefix: number; link?: string }
export type Endpoints = { source?: string; target?: string }
export type Problem = {
  leg: Hop['leg']
  node: string
  code: string
  reason: string
  fix: string
  verified?: number
  suggestion?: IpConfig
}
const local = (nic: Nic, ip: string) => contains(nic.address, nic.prefix, ip)
function longest<T extends { prefix: number }>(matches: T[]) {
  return matches.sort((a, b) => b.prefix - a.prefix)[0] as T | undefined
}

export function traceIp(
  base: Scenario,
  t: number,
  from: string,
  to: string,
  ports: Endpoints,
): Probe {
  const { delayMs, ...result } = trace(stateAt(base, t), from, to, ports, true)
  return { ...result, rtt: delayMs }
}

type State = ReturnType<typeof stateAt>
type Trace = Omit<Probe, 'rtt'> & { delayMs: number | null }

export function traceTraffic(state: State, from: string, to: string) {
  const result = trace(state, from, to, {}, false)
  if (result.off.length && !result.problem)
    result.problem = {
      leg: 'Ida',
      node: result.off[0],
      code: 'down',
      reason: 'El equipo está apagado.',
      fix: 'Encendelo para restablecer el tráfico.',
    }
  return result
}

function trace(
  { nodes, links }: State,
  from: string,
  to: string,
  ports: Endpoints,
  roundTrip: boolean,
) {
  const byId = new Map(nodes.map((n) => [n.id, n]))
  const nics: Nic[] = nodes.flatMap<Nic>(({ id, ip }) =>
    !ip
      ? []
      : ip.kind === 'host'
        ? [{ node: id, ...ip }]
        : ip.ports.map((p) => ({ ...p, node: id })),
  )
  const owned = (id: string) => nics.filter((p) => p.node === id)
  const endpoint = (id: string, link?: string) => owned(id).find((p) => !link || p.link === link)
  const source = endpoint(from, ports.source),
    target = endpoint(to, ports.target)
  const result: Trace = { delayMs: null, out: [], back: [], hops: [], broken: [], off: [] }
  let delay = 0
  // Un salto IPv4 solo atraviesa switches. Cada interfaz del router sale por su cable.
  function segment(a: Nic, b: Nic, restore = false) {
    const devices = nodes.filter((n) => n.kind === 'switch' || n.id === a.node || n.id === b.node)
    const cables = links.filter((l) =>
      [a, b].every((p) => !p.link || !(l.a === p.node || l.b === p.node) || l.id === p.link),
    )
    return createRouter(
      restore ? devices.map((n) => ({ ...n, up: true })) : devices,
      restore ? cables.map((l) => ({ ...l, up: true })) : cables,
    )(a.node, b.node)
  }
  function duplicate(p: Nic) {
    return nics.find((n) => n !== p && n.address === p.address)
  }
  function walk(first: Nic, dest: Nic, leg: Hop['leg']) {
    const path = leg === 'Ida' ? result.out : result.back
    const seen = new Set<string>()
    let id = first.node
    path.push(id)
    while (id !== dest.node) {
      const device = byId.get(id)!
      const ip = device.ip
      const fail = (code: string, reason: string, fix: string, node = id): Problem => ({
        leg,
        node,
        code,
        reason,
        fix,
      })
      if (seen.has(id))
        return fail(
          'loop',
          'El paquete volvió a ' + device.name + ' y repetiría el recorrido.',
          'Revisá los siguientes saltos de los routers que se devuelven el paquete. Eliminá la ruta que lo devuelve al vecino anterior.',
        )
      seen.add(id)
      if (!ip)
        return fail(
          'missing',
          'Falta la configuración IPv4.',
          'Configurá las interfaces conectadas.',
        )
      const mine = owned(id)
      let exit: Nic | undefined
      let next: Nic | undefined
      let route: StaticRoute | undefined
      if (ip.kind === 'host') {
        exit = mine[0]
        if (local(exit, dest.address)) next = dest
        else next = nics.find((n) => n.address === ip.gateway && n.link && n.node !== id)
      } else {
        exit = longest(mine.filter((n) => local(n, dest.address)))
        route = longest(ip.routes.filter((r) => contains(r.network, r.prefix, dest.address)))
        if (exit && exit.prefix >= (route?.prefix ?? -1)) {
          next = dest
          route = undefined
        } else if (route) {
          const via = route.via
          exit = longest(mine.filter((n) => local(n, via)))
          next = nics.find((n) => n.address === via && n.node !== id && (n.link || n === dest))
        }
      }
      const host = ip.kind === 'host'
      const gateway = host ? ip.gateway : route?.via
      if (!exit || !next || !local(exit, next.address)) {
        const code = host ? 'gateway' : route ? 'next' : 'route'
        const what = host ? 'gateway' : 'siguiente salto'
        const reason = gateway
          ? 'El ' +
            what +
            ' ' +
            gateway +
            ' no es un vecino válido para llegar a ' +
            dest.address +
            '.'
          : host
            ? 'El destino está en otra red y falta el gateway.'
            : 'No hay ruta hacia ' + dest.address + '.'
        const problem = fail(
          code,
          reason,
          host
            ? 'Usá como gateway la IP del router en la red de este equipo. Revisá también la máscara.'
            : 'Configurá una ruta hacia ' +
                network(dest.address, dest.prefix) +
                '/' +
                dest.prefix +
                ' mediante un router conectado. Revisá las IP de ambos extremos.',
        )
        return problem
      }
      for (const p of [exit, next]) {
        const other = duplicate(p)
        if (other)
          return fail(
            'duplicate',
            'IP duplicada · ' +
              p.address +
              ' también figura en ' +
              byId.get(other.node)!.name +
              '.',
            'Asigná una IP única dentro de la subred.',
            p.node,
          )
      }
      const lan = segment(exit, next)
      if (!lan) {
        const restored = segment(exit, next, true)
        if (restored) {
          result.off = restored.path.filter((n) => !byId.get(n)!.up)
          for (let i = 1; i < restored.path.length; i++) {
            const pair = restored.path.slice(i - 1, i + 1)
            const wire = links.find((l) => pair.includes(l.a) && pair.includes(l.b))!
            if (!wire.up) result.broken.push(wire.id)
          }
          return fail(
            'down',
            'Se interrumpió el tramo hacia ' + byId.get(next.node)!.name + '.',
            'Restaurá el cable o encendé los equipos de ese tramo.',
          )
        }
        if (host && next === dest)
          return fail(
            'mask',
            'Con /' +
              exit.prefix +
              ', ' +
              dest.address +
              ' parece local, pero no está en este segmento.',
            'Revisá la máscara y el cableado. Si está en otra red, usá la máscara de tu LAN y configurá el gateway.',
          )
        return fail(
          host ? 'gateway' : 'next',
          next.address + ' no está en el cable o segmento elegido.',
          'Revisá la IP y la máscara de la interfaz conectada. El siguiente salto debe estar en la misma LAN.',
        )
      }
      if (!local(next, exit.address)) {
        return fail(
          'mask',
          next.address + '/' + next.prefix + ' deja fuera a ' + exit.address + '.',
          'Revisá ambas máscaras y asigná las dos interfaces a la misma subred.',
          next.node,
        )
      }
      for (let i = 1; i < lan.path.length; i++) {
        const a = lan.path[i - 1],
          b = lan.path[i]
        const wire = links.find((l) => (l.a === a && l.b === b) || (l.b === a && l.a === b))!
        result.hops.push({ id: wire.id, from: a, to: b, forward: wire.a === a, leg })
        path.push(b)
      }
      delay += lan.delayMs
      id = next.node
    }
  }
  for (const [id, nic] of [
    [from, source],
    [to, target],
  ] as const) {
    const device = byId.get(id)!
    if (!device.up) {
      result.off.push(id)
      return result
    }
    if (!nic) {
      result.problem = {
        leg: 'Ida',
        node: id,
        code: 'missing',
        reason:
          device.kind === 'switch' ? 'El switch solo reenvía tráfico.' : 'Falta una dirección IP.',
        fix:
          device.kind === 'switch'
            ? 'Elegí un cliente, servidor o router.'
            : 'Configurá la IP y la máscara del equipo o de su interfaz.',
      }
      return result
    }
    const other = duplicate(nic)
    if (other) {
      result.problem = {
        leg: 'Ida',
        node: id,
        code: 'duplicate',
        reason:
          'IP duplicada · ' +
          nic.address +
          ' también figura en ' +
          byId.get(other.node)!.name +
          '.',
        fix: 'Usá una dirección libre de la misma subred.',
      }
      return result
    }
  }
  result.problem = walk(source!, target!, 'Ida')
  if (roundTrip && !result.problem) result.problem = walk(target!, source!, 'Vuelta')
  if (!result.problem) result.delayMs = delay
  return result
}
