import { test, expect } from 'vitest'
import raw from '../../src/scenarios/branch-backup.json'
import { parseScenario } from '../../src/domain/scenario'
import { record } from '../../src/domain/edit'
import { simulate } from '../../src/engine/simulate'
import { routeChange, trafficOn } from '../../src/engine/traffic'

const base = parseScenario(JSON.stringify(raw))
const before = simulate(base)
const cut = record(base, { kind: 'linkState', id: 'ab', t: 0, up: false })
const after = simulate(cut)
test('un corte cambia los saltos y sólo el caudal entregado viaja por el respaldo', () => {
  const change = routeChange(before, after)
  expect(change?.flows[0]).toMatchObject({
    before: { path: ['a', 'b', 'd'], delivered: 80 },
    after: { path: ['a', 'c', 'd'], delivered: 50 },
  })
  expect(trafficOn(after.links[0])).toEqual([])
  expect(trafficOn(after.links[2])).toEqual([{ direction: 'forward', mbps: 50 }])
  expect(routeChange(after, simulate(cut, 1))).toBeUndefined()
  const offline = simulate(record(cut, { kind: 'linkState', id: 'ac', up: false, t: 0 }))
  expect(offline.links.flatMap(trafficOn)).toEqual([])
  expect(routeChange(after, offline)?.flows[0].after.path).toHaveLength(0)
  expect(routeChange(offline, before)?.flows[0].after.delivered).toBe(80)
})
test('los sentidos contrarios conservan sus propios caudales', () => {
  const reverse = { id: 'back', from: 'd', to: 'a', profile: [{ t: 0, mbps: 16 }] }
  const step = simulate({ ...base, flows: [...base.flows, reverse] })
  expect(trafficOn(step.links[0])).toEqual([
    { direction: 'forward', mbps: 80 },
    { direction: 'reverse', mbps: 16 },
  ])
})
