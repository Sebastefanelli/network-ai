import { Dialog } from './Dialog'
import { Cable, ChevronRight } from 'lucide-react'
import type { LinkResult } from '../engine/simulate'
import { number, percent, status } from './status'

function Status({ link }: { link: LinkResult }) {
  const { tone, label } = status(link)
  return <span className={'status ' + tone}>{label}</span>
}
type Props = { name: (id: string) => string }
export function Links({
  links,
  name,
  inspect,
  failures,
}: { links: LinkResult[]; failures: () => void; inspect: (id: string) => void } & Props) {
  return (
    <section id="enlaces" tabIndex={-1} className="card links" aria-label="Enlaces">
      <h2>
        <Cable />
        Enlaces <span>{links.length}</span>
        <button className="reset analyze" onClick={failures}>
          Analizar fallas
        </button>
      </h2>
      <table aria-label="Estado y capacidad de los enlaces">
        <thead>
          <tr>
            <th>Conexión</th>
            <th>Capacidad</th>
            <th>Retardo</th>
            <th>Carga ofrecida</th>
            <th>Utilización</th>
            <th>Estado</th>
            <th>
              <span className="sr-only">Inspeccionar</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {links.map((l) => (
            <tr key={l.id} onClick={() => inspect(l.id)}>
              <td>
                <button
                  aria-haspopup="dialog"
                  onClick={(e) => {
                    e.stopPropagation()
                    inspect(l.id)
                  }}
                >
                  <code>{l.id}</code>
                  {name(l.a)} → {name(l.b)}
                  <span className="sr-only"> · {status(l).label}</span>
                </button>
              </td>
              <td>{number(l.capacityMbps)} Mbps</td>
              <td>{number(l.delayMs)} ms</td>
              <td>{percent(l.forward.load)}</td>
              <td>{percent(l.forward.utilization)}</td>
              <td>
                <Status link={l} />
              </td>
              <td>
                <ChevronRight size={16} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}

export function Inspector({
  link,
  name,
  close,
  toggle,
  edit,
  blocked,
}: {
  link: LinkResult
  close: () => void
  toggle: () => void
  edit: () => void
  blocked: boolean
} & Props) {
  return (
    <Dialog className="inspector" title={'Enlace ' + link.id} close={close}>
      <Status link={link} />
      <p>
        {link.capacityMbps} Mbps por sentido · {link.delayMs} ms de ida
      </p>
      {[link.forward, link.reverse].map((d, i) => (
        <section key={i}>
          <h3>
            {name(i ? link.b : link.a)} → {name(i ? link.a : link.b)}
          </h3>
          {link.up ? (
            <dl>
              <dt>Demanda</dt>
              <dd>{number(d.demand)} Mbps</dd>
              <dt>Entrega</dt>
              <dd>{number(d.delivered)} Mbps</dd>
              <dt>Sin atender</dt>
              <dd>{number(d.demand - d.delivered)} Mbps</dd>
              <dt>Carga ofrecida</dt>
              <dd>{percent(d.load)}</dd>
              <dt>Utilización efectiva</dt>
              <dd>{percent(d.utilization)}</dd>
            </dl>
          ) : (
            <p>Fuera de servicio</p>
          )}
        </section>
      ))}
      <button className="reset" onClick={edit}>
        Editar enlace
      </button>
      {blocked ? (
        <p>Encendé los equipos de ambos extremos antes de cambiar el estado del enlace.</p>
      ) : (
        <button className={'action ' + (link.up ? 'cut' : '')} onClick={toggle}>
          {link.up ? 'Cortar' : 'Restaurar'} enlace {link.id}
        </button>
      )}
    </Dialog>
  )
}
