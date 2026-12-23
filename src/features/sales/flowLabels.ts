import type { Scenario } from '../../domain/scenario'
import type { Flow } from '../../domain/edit'
import { activities } from './activities'

export function deviceLabel(base: Scenario, id: string) {
  const node = base.nodes.find((n) => n.id === id)
  if (!node) return id
  return base.nodes.some((n) => n.id !== id && n.name === node.name)
    ? node.name + ' (' + id + ')'
    : node.name
}

export function activityLabel(sale: Flow['sale']) {
  if (!sale) return 'Mbps manuales'
  if (!sale.activity) return 'Personalizado'
  return sale.activity === 'mixed' ? 'Actividades combinadas' : activities[sale.activity].name
}

export function flowLabel(base: Scenario, flow: Flow) {
  const path = deviceLabel(base, flow.from) + ' → ' + deviceLabel(base, flow.to)
  const same = base.flows.filter((f) => f.from === flow.from && f.to === flow.to)
  const index = same.length > 1 ? ' #' + (same.findIndex((f) => f.id === flow.id) + 1) : ''
  return path + index + ' · ' + activityLabel(flow.sale)
}
