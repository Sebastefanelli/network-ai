import { deviceState, record } from '../domain/edit'
import type { Scenario } from '../domain/scenario'
import { compare } from './recommendations'
import { simulate, type Snapshot } from './simulate'

type Alternative = ReturnType<typeof compare> & {
  excluded: string[]
  flow: Snapshot['flows'][number]
}
export function alternatives(base: Scenario, step: Snapshot, flowId: string) {
  const index = step.flows.findIndex((f) => f.id === flowId)
  const path = step.flows[index]?.path ?? []
  const paths = new Map<string, Alternative>()
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1],
      b = path[i]
    const link = step.links.find((l) => (l.a === a && l.b === b) || (l.a === b && l.b === a))!
    const copy = record(base, { kind: 'linkState', id: link.id, t: step.t, up: false })
    const after = simulate(copy, step.t)
    const flow = after.flows[index]
    if (!flow.path.length) continue
    const key = JSON.stringify(flow.path)
    const previous = paths.get(key)
    if (previous) previous.excluded.push(link.id)
    else paths.set(key, { ...compare(step, after), flow, excluded: [link.id] })
  }
  return [...paths.values()]
}

type Component = { kind: 'linkState' | 'nodeState'; id: string }
export function failures(base: Scenario, step: Snapshot) {
  const components: Component[] = []
  for (const link of step.links) if (link.up) components.push({ kind: 'linkState', id: link.id })
  for (const node of deviceState(base, step.t))
    if (node.up) components.push({ kind: 'nodeState', id: node.id })
  return components
    .map((component) => {
      const copy = record(base, { ...component, t: step.t, up: false })
      const after = simulate(copy, step.t)
      const isolated: { id: string; demand: number }[] = []
      const reduced: string[] = []
      let lost = 0
      for (const [i, before] of step.flows.entries()) {
        if (!before.path.length) continue
        const next = after.flows[i]
        if (!next.path.length) isolated.push({ id: before.id, demand: before.demand })
        else if (next.delivered < before.delivered) {
          reduced.push(before.id)
          lost += before.delivered - next.delivered
        }
      }
      const demand = isolated.reduce((sum, f) => sum + f.demand, 0)
      return { ...component, isolated, demand, reduced, lost }
    })
    .sort((a, b) => b.demand - a.demand || b.isolated.length - a.isolated.length || b.lost - a.lost)
}
