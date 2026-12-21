import { expect, test, vi } from 'vitest'
import raw from '../../src/scenarios/branch-backup.json?raw'
import { parseScenario } from '../../src/domain/scenario'
import { createClock, appendStep, type Reply } from '../../src/worker/clock'
import { simulate } from '../../src/engine/simulate'

const scenario = parseScenario(raw)
scenario.events = [
  { t: 2, id: 'ab', kind: 'linkState', up: false },
  { t: 4, id: 'ac', kind: 'capacity', capacityMbps: 75 },
]
test('pausa, reanudación, cambio de velocidad y reinicio invalidan el reloj anterior', () => {
  vi.useFakeTimers()
  try {
    const replies: Reply[] = []
    const send = createClock((reply) => replies.push(reply))
    const play = (run: number, t: number, speed: 0 | 1 | 5) => send({ run, t, scenario, speed })
    play(1, 0, 1)
    vi.advanceTimersByTime(2000)
    play(2, 2, 0)
    vi.advanceTimersByTime(5000)
    expect(replies.at(-1)?.step.t).toBe(2)
    play(3, 2, 5)
    vi.advanceTimersByTime(400)
    play(4, 4, 1)
    vi.advanceTimersByTime(1000)
    expect(replies.map((r) => r.step)).toEqual(
      [0, 1, 2, 2, 2, 3, 4, 4, 5].map((t) => simulate(scenario, t)),
    )
    play(5, 598, 5)
    vi.advanceTimersByTime(1000)
    expect(replies.slice(-2).map((r) => r.step.t)).toEqual([598, 599])
    expect(vi.getTimerCount()).toBe(0)
  } finally {
    vi.useRealTimers()
  }
})
test('120 pasos, reemplazo del instante actual y respuestas obsoletas', () => {
  const history = Array.from({ length: 120 }, (_, t) => simulate(scenario, t))
  const next = appendStep(history, { run: 2, step: simulate(scenario, 120) }, 2)
  expect(next).toHaveLength(120)
  expect(next[0].t).toBe(1)
  expect(appendStep(next, { run: 1, step: simulate(scenario, 121) }, 2)).toBe(next)
  expect(appendStep(next, { run: 2, step: simulate(scenario, 120) }, 2)).toEqual(next)
})
test('las 600 instantáneas son idénticas a 1× y 5×, con una pausa intermedia', () => {
  vi.useFakeTimers()
  try {
    function sequence(speed: 1 | 5) {
      const history: Reply['step'][] = []
      const send = createClock(({ step }) => {
        history[step.t] = step
      })
      send({ run: 1, scenario, t: 0, speed })
      vi.advanceTimersByTime(3000 / speed)
      send({ run: 2, scenario, t: 3, speed: 0 })
      vi.advanceTimersByTime(1000)
      send({ run: 3, scenario, t: 3, speed })
      vi.runAllTimers()
      return history
    }
    const normal = sequence(1)
    expect(normal).toHaveLength(600)
    expect(sequence(5)).toEqual(normal)
  } finally {
    vi.useRealTimers()
  }
})

test('la demo guiada termina exactamente en 30 s', () => {
  vi.useFakeTimers()
  try {
    const ticks: number[] = []
    const start = createClock(({ step }) => ticks.push(step.t))
    start({ scenario, run: 1, t: 0, speed: 5, stopAt: 30 })
    vi.advanceTimersByTime(10000)
    expect(ticks).toEqual(Array.from({ length: 31 }, (_, i) => i))
  } finally {
    vi.useRealTimers()
  }
})
