import { expect, test } from 'vitest'
import { office } from '../../src/scenarios/office'
import { record } from '../../src/domain/edit'
import { parseModel } from '../../src/ml/model'
import raw from '../../public/ml/model.json'
import { previewMix } from '../../src/ml/mixed'
import { saleSchema } from '../../src/domain/sale'

const selection = { id: 'visitas', from: 'users', to: 'web' }
const mix = {
  activity: 'mixed' as const,
  counts: { web: 20, streaming: 10, calls: 10, downloads: 2 },
}
const model = parseModel(raw)
test('N-26 reemplaza visitas, suma los otros envíos y comprueba el límite exacto del enlace', () => {
  const report = previewMix(office, selection, mix, model)
  expect(report.saturated).toEqual([
    expect.objectContaining({
      from: 'r',
      to: 'a',
      t: 25,
      demand: 104,
      capacity: 100,
      shared: true,
    }),
  ])
  expect(report.prediction).toMatchObject({ from: 'r', to: 'a' })
  expect(report.prediction?.score).toBeTypeOf('number')
  expect(office.flows[1].profile[2].mbps).toBe(100)
  const reduced = { ...mix, counts: { ...mix.counts, downloads: 1 } }
  const safe = previewMix(office, selection, reduced, null)
  expect(safe.saturated).toHaveLength(0)
  expect(safe.busiest?.demand).toBe(94)
  expect(safe.prediction).toBeNull()
  const full = { ...mix, counts: { ...mix.counts, web: 80, downloads: 1 } }
  expect(previewMix(office, selection, full, null).saturated[0].load).toBe(1)
})
test('revisa toda la red, incluidos los cambios tardíos, sin filtrar el futuro a la IA', () => {
  const changed = record(office, { kind: 'capacity', id: 'arch', t: 44, capacityMbps: 15 })
  const report = previewMix(changed, selection, mix, model)
  expect(report.saturated).toContainEqual(
    expect.objectContaining({ from: 'b', to: 'files', t: 44, load: 2, shared: false }),
  )
  expect(report.prediction).toEqual(previewMix(office, selection, mix, model).prediction)
  const down = record(office, { kind: 'linkState', id: 'web', t: 38, up: false })
  expect(previewMix(down, selection, mix, null).disconnected).toContainEqual({
    from: 'users',
    to: 'web',
    t: 38,
  })
})
test('admite una demanda nueva sin alterar las demás y sin suponer usuarios únicos', () => {
  const sale = { ...mix, counts: { web: 10, streaming: 22, calls: 0, downloads: 0 } }
  expect(saleSchema.safeParse(sale).success).toBe(true)
  const report = previewMix(office, { id: 'nueva', from: 'web', to: 'users' }, sale, model)
  expect(report.saturated.map((x) => [x.from, x.to, x.demand])).toEqual(
    expect.arrayContaining([
      ['r', 'a', 120],
      ['a', 'r', 111],
    ]),
  )
})
