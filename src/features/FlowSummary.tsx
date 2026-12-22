import { Activity, ArrowRight, CheckCircle2, TriangleAlert, Route } from 'lucide-react'
import type { Snapshot } from '../engine/simulate'
import { number } from './status'

export function FlowSummary({
  snapshot,
  playing,
  name,
  inspect,
}: {
  playing: boolean
  snapshot: Snapshot
  name: (id: string) => string
  inspect: (id: string) => void
}) {
  const {
    flows: [flow],
    totals,
    links,
  } = snapshot
  const limit = links.find((l) => Math.max(l.forward.load ?? 0, l.reverse.load ?? 0) > 1)
  const offline = snapshot.flows.some((f) => f.delayMs === null)
  const warning = offline || limit
  const Badge = warning ? TriangleAlert : CheckCircle2
  if (!flow)
    return (
      <aside id="resumen" tabIndex={-1} className="card summary">
        <h2>Sin demandas</h2>
        <p>Conectá dos equipos y agregá una demanda en Mbps para ver la ruta y el retardo en ms.</p>
      </aside>
    )
  const multiple = snapshot.flows.length > 1
  return (
    <aside
      id="resumen"
      tabIndex={-1}
      className="card summary"
      aria-live={playing ? 'off' : 'polite'}
    >
      <h2>
        <Activity />
        {multiple ? 'Resumen de la red' : 'Resumen del flujo'}
      </h2>
      <div className="numbers">
        <div>Caudal entregado</div>
        <div className="big">
          <strong>{number(totals.delivered)}</strong> / {number(totals.demand)} Mbps
        </div>
        <div className="bar">
          <div style={{ width: (totals.demand ? 100 - totals.unmetPercent : 0) + '%' }} />
        </div>
        <dl>
          <dt>Sin atender</dt>
          <dd className={warning ? 'loss' : ''}>{number(totals.unmet)} Mbps</dd>
          {multiple ? (
            <>
              <dt>Por desconexión</dt>
              <dd>{number(totals.disconnected)} Mbps</dd>
              <dt>Por capacidad</dt>
              <dd>{number(totals.capacityLoss)} Mbps</dd>
            </>
          ) : (
            <>
              <dt>Retardo de ida</dt>
              <dd>{offline ? 'No disponible' : number(flow.delayMs!) + ' ms'}</dd>
            </>
          )}
        </dl>
      </div>
      <div className="route">
        <h3>
          <Route />
          {multiple ? 'Flujos con ruta' : 'Ruta activa'}
        </h3>
        <div>
          {multiple
            ? snapshot.flows.filter((f) => f.path.length).length + ' de ' + snapshot.flows.length
            : offline
              ? 'Sin ruta'
              : flow.path.map((id, i) => (
                  <span key={id}>
                    {i > 0 && <ArrowRight size={14} />}
                    {name(id)}
                  </span>
                ))}
        </div>
      </div>
      <div className={'notice ' + (offline ? 'red' : limit ? 'orange' : 'green')}>
        <Badge size={19} />
        <div>
          <b>
            {offline
              ? 'Hay flujos sin ruta'
              : limit
                ? 'Capacidad insuficiente'
                : 'Demanda cubierta'}
          </b>
          <p>
            {offline
              ? snapshot.flows.some((f) => f.problem)
                ? 'Revisá el diagnóstico IPv4 de la demanda.'
                : 'Revisá los equipos y enlaces de la ruta.'
              : limit
                ? 'El enlace ' +
                  limit.id +
                  ' admite ' +
                  limit.capacityMbps +
                  ' Mbps. Quedan ' +
                  number(totals.unmet) +
                  ' Mbps sin atender.'
                : 'La red cubre toda la demanda actual.'}
          </p>
          {limit && (
            <button onClick={() => inspect(limit.id)}>
              Ver cuello de botella <ArrowRight size={15} />
            </button>
          )}
        </div>
      </div>
    </aside>
  )
}
