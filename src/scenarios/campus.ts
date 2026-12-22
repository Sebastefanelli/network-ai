import type { Scenario } from '../domain/scenario'
export const campus: Scenario = {
  schemaVersion: 1,
  id: 'campus',
  name: 'Dos redes con IPv4',
  seed: 42,
  advanced: true,
  nodes: [
    {
      id: 'pc',
      name: 'PC',
      kind: 'client',
      up: true,
      x: 0,
      y: 180,
      ip: { kind: 'host', address: '192.168.1.10', prefix: 24, gateway: '192.168.1.1' },
    },
    {
      id: 'r1',
      name: 'Router A',
      kind: 'router',
      up: true,
      x: 190,
      y: 40,
      ip: {
        kind: 'router',
        ports: [
          { link: 'lan1', address: '192.168.1.1', prefix: 24 },
          { link: 'wan', address: '10.0.0.1', prefix: 30 },
        ],
        routes: [{ network: '192.168.2.0', prefix: 24, via: '10.0.0.2' }],
      },
    },
    {
      id: 'r2',
      name: 'Router B',
      kind: 'router',
      up: true,
      x: 390,
      y: 40,
      ip: {
        kind: 'router',
        ports: [
          { link: 'wan', address: '10.0.0.2', prefix: 30 },
          { link: 'lan2', address: '192.168.2.1', prefix: 24 },
        ],
        routes: [{ network: '192.168.1.0', prefix: 24, via: '10.0.0.1' }],
      },
    },
    {
      id: 'web',
      name: 'Servidor',
      kind: 'server',
      up: true,
      x: 580,
      y: 180,
      ip: { kind: 'host', address: '192.168.2.10', prefix: 24, gateway: '192.168.2.1' },
    },
  ],
  links: [
    { id: 'lan1', a: 'pc', b: 'r1', capacityMbps: 100, delayMs: 1, up: true },
    { id: 'wan', a: 'r1', b: 'r2', capacityMbps: 100, delayMs: 5, up: true },
    { id: 'lan2', a: 'r2', b: 'web', capacityMbps: 100, delayMs: 1, up: true },
  ],
  flows: [{ id: 'web', from: 'pc', to: 'web', profile: [{ t: 0, mbps: 40 }] }],
  events: [],
}
