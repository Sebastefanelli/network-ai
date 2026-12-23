import { useContext, useEffect, useState } from 'react'
import { CircleCheck, TriangleAlert } from 'lucide-react'
import { peakStart, peakEnd, saleTraffic, type MixedSale } from '../../domain/sale'
import type { Scenario } from '../../domain/scenario'
import type { SaleRoute } from '../../engine/sales'
import type { PeakLoad } from '../../engine/peak'
import { previewSecond, type MixReport } from '../../ml/mixed'
import { HORIZON } from '../../ml/windows'
import { number, percent } from '../status'
import { deviceLabel } from './flowLabels'
import { TrafficModel } from './trafficModel'

type Props = { base: Scenario; route: SaleRoute; sale: MixedSale }

export function MixedCapacity({ base, route: { id, from, to }, sale }: Props) {
  const model = useContext(TrafficModel)
  const [result, setResult] = useState<{ base: Scenario; key: string; report: MixReport | null }>()
  const key = JSON.stringify([id, from, to, sale, !!model])
  useEffect(() => {
    if (from === to) return
    let worker: Worker | undefined
    const timer = setTimeout(() => {
      worker = new Worker(new URL('../../worker/mixed.ts', import.meta.url), { type: 'module' })
      worker.onmessage = ({ data }: MessageEvent<MixReport>) => {
        setResult({ base, key, report: data })
        worker?.terminate()
      }
      worker.onerror = () => {
        setResult({ base, key, report: null })
        worker?.terminate()
      }
      worker.postMessage([base, { id, from, to }, sale, model ?? null])
    }, 150)
    return () => {
      clearTimeout(timer)
      worker?.terminate()
    }
  }, [base, id, from, to, key, sale, model])

  if (from === to) return <p>Elegí dos equipos distintos.</p>
  if (result?.base !== base || result.key !== key) return <p>Simulando la red completa…</p>
  if (!result.report)
    return <p role="alert">No se pudo simular la combinación. Volvé a intentarlo.</p>
  const { busiest, saturated, disconnected, prediction } = result.report
  const problem = !!(saturated.length || disconnected.length)
  const Icon = problem ? TriangleAlert : CircleCheck
  const segment = (pair: { from: string; to: string }) =>
    deviceLabel(base, pair.from) + ' → ' + deviceLabel(base, pair.to)
  function load(link: PeakLoad) {
    const other = link.demand - (link.shared ? saleTraffic(sale).total : 0)
    return (
      <p key={JSON.stringify([link.from, link.to])}>
        <b>{segment(link)}</b> · {number(link.demand)} de {number(link.capacity)} Mbps (
        {percent(link.load)}) a los {link.t} s.
        {!link.shared
          ? ' Es tráfico de otras demandas.'
          : other > 0.000001
            ? ' Otras demandas aportan ' + number(other) + ' Mbps.'
            : ''}
      </p>
    )
  }
  return (
    <div className="mixed-report" aria-live="polite">
      <div className="sale-capacity" data-full={problem}>
        <strong>
          <Icon size={17} aria-hidden="true" />
          {disconnected.length
            ? 'Hay recorridos sin conexión'
            : saturated.length
              ? 'La red se saturaría'
              : 'La red aguanta el pico'}
        </strong>
        <p>
          Simulación de toda la red · {peakStart} a {peakEnd - 1} s
        </p>
        {busiest && (
          <div className="sale-meter" aria-hidden="true">
            <b style={{ width: Math.min(100, busiest.load * 100) + '%' }} />
          </div>
        )}
        {disconnected.map((pair, i) => (
          <p key={i}>
            Sin ruta de {segment(pair)} a los {pair.t} s. Revisá los cables
            {base.advanced ? ' y las rutas IPv4' : ''}.
          </p>
        ))}
        {busiest && load(busiest)}
        {saturated.length > 1 && (
          <details>
            <summary>Otros tramos saturados ({saturated.length - 1})</summary>
            {saturated.slice(1).map(load)}
          </details>
        )}
        {saturated.length > 0 && (
          <p className="sale-verdict">
            {busiest.demand >= 100000
              ? 'Reducí la carga o desviá tráfico a otro recorrido.'
              : busiest.shared
                ? 'Reducí la carga o ampliá este enlace por encima de ' +
                  number(busiest.demand) +
                  ' Mbps.'
                : 'Revisá las otras demandas que pasan por este enlace.'}
          </p>
        )}
      </div>
      {model !== undefined && (
        <div className="mix-forecast">
          <b>Pronóstico IA · historial hasta los {previewSecond} s</b>
          <p>
            {!model
              ? 'Modelo no disponible. Podés ver la referencia por umbral al reproducir.'
              : prediction
                ? (prediction.alert ? 'Alerta' : 'Sin alerta') +
                  ' · Mayor riesgo en ' +
                  segment(prediction) +
                  '. La IA estima un ' +
                  percent(prediction.score) +
                  ' de probabilidad de saturación entre los ' +
                  (previewSecond + 1) +
                  ' y ' +
                  (previewSecond + HORIZON) +
                  ' s.'
                : 'Falta historial continuo para estimar el riesgo.'}
          </p>
        </div>
      )}
    </div>
  )
}
