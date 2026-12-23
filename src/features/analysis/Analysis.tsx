import { flowLabel } from '../sales/flowLabels'
import { Dialog } from '../Dialog'
import { useEffect, useRef, useState } from 'react'
import { ChartNoAxesCombined } from 'lucide-react'
import type { Scenario } from '../../domain/scenario'
import type { Snapshot } from '../../engine/simulate'
import type { Option } from '../../engine/recommendations'
import type { Report, Request, View } from '../../worker/analysis'
import { Comparison } from './Comparison'
import { Failures, Paths } from './Resilience'
import './analysis.css'

const labels: Record<View, string> = {
  improvements: 'Mejoras',
  paths: 'Rutas alternativas',
  failures: 'Fallas',
}
type Props = {
  initial: View
  scenario: Scenario
  step: Snapshot
  name: (id: string) => string
  close: () => void
  apply: (event: Option['event']) => void
}
export function Analysis({ initial, scenario, step, name, close, apply }: Props) {
  const run = useRef(0)
  const [view, setView] = useState<View>(initial)
  const [flowId, setFlow] = useState(step.flows[0]?.id ?? '')
  const [report, setReport] = useState<Report>()
  const [error, setError] = useState('')
  const flow = step.flows.find((f) => f.id === flowId)
  const shortcut = scenario.id === 'branch-backup' && step.links.some((l) => l.id === 'ab' && !l.up)
  useEffect(() => {
    const worker = new Worker(new URL('../../worker/analysis.ts', import.meta.url), {
      type: 'module',
    })
    const request: Request = { run: ++run.current, scenario, step, view, flowId }
    worker.onmessage = ({ data }: MessageEvent<Report>) => {
      if (data.run === run.current) setReport(data)
    }
    worker.onerror = () =>
      setError('No se pudo calcular el análisis. Cerrá el panel y volvé a intentarlo.')
    worker.postMessage(request)
    return () => worker.terminate()
  }, [view, flowId, scenario, step])
  function reset() {
    setError('')
    setReport(undefined)
  }
  return (
    <Dialog
      className="analysis"
      title={
        <>
          <ChartNoAxesCombined />
          Análisis de red · {step.t} s
        </>
      }
      close={close}
    >
      <div className="views">
        {(['improvements', 'paths', 'failures'] as const).map((key) => (
          <button
            key={key}
            aria-pressed={view === key}
            onClick={() => {
              if (key !== view) {
                reset()
                setView(key)
              }
            }}
          >
            {labels[key]}
          </button>
        ))}
      </div>
      <div className="report">
        {view === 'paths' && step.flows.length > 1 && (
          <label>
            Flujo{' '}
            <select
              value={flowId}
              onChange={(e) => {
                reset()
                setFlow(e.target.value)
              }}
            >
              {scenario.flows.map((f) => (
                <option key={f.id} value={f.id}>
                  {flowLabel(scenario, f)}
                </option>
              ))}
            </select>
          </label>
        )}
        {error && <p role="alert">{error}</p>}
        {!error && !report && <p role="status">Simulando en una copia…</p>}
        {report?.view === 'improvements' && (
          <Comparison
            name={name}
            step={step}
            report={report.result}
            shortcut={shortcut}
            apply={(event) => {
              try {
                apply(event)
                close()
              } catch (err) {
                setError((err as Error).message)
              }
            }}
          />
        )}
        {report?.view === 'paths' &&
          (flow ? (
            <Paths flow={flow} name={name} paths={report.result} />
          ) : (
            <p>Agregá una demanda para comparar rutas.</p>
          ))}
        {report?.view === 'failures' && <Failures results={report.result} name={name} />}
      </div>
    </Dialog>
  )
}
