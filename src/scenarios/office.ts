import type { Scenario, Link } from '../domain/scenario'
import type { Device, Flow } from '../domain/edit'

const device = (id: string, name: string, kind: Device['kind'], x: number, y: number): Device => ({
  id,
  name,
  kind,
  x,
  y,
  up: true,
})
const cable = (id: string, a: string, b: string, capacityMbps = 200, delayMs = 1): Link => ({
  id,
  a,
  b,
  capacityMbps,
  delayMs,
  up: true,
})
const traffic = (id: string, from: string, to: string, mbps: number): Flow => ({
  id,
  from,
  to,
  profile: [{ t: 0, mbps }],
})

// La conexión entre switches tarda más que pasar por el router. Queda como respaldo.
export const office: Scenario = {
  schemaVersion: 1,
  id: 'office',
  name: 'Red de oficina',
  seed: 42,
  events: [],
  nodes: [
    device('net', 'Internet', 'client', 0, 225),
    device('r', 'Router principal', 'router', 190, 225),
    device('a', 'Switch A', 'switch', 400, 80),
    device('b', 'Switch B', 'switch', 400, 370),
    device('web', 'Servidor web', 'server', 620, 0),
    device('db', 'Base de datos', 'server', 620, 150),
    device('users', 'Usuarios', 'client', 620, 300),
    device('files', 'Servidor de archivos', 'server', 620, 450),
  ],
  links: [
    cable('wan', 'net', 'r', 200, 10),
    cable('ra', 'r', 'a', 100, 2),
    cable('rb', 'r', 'b', 200, 2),
    cable('ab', 'a', 'b', 80, 8),
    cable('web', 'a', 'web'),
    cable('db', 'a', 'db'),
    cable('us', 'b', 'users'),
    cable('arch', 'b', 'files'),
  ],
  flows: [
    traffic('internet', 'net', 'web', 20),
    {
      ...traffic('visitas', 'users', 'web', 40),
      profile: [
        { t: 0, mbps: 40 },
        { t: 15, mbps: 75 },
        { t: 25, mbps: 100 },
      ],
    },
    traffic('consultas', 'web', 'db', 25),
    traffic('archivos', 'users', 'files', 30),
  ],
}
