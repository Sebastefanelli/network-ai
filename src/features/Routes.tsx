import type { Snapshot } from '../engine/simulate'
import { number } from './status'
export function Routes({
  step,
  name,
  edit,
}: {
  step: Snapshot
  name: (id: string) => string
  edit: (id: string) => void
}) {
  return (
    <section className="card routes">
      <h2>Rutas por demanda</h2>
      {step.flows.length ? (
        <div className="scroll" tabIndex={0} role="region" aria-label="Rutas por demanda">
          <table aria-label="Rutas por demanda">
            <thead>
              <tr>
                <th>Flujo</th>
                <th>Ruta</th>
                <th>Demanda</th>
                <th>Entrega</th>
                <th>Retardo</th>
              </tr>
            </thead>
            <tbody>
              {step.flows.map((f) => (
                <tr key={f.id}>
                  <td>
                    <button onClick={() => edit(f.id)}>{f.id} · Editar</button>
                  </td>
                  <td>
                    {f.partial?.length
                      ? f.partial.map(name).join(' → ') + ' · Detenido'
                      : f.path.map(name).join(' → ') || 'Desconectado'}
                  </td>
                  <td>{number(f.demand)} Mbps</td>
                  <td>{number(f.delivered)} Mbps</td>
                  <td>{f.delayMs === null ? '—' : number(f.delayMs) + ' ms'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p>Agregá una demanda para simular tráfico.</p>
      )}
    </section>
  )
}
