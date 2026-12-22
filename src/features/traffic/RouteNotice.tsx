import { Route } from 'lucide-react'
import type { RouteChange } from '../../engine/traffic'
import { number } from '../status'

type Props = { change: RouteChange; name: (id: string) => string }
export function RouteNotice({ change, name }: Props) {
  const { flows, t } = change
  const title = flows.every((f) => !f.after.path.length)
    ? 'Conexión interrumpida'
    : flows.every((f) => !f.before.path.length)
      ? 'Conexión recuperada'
      : 'Tráfico redirigido'
  return (
    <section className="route-notice" aria-label="Último cambio de ruta" aria-live="polite">
      <h3>
        <Route size={18} />
        {title} <small>· {t} s</small>
      </h3>
      {flows.map(({ before, after }) => (
        <div className="route-pair" key={after.id}>
          {[before, after].map((flow, i) => (
            <div key={i}>
              <small>{i ? 'Después' : 'Antes'}</small>
              <span>
                {flow.partial?.length
                  ? flow.partial.map(name).join(' → ') + ' · Detenido'
                  : flow.path.map(name).join(' → ') || 'Sin conexión'}
              </span>
              <b>
                {number(flow.delivered)} Mbps
                {flow.delayMs !== null && ' · ' + number(flow.delayMs) + ' ms'}
              </b>
            </div>
          ))}
        </div>
      ))}
    </section>
  )
}
