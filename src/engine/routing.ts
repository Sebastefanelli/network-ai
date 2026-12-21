import type { Link, Scenario } from '../domain/scenario'

type Arc = { to: string; delayMs: number; index: number; forward: boolean }
type Route = { path: string[]; delayMs: number; hops: Arc[] }

function compare(a: Route, b: Route) {
  if (a.delayMs !== b.delayMs) return a.delayMs - b.delayMs
  for (let i = 0; i < Math.min(a.path.length, b.path.length); i++) {
    if (a.path[i] !== b.path[i]) return a.path[i] < b.path[i] ? -1 : 1
  }
  return a.path.length - b.path.length
}

export function createRouter(nodes: Scenario['nodes'], links: Link[]) {
  const adjacent = new Map<string, Arc[]>()
  const transit = new Set<string>()
  for (const { up, id, kind } of nodes) {
    if (up) adjacent.set(id, [])
    if (kind === 'router' || kind === 'switch') transit.add(id)
  }
  links.forEach(({ up, a, b, delayMs }, index) => {
    if (!up) return
    adjacent.get(a)?.push({ to: b, delayMs, index, forward: true })
    adjacent.get(b)?.push({ to: a, delayMs, index, forward: false })
  })

  // Dijkstra con búsqueda lineal del mínimo para grafos de hasta 50 nodos.
  return function route(from: string, to: string): Route | undefined {
    if (!adjacent.has(from) || !adjacent.has(to)) return
    const pending = new Map<string, Route>([[from, { path: [from], delayMs: 0, hops: [] }]])
    const visited = new Set<string>()
    while (pending.size) {
      const [id, best] = [...pending].reduce((a, b) => (compare(a[1], b[1]) <= 0 ? a : b))
      if (id === to) return best
      visited.add(id)
      pending.delete(id)
      if (id !== from && !transit.has(id)) continue
      for (const arc of adjacent.get(id) ?? []) {
        if (visited.has(arc.to)) continue
        const candidate = {
          path: [...best.path, arc.to],
          delayMs: best.delayMs + arc.delayMs,
          hops: [...best.hops, arc],
        }
        const current = pending.get(arc.to)
        if (!current || compare(candidate, current) < 0) pending.set(arc.to, candidate)
      }
    }
  }
}
