import { useState } from 'react'
import { ArrowRight, Check } from 'lucide-react'
import type { Snapshot } from '../../engine/simulate'
import { weightedDelay, type Option, type recommendations } from '../../engine/recommendations'
import { number } from '../status'

export const delay = (value: number | null) => (value === null ? 'Sin ruta' : number(value) + ' ms')
export const delta = (value: number) => (value > 0 ? '+' : '') + number(value) + ' Mbps'
type Name = (id: string) => string
export function Effects({ changes, name }: { changes: Option['changes']; name: Name }) {
  return (
    <div className="effects">
      {changes.map(({ before, after }) => {
        const slower =
          before.delayMs !== null && after.delayMs !== null && after.delayMs > before.delayMs
        const unchanged =
          before.path.length === after.path.length &&
          before.path.every((id, i) => id === after.path[i])
        const worse = after.delivered < before.delivered || slower || after.delayMs === null
        const route = (f: typeof before) => f.path.map(name).join(' → ') || 'Sin ruta'
        return (
          <div key={before.id} className={worse ? 'harm' : ''}>
            <b>
              {before.id} · {delta(after.delivered - before.delivered)}
            </b>
            {worse && <strong> · Efecto adverso</strong>}
            {unchanged ? (
              <p>
                {route(after)} · {delay(after.delayMs)}
                <br />
                {number(before.delivered)} → {number(after.delivered)} Mbps
              </p>
            ) : (
              <>
                <p>
                  Antes · {route(before)} · {number(before.delivered)} Mbps ·{' '}
                  {delay(before.delayMs)}
                </p>
                <p>
                  Después · {route(after)} · {number(after.delivered)} Mbps · {delay(after.delayMs)}
                </p>
              </>
            )}
          </div>
        )
      })}
    </div>
  )
}
type Props = {
  step: Snapshot
  name: Name
  report: ReturnType<typeof recommendations>
  shortcut: boolean
  apply: (event: Option['event']) => void
}
export function Comparison({ step, name, report: { options, limited }, shortcut, apply }: Props) {
  const preferred = shortcut
    ? options.findIndex((o) => o.event.kind === 'capacity' && o.event.id === 'ac')
    : -1
  const [index, choose] = useState(Math.max(0, preferred))
  const selected = options[index]
  const limitNote = limited.length > 0 && (
    <p>Duplicar {limited.join(', ')} superaría el máximo de 100 000 Mbps por enlace.</p>
  )
  if (!selected)
    return (
      <>
        <p>
          {step.totals.unmet === 0
            ? 'La red cubre toda la demanda. Podés explorar otras rutas o probar fallas.'
            : 'Ninguna reparación de enlace ni ampliación individual válida aumenta la entrega. Revisá los equipos apagados y los límites de capacidad.'}
        </p>
        {limitNote}
      </>
    )
  const tied = options.filter((o) => o.gain === selected.gain)
  const byId = tied.some((o) => o !== selected && o.delayMs === selected.delayMs)
  const link = step.links.find((l) => l.id === selected.event.id)!
  return (
    <>
      <h3>Mejoras por caudal recuperado</h3>
      <div className="choices">
        {options.map(({ event, gain, delayMs }, i) => (
          <button key={event.id} aria-pressed={i === index} onClick={() => choose(i)}>
            <span>
              {i + 1}. {event.kind === 'capacity' ? 'Ampliar' : 'Reparar'} {event.id}
            </span>
            <small>
              {delta(gain)} · {delay(delayMs)}
            </small>
          </button>
        ))}
      </div>
      {tied.length > 1 && (
        <p>
          Empate en entrega. Se prioriza el menor retardo medio ponderado por caudal.
          {byId ? ' Si también coincide el retardo, decide el ID.' : ''}
        </p>
      )}
      {limitNote}
      <div className="preview" aria-live="polite">
        <h3>
          Vista previa · {name(link.a)} ↔ {name(link.b)}
        </h3>
        <p>
          {selected.event.kind === 'capacity' ? (
            <>
              Ampliar <b>{link.id}</b> de {number(link.capacityMbps)} a{' '}
              {number(selected.event.capacityMbps)} Mbps por sentido.
              {shortcut && link.id === 'ac' ? ' El enlace ab seguirá caído.' : ''}
            </>
          ) : (
            <>
              Reparar <b>{link.id}</b> con su capacidad de {number(link.capacityMbps)} Mbps.
            </>
          )}
        </p>
        <table aria-label="Comparación de la red">
          <thead>
            <tr>
              <th>Red</th>
              <th>Actual</th>
              <th>Simulada</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Entrega</td>
              <td>{number(step.totals.delivered)} Mbps</td>
              <td>{number(selected.totals.delivered)} Mbps</td>
            </tr>
            <tr>
              <td>Sin atender</td>
              <td>{number(step.totals.unmet)} Mbps</td>
              <td>{number(selected.totals.unmet)} Mbps</td>
            </tr>
            <tr>
              <td>Retardo medio</td>
              <td>{step.totals.delivered ? delay(weightedDelay(step)) : '—'}</td>
              <td>{delay(selected.delayMs)}</td>
            </tr>
          </tbody>
        </table>
        <h3>
          Impacto por flujo <ArrowRight size={15} />
          {delta(selected.gain)} en total
        </h3>
        <Effects changes={selected.changes} name={name} />
      </div>
      <p>Solo al aplicar se registra el cambio en {step.t} s. Podés deshacerlo.</p>
      <button className="action" onClick={() => apply(selected.event)}>
        <Check />
        Aplicar
      </button>
    </>
  )
}
