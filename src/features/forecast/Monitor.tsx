import { Radar, Play, Pause } from 'lucide-react'
import type { Diagnosis, Issue } from '../../ml/monitor'
import type { Snapshot, LinkResult } from '../../engine/simulate'
import { HORIZON, WINDOW } from '../../ml/windows'
import { number, percent } from '../status'
import './monitor.css'

type Name = (id: string) => string
export const badges = {
  risk: 'Riesgo IA',
  reference: 'Umbral',
  overload: 'Al límite',
  down: 'Caído',
}
export function Finding({ issue, link, name }: { issue: Issue; link: LinkResult; name: Name }) {
  const { direction, kind, score } = issue
  const from = direction === 'forward' ? link.a : link.b
  const to = direction === 'forward' ? link.b : link.a
  const demand = link[direction].demand
  const capacity = link.capacityMbps
  return (
    <div className={'finding ' + kind}>
      <b>
        {name(from)} {kind === 'down' ? '↔' : '→'} {name(to)}
      </b>
      <p>
        {kind === 'down' ? (
          'Sin servicio. Revisá si los equipos están encendidos y si el cable está cortado.'
        ) : kind === 'overload' ? (
          <>
            Ahora se piden {number(demand)} Mbps y caben {number(capacity)}.{' '}
            {demand > capacity
              ? 'Reducí el tráfico o probá ampliar el enlace.'
              : 'No queda margen para más tráfico.'}
          </>
        ) : (
          <>
            {kind === 'risk' ? (
              <>
                La IA estima un {percent(score)} de probabilidad de saturación en los próximos{' '}
                {HORIZON} s.
              </>
            ) : (
              'La regla del 80 % avisa que queda poco margen.'
            )}{' '}
            Se piden {number(demand)} de {number(capacity)} Mbps. Probá ampliar el enlace antes de
            que se llene.
          </>
        )}
      </p>
    </div>
  )
}

type Props = {
  diagnosis: Diagnosis
  step: Snapshot
  name: Name
  model: boolean
  playing: boolean
  inspect: (id: string) => void
  compare: () => void
  edit: () => void
  run: (t: number) => void
  pause: () => void
}
export function Monitor({
  diagnosis,
  step,
  name,
  model,
  playing,
  inspect,
  compare,
  edit,
  run,
  pause,
}: Props) {
  const { issues, ready, monitored } = diagnosis
  const stop = Math.min(599, step.t < WINDOW ? WINDOW : step.t + HORIZON)
  const noDemand = !step.flows.length
  const disconnected = step.totals.disconnected > 0
  return (
    <section id="monitor" tabIndex={-1} className="card monitor" aria-label="Diagnóstico en vivo">
      <h2>
        <Radar />
        {model ? 'IA en tu red' : 'Monitor de red'}
        <small>{step.t} s</small>
      </h2>
      <div className="readings" aria-live={playing ? 'off' : 'polite'}>
        {disconnected && (
          <p>
            Hay equipos sin ruta. Revisá los cables y equipos apagados, o conectá los dos extremos.
          </p>
        )}
        {issues.map((issue) => (
          <div key={JSON.stringify([issue.id, issue.direction])}>
            <Finding issue={issue} name={name} link={step.links.find((l) => l.id === issue.id)!} />
            <button className="detail" onClick={() => inspect(issue.id)}>
              Revisar enlace {issue.id} · {badges[issue.kind]}
            </button>
          </div>
        ))}
        {!issues.length && !disconnected && (
          <p>
            {noDemand
              ? 'Los cables solos no generan tráfico. Creá una demanda entre dos equipos para probar la red.'
              : !step.totals.demand
                ? 'Todavía no se pide tráfico. Avanzá hasta el primer envío programado.'
                : step.t > 599 - HORIZON
                  ? 'No quedan diez segundos completos para comprobar el pronóstico.'
                  : !ready
                    ? 'Simulá tráfico para buscar saturación en todos los enlaces. La primera predicción necesita 20 muestras seguidas por sentido.'
                    : 'Sin alertas actuales. El pronóstico cubre los próximos 10 s.'}
          </p>
        )}
        {monitored > 0 && (
          <p className="coverage">
            {ready} de {monitored} sentidos con tráfico evaluados ·{' '}
            {model ? 'Modelo de IA' : 'Regla del 80 %'}
          </p>
        )}
      </div>
      <div className="monitor-actions">
        {playing ? (
          <button className="action" onClick={pause}>
            <Pause />
            Pausar simulación
          </button>
        ) : noDemand ? (
          <button className="action" onClick={edit}>
            Crear demanda de tráfico
          </button>
        ) : (
          step.t < 599 && (
            <button className="action" onClick={() => run(stop)}>
              <Play />
              {step.t === 0 ? 'Simular mi red · 20 s' : 'Simular ' + (stop - step.t) + ' s más'}
            </button>
          )
        )}
        {step.totals.unmet > 0 && (
          <button className="reset" onClick={compare}>
            Ver soluciones
          </button>
        )}
      </div>
    </section>
  )
}
