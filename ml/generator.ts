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
  for (let i = 0; i < 120; i++) {
    const family = 20 * Math.floor(i / 20) + ((7 * i + 3) % 20)
    const split = i % 20 < 14 ? 'train' : i % 20 < 17 ? 'validation' : 'test'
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
  if (family >= 60) return sharedNetwork(family, seed, variant, capacity, rand)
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
    const period = 38 + (family % 20) * 3,
      phase = rand() * Math.PI * 2
    const baseline = 0.54 + rand() * 0.4
    const burst = 20 + Math.floor(rand() * 105)
    // Las familias nuevas incluyen rampas, escalones y descensos con periodos variados.
    const interval = 1 + (seed % 12)
    const cycle = 50 + ((seed * 37) % 121)
    const profile = Array.from({ length: 180 }, (_, t) => {
      const trend = ((family % 2 ? 1 : -1) * (t - 90)) / 310
      const seasonal = 0.23 * Math.sin(phase + (2 * Math.PI * t) / period)
      const plateau = t >= 55 && t < 80
      const spike = t >= burst && t < burst + 4 + (family % 9) ? 0.42 : 0
      const noise = (rand() - 0.5) * 0.1
      const tick = family % 2 ? t : Math.floor(t / interval) * interval
      const ramp = 1 - Math.abs(2 * ((tick / cycle + phase / (2 * Math.PI)) % 1) - 1)
      const load =
        family >= 40
          ? baseline - 0.32 + 0.8 * ramp
          : plateau
            ? baseline + 0.1
            : baseline + trend + seasonal + spike + noise
      return { t, mbps: Math.max(0, Math.round(capacity * load * 100) / 100) }
    })
    // También hay enlaces con una demanda estable a ambos lados del límite.
    if (family >= 40 && from === 'z' && seed % 2 === 0) {
      const fixed = Math.round(capacity * (0.5 + rand() * 0.7) * 100) / 100
      for (const point of profile) point.mbps = fixed
    }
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

// Una familia por combinación de cantidad de emisores y saltos tras el switch.
function sharedNetwork(
  family: number,
  seed: number,
  variant: number,
  capacity: number,
  rand: () => number,
) {
  const clients = 2 + ((family - 60) % 8)
  const hops = 1 + Math.floor((family - 60) / 8)
  const graph: Scenario = {
    schemaVersion: 1,
    id: 'shared-' + seed + '-' + variant,
    name: 'Enlace compartido',
    seed,
    nodes: [{ id: 's', kind: 'switch', name: 'Acceso', x: 200, y: 200, up: true }],
    links: [],
    flows: [],
    events: [],
  }
  let a = 's'
  for (let j = 1; j <= hops; j++) {
    const b = j === hops ? 'z' : 'r' + j
    graph.nodes.push({
      id: b,
      kind: b === 'z' ? 'server' : 'router',
      name: b,
      x: 200 + j * 100,
      y: 200,
      up: true,
    })
    graph.links.push({
      id: 'u' + j,
      a,
      b,
      up: true,
      capacityMbps: j === 1 ? capacity * (1 + 0.08 * variant) : capacity * 2,
      delayMs: 2,
    })
    a = b
  }
  const phase = rand() * 6
  const interval = 6 + Math.floor(rand() * 12)
  const start = 0.18 + 0.48 * rand()
  const increment = 0.12 + 0.29 * rand()
  const period = 40 + rand() * 75
  for (let i = 0; i < clients; i++) {
    const id = 'c' + i
    graph.nodes.push({ id, kind: 'client', name: id, x: 0, y: i * 60, up: true })
    graph.links.push({ id: 'l' + i, a: id, b: 's', up: true, capacityMbps: capacity, delayMs: 1 })
    const offset = rand() * 0.7
    const profile = Array.from({ length: 180 }, (_, t) => {
      const stage = Math.floor((t + (seed % interval)) / interval) % 8
      const staircase = start + increment * Math.min(stage, 8 - stage)
      const wave = 0.77 + 0.39 * Math.sin(phase + offset + (t * 2 * Math.PI) / period)
      const phaseTime = (t + (seed % 9)) % 60
      const crossing = 28 + (seed % 17)
      const ramp =
        seed % 2 === 1
          ? Math.min(1.35, 1 + (phaseTime - crossing) * (0.01 + 0.019 * offset))
          : Math.min(1.35, start + phaseTime * (0.011 + 0.024 * offset))
      const variable = family >= 100 ? ramp : family < 80 ? staircase : wave + (rand() - 0.5) * 0.12
      const load = i === 0 && seed % 2 === 0 ? 0.75 : variable
      // Combinar escalas continuas con escalones de demanda redondeados.
      const mbps = (load * capacity) / clients
      return { t, mbps: family >= 100 && seed % 2 === 1 ? mbps : Math.round(mbps * 100) / 100 }
    })
    graph.flows.push({ id, from: id, to: 'z', profile })
  }
  if (variant)
    graph.events.push({ kind: 'capacity', id: 'u1', t: 90, capacityMbps: capacity * 0.9 })
  return graph
}
