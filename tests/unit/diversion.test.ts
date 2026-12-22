import { expect, test } from 'vitest'
import { parseScenario } from '../../src/domain/scenario'
import { record, remove } from '../../src/domain/edit'
import { simulate } from '../../src/engine/simulate'
import { comparePrevention } from '../../src/engine/diversion'
import { office } from '../../src/scenarios/office'
import { campus } from '../../src/scenarios/campus'
import { store } from '../../src/scenarios/store'
import { peak } from '../../src/scenarios/peak'

test('Black Friday verifica el desvío sin cortar el principal, reproduce y vuelve a la carga base', () => {
  const base = parseScenario(JSON.stringify(store))
  const { route, capacity } = comparePrevention(base, 20, 'main', 'forward', 200)
  expect(route?.safe).toBe(true)
  expect(route?.after.path).toEqual(['buyers', 'backup', 'shop'])
  expect(route?.after.delay).toBe(8)
  expect(route?.after.unmet).toBe(0)
  expect(route?.before.unmet).toBe(20)
  expect(capacity?.after.peak).toBe(0.6)
  expect(route?.expanded?.delay).toBe(5)
  expect(route?.peakTime).toBe(25)
  const applied = parseScenario(JSON.stringify(record(base, route!.event)))
  simulate(applied, 20)
  const firstEvent = applied.events[0]
  expect(firstEvent.kind === 'divert' && !Object.isFrozen(firstEvent.flows)).toBe(true)
  expect(simulate(applied, 19)).toEqual(simulate(base, 19))
  expect(simulate(applied, 25).links[0].up).toBe(true)
  expect(simulate(applied, 25).flows[0].path).toEqual(route?.after.path)
  expect(simulate(applied, 25).totals.delivered).toBe(120)
  expect(simulate(applied, 45).totals.demand).toBe(60)
  expect(simulate(base, 25).totals.delivered).toBe(100)
  expect(remove(applied, 'flows', 'sales').next.events).toEqual([])
  expect(remove(applied, 'links', 'main').next.events).toEqual([])
  expect(() => parseScenario(JSON.stringify({ ...applied, flows: [] }))).toThrow()
  const cut = record(applied, { t: 26, kind: 'linkState', id: 'reserve', up: false })
  expect(simulate(cut, 26).flows[0].path).toEqual(['buyers', 'primary', 'shop'])
  expect(
    comparePrevention(record(base, cut.events[1]), 20, 'main', 'forward', 200).route?.safe,
  ).toBe(false)
})
test('evita mover el cuello de botella o perjudicar a otros envíos', () => {
  const trial = comparePrevention(office, 20, 'ra', 'forward', 200)
  expect(trial.route?.safe).toBe(false)
  const crowded = structuredClone(store)
  crowded.flows.push({ id: 'extra', from: 'buyers', to: 'backup', profile: [{ t: 0, mbps: 40 }] })
  const route = comparePrevention(crowded, 20, 'main', 'forward', 200).route
  expect(route?.safe).toBe(false)
  expect(route?.harm).toContain('extra')
  expect(route?.bottleneck?.id).toBe('reserve')
})
test('desvía solo la demanda necesaria, también en sentido inverso', () => {
  const base = structuredClone(office)
  base.links.find((l) => l.id === 'ab')!.capacityMbps = 110
  const link = base.links.find((l) => l.id === 'ra')!
  ;[link.a, link.b] = [link.b, link.a]
  const trial = comparePrevention(base, 20, 'ra', 'reverse', 120)
  expect(trial.route?.safe).toBe(true)
  expect(trial.route?.event.flows).toEqual(['visitas'])
  expect(trial.route?.after.unmet).toBe(0)
  expect(trial.capacity?.outcome).toBe('insufficient')
})
test('respeta la falta de caminos y las rutas configuradas en IPv4', () => {
  expect(comparePrevention(peak, 20, 'ad', 'forward', 200).route).toBeNull()
  expect(comparePrevention(campus, 20, 'wan', 'forward', 200).route).toBeNull()
  const base = structuredClone(store)
  base.advanced = true
  base.nodes[0].ip = { kind: 'host', address: '10.0.0.1', prefix: 24, gateway: '' }
  base.nodes.find((n) => n.id === 'shop')!.ip = {
    kind: 'host',
    address: '10.0.0.2',
    prefix: 24,
    gateway: '',
  }
  for (const n of base.nodes) if (n.kind === 'router') n.kind = 'switch'
  expect(comparePrevention(base, 20, 'main', 'forward', 200).route?.safe).toBe(true)
})
