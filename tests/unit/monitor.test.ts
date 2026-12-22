import { test, expect } from 'vitest'
import raw from '../../public/ml/model.json'
import { parseModel } from '../../src/ml/model'
import { advanceForecast, type Forecast } from '../../src/ml/forecast'
import { diagnose } from '../../src/ml/monitor'
import { parseScenario, type Scenario } from '../../src/domain/scenario'
import { record } from '../../src/domain/edit'
import { simulate } from '../../src/engine/simulate'
import { recommendations } from '../../src/engine/recommendations'
import { office } from '../../src/scenarios/office'

function run(base: Scenario, t: number, model = parseModel(raw)) {
  let history: Forecast = new Map()
  for (let i = 0; i <= t; i++) history = advanceForecast(history, simulate(base, i), model)
  return diagnose(simulate(base, t), history)
}
test('los dos accesos a la web comparten el enlace de 100 Mbps y el respaldo cambia la ruta', () => {
  const base = parseScenario(JSON.stringify(office))
  const first = simulate(base)
  expect(first.links.find((l) => l.id === 'ra')?.forward.demand).toBe(60)
  expect(first.flows.find((f) => f.id === 'visitas')?.path).toEqual(['users', 'b', 'r', 'a', 'web'])
  const cut = simulate(record(base, { id: 'ra', kind: 'linkState', up: false, t: 0 }))
  expect(cut.flows.find((f) => f.id === 'visitas')?.path).toEqual(['users', 'b', 'a', 'web'])
  expect(run(base, 18).issues).toHaveLength(0)
  const warning = run(base, 20)
  expect(warning.issues).toHaveLength(1)
  expect(warning.issues[0]).toMatchObject({
    id: 'ra',
    kind: 'risk',
    direction: 'forward',
    load: 0.95,
  })
  expect(run(base, 20, null).issues[0].kind).toBe('reference')
  expect(run(base, 25).issues[0].kind).toBe('overload')
  const after = simulate(base, 30)
  expect(after.totals.unmet).toBeCloseTo(20)
  expect(recommendations(base, after).options[0].gain).toBeCloseTo(20)
})
test('evalúa ambos sentidos de una red propia e invalida la predicción si cambia la capacidad', () => {
  const other = {
    ...office,
    id: 'custom',
    links: office.links.map((l) => ({ ...l, a: l.b, b: l.a })),
  }
  expect(run(other, 20).issues[0]).toMatchObject({ direction: 'reverse', kind: 'risk' })
  expect(
    run(record(other, { kind: 'capacity', id: 'ra', capacityMbps: 200, t: 20 }), 20).issues,
  ).toEqual([])
  expect(
    run(record(other, { kind: 'linkState', id: 'ra', up: false, t: 20 }), 20).issues.some(
      (i) => i.id === 'ra' && i.kind === 'down',
    ),
  ).toBe(true)
})

test('tras el corte separa la saturación observada del pronóstico nuevo', () => {
  const base = record(office, { id: 'ra', kind: 'linkState', up: false, t: 25 })
  const now = run(base, 25)
  expect(now.issues.some((i) => i.kind === 'overload' && i.id === 'ab')).toBe(true)
  expect(now.samples).toBe(1)
  const ready = run(base, 44)
  expect(ready.samples).toBe(20)
  expect(ready.highest?.id).toBe('ab')
  expect(ready.highest?.score).toBeGreaterThan(0.9)
  expect(run(base, 44, null).highest).toBeUndefined()
})

test('oficina distingue el riesgo a 10 s de la demanda presente y no lee el salto futuro', () => {
  const flat = structuredClone(office)
  for (const flow of flat.flows) flow.profile = flow.profile.filter((p) => p.t < 25)
  for (const [i, score] of [48.88, 76.61, 85.65, 91.53, 95.74, 99.07].entries()) {
    const t = i + 20
    const current = run(office, t).highest!
    expect(current).toMatchObject({ id: 'ra', direction: 'forward', alert: true })
    expect(current.score * 100).toBeCloseTo(score, 2)
    expect(simulate(office, t).links.find((l) => l.id === 'ra')!.forward.demand).toBe(
      t < 25 ? 95 : 120,
    )
    if (t < 25) expect(run(flat, t).highest).toEqual(current)
  }
})

test('anticipa el crecimiento en una red nueva con dos clientes y un cuello compartido inverso', () => {
  const base: Scenario = {
    schemaVersion: 1,
    id: 'studio',
    name: 'Estudio',
    seed: 9876,
    events: [],
    nodes: ['a', 'b', 's', 'd'].map((id, i) => ({
      id,
      name: id,
      kind: id === 's' ? 'switch' : id === 'd' ? 'server' : 'client',
      x: i * 90,
      y: 50,
      up: true,
    })),
    links: ['a', 'b', 'd'].map((a) => ({
      id: a + 's',
      a,
      b: 's',
      capacityMbps: a === 'd' ? 200 : 500,
      delayMs: 2,
      up: true,
    })),
    flows: ['a', 'b'].map((from) => ({
      id: from,
      from,
      to: 'd',
      profile: Array.from({ length: 40 }, (_, t) => ({ t, mbps: from === 'a' ? 45 : 32 + 4 * t })),
    })),
  }
  const active = run(base, 22)
  expect(active.highest).toMatchObject({ id: 'ds', direction: 'reverse', alert: true })
  expect(simulate(base, 22).totals.unmet).toBe(0)
  expect(simulate(base, 31).totals.unmet).toBe(1)
  const stable = structuredClone(base)
  stable.flows[1].profile = [{ t: 0, mbps: 120 }]
  expect(run(stable, 22).highest?.alert).toBe(false)
})

test('con el mismo pasado el riesgo debe coincidir aunque cambie el resultado futuro', () => {
  const normal = structuredClone(office)
  for (const f of normal.flows) f.profile = f.profile.filter((p) => p.t < 25)
  expect(run(normal, 20).highest).toEqual(run(office, 20).highest)
  expect(simulate(normal, 25).totals.unmet).toBe(0)
  expect(simulate(office, 25).totals.unmet).toBeGreaterThan(0)
})
