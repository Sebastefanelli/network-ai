import { useState } from 'react'
import { blackFriday } from '../scenarios/store'
import { Plus, Trash2 } from 'lucide-react'
import type { Flow } from '../domain/edit'
export function Profile({ initial }: { initial: Flow['profile'] }) {
  const [points, setPoints] = useState(initial)
  return (
    <fieldset>
      <legend>Perfil de demanda</legend>
      <p>El valor se mantiene hasta el siguiente cambio.</p>
      {points.length === 1 && (
        <button
          type="button"
          onClick={() =>
            setPoints([
              { t: 0, mbps: 60 },
              { t: 15, mbps: 95 },
              { t: 25, mbps: 120 },
            ])
          }
        >
          Usar pico de ejemplo · 60 → 95 → 120 Mbps
        </button>
      )}
      <details className="sale-profile">
        <summary>Simular Black Friday</summary>
        <p>
          Un día resumido en segundos. De 60 Mbps sube a 95 a los 15 s, llega a 120 a los 25 s y
          vuelve a 60 a los 45 s. Adaptá los tiempos y Mbps a tu tienda.
        </p>
        <button type="button" onClick={() => setPoints(blackFriday)}>
          Reemplazar perfil con Black Friday
        </button>
        <button type="button" onClick={() => setPoints(initial)}>
          Recuperar perfil inicial
        </button>
      </details>
      {points.map(({ t, mbps }, i) => (
        <div className="fields" key={i}>
          <label>
            Segundo (s)
            <input
              type="number"
              min="0"
              max="599"
              required
              readOnly={!i}
              value={Number.isNaN(t) ? '' : t}
              onChange={(e) =>
                setPoints(points.map((p, j) => (i === j ? { ...p, t: e.target.valueAsNumber } : p)))
              }
              name="t"
            />
          </label>
          <label>
            Demanda (Mbps)
            <input
              type="number"
              step="any"
              min="0"
              max="100000"
              required
              value={Number.isNaN(mbps) ? '' : mbps}
              onChange={(e) =>
                setPoints(
                  points.map((p, j) => (i === j ? { ...p, mbps: e.target.valueAsNumber } : p)),
                )
              }
              name="mbps"
            />
          </label>
          {i > 0 && (
            <button
              type="button"
              aria-label={'Quitar punto ' + i}
              onClick={() => setPoints(points.filter((_, j) => j !== i))}
            >
              <Trash2 />
            </button>
          )}
        </div>
      ))}
      <button
        type="button"
        disabled={points.at(-1)!.t >= 599}
        onClick={() => {
          const last = points.at(-1)!
          setPoints([...points, { ...last, t: Math.min(599, last.t + 1) }])
        }}
      >
        <Plus />
        Agregar punto
      </button>
    </fieldset>
  )
}
