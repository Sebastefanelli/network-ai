import { expect, test } from 'vitest'
import { simulate } from '../../src/engine/simulate'
import { peak } from '../../src/scenarios/peak'
import { features, observe, sequence, label } from '../../src/ml/windows'
import { parseScenario } from '../../src/domain/scenario'
import raw from '../../src/scenarios/branch-backup.json?raw'
import { record } from '../../src/domain/edit'

const points = Array.from({ length: 42 }, (_, t) => observe(simulate(peak, t))[0])
test('N-08 primera ventana en 19, etiquetas opuestas en 19 y 20', () => {
  expect(sequence(points.slice(0, 19))).toHaveLength(19)
  const window = sequence(points.slice(0, 20))
  expect(window).toHaveLength(20)
  expect(features(window.map((p) => p.load!))[0]).toBe(0.78)
  expect(label(points.slice(19, 30))).toBe(false)
  expect(label(points.slice(20, 31))).toBe(true)
  expect(label(points.slice(20, 30))).toBeNull()
  expect(points[41].load).toBe(1.18)
})
test('atributos causales en orden, desvío poblacional y pendiente por segundo', () => {
  expect(features(Array.from({ length: 20 }, (_, i) => i))).toEqual([
    19,
    9.5,
    19,
    Math.sqrt(33.25),
    1,
    5,
    17,
    5,
    0,
    1,
    0.35,
    0.35,
    1,
    0,
    29,
    19,
    1,
    2,
    0,
    0,
    0,
  ])
  expect(features(Array(20).fill(0))).toEqual([...Array(13).fill(0), 1, ...Array(6).fill(0), 21])
  expect(() => features([0])).toThrow()
})
test('interrupciones, segundos ausentes y cambio de capacidad invalidan las ventanas y el futuro', () => {
  for (const change of [{ load: null }, { signature: 'otra' }, { t: 50 }]) {
    const broken = points.map((p, i) => (i === 15 ? { ...p, ...change } : p))
    expect(sequence(broken.slice(0, 20))).toHaveLength(4)
    expect(label(broken.slice(10, 21))).toBeNull()
  }
  const edit = record(peak, { kind: 'capacity', t: 20, id: peak.links[0].id, capacityMbps: 101 })
  expect(observe(simulate(edit, 20))[0].signature).not.toBe(points[19].signature)
})
test('una ruta distinta aguas abajo reinicia solo las direcciones afectadas', () => {
  const base = parseScenario(raw)
  base.links.push({ ...base.links[0], id: 'bc', a: 'b', b: 'c', delayMs: 1 })
  const network = record(base, { kind: 'linkState', id: 'bd', up: false, t: 1 })
  const before = observe(simulate(network))
  const after = observe(simulate(network, 1))
  expect(before[0].load).toBe(after[0].load)
  expect(before[0].signature).not.toBe(after[0].signature)
  expect(before[1].signature).toBe(after[1].signature)
})

test('una rampa sostenida proyecta el cruce sin consultar la demanda futura', () => {
  const vector = features(Array.from({ length: 20 }, (_, i) => 0.42 + i * 0.02))
  expect(vector[14]).toBeCloseTo(1)
  expect(vector[15]).toBe(19)
})
