import type { Scenario } from '../domain/scenario'
export const peak: Scenario = {
  schemaVersion: 1,
  id: 'peak-hour',
  name: 'Hora pico',
  seed: 42,
  nodes: [
    { id: 'a', kind: 'client', name: 'Sucursal', x: 40, y: 160, up: true },
    { id: 'd', kind: 'server', name: 'Centro de datos', x: 580, y: 160, up: true },
  ],
  links: [{ id: 'ad', a: 'a', b: 'd', capacityMbps: 100, delayMs: 10, up: true }],
  flows: [
    {
      id: 'f1',
      from: 'a',
      to: 'd',
      profile: Array.from({ length: 40 }, (_, t) => ({ t, mbps: 40 + 2 * t })),
    },
  ],
  events: [],
}
