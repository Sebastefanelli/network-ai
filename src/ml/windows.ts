import type { Snapshot } from '../engine/simulate'

export const WINDOW = 20
export const HORIZON = 10
export const names = [
  'current',
  'mean',
  'max',
  'std',
  'slope',
  'delta5',
  'recent',
  'growth',
  'acceleration',
  'variation',
  'near',
  'projection',
  'linearCrossing',
  'steadyBelow',
  'trendForecast',
  'steps',
  'recentChange',
  'peakGap',
  'noise',
  'curvature',
  'rampSeconds',
] as const
export type Observation = { key: string; t: number; signature: string; load: number | null }

// La identidad incluye la ruta completa de cada flujo, incluso si sigue usando este salto.
export function observe(step: Snapshot): Observation[] {
  const routes = new Map<string, string[]>()
  for (const flow of step.flows) {
    const { id } = flow
    const path = flow.partial ?? flow.path
    const route = JSON.stringify([id, path])
    for (let i = 1; i < path.length; i++) {
      const pair = JSON.stringify([path[i - 1], path[i]])
      const entries = routes.get(pair) ?? []
      entries.push(route)
      routes.set(pair, entries)
    }
  }
  return step.links.flatMap((link) =>
    (['forward', 'reverse'] as const).map((direction) => {
      const pair = direction === 'forward' ? [link.a, link.b] : [link.b, link.a]
      const ratio = link[direction].load
      const load = Number.isFinite(ratio) ? ratio : null
      return {
        key: JSON.stringify([link.id, direction]),
        t: step.t,
        load,
        signature: JSON.stringify([
          pair,
          link.up,
          link.capacityMbps,
          routes.get(JSON.stringify(pair)) ?? [],
        ]),
      }
    }),
  )
}

export function sequence(points: Observation[]) {
  const last = points.at(-1)
  if (!last || last.load === null) return []
  let start = points.length - 1
  while (start > 0 && points.length - start < WINDOW) {
    const previous = points[start - 1]
    if (
      previous.load === null ||
      previous.key !== last.key ||
      previous.signature !== last.signature ||
      previous.t + 1 !== points[start].t
    )
      break
    start--
  }
  return points.slice(start)
}
export function features(loads: number[]) {
  if (loads.length !== WINDOW || !loads.every(Number.isFinite))
    throw new Error('Se necesitan 20 cargas finitas')
  const current = loads[WINDOW - 1]
  const mean = loads.reduce((sum, x) => sum + x, 0) / WINDOW
  let variance = 0,
    numerator = 0,
    denominator = 0
  for (const [i, x] of loads.entries()) {
    const offset = i - (WINDOW - 1) / 2
    variance += (x - mean) ** 2
    numerator += offset * (x - mean)
    denominator += offset ** 2
  }
  const slope = numerator / denominator
  const clip = (x: number, low: number, high: number) => Math.min(high, Math.max(low, x))
  const [older, previous, recent] = [5, 10, 15].map(
    (i) => loads.slice(i, i + 5).reduce((a, b) => a + b, 0) / 5,
  )
  const growth = recent - previous
  const delta = loads.slice(1).map((x, i) => x - loads[i])
  const variation = delta.slice(-9).reduce((a, b) => a + Math.abs(b), 0) / 9
  const projected = recent + clip(Math.max(growth, (recent - older) / 2), 0, 0.15) * 2.4
  const last = loads.slice(-10)
  const trend = last.reduce((v, x, i) => v + (i - 4.5) * x, 0) / 82.5
  const estimate = last.reduce((a, b) => a + b, 0) / 10 + (HORIZON + 4.5) * trend
  const meanChange = (current - last[0]) / 9
  const noise = Math.sqrt(delta.slice(-9).reduce((v, x) => v + (x - meanChange) ** 2, 0) / 9)
  const linear = Math.max(...delta) - Math.min(...delta) < 0.002 && slope > 0.001
  return [
    current,
    mean,
    Math.max(...loads),
    Math.sqrt(variance / WINDOW),
    slope,
    current - loads[WINDOW - 6],
    recent,
    growth,
    clip(growth - (previous - older), -0.1, 0.1),
    variation,
    clip(recent - 0.75, 0, 0.35),
    clip(projected - 0.8, 0, 0.35),
    Number(linear && current + HORIZON * slope >= 1 - 1e-10),
    Number(Math.max(...loads) - Math.min(...loads) < 1e-8 && current < 1),
    estimate,
    delta.filter((d) => Math.abs(d) > 1e-8).length,
    current - last[8],
    Math.max(...last) - recent,
    noise,
    trend - slope,
    linear ? clip(Math.ceil((1 - current) / slope - 1e-8), 0, 21) : 21,
  ]
}

// Incluye el instante de emisión solo para validar continuidad. El objetivo empieza en t + 1.
export function label(points: Observation[]) {
  if (points.length !== HORIZON + 1 || sequence(points).length !== points.length) return null
  return points.slice(1).some((p) => p.load! >= 1)
}
