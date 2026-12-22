import { Schedule } from './Schedule'
import type { Scenario } from '../../domain/scenario'
import { useState } from 'react'
import { Radar } from 'lucide-react'
import type { Snapshot } from '../../engine/simulate'
import type { Forecast, Method } from '../../ml/forecast'
import type { Model } from '../../ml/model'
import { HORIZON, WINDOW } from '../../ml/windows'
import { number, percent } from '../status'
import { Log } from './Log'
import { Report } from './Report'
import './forecast.css'

type Props = {
  base: Scenario
  paused: boolean
  priority?: string
  step: Snapshot
  forecast: Forecast
  model: Model | null | undefined
  name: (id: string) => string
}
export function ForecastPanel({ base, paused, priority, step, forecast, model, name }: Props) {
  const [selection, setSelection] = useState<string>()
  const [choice, setChoice] = useState<Method>()
  const directions = step.links.flatMap((link) =>
    (['forward', 'reverse'] as const).map((direction) => {
      const [a, b] = direction === 'forward' ? [link.a, link.b] : [link.b, link.a]
      const key = JSON.stringify([link.id, direction])
      return {
        key,
        direction,
        title: link.id + ' · ' + name(a) + ' → ' + name(b),
        link,
        metrics: link[direction],
      }
    }),
  )
  const selected =
    directions.find((d) => d.key === selection) ??
    directions.find((d) => d.key === priority) ??
    directions.find((d) => d.metrics.demand > 0) ??
    directions.find((d) => d.link.up) ??
    directions[0]
  if (!selected) return null
  const { link, key, metrics } = selected
  const { points, records } = forecast.get(key)!
  const current = records.at(-1)
  const result = records.find((r) => r.t + HORIZON === step.t)
  const ready = points.length === WINDOW && current?.t === step.t
  const method = model ? (choice ?? model.preferred) : 'reference'
  const risk = ready ? current[method] : null
  const other = method === 'boosted' ? 'reference' : 'boosted'
  const title = !link.up
    ? 'Fuera de servicio'
    : !ready
      ? 'Reuniendo historial'
      : risk === null
        ? 'Sin estimación'
        : risk
          ? 'Alerta de saturación'
          : 'Sin alerta'
  return (
    <section
      id="pronostico"
      tabIndex={-1}
      className="card forecast"
      aria-label="Pronóstico de saturación"
    >
      <div className="forecast-head">
        <h2>
          <Radar />
          {model && method === 'boosted' ? 'IA · ' : ''}Pronóstico de saturación
        </h2>
        <select
          aria-label="Dirección del pronóstico"
          value={key}
          onChange={(e) => setSelection(e.target.value)}
        >
          {directions.map((d) => (
            <option key={d.key} value={d.key}>
              {d.title}
            </option>
          ))}
        </select>
      </div>
      <p className="explanation">
        {method === 'boosted'
          ? 'La IA usa árboles de decisión entrenados con tráfico sintético. Analiza 20 s de carga para estimar si este enlace llegará al 100 % en los próximos 10 s.'
          : 'La regla de referencia avisa si la carga actual llega al 80 %.'}
        {result && result.observed != null && result[method] !== null && (
          <strong>
            A los {result.t} s {result[method] ? 'hubo alerta' : 'no hubo alerta'}
            {method === 'boosted' && result.score !== null
              ? ' (' + percent(result.score) + ' de probabilidad)'
              : ''}
            . {result.observed ? 'El enlace se saturó' : 'El enlace no se saturó'} entre los{' '}
            {result.t + 1} y {step.t} s.{' '}
            {result[method] === result.observed ? 'El pronóstico acertó.' : 'El pronóstico falló.'}
          </strong>
        )}
      </p>
      <div className="forecast-body">
        <div>
          <p>Observación · {step.t} s</p>
          <h3>{link.up ? percent(metrics.load) + ' de carga' : 'Enlace inactivo'}</h3>
          <p>
            {number(metrics.demand)} de {number(link.capacityMbps)} Mbps · {number(link.delayMs)} ms
          </p>
        </div>
        <div className={'outlook ' + (risk ? 'risk' : '')}>
          <p>
            Próximos {HORIZON} s · {step.t + 1}–{step.t + HORIZON} s
          </p>
          {step.t + HORIZON > 599 && <p>Sin horizonte completo antes del fin de la corrida.</p>}
          <h3>
            {title}
            {ready &&
              method === 'boosted' &&
              current.score !== null &&
              ' · ' + percent(current.score)}
          </h3>
          {!ready ? (
            <>
              <progress value={points.length} max={WINDOW} aria-label="Historial reunido" />
              <span>
                {points.length}/{WINDOW} s
              </span>
            </>
          ) : (
            <p>
              {method === 'reference'
                ? 'Alerta desde 80 % de carga actual.'
                : 'Probabilidad de alcanzar el 100 % de carga.'}
            </p>
          )}
        </div>
        <div>
          {model ? (
            <select
              aria-label="Método de pronóstico"
              value={method}
              onChange={(e) => setChoice(e.target.value as Method)}
            >
              <option value="boosted">Árboles calibrados</option>
              <option value="reference">Referencia por umbral</option>
            </select>
          ) : (
            <h3>{model === null ? 'Referencia por umbral' : 'Cargando modelo…'}</h3>
          )}
          <p>
            {model === null ? 'Modelo ausente o incompatible. ' : ''}
            {method === 'boosted' && model
              ? 'Alerta desde ' + percent(model.threshold) + ' de probabilidad.'
              : 'Regla del 80 %.'}{' '}
            Datos sintéticos.
          </p>
          {ready && model && current[other] !== null && (
            <p className="alternative">
              {other === 'boosted' ? 'Árboles' : 'Regla del 80 %'} ·{' '}
              {current[other] ? 'Alerta' : 'Sin alerta'}
            </p>
          )}
        </div>
      </div>
      {paused && step.t < 599 && (
        <Schedule
          key={key + step.t}
          base={base}
          t={step.t}
          id={link.id}
          direction={selected.direction}
        />
      )}
      <Log key={key} records={records} method={method} />
      <Report />
    </section>
  )
}
