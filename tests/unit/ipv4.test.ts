import { test, expect } from 'vitest'
import { parseScenario } from '../../src/domain/scenario'
import { remove } from '../../src/domain/edit'
import { ping } from '../../src/engine/ping'
import { campus } from '../../src/scenarios/campus'
const lab = () => parseScenario(JSON.stringify(campus))
const run = (s = lab()) => ping(s, 0, 'pc', 'web')
test('dos LAN, ida y vuelta independientes y modo simple', () => {
  const s = lab()
  expect(run(s)).toMatchObject({
    rtt: 14,
    out: ['pc', 'r1', 'r2', 'web'],
    back: ['web', 'r2', 'r1', 'pc'],
  })
  const r = s.nodes[2].ip
  if (r?.kind !== 'router') throw Error()
  r.routes = []
  expect(run(s)).toMatchObject({
    rtt: null,
    problem: { leg: 'Vuelta', node: 'r2', code: 'route' },
    out: ['pc', 'r1', 'r2', 'web'],
    back: ['web', 'r2'],
  })
  expect(run(s).problem?.fix).toContain('10.0.0.1')
  expect(run({ ...s, advanced: false }).rtt).toBe(14)
})
test('sin gateway, gateway equivocado, IP repetida, máscara y configuración faltante', () => {
  const s = lab()
  const pc = s.nodes[0].ip
  if (pc?.kind !== 'host') throw Error()
  pc.gateway = ''
  expect(run(s).problem?.code).toBe('gateway')
  pc.gateway = '192.168.1.99'
  expect(run(s).problem?.fix).toContain('192.168.1.1')
  pc.address = '192.168.1.1'
  expect(run(s).problem?.code).toBe('duplicate')
  pc.address = '192.168.1.10'
  pc.prefix = 16
  expect(run(s).problem?.code).toBe('mask')
  delete s.nodes[0].ip
  expect(run(s).problem?.node).toBe('pc')
})
test('prefijo más largo, ruta por defecto y bucle', () => {
  const s = lab()
  const a = s.nodes[1].ip,
    b = s.nodes[2].ip
  if (a?.kind !== 'router' || b?.kind !== 'router') throw Error()
  a.routes.unshift({ network: '0.0.0.0', prefix: 0, via: '10.0.0.99' })
  expect(run(s).rtt).toBe(14)
  a.routes.pop()
  expect(run(s).problem?.code).toBe('next')
  a.routes[0].via = '10.0.0.2'
  b.routes.push({ network: '192.168.2.10', prefix: 32, via: '10.0.0.1' })
  expect(run(s).problem?.code).toBe('loop')
})
test('corte físico, limpieza de interfaces e importación segura', () => {
  const s = lab()
  s.events.push({ kind: 'linkState', t: 0, id: 'wan', up: false })
  expect(run(s)).toMatchObject({ rtt: null, broken: ['wan'] })
  const clean = remove(s, 'links', 'wan').next
  expect(parseScenario(JSON.stringify(clean)).nodes[1].ip).toMatchObject({
    ports: [{ link: 'lan1' }],
  })
  const pc = s.nodes[0].ip
  if (pc?.kind !== 'host') throw Error()
  pc.address = '256.0.0.1'
  expect(() => parseScenario(JSON.stringify(s))).toThrow()
})
test('el asistente prueba la máscara y la IP sugeridas sin modificar el original', () => {
  const s = lab(),
    pc = s.nodes[0].ip
  if (pc?.kind !== 'host') throw Error()
  pc.prefix = 16
  expect(run(s).problem?.suggestion).toMatchObject({ kind: 'host', prefix: 24 })
  expect(pc.prefix).toBe(16)
  delete s.nodes[0].ip
  expect(run(s).problem?.verified).toBe(14)
})
test('switch transparente sin gateway, corte y ping entre interfaces', () => {
  const s = lab()
  expect(ping(s, 0, 'r1', 'r2', { source: 'wan', target: 'wan' }).rtt).toBe(10)
  s.nodes[1] = { ...s.nodes[1], kind: 'switch', ip: undefined }
  s.nodes[2] = { ...s.nodes[2], kind: 'switch', ip: undefined }
  s.nodes[3].ip = { kind: 'host', address: '192.168.1.20', prefix: 24, gateway: '' }
  expect(run(s).rtt).toBe(14)
  s.events.push({ kind: 'nodeState', t: 0, id: 'r1', up: false })
  expect(run(s).off).toEqual(['r1'])
})
