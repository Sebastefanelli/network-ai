import { useState, useMemo } from 'react'
import type { Scenario } from '../../domain/scenario'
import type { Snapshot } from '../../engine/simulate'
import { trafficRepair } from '../../engine/ipAdvice'
import { number } from '../status'

type Props = {
  base: Scenario
  step: Snapshot
  name: (id: string) => string
  open: (id: string) => void
  apply: (next: Scenario) => void
}

export function TrafficIssue({ base, step, name, open, apply }: Props) {
  const [selected, select] = useState('')
  const failures = step.flows.filter((f) => f.problem && f.demand)
  const flow = failures.find((f) => f.id === selected) ?? failures[0]
  const repair = useMemo(() => flow && trafficRepair(base, step, flow.id), [base, step, flow])
  if (!flow?.problem) return null
  const { problem, partial } = flow
  const device = base.nodes.find((n) => n.id === problem.node)!
  const demand = base.flows.find((f) => f.id === flow.id)!
  const stop = partial?.at(-1) ?? demand.from
  return (
    <div className="finding down ip-failure">
      {failures.length > 1 && (
        <label>
          Demandas bloqueadas ({failures.length})
          <select value={flow.id} onChange={(e) => select(e.target.value)}>
            {failures.map((f) => (
              <option key={f.id} value={f.id}>
                {f.id} · {number(f.demand)} Mbps
              </option>
            ))}
          </select>
        </label>
      )}
      <b>Tráfico detenido en {name(stop)}</b>
      <p>
        {name(demand.from)} → {name(demand.to)} · Llegan 0 de {number(flow.demand)} Mbps
      </p>
      <p>
        <strong>{device.name}</strong> · {problem.reason} {repair?.message ?? problem.fix}
      </p>
      {repair && (
        <>
          <p>Probado en una copia · Llegarían {number(repair.delivery)} Mbps.</p>
          {repair.affected.map(({ before, after }) => (
            <p key={before.id}>
              También cambia {before.id} · {number(before.delivered)} → {number(after.delivered)}{' '}
              Mbps · {after.path.map(name).join(' → ') || 'Sin ruta'}{' '}
              {after.delayMs !== null && ' · ' + number(after.delayMs) + ' ms'}
            </p>
          ))}
          <button className="action" onClick={() => apply(repair.candidate)}>
            Aplicar corrección IPv4
          </button>
        </>
      )}
      {device.kind !== 'switch' && problem.code !== 'down' && (
        <button className="detail" onClick={() => open(device.id)}>
          Revisar IP de {device.name}
        </button>
      )}
    </div>
  )
}
