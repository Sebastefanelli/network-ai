import type { Scenario } from '../domain/scenario'
import { simulate, type Snapshot } from '../engine/simulate'

export type Speed = 0 | 1 | 5
export type Command = { run: number; scenario: Scenario; t: number; speed: Speed; stopAt?: number }
export type Reply = { run: number; step: Snapshot; stopped?: boolean }

export function createClock(emit: (reply: Reply) => void) {
  let timer: ReturnType<typeof setTimeout>
  return ({ run, scenario, t, speed, stopAt = 599 }: Command) => {
    clearTimeout(timer)
    function tick() {
      emit({ run, step: simulate(scenario, t), stopped: t >= stopAt })
      if (speed && t < stopAt && t < 599) {
        t++
        timer = setTimeout(tick, 1000 / speed)
      }
    }
    tick()
  }
}
export function appendStep(history: Snapshot[], reply: Reply, run: number) {
  if (reply.run !== run) return history
  return [...history.filter((s) => s.t < reply.step.t).slice(-119), reply.step]
}
