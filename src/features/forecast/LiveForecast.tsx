import { ArrowUpRight, BrainCircuit } from 'lucide-react'
import type { Diagnosis } from '../../ml/monitor'
import { WINDOW, HORIZON } from '../../ml/windows'
import type { Snapshot } from '../../engine/simulate'
import { number, percent } from '../status'

type Props = {
  threshold?: number
  step: Snapshot
  diagnosis: Diagnosis
  name: (id: string) => string
  model: boolean
  rerouted: boolean
}
export function LiveForecast({ threshold, step, diagnosis, name, model, rerouted }: Props) {
  const { highest, monitored, samples, ready } = diagnosis
  const link = step.links.find((l) => l.id === highest?.id)
  const reverse = highest?.direction === 'reverse'
  return (
    <div className="live-forecast">
      <b>
        <BrainCircuit size={17} />
        {model ? 'Pronóstico IA' : 'Referencia por umbral'} · próximos {HORIZON} s
      </b>
      {!monitored ? (
        <p>Sin tráfico conectado para evaluar.</p>
      ) : step.t + HORIZON > 599 ? (
        <p>Faltan segundos para evaluar otro pronóstico.</p>
      ) : (
        <>
          {samples < WINDOW && (
            <div className="learning">
              <p>
                {rerouted ? 'Reuniendo datos tras el cambio de ruta' : 'Reuniendo datos de tráfico'}{' '}
                · {samples}/{WINDOW}
              </p>
              <progress aria-label="Muestras de tráfico" value={samples} max={WINDOW} />
            </div>
          )}
          {model && highest && link && (
            <>
              <p className="probability">
                <strong>{percent(highest.score)}</strong>{' '}
                {(link[highest.direction].load ?? 0) >= 1
                  ? 'de riesgo de que siga o vuelva a saturarse'
                  : 'de riesgo de saturación en'}{' '}
                {name(reverse ? link.b : link.a)} → {name(reverse ? link.a : link.b)}.{' '}
                {highest.alert ? 'Alerta activa.' : 'Por debajo del umbral de alerta.'}
              </p>
              <small>
                Ahora · {number(link[highest.direction].demand)} de {number(link.capacityMbps)} Mbps
                solicitados ({percent(link[highest.direction].load)} de carga).
              </small>
              <details>
                <summary>¿Por qué cambia el riesgo?</summary>
                <p>
                  Cada segundo se actualizan los últimos {WINDOW} s. Aunque la carga siga igual,
                  pueden cambiar el promedio y la tendencia. También se evalúa si el tráfico crece
                  de forma sostenida o se mantiene estable. El modelo estima si se alcanzará el
                  límite al menos una vez en los próximos {HORIZON} s. No conoce los envíos futuros.
                </p>
                <p>
                  Alerta desde {percent(threshold ?? null)}. Es una estimación con datos sintéticos
                  y puede fallar ante cambios sin señales previas. En pausa podés comparar con la
                  simulación del tráfico programado.
                </p>
              </details>
            </>
          )}
          {!model && <p>Modelo no disponible. La regla avisa con un 80 % de carga.</p>}
          {ready > 0 && (
            <small>
              {ready} de {monitored} sentidos con tráfico evaluados
            </small>
          )}
        </>
      )}
      <a href="#pronostico">
        Ver pronóstico de mi red <ArrowUpRight size={15} />
      </a>
    </div>
  )
}
