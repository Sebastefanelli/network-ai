import { activityLabel, flowLabel, deviceLabel } from './flowLabels'
import { MixedCapacity } from './MixedCapacity'
import { activitySchema } from '../../domain/sale'
import { activities } from './activities'
import { useEffect, useState } from 'react'
import { Users, SlidersHorizontal } from 'lucide-react'
import { saleTraffic, peakStart, peakEnd, type SingleSale } from '../../domain/sale'
import type { Issue } from '../../ml/monitor'
import type { Scenario } from '../../domain/scenario'
import { userLimit, type Budget, type SaleRoute } from '../../engine/sales'
import { trafficLabels } from './trafficLabels'
import { number } from '../status'
import './sales.css'

type Props = {
  base: Scenario
  route: SaleRoute
  sale: SingleSale
  issues?: Issue[]
  tryLimit?: (value: number) => void
}

// La ruta depende de la topología, no de los valores que se están escribiendo.
function useBudget(base: Scenario, { id, from, to }: SaleRoute) {
  const [report, setReport] = useState<{ base: Scenario; key: string; budget: Budget | null }>()
  const key = JSON.stringify([id, from, to])
  useEffect(() => {
    if (from === to) return
    const worker = new Worker(new URL('../../worker/sales.ts', import.meta.url), { type: 'module' })
    worker.onmessage = ({ data }: MessageEvent<Budget>) => {
      setReport({ base, key, budget: data })
      worker.terminate()
    }
    worker.onerror = () => {
      setReport({ base, key, budget: null })
      worker.terminate()
    }
    worker.postMessage([base, { id, from, to }])
    return () => worker.terminate()
  }, [base, id, from, to, key])
  return report?.base === base && report.key === key ? report.budget : undefined
}

export function SaleCapacity({ base, route, sale, issues, tryLimit }: Props) {
  const { operations } = trafficLabels(base)
  const budget = useBudget(base, route)
  const name = (id: string) => base.nodes.find((n) => n.id === id)?.name ?? id
  if (route.from === route.to) return <p>Elegí dos equipos distintos.</p>
  if (!budget)
    return (
      <p>
        {budget === null ? 'No se pudo calcular el límite.' : 'Calculando capacidad de la ruta…'}
      </p>
    )
  if (budget.disconnected)
    return (
      <p className="sale-warning">
        Sin ruta a los {budget.t} s. Revisá los cables y{' '}
        {base.advanced ? 'las rutas IPv4.' : 'los equipos.'}
      </p>
    )
  const { available, capacity, other, from, to, t } = budget
  const { total, checkout } = saleTraffic(sale)
  const limit = userLimit(available, sale)
  const saturated = total >= available
  const risk = issues?.some((issue) => {
    if (issue.kind !== 'risk') return false
    const link = base.links.find((l) => l.id === issue.id)
    return issue.direction === 'forward'
      ? link?.a === from && link?.b === to
      : link?.b === from && link?.a === to
  })
  return (
    <div className="sale-capacity" data-full={saturated} aria-live="polite">
      <strong>
        <Users size={17} />
        Hasta {number(limit)} usuarios simultáneos
      </strong>
      <p>
        {!sale.activity && (
          <>
            {number(sale.orders)} {operations}/s fijas ·{' '}
          </>
        )}
        Pico de {peakStart} a {peakEnd - 1} s
      </p>
      <div className="sale-meter" aria-hidden="true">
        <i style={{ width: Math.min(100, (other * 100) / capacity) + '%' }} />
        <b style={{ width: (Math.min(available, total) * 100) / capacity + '%' }} />
      </div>
      <p>
        {name(from)} → {name(to)} · {number(available)} Mbps disponibles a los {t}&nbsp;s.
        {other > 0 ? ' Otros envíos piden ' + number(other) + ' Mbps.' : ''}
        {risk && ' La IA detectó riesgo en este tramo.'}
      </p>
      <p className="sale-verdict">
        {!available ? (
          'Otros envíos ya saturan este tramo.'
        ) : checkout >= available ? (
          'Las ' + operations + ' solas ya alcanzan el límite. Bajá la tasa o ampliá la ruta.'
        ) : saturated ? (
          <>
            {total > available ? 'Superás el límite.' : 'Llegás al límite.'} Reducí el pico en{' '}
            {number(sale.users - limit)} {sale.users - limit === 1 ? 'usuario' : 'usuarios'} o probá
            otra ruta.
          </>
        ) : limit === sale.users ? (
          'Un usuario más saturaría el enlace.'
        ) : (
          <>
            Hay margen para {number(limit - sale.users)}{' '}
            {limit - sale.users === 1 ? 'usuario más' : 'usuarios más'}.
          </>
        )}
      </p>
      {tryLimit && limit > 0 && limit !== sale.users && (
        <button type="button" className="test-limit" onClick={() => tryLimit(limit)}>
          Probar con {number(limit)} usuarios
        </button>
      )}
    </div>
  )
}

export function SaleDiagnostic({
  base,
  edit,
  issues,
}: {
  base: Scenario
  issues: Issue[]
  edit: (id: string) => void
}) {
  const flows = base.flows.filter((f) => f.sale)
  const [id, choose] = useState('')
  const flow = flows.find((f) => f.id === id) ?? flows[0]
  if (!flow?.sale) return null
  const { sale } = flow
  return (
    <section className="sale-diagnostic" aria-label="Capacidad de la ruta">
      <div className="sale-heading">
        <b>{activityLabel(sale)}</b>
        <button onClick={() => edit(flow.id)} aria-haspopup="dialog">
          <SlidersHorizontal size={15} />
          {sale.activity ? 'Ajustar tráfico' : trafficLabels(base).edit}
        </button>
      </div>
      {flows.length > 1 && (
        <select
          aria-label="Demanda de tráfico"
          value={flow.id}
          onChange={(e) => choose(e.target.value)}
        >
          {flows.map((f) => (
            <option key={f.id} value={f.id}>
              {flowLabel(base, f)}
            </option>
          ))}
        </select>
      )}
      <p>
        {sale.activity === 'mixed'
          ? activitySchema.options
              .filter((id) => sale.counts[id] > 0)
              .map((id) => activities[id].name + ' × ' + number(sale.counts[id]))
              .join(' · ')
          : number(sale.users) + ' usuarios'}{' '}
        · {number(saleTraffic(sale).total)} Mbps en el pico
      </p>
      {sale.activity === 'mixed' ? (
        <>
          {flows.length === 1 && (
            <p>
              {deviceLabel(base, flow.from)} → {deviceLabel(base, flow.to)}
            </p>
          )}
          <MixedCapacity base={base} route={flow} sale={sale} />
        </>
      ) : (
        <SaleCapacity base={base} route={flow} sale={sale} issues={issues} />
      )}
    </section>
  )
}
