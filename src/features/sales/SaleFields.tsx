import { ActivityGroups } from './ActivityGroups'
import { MixedCapacity } from './MixedCapacity'
import { useState } from 'react'
import { activities } from './activities'
import {
  activitySchema,
  activityMbps,
  saleDefaults,
  saleTraffic,
  saleSchema,
  saleProfile,
  type Sale,
  type MixedSale,
} from '../../domain/sale'
import type { Scenario } from '../../domain/scenario'
import type { SaleRoute } from '../../engine/sales'
import { trafficLabels } from './trafficLabels'
import { number } from '../status'
import { SaleCapacity } from './SaleCapacity'

type Props = { base: Scenario; route: SaleRoute; sale: Sale; update: (next: Sale) => void }
export function SaleFields({ base, route, sale, update }: Props) {
  const labels = trafficLabels(base)
  const valid = saleSchema.safeParse(sale).success
  const { browsing, checkout, total } = saleTraffic(sale)
  const [custom, remember] = useState(saleDefaults)
  const [mix, rememberMix] = useState<MixedSale>()
  const [lastUsers, rememberUsers] = useState(10)
  const single = sale.activity && sale.activity !== 'mixed' ? sale.activity : null
  const preset = single ? activities[single] : null
  function select(value: string) {
    const users = sale.activity === 'mixed' ? lastUsers : sale.users
    if (!sale.activity) remember(sale)
    if (sale.activity === 'mixed') rememberMix(sale)
    if (value === 'mixed') {
      rememberUsers(users)
      const counts = { web: 0, streaming: 0, calls: 0, downloads: 0 }
      if (single) counts[single] = users
      update(mix ?? { activity: 'mixed', counts })
    } else if (value === 'custom') {
      update({ ...custom, users })
    } else {
      update({ activity: activitySchema.parse(value), users })
    }
  }
  function field(key: keyof typeof saleDefaults, label: string) {
    if (sale.activity === 'mixed' || !(key in sale)) return null
    const value = sale.activity ? sale.users : sale[key]
    return (
      <label>
        {label}
        <input
          type="number"
          min={0}
          step={key === 'users' ? 1 : 'any'}
          value={Number.isNaN(value) ? '' : value}
          required
          onChange={(e) => update({ ...sale, [key]: e.target.valueAsNumber })}
        />
      </label>
    )
  }
  return (
    <div className="sale-fields">
      <div className={preset ? 'fields activity-inputs' : ''}>
        <label>
          Tipo de actividad
          <select value={sale.activity ?? 'custom'} onChange={(e) => select(e.target.value)}>
            {activitySchema.options.map((id) => (
              <option key={id} value={id}>
                {activities[id].name}
              </option>
            ))}
            <option value="mixed">Combinar actividades</option>
            <option value="custom">Personalizado</option>
          </select>
        </label>
        {preset && field('users', 'Usuarios simultáneos')}
      </div>
      {sale.activity === 'mixed' ? (
        <ActivityGroups sale={sale} update={update} />
      ) : preset && single ? (
        <div className="activity-assumption">
          <preset.icon size={20} aria-hidden="true" />
          <div>
            <strong>{number(activityMbps(single))} Mbps por usuario</strong>
            <p>{preset.hint}</p>
          </div>
        </div>
      ) : (
        <>
          <div className="fields">
            {field('users', 'Usuarios simultáneos')}
            {field('orders', labels.rate)}
          </div>
          <details>
            <summary>Consumo por usuario y {labels.unit}</summary>
            <p>{labels.help}</p>
            <div className="fields">
              {field('pageKB', labels.size)}
              {field('interval', labels.interval)}
            </div>
            {field('orderKB', 'kB adicionales por ' + labels.unit)}
            <p>Multiplicamos los kB por segundo por 8 y dividimos por 1000 para obtener Mbps.</p>
          </details>
        </>
      )}
      {valid ? (
        <>
          <input type="hidden" name="sale" value={JSON.stringify(sale)} />
          <div className="sale-breakdown" aria-live="polite">
            <span>Tráfico en el pico</span>
            <strong>{number(total)} Mbps</strong>
            <small>
              {sale.activity === 'mixed' ? (
                'Suma estimada en el sentido elegido'
              ) : sale.activity ? (
                <>
                  Estimación · {number(sale.users)} × {number(activityMbps(sale.activity))} Mbps en
                  el sentido elegido
                </>
              ) : (
                <>
                  {labels.activity} {number(browsing)} Mbps + {labels.operations} {number(checkout)}{' '}
                  Mbps
                </>
              )}
            </small>
          </div>
          {sale.activity === 'mixed' ? (
            <MixedCapacity base={base} route={route} sale={sale} />
          ) : (
            <SaleCapacity
              base={base}
              route={route}
              sale={sale}
              tryLimit={(users) => update({ ...sale, users })}
            />
          )}
          <div className="sale-timeline" aria-label="Perfil de demanda calculado">
            {saleProfile(sale).map(({ t, mbps }) => (
              <span key={t}>
                {t} s<b>{number(mbps)} Mbps</b>
              </span>
            ))}
          </div>
        </>
      ) : (
        <>
          <input type="hidden" name="sale" value="" />
          <p role="alert">
            {sale.activity === 'mixed'
              ? 'Usá números enteros desde 0 y agregá al menos un usuario. El total no puede superar los 100.000 Mbps.'
              : sale.activity
                ? 'Ingresá una cantidad entera de usuarios desde 0 hasta ' +
                  number(Math.floor(100000 / activityMbps(sale.activity))) +
                  '.'
                : 'Usá usuarios enteros y una tasa de actividad mayor o igual a cero. Los consumos y el intervalo deben ser positivos. Máximo de 100.000 Mbps.'}
          </p>
        </>
      )}
    </div>
  )
}
