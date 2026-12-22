import { useState } from 'react'
import type { Scenario } from '../domain/scenario'
import type { SaleRoute } from '../engine/sales'
import { saleDefaults, saleProfile, saleSchema, type Sale } from '../domain/sale'
import { SaleFields } from './sales/SaleFields'
import { Plus, Trash2 } from 'lucide-react'
import type { Flow } from '../domain/edit'
export function Profile({
  initial,
  base,
  route,
  settings,
}: {
  initial: Flow['profile']
  base: Scenario
  route: SaleRoute
  settings?: Sale
}) {
  const [sale, setSale] = useState(settings ?? saleDefaults)
  const [automatic, toggle] = useState(!!settings)
  const [points, setPoints] = useState(initial)
  if (automatic)
    return (
      <fieldset className="sale-profile">
        <legend>Black Friday · Pico de actividad</legend>
        <SaleFields base={base} route={route} sale={sale} update={setSale} />
        <div className="sale-actions">
          <button
            type="button"
            disabled={!saleSchema.safeParse(sale).success}
            onClick={() => {
              setPoints(saleProfile(sale))
              toggle(false)
            }}
          >
            Editar Mbps manualmente
          </button>
          <button
            type="button"
            onClick={() => {
              setPoints(initial)
              setSale(settings ?? saleDefaults)
              toggle(!!settings)
            }}
          >
            Recuperar perfil inicial
          </button>
        </div>
      </fieldset>
    )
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
      <button type="button" className="sale-switch" onClick={() => toggle(true)}>
        Simular Black Friday
      </button>
      <p>
        En modo manual se guardan solo los Mbps. Black Friday permite calcularlos con usuarios y
        compras.
      </p>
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
