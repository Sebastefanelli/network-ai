import { expect, test } from 'vitest'
import { record } from '../../src/domain/edit'
import { parseScenario } from '../../src/domain/scenario'
import { office } from '../../src/scenarios/office'
import { peak } from '../../src/scenarios/peak'
import studio from '../../src/scenarios/studio.json?raw'
import { simulate } from '../../src/engine/simulate'
import { proposedCapacity, testCapacity } from '../../src/engine/prevention'

test('oficina compara los mismos diez segundos sin tocar el original y reproduce el cambio', () => {
  const base = structuredClone(office)
  const result = testCapacity(base, 20, 'ra', 'forward', 200)
  expect(result.before).toMatchObject({ peak: 1.2, first: 25, seconds: 6 })
  expect(result.after).toMatchObject({ peak: 0.6, seconds: 0 })
  expect(result.outcome).toBe('prevented')
  expect(result.rows).toHaveLength(10)
  expect(result.rows[4].gain).toBeCloseTo(20)
  expect(base).toEqual(office)
  const replay = record(base, result.event)
  for (const row of result.rows)
    expect(simulate(replay, row.t).links.find((l) => l.id === 'ra')!.forward.load).toBe(row.after)
})
test('llegar justo al límite sigue siendo saturación aunque no se pierdan Mbps', () => {
  const trial = testCapacity(office, 20, 'ra', 'forward', 120)
  expect(trial.outcome).toBe('insufficient')
  expect(trial.after.first).toBe(25)
  expect(testCapacity(peak, 20, 'ad', 'forward', 200).before.first).toBe(30)
})
test('dirección inversa, alertas sin cruce y límites', () => {
  const base = parseScenario(studio)
  expect(testCapacity(base, 20, 'ds', 'reverse', 400).before.first).toBe(30)
  expect(testCapacity(base, 20, 'ds', 'forward', 400).outcome).toBe('unneeded')
  for (const n of [200, 100001, Infinity, NaN])
    expect(() => testCapacity(base, 20, 'ds', 'reverse', n)).toThrow()
  expect(() => testCapacity(base, 590, 'ds', 'reverse', 400)).toThrow()
})
test('respeta cortes y cambios posteriores, sin presentar un corte como prevención', () => {
  const cut = record(office, { kind: 'linkState', t: 25, id: 'ra', up: false })
  expect(testCapacity(cut, 20, 'ra', 'forward', 200)).toMatchObject({
    down: 6,
    outcome: 'interrupted',
  })
  const changed = record(office, { kind: 'capacity', t: 28, id: 'ra', capacityMbps: 100 })
  expect(testCapacity(changed, 20, 'ra', 'forward', 200)).toMatchObject({
    override: 28,
    outcome: 'insufficient',
    after: { first: 28 },
  })
})
test('si persiste otro cuello de botella lo refleja en el caudal total', () => {
  const constrained = record(office, { kind: 'capacity', t: 22, id: 'web', capacityMbps: 90 })
  const result = testCapacity(constrained, 20, 'ra', 'forward', 200)
  expect(result.outcome).toBe('prevented')
  expect(result.remaining).toBeGreaterThan(0)
  expect(result.rows[9].gain).toBeCloseTo(0)
})

test('avisa si se evita la saturación de ida pero persiste la de vuelta', () => {
  const base = structuredClone(office)
  base.flows.push({ id: 'respuesta', from: 'web', to: 'net', profile: [{ t: 0, mbps: 210 }] })
  const result = testCapacity(base, 20, 'ra', 'forward', 200)
  expect(result).toMatchObject({ outcome: 'prevented', opposite: true })
  // El servidor también envía 25 Mbps de consultas por su enlace de 200 Mbps.
  expect(result.remaining).toBeCloseTo(35)
  const larger = record(base, { kind: 'capacity', id: 'ra', t: 20, capacityMbps: 60000 })
  const link = simulate(larger, 20).links.find((l) => l.id === 'ra')!
  expect(proposedCapacity(link)).toBe(100000)
})
