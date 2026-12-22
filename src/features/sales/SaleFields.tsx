import { saleTraffic, saleSchema, saleProfile, type Sale } from '../../domain/sale'
import type { Scenario } from '../../domain/scenario'
import type { SaleRoute } from '../../engine/sales'
import { number } from '../status'
import { SaleCapacity } from './SaleCapacity'

type Props = { base: Scenario; route: SaleRoute; sale: Sale; update: (next: Sale) => void }
export function SaleFields({ base, route, sale, update }: Props) {
  const valid = saleSchema.safeParse(sale).success
  const { browsing, checkout, total } = saleTraffic(sale)
  function field(key: keyof Sale, label: string) {
    const value = sale[key]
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
      <div className="fields">
        {field('users', 'Usuarios simultáneos')}
        {field('orders', 'Compras por segundo')}
      </div>
      <details>
        <summary>Consumo por usuario y compra</summary>
        <p>
          Estimá los datos que viajan en el sentido elegido. Las compras suman tráfico adicional a
          la navegación.
        </p>
        <div className="fields">
          {field('pageKB', 'kB por página')}
          {field('interval', 'Segundos entre páginas')}
        </div>
        {field('orderKB', 'kB adicionales por compra')}
        <p>Multiplicamos los kB por segundo por 8 y dividimos por 1000 para obtener Mbps.</p>
      </details>
      {valid ? (
        <>
          <input type="hidden" name="sale" value={JSON.stringify(sale)} />
          <div className="sale-breakdown">
            <span>Tráfico en el pico</span>
            <strong>{number(total)} Mbps</strong>
            <small>
              Navegación {number(browsing)} Mbps + compras {number(checkout)} Mbps
            </small>
          </div>
          <SaleCapacity
            base={base}
            route={route}
            sale={sale}
            tryLimit={(users) => update({ ...sale, users })}
          />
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
            Usá usuarios enteros y compras sin valores negativos. Los consumos y el intervalo deben
            ser positivos. Máximo de 100.000 Mbps.
          </p>
        </>
      )}
    </div>
  )
}
