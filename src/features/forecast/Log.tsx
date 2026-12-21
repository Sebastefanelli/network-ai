import { useState } from 'react'
import { verdict, type Prediction, type Method } from '../../ml/forecast'
import { HORIZON } from '../../ml/windows'
import { percent } from '../status'

export function Log({ records, method }: { records: Prediction[]; method: Method }) {
  const [page, setPage] = useState(0)
  const last = records
    .slice(-HORIZON - 1)
    .reverse()
    .find((r) => r.observed !== undefined)
  const closed = last ? records.lastIndexOf(last) + 1 : 0
  const offset = Math.min(page, Math.max(0, Math.ceil(closed / 10) - 1))
  const end = closed - offset * 10
  const rows = records.slice(Math.max(0, end - 10), end).reverse()
  if (offset === 0) rows.push(...records.slice(closed).reverse())

  return (
    <details>
      <summary>
        Registro de pronósticos ({records.length})
        {last && (
          <>
            {' '}
            · Último resultado a los {Math.min(599, last.t + HORIZON)} s · {verdict(last, method)}
          </>
        )}
      </summary>
      <p>
        Se comprueban los diez segundos siguientes a cada emisión. Si cambia la capacidad, la ruta o
        el estado, o termina la corrida antes de tiempo, el resultado queda sin evaluar.
      </p>
      {rows.length > 0 && (
        <>
          <table aria-label="Registro de pronósticos">
            <thead>
              <tr>
                <th>Emisión</th>
                <th>Pronóstico</th>
                <th>Saturación observada</th>
                <th>Resultado</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.t}>
                  <td>{r.t} s</td>
                  <td>
                    {r[method] === null ? '—' : r[method] ? 'Alerta' : 'Sin alerta'}
                    {method === 'logistic' && r.score !== null && <> · {percent(r.score)}</>}
                  </td>
                  <td>
                    {r.observed === undefined
                      ? 'Hasta ' + (r.t + HORIZON) + ' s'
                      : r.observed === null
                        ? '—'
                        : r.observed
                          ? 'Sí'
                          : 'No'}
                  </td>
                  <td>{verdict(r, method)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {closed > 10 && (
            <div className="pages">
              <button disabled={!offset} onClick={() => setPage(offset - 1)}>
                Más recientes
              </button>
              <button disabled={end <= 10} onClick={() => setPage(offset + 1)}>
                Anteriores
              </button>
            </div>
          )}
        </>
      )}
    </details>
  )
}
