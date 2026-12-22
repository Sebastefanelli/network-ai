import { DiversionPreview } from './DiversionPreview'
import type { PreventionComparison } from '../../engine/diversion'
import { HORIZON } from '../../ml/windows'
import { useEffect, useState } from 'react'
import { CircleCheck, FlaskConical, TriangleAlert } from 'lucide-react'
import type { Scenario, NetworkEvent } from '../../domain/scenario'
import { MAX_CAPACITY, proposedCapacity, type Prevention } from '../../engine/prevention'
import type { LinkResult } from '../../engine/simulate'
import type { Issue } from '../../ml/monitor'
import { number, percent } from '../status'
import './prevention.css'

type Props = {
  base: Scenario
  t: number
  link: LinkResult
  direction: Issue['direction']
  apply: (event: NetworkEvent) => void
}

function Peak({ label, load, scale }: { label: string; load: number | null; scale: number }) {
  return (
    <div className="peak-load">
      <span>{label}</span>
      <div aria-hidden="true">
        <i style={{ width: ((load ?? 0) * 100) / scale + '%' }} data-full={(load ?? 0) >= 1} />
        <b style={{ left: 100 / scale + '%' }} />
      </div>
      <strong>{percent(load)}</strong>
    </div>
  )
}

function Result({ result, apply }: { result: Prevention; apply?: Props['apply'] }) {
  const { before, after, event, outcome, peakDemand, override, opposite, remaining, down, rows } =
    result
  const scale = Math.max(1.05, before.peak ?? 0, after.peak ?? 0)
  const success = outcome === 'prevented'
  const gain = Math.max(...rows.map((row) => row.gain))
  const title = {
    prevented: 'Se evitaría la saturación en este sentido',
    unneeded: 'No hace falta ampliar por ahora',
    insufficient: 'La ampliación no alcanza',
    interrupted: 'El enlace se interrumpe durante la prueba',
  }[outcome]
  return (
    <>
      <div className="prevention-verdict" role="status" data-success={success}>
        <strong>
          {success ? <CircleCheck size={18} /> : <TriangleAlert size={18} />}
          {title}
        </strong>
        {down > 0 ? (
          <p>
            El cable estaría fuera de servicio durante {down} s. Revisá los cortes y los equipos
            apagados.
          </p>
        ) : before.first === undefined ? (
          <p>
            El tráfico programado no llega al límite. Conservá la capacidad actual y seguí
            observando.
          </p>
        ) : (
          <p>
            Sin cambios, llegaría al límite a los {before.first} s. Con {number(event.capacityMbps)}{' '}
            Mbps,{' '}
            {after.first !== undefined
              ? 'se saturaría a los ' + after.first + ' s.'
              : 'pasaría de ' + before.seconds + ' s de saturación a 0 s.'}
          </p>
        )}
      </div>
      <div className="peak-comparison">
        <b>Carga máxima</b>
        <Peak label="Sin cambios" load={before.peak} scale={scale} />
        <Peak label="Con mejora" load={after.peak} scale={scale} />
        <small>Pico de demanda · {number(peakDemand)} Mbps</small>
      </div>
      {gain > 1e-6 && (
        <p>
          La red entregaría hasta <strong>{number(gain)} Mbps más</strong>.
        </p>
      )}
      {override !== undefined && (
        <p>Otro cambio programado reemplaza esta capacidad a los {override} s.</p>
      )}
      {opposite && (
        <p>El sentido contrario alcanza el límite incluso con la ampliación. Revisá su demanda.</p>
      )}
      {remaining > 1e-6 && (
        <p>En la red aún quedarían hasta {number(remaining)} Mbps sin atender.</p>
      )}
      {outcome === 'insufficient' && (
        <p>
          {peakDemand >= MAX_CAPACITY || override !== undefined
            ? 'Espaciá los envíos en Demandas o revisá los eventos.'
            : 'Probá una capacidad superior a ' +
              number(peakDemand) +
              ' Mbps o espaciá los envíos.'}
        </p>
      )}
      <details>
        <summary>Ver cada segundo</summary>
        <table aria-label="Carga por segundo">
          <thead>
            <tr>
              <th>Tiempo</th>
              <th>Sin cambios</th>
              <th>Con mejora</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.t}>
                <td>{r.t} s</td>
                {[r.before, r.after].map((v, i) => (
                  <td key={i} data-full={(v ?? 0) >= 1}>
                    {v === null ? 'Caído' : percent(v)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </details>
      {success && (
        <button className="action" disabled={!apply} onClick={() => apply?.(event)}>
          Aplicar {number(event.capacityMbps)} Mbps
        </button>
      )}
    </>
  )
}

function Simulation({
  base,
  t,
  link,
  direction,
  apply,
  capacity,
  pending,
}: Props & { capacity: number; pending: boolean }) {
  const [result, setResult] = useState<PreventionComparison | null>()
  const id = link.id
  useEffect(() => {
    const worker = new Worker(new URL('../../worker/prevention.ts', import.meta.url), {
      type: 'module',
    })
    worker.onmessage = ({ data }: MessageEvent<PreventionComparison>) => {
      setResult(data)
      worker.terminate()
    }
    worker.onerror = () => {
      setResult(null)
      worker.terminate()
    }
    worker.postMessage([base, t, id, direction, capacity])
    return () => worker.terminate()
  }, [base, t, id, direction, capacity])
  if (!result)
    return (
      <p role="status">
        {result === null ? 'No se pudo comprobar la mejora.' : 'Comparando las dos redes…'}
      </p>
    )
  const expansion = result.capacity && (
    <Result result={result.capacity} apply={pending ? undefined : apply} />
  )
  return result.route ? (
    <DiversionPreview
      base={base}
      route={result.route}
      capacity={result.capacity}
      apply={pending ? undefined : apply}
    >
      {expansion}
    </DiversionPreview>
  ) : (
    <>
      <p className="no-detour">
        No hay otra ruta disponible para este tráfico
        {base.advanced ? ' con la configuración IPv4 actual' : ''}.
      </p>
      {expansion}
    </>
  )
}

export function PreventionPanel(props: Props) {
  const { t, link, direction } = props
  const [capacity, setCapacity] = useState(() => proposedCapacity(link))
  const [input, setInput] = useState(String(capacity))
  const valid = Number(input) > link.capacityMbps && Number(input) <= MAX_CAPACITY
  const canExpand = link.capacityMbps < MAX_CAPACITY
  return (
    <div className="prevention">
      <div className="test-heading">
        <FlaskConical size={18} />
        Prueba en una copia · {t + 1}–{t + HORIZON} s
      </div>
      <p>
        {canExpand ? (
          <>
            Con {number(capacity)} Mbps la carga actual bajaría al{' '}
            {percent(link[direction].demand / capacity)}.{' '}
          </>
        ) : (
          <>Capacidad máxima. Si no hay desvío, espaciá los envíos en Demandas. </>
        )}
        Simulación con el tráfico programado. Tu red sigue igual hasta aplicar.
      </p>
      <Simulation
        key={capacity}
        {...props}
        capacity={capacity}
        pending={Number(input) !== capacity}
      />
      {canExpand && (
        <details>
          <summary>Probar otra capacidad</summary>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              if (valid) setCapacity(Number(input))
            }}
          >
            <label>
              Capacidad (Mbps)
              <input
                type="number"
                min={link.capacityMbps}
                max={MAX_CAPACITY}
                step="any"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                required
              />
            </label>
            <button type="submit" className="reset" disabled={!valid || Number(input) === capacity}>
              Probar
            </button>
          </form>
          {!valid && (
            <p>
              Ingresá más de {number(link.capacityMbps)} y hasta {number(MAX_CAPACITY)} Mbps.
            </p>
          )}
        </details>
      )}
    </div>
  )
}
