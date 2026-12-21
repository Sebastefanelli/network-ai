import type { Scenario } from '../src/domain/scenario.ts'
import { simulate } from '../src/engine/simulate.ts'
import { observe } from '../src/ml/windows.ts'

export type Run = {
  family: number
  seed: number
  variant: number
  split: 'train' | 'validation' | 'test'
}
export function plan() {
  const runs: Run[] = []
  for (let i = 0; i < 20; i++) {
    const family = (7 * i + 3) % 20
    const split = i < 14 ? 'train' : i < 17 ? 'validation' : 'test'
    for (let replica = 0; replica < 2; replica++)
      for (const variant of [0, 1])
        runs.push({ family, seed: 43001 + family * 2 + replica, variant, split })
  }
  return runs
}

function random(seed: number) {
  let state = seed
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0
    return state / 2 ** 32
  }
}

export function generate({ seed, family, variant }: Run): Scenario {
  const rand = random(seed)
  const capacity = 60 + Math.floor(rand() * 100)
  const graph: Scenario = {
    schemaVersion: 1,
    id: [family, seed, variant].join('-'),
    name: 'Sintético',
    seed,
    nodes: [
      { id: 'a', kind: 'client', name: 'A', x: 0, y: 0, up: true },
      { id: 'z', kind: 'server', name: 'Z', x: 600, y: 0, up: true },
    ],
    links: [],
    flows: [],
    events: [],
  }
  function path(prefix: string, hops: number, delayMs: number) {
    let a = 'a'
    for (let i = 1; i <= hops; i++) {
      const id = prefix + i
      const b = i === hops ? 'z' : id
      if (b !== 'z')
        graph.nodes.push({
          id: b,
          name: b,
          kind: 'router',
          x: (600 * i) / hops,
          y: delayMs * 20,
          up: true,
        })
      graph.links.push({
        id,
        a,
        b,
        up: true,
        capacityMbps: Math.round(capacity * (0.75 + rand() * 0.5 + variant * 0.08)),
        delayMs,
      })
      a = b
    }
  }
  path('p', 1 + (family % 5), 2)
  path('r', 2 + Math.floor(family / 5), 8)
  for (const [from, to] of [
    ['a', 'z'],
    ['z', 'a'],
  ]) {
    const period = 38 + family * 3,
      phase = rand() * Math.PI * 2
    const baseline = 0.54 + rand() * 0.4
    const burst = 20 + Math.floor(rand() * 105)
    const profile = Array.from({ length: 180 }, (_, t) => {
      const trend = ((family % 2 ? 1 : -1) * (t - 90)) / 310
      const seasonal = 0.23 * Math.sin(phase + (2 * Math.PI * t) / period)
      const plateau = t >= 55 && t < 80
      const spike = t >= burst && t < burst + 4 + (family % 9) ? 0.42 : 0
      const noise = (rand() - 0.5) * 0.1
      const load = plateau ? baseline + 0.1 : baseline + trend + seasonal + spike + noise
      return { t, mbps: Math.max(0, Math.round(capacity * load * 100) / 100) }
    })
    graph.flows.push({ id: from + to, from, to, profile })
  }
  graph.events = variant
    ? [
        { t: 75, id: 'p1', kind: 'linkState', up: false },
        { t: 125, id: 'p1', kind: 'linkState', up: true },
      ]
    : [{ t: 100, id: 'p1', kind: 'capacity', capacityMbps: capacity }]
  return graph
}

export function series(run: Run) {
  const graph = generate(run)
  const streams = new Map<string, { key: string; loads: (number | null)[]; segments: number[] }>()
  const last = new Map<string, string>()
  for (let t = 0; t < 180; t++) {
    for (const { key, load, signature } of observe(simulate(graph, t))) {
      const stream = streams.get(key) ?? { key, loads: [], segments: [] }
      const previous = stream.segments.at(-1) ?? 0
      stream.segments.push(last.has(key) && last.get(key) !== signature ? previous + 1 : previous)
      stream.loads.push(load)
      streams.set(key, stream)
      last.set(key, signature)
    }
  }
  return [...streams.values()]
}
