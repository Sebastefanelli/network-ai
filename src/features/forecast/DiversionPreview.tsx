import { useState, type ReactNode } from 'react'
import type { NetworkEvent, Scenario } from '../../domain/scenario'
import type { RouteTrial } from '../../engine/diversion'
import type { Prevention } from '../../engine/prevention'
import { number, percent } from '../status'
import './diversion.css'

type Props = {
  base: Scenario
  route: RouteTrial
  capacity: Prevention | null
  apply?: (e: NetworkEvent) => void
  children: ReactNode
}
const views = { before: 'Actual', expanded: 'Ampliar', after: 'Desviar' }
type View = keyof typeof views

function RouteMap({ base, path, warning }: { base: Scenario; path: string[]; warning: boolean }) {
  const coords = (key: 'x' | 'y') => {
    const values = base.nodes.map((n) => n[key])
    const min = Math.min(...values),
      range = Math.max(...values) - min
    return (v: number) => (range ? (v - min) / range : 0.5)
  }
  const x = coords('x'),
    y = coords('y')
  const nodes = base.nodes.map((n) => ({ ...n, x: 54 + x(n.x) * 252, y: 22 + y(n.y) * 115 }))
  const byId = new Map(nodes.map((n) => [n.id, n]))
  const names = path.map((id) => byId.get(id)!.name)
  const points = path.map((id) => byId.get(id)!)
  return (
    <figure className="route-map" data-warning={warning}>
      <svg viewBox="0 0 360 169" role="img" aria-label={'Ruta simulada · ' + names.join(' → ')}>
        {base.links.map((l) => {
          const a = byId.get(l.a)!,
            b = byId.get(l.b)!
          return <line key={l.id} x1={a.x} x2={b.x} y1={a.y} y2={b.y} />
        })}
        {points.length > 1 && (
          <g>
            <polyline points={points.map((n) => [n.x, n.y].join(',')).join(' ')} />
            <polyline
              className="map-pulse"
              points={points.map((n) => [n.x, n.y].join(',')).join(' ')}
            />
          </g>
        )}
        {nodes.map((n) => {
          const index = path.indexOf(n.id)
          return (
            <g key={n.id} transform={'translate(' + n.x + ' ' + n.y + ')'}>
              {index < 0 ? (
                <circle className="unused" r={6} />
              ) : (
                <>
                  <circle r={12} />
                  <text y={4}>{index + 1}</text>
                  {nodes.length <= 6 && (
                    <text y={27} className="node-caption">
                      {n.name.length > 13 ? n.name.slice(0, 12) + '…' : n.name}
                    </text>
                  )}
                </>
              )}
            </g>
          )
        })}
      </svg>
      <figcaption>{names.join(' → ')}</figcaption>
    </figure>
  )
}

function recommendation(route: RouteTrial, capacity: Prevention | null) {
  if (!route.needed) return 'El tráfico programado no llega al límite. Mantené tu ruta.'
  const expand = capacity?.outcome === 'prevented'
  if (expand && !route.safe && route.targetPeak >= 1)
    return (
      'Conviene ampliar. Al desviar, el enlace original todavía llegaría al ' +
      percent(route.targetPeak) +
      '.'
    )
  if (!route.safe)
    return expand
      ? 'Conviene ampliar. El desvío no resuelve el problema sin afectar la red.'
      : 'Ninguna opción es suficiente. Revisá la ruta y las demandas.'
  const { after, expanded } = route
  if (!expand || !expanded || after.average > expanded.average + 1e-6)
    return 'Conviene desviar. Evitás el límite con los cables disponibles.'
  if (expanded.average > after.average + 1e-6)
    return 'Conviene ampliar. La red entrega más tráfico en promedio.'
  if ((expanded.meanDelay ?? 0) < (after.meanDelay ?? 0))
    return 'Ambas entregan lo mismo en promedio. Desviá para evitar ampliar o ampliá para tener menos demora.'
  return 'Conviene desviar. Lográs la misma entrega media sin ampliar ni aumentar la demora media.'
}

export function DiversionPreview({ base, route, capacity, children, apply }: Props) {
  const { before, after, expanded, safe, peakTime, event, bottleneck, harm } = route
  const preferDetour =
    safe &&
    (!expanded || capacity?.outcome !== 'prevented' || after.average >= expanded.average - 1e-6)
  const [view, setView] = useState<View>(!capacity || preferDetour ? 'after' : 'expanded')
  const selected = route[view]!
  const name = (id: string) => base.nodes.find((n) => n.id === id)?.name ?? id
  function flowName(id: string) {
    const flow = base.flows.find((f) => f.id === id)!
    return name(flow.from) + ' → ' + name(flow.to)
  }
  const options = Object.keys(views) as View[]
  return (
    <div className="diversion">
      <p className="route-advice">{recommendation(route, capacity)}</p>
      <strong>Entrega de la red a los {peakTime} s</strong>
      <div className="route-options" role="group" aria-label="Comparar en el mapa">
        {options.map((key) => {
          const option = route[key]
          return (
            option && (
              <button key={key} aria-pressed={view === key} onClick={() => setView(key)}>
                {views[key]}
                <small>{number(option.delivered)} Mbps</small>
                <span className="delay">{number(option.delay!)} ms</span>
              </button>
            )
          )
        })}
      </div>
      <div aria-live="polite">
        <RouteMap
          base={base}
          path={selected.path}
          warning={
            view === 'before'
              ? route.needed
              : view === 'after'
                ? !safe
                : capacity?.outcome !== 'prevented'
          }
        />
        <p className="trip-time">
          {number(selected.delay!)} ms de ida · {number(selected.unmet)} Mbps sin atender en el peor
          segundo
        </p>
      </div>
      {view === 'expanded' ? (
        children
      ) : view === 'before' ? (
        <p>
          El tramo marcado sigue la demanda {event.flows[0]}. Elegí una alternativa para probarla.
        </p>
      ) : (
        <>
          <div className="prevention-verdict" role="status" data-success={safe}>
            <strong>{safe ? 'Desvío viable sin ampliar' : 'Desvío no recomendado'}</strong>
            <p>
              {event.flows.map(flowName).join(', ')} tomaría{event.flows.length > 1 ? 'n' : ''} otro
              camino. El enlace original{' '}
              {route.targetPeak >= 1
                ? 'seguiría al límite con una carga máxima del'
                : 'quedaría con una carga máxima del'}{' '}
              {percent(route.targetPeak)} en este sentido.
            </p>
            {bottleneck && (
              <p>
                {name(bottleneck.from)} → {name(bottleneck.to)} llegaría al{' '}
                {percent(bottleneck.load)} a los {bottleneck.t} s.
              </p>
            )}
            {!!harm.length && (
              <p>Recibirían menos tráfico las demandas {harm.map(flowName).join(', ')}.</p>
            )}
            {capacity?.down ? <p>Hay un corte programado durante la prueba.</p> : null}
            {after.delay !== before.delay && (
              <p>
                El retardo de ida de la ruta marcada cambiaría de {number(before.delay!)} a{' '}
                {number(after.delay!)} ms.
              </p>
            )}
          </div>
          {event.flows.length > 1 && (
            <p>
              Se muestra el recorrido de {event.flows[0]}. La comparación incluye todos los envíos.
            </p>
          )}
          {safe && (
            <>
              <p>El enlace original queda activo. Si el desvío falla, se intenta la ruta normal.</p>
              <button className="action" disabled={!apply} onClick={() => apply?.(event)}>
                Aplicar desvío
              </button>
            </>
          )}
        </>
      )}
      {expanded && (
        <details>
          <summary>Cómo se comparan las opciones</summary>
          <p>
            Se prioriza recuperar el tráfico sin saturar otro enlace ni reducir la entrega de otros
            envíos. Si hay empate, compará la demora media de la red, ponderada por los Mbps
            entregados.
          </p>
          <p>
            Ampliar · {number(expanded.average)} Mbps · {number(expanded.meanDelay ?? 0)} ms
            <br />
            Desviar · {number(after.average)} Mbps · {number(after.meanDelay ?? 0)} ms
          </p>
          <p>
            El mapa muestra la ruta de {event.flows[0]} en el pico del enlace original. La
            simulación respeta los eventos programados y las rutas IPv4 en modo avanzado.
          </p>
        </details>
      )}
    </div>
  )
}
