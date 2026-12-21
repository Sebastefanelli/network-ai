import type { Scenario } from '../domain/scenario'
import type { Snapshot } from '../engine/simulate'
import { recommendations } from '../engine/recommendations'
import { alternatives, failures } from '../engine/resilience'

export type View = 'improvements' | 'paths' | 'failures'
export type Request = {
  run: number
  view: View
  flowId: string
  scenario: Scenario
  step: Snapshot
}
function analyze({ scenario, step, view, flowId, run }: Request) {
  switch (view) {
    case 'improvements':
      return { run, view, result: recommendations(scenario, step) } as const
    case 'paths':
      return { run, view, result: alternatives(scenario, step, flowId) } as const
    case 'failures':
      return { run, view, result: failures(scenario, step) } as const
  }
}
export type Report = ReturnType<typeof analyze>
self.onmessage = ({ data }: MessageEvent<Request>) => self.postMessage(analyze(data))
