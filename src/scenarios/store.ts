import type { Scenario } from '../domain/scenario'

export const blackFriday = [
  { t: 0, mbps: 60 },
  { t: 15, mbps: 95 },
  { t: 25, mbps: 120 },
  { t: 45, mbps: 60 },
]

export const store: Scenario = {
  schemaVersion: 1,
  id: 'store',
  name: 'Tienda · Black Friday',
  seed: 42,
  nodes: [
    { id: 'buyers', name: 'Compradores', kind: 'client', x: 0, y: 150, up: true },
    { id: 'primary', name: 'Principal', kind: 'router', x: 270, y: 0, up: true },
    { id: 'backup', name: 'Respaldo', kind: 'router', x: 270, y: 300, up: true },
    { id: 'shop', name: 'Tienda web', kind: 'server', x: 540, y: 150, up: true },
  ],
  links: [
    { id: 'main', a: 'buyers', b: 'primary', capacityMbps: 100, delayMs: 2, up: true },
    { id: 'web', a: 'primary', b: 'shop', capacityMbps: 200, delayMs: 3, up: true },
    { id: 'reserve', a: 'buyers', b: 'backup', capacityMbps: 150, delayMs: 4, up: true },
    { id: 'alt', a: 'backup', b: 'shop', capacityMbps: 150, delayMs: 4, up: true },
  ],
  flows: [{ id: 'sales', from: 'buyers', to: 'shop', profile: blackFriday }],
  events: [],
}
