import { useEffect, useState } from 'react'
import type { Scenario } from '../../domain/scenario'
import type { preview } from '../../engine/preview'
import { number, percent } from '../status'

type Props = { base: Scenario; t: number; id: string; direction: 'forward' | 'reverse' }
type Result = ReturnType<typeof preview>

function Calculation({ base, t, id, direction }: Props) {
  const [response, setResult] = useState<{ base: Scenario; result: Result | null }>()
  const result = response?.base === base ? response.result : undefined
  useEffect(() => {
    const worker = new Worker(new URL('../../worker/preview.ts', import.meta.url), {
      type: 'module',
    })
    worker.onmessage = ({ data }: MessageEvent<Result>) => {
      setResult({ base, result: data })
      worker.terminate()
    }
    worker.onerror = () => {
      setResult({ base, result: null })
      worker.terminate()
    }
    worker.postMessage([base, t, id, direction])
    return () => worker.terminate()
  }, [base, t, id, direction])
  if (!result)
    return (
      <p role="status">{result === null ? 'No se pudo calcular la simulación.' : 'Simulando…'}</p>
    )
  const { end, crossing, peak, down } = result
  return (
    <div role="status">
      <strong>
        {t + 1}–{end} s ·{' '}
        {crossing
          ? 'Saturación a los ' + crossing.t + ' s'
          : peak
            ? 'Sin saturación'
            : 'Fuera de servicio'}
      </strong>
      {crossing && (
        <p>
          Primer segundo al límite · {number(crossing.demand)} de {number(crossing.capacity)} Mbps.
        </p>
      )}
      {peak && (
        <p>
          Carga máxima de {percent(peak.load)} a los {peak.t} s.
        </p>
      )}
      {down > 0 && <p>Enlace fuera de servicio durante {down} s.</p>}
    </div>
  )
}
export function Schedule(props: Props) {
  const [open, setOpen] = useState(false)
  return (
    <details className="schedule" onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary>Simular el tráfico programado · hasta 10 s</summary>
      <p>
        Esta simulación usa las demandas y los eventos futuros del sentido elegido. El resultado es
        exacto si mantenés la configuración. La IA solo conoce el historial.
      </p>
      {open && <Calculation {...props} />}
    </details>
  )
}
