import { ArrowUpRight, BrainCircuit } from 'lucide-react'
import type { Diagnosis } from '../../ml/monitor'
import { WINDOW, HORIZON } from '../../ml/windows'
import type { Snapshot } from '../../engine/simulate'
import { percent } from '../status'

type Props = {
  step: Snapshot
  diagnosis: Diagnosis
  name: (id: string) => string
  model: boolean
  rerouted: boolean
}
export function LiveForecast({ step, diagnosis, name, model, rerouted }: Props) {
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
            <p className="probability">
              <strong>{percent(highest.score)}</strong> de probabilidad de saturación en{' '}
              {name(reverse ? link.b : link.a)} → {name(reverse ? link.a : link.b)}.{' '}
              {highest.alert ? 'Alerta activa.' : 'Por debajo del umbral de alerta.'}
            </p>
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
