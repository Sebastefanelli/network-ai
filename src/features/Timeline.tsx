import { useState } from 'react'
import { ChartNoAxesCombined, History } from 'lucide-react'
import type { Snapshot } from '../engine/simulate'
import type { NetworkEvent } from '../domain/scenario'
import { eventText } from '../domain/edit'
import { number } from './status'

export function Timeline({ history, events }: { history: Snapshot[]; events: NetworkEvent[] }) {
  const [time, setTime] = useState<number>()
  const latest = history.at(-1)!
  const selected = history.find((s) => s.t === time) ?? latest
  const peak = Math.max(1, ...history.map((s) => s.totals.demand))
  function points(key: 'demand' | 'delivered') {
    return history
      .map(({ totals }, i) =>
        [(i * 600) / Math.max(1, history.length - 1), 74 - (70 * totals[key]) / peak].join(','),
      )
      .join(' ')
  }
  const x = (history.indexOf(selected) * 600) / Math.max(1, history.length - 1)
  return (
    <section className="card timeline">
      <div>
        <h2>
          <ChartNoAxesCombined />
          Caudal{' '}
          <small>
            {history[0].t}–{latest.t} s
          </small>
        </h2>
        <p>
          <b>{selected.t} s</b> · Demanda {number(selected.totals.demand)} Mbps ·{' '}
          <strong>Entrega {number(selected.totals.delivered)} Mbps</strong> · Sin atender{' '}
          {number(selected.totals.unmet)} Mbps
        </p>
        {history.length === 1 ? (
          <p className="hint">Avanzá un segundo o iniciá la reproducción para ver la evolución.</p>
        ) : (
          <>
            <svg aria-hidden="true" viewBox="-4 0 608 80" preserveAspectRatio="none">
              <polyline
                points={points('demand')}
                stroke="#78879f"
                strokeWidth="5"
                strokeDasharray="6 3"
                fill="none"
              />
              <polyline
                points={points('delivered')}
                stroke="var(--blue)"
                strokeWidth="3"
                fill="none"
              />
              <line x1={x} x2={x} y1="0" y2="80" stroke="#8cacf7" />
              <circle
                cx={x}
                cy={74 - (70 * selected.totals.delivered) / peak}
                r="4"
                fill="var(--blue)"
              />
            </svg>
            <input
              type="range"
              aria-label="Consultar historial en segundos"
              aria-valuetext={
                selected.t +
                ' s, demanda ' +
                number(selected.totals.demand) +
                ' Mbps, entrega ' +
                number(selected.totals.delivered) +
                ' Mbps, sin atender ' +
                number(selected.totals.unmet) +
                ' Mbps'
              }
              min={history[0].t}
              max={latest.t}
              value={selected.t}
              onChange={(e) => setTime(+e.target.value === latest.t ? undefined : +e.target.value)}
            />
            {selected !== latest && (
              <button onClick={() => setTime(undefined)}>Volver al presente</button>
            )}
          </>
        )}
      </div>
      <div>
        <h2>
          <History />
          Eventos <small>{events.length}</small>
        </h2>
        {events.length ? (
          <ol tabIndex={0} aria-label="Eventos de la corrida">
            {events.map((event, i) => (
              <li key={i}>
                {eventText(event)}
                {event.t > latest.t ? ' · programado' : ''}
              </li>
            ))}
          </ol>
        ) : (
          <p>Los cortes, reparaciones y cambios de capacidad aparecerán acá.</p>
        )}
      </div>
    </section>
  )
}
