import { useState } from 'react'
import type { Scenario } from '../domain/scenario'
import type { SaleRoute } from '../engine/sales'
import { defaultActivity, saleProfile, saleSchema, type Sale } from '../domain/sale'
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
  const [sale, setSale] = useState(settings ?? defaultActivity)
  const [automatic, toggle] = useState(!!settings)
  const [points, setPoints] = useState(initial)
  if (automatic)
    return (
      <fieldset className="sale-profile">
        <legend>Simular tráfico</legend>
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
              setSale(settings ?? defaultActivity)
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
      <button type="button" className="sale-switch" onClick={() => toggle(true)}>
        Simular tráfico
      </button>
      <p>
        Para calcular los Mbps por usuario, elegí un tipo de actividad o «Combinar actividades». El
        cálculo se aplica al guardar.
      </p>
      <p>Este perfil usa Mbps manuales. Cada valor se mantiene hasta el siguiente cambio.</p>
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
