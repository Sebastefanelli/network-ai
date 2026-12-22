import { z } from 'zod'

function value(address: string) {
  return address.split('.').reduce((n, octet) => n * 256 + Number(octet), 0)
}
function dotted(n: number) {
  return [24, 16, 8, 0].map((shift) => (n >>> shift) & 255).join('.')
}
export function mask(prefix: number) {
  return dotted(2 ** 32 - 2 ** (32 - prefix))
}
export function readPrefix(text: string) {
  for (let i = 0; i <= 32; i++) if ([mask(i), String(i), '/' + i].includes(text.trim())) return i
  return -1
}
export function network(address: string, prefix: number) {
  const size = 2 ** (32 - prefix)
  return dotted(Math.floor(value(address) / size) * size)
}
export function contains(address: string, prefix: number, other: string) {
  return network(address, prefix) === network(other, prefix)
}
const address = z.ipv4('Usá cuatro números entre 0 y 255 separados por puntos.')
const unicast = address.refine((a) => {
  const first = Number(a.split('.')[0])
  return first > 0 && first !== 127 && first < 224
}, 'Elegí una IP unicast para el equipo.')
const local = { address: unicast, prefix: z.int().min(1).max(30) }
const port = z.object({ ...local, link: z.string().min(1) })
const route = z.object({ network: address, prefix: z.int().min(0).max(32), via: unicast })
export const ipv4 = z
  .discriminatedUnion('kind', [
    z.object({ kind: z.literal('host'), ...local, gateway: z.union([z.literal(''), unicast]) }),
    z.object({
      kind: z.literal('router'),
      ports: z.array(port).max(120),
      routes: z.array(route).max(64),
    }),
  ])
  .superRefine((ip, ctx) => {
    function report(message: string) {
      ctx.addIssue({ code: 'custom', message })
    }
    for (const a of ip.kind === 'host' ? [ip] : ip.ports) {
      if (a.prefix < 1 || a.prefix > 30) continue
      const offset = value(a.address) % 2 ** (32 - a.prefix)
      if (offset === 0 || offset === 2 ** (32 - a.prefix) - 1)
        report(a.address + ' es dirección de red o difusión. Elegí una IP de equipo.')
    }
    if (ip.kind === 'router') {
      if (new Set(ip.ports.map((p) => p.link)).size !== ip.ports.length)
        report('Interfaz repetida.')
      const seen = new Set<string>()
      for (const r of ip.routes) {
        const base = network(r.network, r.prefix)
        if (base !== r.network) report('Usá la dirección de red ' + base + '/' + r.prefix + '.')
        const key = r.network + '/' + r.prefix
        if (seen.has(key)) report('Hay dos rutas para ' + key + '. Dejá una sola.')
        seen.add(key)
      }
    }
  })
export type IpConfig = z.infer<typeof ipv4>
export type Port = z.infer<typeof port>
export type StaticRoute = z.infer<typeof route>

export function freeAddress(address: string, prefix: number, used: Set<string>) {
  const base = value(network(address, prefix))
  const limit = 2 ** (32 - prefix) - 1
  for (let i = 1; i < limit; i++) {
    const candidate = dotted(base + i)
    if (!used.has(candidate)) return candidate
  }
}
