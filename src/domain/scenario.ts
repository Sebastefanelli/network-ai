import { saleSchema, saleProfile } from './sale.ts'
import { ipv4 } from './ipv4.ts'
import { z } from 'zod'
import { es } from 'zod/locales'

const id = z.string().min(1)
const t = z.int().min(0).max(599)
const capacityMbps = z.number().positive().max(100000)
const up = z.boolean()
const node = z.object({
  id,
  name: id,
  ip: ipv4.optional(),
  kind: z.enum(['client', 'router', 'server', 'switch']),
  x: z.number(),
  y: z.number(),
  up,
})
const link = z.object({
  id,
  a: id,
  b: id,
  capacityMbps,
  delayMs: z.number().positive().max(10000),
  up,
})
const point = z.object({ t, mbps: z.number().min(0).max(100000) })
const flow = z.object({
  id,
  from: id,
  to: id,
  sale: saleSchema.optional(),
  profile: z.array(point).min(1).max(600),
})
const event = z.discriminatedUnion('kind', [
  z.object({ t, id, kind: z.literal('divert'), flows: z.array(id).min(1).max(100) }),
  z.object({ t, id, kind: z.literal('linkState'), up }),
  z.object({ t, id, kind: z.literal('nodeState'), up }),
  z.object({ t, id, kind: z.literal('capacity'), capacityMbps }),
])

const schema = z
  .object({
    advanced: z.boolean().optional(),
    schemaVersion: z.literal(1, { error: 'Versión incompatible. Usá un escenario de versión 1.' }),
    id,
    name: id,
    seed: z.int(),
    nodes: z.array(node).max(50),
    links: z.array(link).max(120),
    flows: z.array(flow).max(100),
    events: z.array(event),
  })
  .superRefine((s, ctx) => {
    function fail(path: (string | number)[], message: string) {
      ctx.addIssue({ code: 'custom', path, message })
    }
    function ids(key: 'nodes' | 'links' | 'flows') {
      const seen = new Set<string>()
      s[key].forEach(({ id }, i) => {
        if (seen.has(id)) fail([key, i, 'id'], 'ID repetido')
        seen.add(id)
      })
      return seen
    }
    const nodes = ids('nodes')
    const links = ids('links')
    const flows = ids('flows')
    const pairs = new Set<string>()
    s.links.forEach(({ a, b }, i) => {
      if (!nodes.has(a)) fail(['links', i, 'a'], 'Nodo inexistente')
      if (!nodes.has(b) || a === b) fail(['links', i, 'b'], 'Elegí otro nodo existente')
      const pair = JSON.stringify([a, b].sort())
      if (pairs.has(pair)) fail(['links', i], 'Enlace duplicado')
      pairs.add(pair)
    })
    s.nodes.forEach(({ id, kind, ip }, i) => {
      if (!ip) return
      if (kind === 'switch' || (kind === 'router') !== (ip.kind === 'router'))
        fail(['nodes', i, 'ip'], 'Configuración incompatible con el tipo de equipo')
      if (ip.kind === 'router')
        for (const port of ip.ports) {
          if (!s.links.some((l) => l.id === port.link && (l.a === id || l.b === id)))
            fail(['nodes', i, 'ip', 'ports'], 'La interfaz no pertenece a este router')
        }
    })
    s.flows.forEach(({ from, to, profile, sale }, i) => {
      if (sale) {
        const expected = saleProfile(sale)
        if (
          profile.length !== expected.length ||
          expected.some((p, j) => p.t !== profile[j].t || p.mbps !== profile[j].mbps)
        )
          fail(['flows', i, 'sale'], 'El perfil no coincide con los datos de la simulación de tráfico')
      }
      if (!nodes.has(from)) fail(['flows', i, 'from'], 'Nodo inexistente')
      if (!nodes.has(to) || from === to) fail(['flows', i, 'to'], 'Elegí otro nodo existente')
      profile.forEach(({ t }, j) => {
        if (j === 0 ? t !== 0 : t <= profile[j - 1].t)
          fail(['flows', i, 'profile', j, 't'], 'Empezá en cero y usá segundos crecientes')
      })
    })
    s.events.forEach((event, i) => {
      const { kind, id, t } = event
      if (
        event.kind === 'divert' &&
        (event.flows.some((f) => !flows.has(f)) || new Set(event.flows).size !== event.flows.length)
      )
        fail(['events', i, 'flows'], 'Demandas repetidas o inexistentes')
      if (!(kind === 'nodeState' ? nodes : links).has(id))
        fail(['events', i, 'id'], 'Referencia inexistente')
      if (i && t < s.events[i - 1].t) fail(['events', i, 't'], 'Ordená los eventos por segundo')
    })
  })

export type Scenario = z.infer<typeof schema>
export type NetworkEvent = z.infer<typeof event>
export type Link = z.infer<typeof link>

export function parseScenario(raw: string): Scenario {
  if (new TextEncoder().encode(raw).length > 2 * 1024 * 1024) throw new Error('El máximo es 2 MiB')
  let data: unknown
  try {
    data = JSON.parse(raw)
  } catch {
    throw new Error('JSON inválido. Revisá la sintaxis.')
  }
  const result = schema.safeParse(data, { error: es().localeError })
  if (!result.success) {
    const issue = result.error.issues[0]
    throw new Error(issue.path.join('.') + ' · ' + issue.message)
  }
  return result.data
}
