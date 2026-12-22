import { record } from '../../domain/edit'
import type { Scenario, NetworkEvent } from '../../domain/scenario'
import { simulate, type Snapshot, type LinkResult } from '../../engine/simulate'
import { proposedCapacity } from '../../engine/prevention'
import { compare } from '../../engine/recommendations'
import { Effects } from '../analysis/Comparison'
import { number, percent } from '../status'
import type { Issue } from '../../ml/monitor'

type Props = {
  base: Scenario
  step: Snapshot
  link: LinkResult
  issue: Issue
  name: (id: string) => string
  apply: (event: NetworkEvent) => void
}
export function CapacityTrial({ base, step, link, issue, name, apply }: Props) {
  const capacityMbps = proposedCapacity(link)
  if (capacityMbps === link.capacityMbps)
    return <p>Duplicar superaría el límite. Probá espaciar los envíos en Demandas.</p>
  const event = { kind: 'capacity', id: link.id, capacityMbps, t: step.t } as const
  const copy = simulate(record(base, event), step.t)
  const after = copy.links.find((l) => l.id === link.id)![issue.direction]
  const { changes } = compare(step, copy)
  return (
    <div className="trial">
      <b>Prueba en una copia · {step.t} s</b>
      <p>
        Con {number(capacityMbps)} Mbps, la carga actual bajaría del {percent(issue.load)} al{' '}
        {percent(after.load)}. Eso deja más espacio para nuevos envíos.
      </p>
      <Effects changes={changes} name={name} />
      <button onClick={() => apply(event)}>Aplicar {number(capacityMbps)} Mbps</button>
    </div>
  )
}
