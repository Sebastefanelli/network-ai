import type { Snapshot } from '../../engine/simulate'
import type { alternatives, failures } from '../../engine/resilience'
import { number } from '../status'
import { Effects, delay, delta } from './Comparison'

type Labels = { name: (id: string) => string }
export function Paths({
  flow,
  paths,
  name,
}: Labels & { flow: Snapshot['flows'][number]; paths: ReturnType<typeof alternatives> }) {
  if (!flow.path.length) return <p>Este flujo no tiene una ruta activa para comparar.</p>
  return (
    <>
      <h3>Ruta actual</h3>
      <p>
        {flow.path.map(name).join(' → ')} · {number(flow.delivered)} Mbps · {delay(flow.delayMs)}
      </p>
      {paths.length === 0 ? (
        <p>Al retirar cada enlace de esta ruta por separado, el flujo queda sin conexión.</p>
      ) : (
        <>
          <h3>Alternativas que requieren cambiar la política de enrutamiento</h3>
          <p>
            Para descubrir cada camino, se excluye un enlace en una copia de la red. El retardo
            mínimo sigue determinando la ruta real.
          </p>
          {paths.map((path) => (
            <div className="path-result" key={path.excluded[0]}>
              <b>{path.flow.path.map(name).join(' → ')}</b>
              <p>
                {number(path.flow.delivered)} Mbps · {delay(path.flow.delayMs)} · {delta(path.gain)}{' '}
                en toda la red
              </p>
              <p>
                Simulación sin {path.excluded[0]}.
                {path.excluded.length > 1
                  ? ' El mismo camino aparece al excluir por separado ' +
                    path.excluded.slice(1).join(', ') +
                    '.'
                  : ''}
              </p>
              <Effects changes={path.changes} name={name} />
            </div>
          ))}
        </>
      )}
    </>
  )
}
export function Failures({ results, name }: Labels & { results: ReturnType<typeof failures> }) {
  const isolated = results.filter((r) => r.isolated.length).length
  if (!results.length) return <p>No hay equipos ni enlaces activos para analizar.</p>
  return (
    <>
      <h3>
        Puntos únicos de falla · {isolated} de {results.length}
      </h3>
      <p>
        Se retira cada componente activo por separado. El aislamiento cuenta la demanda completa de
        los flujos que pierden su ruta. La reducción mide cuánto dejan de recibir los que siguen
        conectados.
      </p>
      <div className="failure-list">
        {results.map((r) => (
          <div key={r.kind + ':' + r.id}>
            <b>
              {r.kind === 'linkState'
                ? 'Enlace ' + r.id
                : 'Equipo ' + name(r.id) + ' (' + r.id + ')'}
            </b>
            <div>
              {r.isolated.length > 0 && (
                <>
                  <strong className="isolation">Aislamiento · {number(r.demand)} Mbps</strong>
                  <p>
                    {r.isolated.map((f) => f.id + ' (' + number(f.demand) + ' Mbps)').join(', ')}
                  </p>
                </>
              )}
              {r.reduced.length > 0 && (
                <>
                  <strong className="reduction">Reducción · {number(r.lost)} Mbps</strong>
                  <p>{r.reduced.join(', ')}</p>
                </>
              )}
              {!r.isolated.length && !r.reduced.length && <p>Sin aislamiento ni reducción</p>}
            </div>
          </div>
        ))}
      </div>
    </>
  )
}
