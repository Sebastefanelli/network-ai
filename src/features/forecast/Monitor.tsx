import { proposedCapacity, MAX_CAPACITY } from '../../engine/prevention'
import { trialResult, type Trial } from '../../ml/trial'
import type { Forecast } from '../../ml/forecast'
import { LiveForecast } from './LiveForecast'
import { Radar } from 'lucide-react'
import type { Diagnosis, Issue } from '../../ml/monitor'
import type { Snapshot, LinkResult } from '../../engine/simulate'
import { HORIZON } from '../../ml/windows'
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
              ? 'Probá otra ruta, ampliá el enlace o reducí el tráfico.'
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
            Se piden {number(demand)} de {number(capacity)} Mbps.{' '}
            {capacity >= MAX_CAPACITY ? (
              'Probá otra ruta o espaciá los envíos desde Demandas.'
            ) : (
              <>
                Probá ampliar a <strong>{number(proposedCapacity(link))} Mbps</strong>
                {kind === 'risk' ? ' o buscar un desvío.' : '.'}
              </>
            )}
          </>
        )}
      </p>
    </div>
  )
}

type Props = {
  children?: React.ReactNode
  failure?: React.ReactNode
  threshold?: number
  diagnosis: Diagnosis
  step: Snapshot
  name: Name
  model: boolean
  rerouted: boolean
  playing: boolean
  inspect: (id: string, direction?: Issue['direction']) => void
  trial?: Trial
  forecast: Forecast
}
export function Monitor({
  children,
  failure,
  threshold,
  diagnosis,
  rerouted,
  step,
  name,
  model,
  playing,
  inspect,
  trial,
  forecast,
}: Props) {
  const { issues } = diagnosis

  const tested = trialResult(trial, step, forecast)
  const noDemand = !step.flows.length
  const disconnected = step.totals.disconnected > 0
  return (
    <section id="monitor" tabIndex={-1} className="card monitor" aria-label="Diagnóstico en vivo">
      {noDemand && <span id="resumen" tabIndex={-1} />}
      <h2>
        <Radar />
        Diagnóstico en vivo
        <small>{step.t} s</small>
      </h2>
      <div className="readings" aria-live={playing ? 'off' : 'polite'}>
        {failure ??
          (disconnected && (
            <p>
              Hay equipos sin ruta. Revisá los cables y equipos apagados, o conectá los dos
              extremos.
            </p>
          ))}
        {issues.map((issue) => {
          const link = step.links.find((l) => l.id === issue.id)!
          return (
            <div key={JSON.stringify([issue.id, issue.direction])}>
              <Finding issue={issue} name={name} link={link} />
              {issue.kind === 'risk' ? (
                <button
                  className="try-prevention"
                  aria-haspopup="dialog"
                  onClick={() => inspect(issue.id, issue.direction)}
                >
                  Probar solución{' '}
                  <span className="sr-only">
                    enlace {issue.id} · {issue.direction === 'forward' ? 'ida' : 'vuelta'}
                  </span>
                </button>
              ) : (
                <button className="detail" onClick={() => inspect(issue.id)}>
                  Revisar enlace {issue.id} · {badges[issue.kind]}
                </button>
              )}
            </div>
          )
        })}
        {!issues.length && !disconnected && (
          <p>
            {noDemand
              ? 'Los cables solos no generan tráfico. Creá una demanda entre dos equipos para probar la red.'
              : !step.totals.demand
                ? 'Todavía no se pide tráfico. Avanzá hasta el primer envío programado.'
                : 'El tráfico llega a destino sin saturar los enlaces.'}
          </p>
        )}
      </div>
      {children}
      <LiveForecast
        threshold={threshold}
        diagnosis={diagnosis}
        name={name}
        step={step}
        model={model}
        rerouted={rerouted}
      />
      {trial && (
        <div className="trial-note" aria-live="polite">
          {step.t < trial.stop ? (
            (playing ? 'Prueba en curso' : 'Prueba en pausa') +
            ' · ' +
            step.t +
            ' de ' +
            trial.stop +
            ' s'
          ) : tested ? (
            <>
              <b>
                {name(tested.direction === 'forward' ? tested.link.a : tested.link.b)} →{' '}
                {name(tested.direction === 'forward' ? tested.link.b : tested.link.a)}
              </b>
              {tested.lead && <strong>Alerta con {tested.lead} s de anticipación</strong>}
              <p>
                En {trial.start} s{' '}
                {(tested.prediction.boosted ?? tested.prediction.reference)
                  ? 'hubo alerta'
                  : 'no hubo alerta'}
                . {tested.prediction.observed ? 'Se saturó' : 'No se saturó'} en los siguientes 10
                s. El pronóstico{' '}
                {(tested.prediction.boosted ?? tested.prediction.reference) ===
                tested.prediction.observed
                  ? 'acertó'
                  : 'falló'}
                .
              </p>
            </>
          ) : trial.tracked ? (
            'El estado o la ruta cambió. No se puede evaluar ese pronóstico.'
          ) : !diagnosis.monitored ? (
            'Sin tráfico activo. Revisá las demandas o las rutas.'
          ) : !diagnosis.ready ? (
            'La ruta o la capacidad cambió. Repetí la prueba para reunir más datos.'
          ) : (
            'Pronóstico listo. Pulsá Comprobar en 10 s para ver si se cumple.'
          )}
        </div>
      )}
    </section>
  )
}
