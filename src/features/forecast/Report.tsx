import { useState } from 'react'
import { z } from 'zod'
import { number, percent } from '../status'

const metrics = z.object({
  count: z.int().positive(),
  prevalence: z.number(),
  precision: z.number(),
  recall: z.number(),
  f1: z.number(),
  falseAlarmsPer100: z.number(),
  matrix: z.array(z.array(z.int()).length(2)).length(2),
})
const predictor = metrics.extend({ ece: z.number(), brier: z.number() })
const pair = z.object({ reference: metrics, baseline: predictor, boosted: predictor })
const episodes = z.object({ count: z.int(), detected: z.int(), atLeastFive: z.int() })
const schema = z.object({
  synthetic: z.literal(true),
  test: pair,
  unsaturated: pair,
  activeEarly: pair,
  episodes: z.object({ baseline: episodes, boosted: episodes, reference: episodes }),
})

export function Report() {
  const [report, setReport] = useState<z.infer<typeof schema> | null>()
  async function load() {
    try {
      const response = await fetch(import.meta.env.BASE_URL + 'ml/metrics.json')
      setReport(schema.parse(await response.json()))
    } catch {
      setReport(null)
    }
  }
  return (
    <details
      onToggle={(e) => {
        if (e.currentTarget.open && report === undefined) void load()
      }}
    >
      <summary>Resultados en datos sintéticos</summary>
      {report ? (
        <>
          <h3>¿Cuánto antes avisa?</h3>
          <p>
            De {report.episodes.boosted.count} episodios, el modelo actual anticipó{' '}
            {report.episodes.boosted.detected} y el anterior {report.episodes.baseline.detected}. El
            actual dio al menos 5 s de margen en{' '}
            <strong>{report.episodes.boosted.atLeastFive}</strong> casos.
          </p>
          <table>
            <thead>
              <tr>
                <th>Método</th>
                <th>Aviso ≥ 5 s</th>
                <th>Falsas alarmas</th>
                <th>Error de calibración</th>
              </tr>
            </thead>
            <tbody>
              {(['reference', 'baseline', 'boosted'] as const).map((key) => {
                const method = report.activeEarly[key]
                return (
                  <tr key={key}>
                    <td>
                      {key === 'reference'
                        ? 'Regla 80 %'
                        : key === 'baseline'
                          ? 'Anterior'
                          : 'Actual'}
                    </td>
                    <td>{report.episodes[key].atLeastFive}</td>
                    <td>{number(method.falseAlarmsPer100)}</td>
                    <td>{'ece' in method ? percent(method.ece) : '—'}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          <p>
            Las dos últimas columnas consideran enlaces con tráfico por debajo del límite. Las
            falsas alarmas se cuentan por cada 100 ventanas sin saturación futura. Un error de
            calibración menor indica que el riesgo estimado se acerca más a la frecuencia observada
            por grupo.
          </p>
          <p>
            La sensibilidad mide cuántas saturaciones se detectaron. La precisión indica cuántas
            alertas acertaron.
          </p>
          {(['test', 'unsaturated'] as const).map((group) => {
            const { reference, baseline, boosted } = report[group]
            const matrix = (m: number[][]) => m.map((row) => row.join(' / ')).join(' · ')
            return (
              <div key={group}>
                <h3>{group === 'test' ? 'Todas las ventanas' : 'Sin saturación al pronosticar'}</h3>
                <p>
                  {reference.count} ventanas · Prevalencia {percent(reference.prevalence)}
                </p>
                <table>
                  <thead>
                    <tr>
                      <th>Métrica</th>
                      <th>Umbral</th>
                      <th>Anterior</th>
                      <th>Actual</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td>Precisión</td>
                      <td>{percent(reference.precision)}</td>
                      <td>{percent(baseline.precision)}</td>
                      <td>{percent(boosted.precision)}</td>
                    </tr>
                    <tr>
                      <td>Sensibilidad</td>
                      <td>{percent(reference.recall)}</td>
                      <td>{percent(baseline.recall)}</td>
                      <td>{percent(boosted.recall)}</td>
                    </tr>
                    <tr>
                      <td>F1</td>
                      <td>{number(reference.f1)}</td>
                      <td>{number(baseline.f1)}</td>
                      <td>{number(boosted.f1)}</td>
                    </tr>
                    <tr>
                      <td>Falsas alarmas</td>
                      <td>{number(reference.falseAlarmsPer100)}</td>
                      <td>{number(baseline.falseAlarmsPer100)}</td>
                      <td>{number(boosted.falseAlarmsPer100)}</td>
                    </tr>
                    <tr>
                      <td>Matriz</td>
                      <td>{matrix(reference.matrix)}</td>
                      <td>{matrix(baseline.matrix)}</td>
                      <td>{matrix(boosted.matrix)}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            )
          })}
          <p>
            Matriz de confusión por filas de clase real. Verdaderos negativos / falsos positivos ·
            falsos negativos / verdaderos positivos. Estos resultados solo describen el simulador.
          </p>
        </>
      ) : (
        <p>{report === null ? 'Informe no disponible.' : 'Cargando informe…'}</p>
      )}
    </details>
  )
}
