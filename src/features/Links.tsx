import { HORIZON } from '../ml/windows'
import { useState } from 'react'
import { PreventionPanel } from './forecast/PreventionPanel'
import { Finding } from './forecast/Monitor'
import { CapacityTrial } from './forecast/CapacityTrial'
import type { Issue } from '../ml/monitor'
import type { Snapshot } from '../engine/simulate'
import type { Scenario, NetworkEvent } from '../domain/scenario'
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
  initialDirection,
  link,
  name,
  close,
  toggle,
  edit,
  blocked,
  issues,
  base,
  step,
  apply,
  compare,
}: {
  initialDirection?: Issue['direction']
  issues: Issue[]
  base: Scenario
  step: Snapshot
  apply: (event: NetworkEvent) => void
  compare: () => void
  link: LinkResult
  close: () => void
  toggle: () => void
  edit: () => void
  blocked: boolean
} & Props) {
  const risks = issues.filter(
    (issue) => issue.kind === 'risk' || (issue.kind === 'overload' && step.t + HORIZON <= 599),
  )
  const [chosen, choose] = useState(initialDirection)
  const risk =
    risks.find((issue) => issue.direction === chosen) ??
    risks.find((i) => i.kind === 'risk') ??
    risks[0]
  const direction = risk?.direction ?? issues[0]?.direction
  const [from, to] = direction === 'reverse' ? [link.b, link.a] : [link.a, link.b]
  const contributors = step.flows
    .map((f) => ({ ...f, path: f.partial ?? f.path }))
    .filter(
      (flow) =>
        flow.demand > 0 && flow.path.some((id, i) => id === from && flow.path[i + 1] === to),
    )
  return (
    <Dialog className="inspector" title={'Enlace ' + link.id} close={close}>
      <Status link={link} />
      <p>
        {link.capacityMbps} Mbps por sentido · {link.delayMs} ms de ida
      </p>
      {issues.map((issue) => (
        <Finding key={issue.direction} issue={issue} link={link} name={name} />
      ))}
      {risks.length > 1 && (
        <label>
          Sentido que querés probar
          <select
            value={direction}
            onChange={(e) => choose(e.target.value === 'forward' ? 'forward' : 'reverse')}
          >
            <option value="forward">
              {name(link.a)} → {name(link.b)}
            </option>
            <option value="reverse">
              {name(link.b)} → {name(link.a)}
            </option>
          </select>
        </label>
      )}
      {risk && (
        <PreventionPanel
          key={risk.direction}
          base={base}
          link={link}
          t={step.t}
          direction={risk.direction}
          apply={apply}
        />
      )}
      {contributors.length > 0 && direction && (
        <>
          <b>
            Tráfico de {name(from)} a {name(to)}
          </b>
          <ul className="contributors">
            {contributors.map((f) => (
              <li key={f.id}>
                {name(f.path[0])} → {name(f.path.at(-1)!)} · {number(f.demand)} Mbps
                {f.partial ? ' · Detenido' : ''}
              </li>
            ))}
          </ul>
        </>
      )}
      {!risk && issues[0] && link.up && step.totals.unmet === 0 && (
        <CapacityTrial
          base={base}
          step={step}
          issue={issues[0]}
          link={link}
          name={name}
          apply={apply}
        />
      )}
      {issues.length > 0 && step.totals.unmet > 0 && (
        <button className="reset" onClick={compare}>
          Comparar soluciones
        </button>
      )}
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
