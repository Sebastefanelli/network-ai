import type { Scenario } from '../domain/scenario'
import { peakEnd, peakStart, saleTraffic, type SingleSale } from '../domain/sale'
import { distribute, planTraffic } from './simulate'

export type SaleRoute = { id: string; from: string; to: string }
export type Budget = {
  available: number
  t: number
  disconnected: boolean
  from: string
  to: string
  other: number
  capacity: number
}

export function peakTimes(base: Scenario) {
  const changes = new Set([peakStart])
  for (const { t } of base.events) if (t > peakStart && t < peakEnd) changes.add(t)
  for (const flow of base.flows)
    for (const { t } of flow.profile) if (t > peakStart && t < peakEnd) changes.add(t)
  return [...changes].sort((a, b) => a - b)
}

// La demanda editada conserva su ruta y sus desvíos pero libera su propia capacidad.
export function saleBudget(base: Scenario, selection: SaleRoute): Budget {
  const flows = base.flows.filter((f) => f.id !== selection.id)
  const network = { ...base, flows: [...flows, { ...selection, profile: [{ t: 0, mbps: 0 }] }] }
  let worst: Budget | undefined
  for (const t of peakTimes(network)) {
    const plan = planTraffic(network, t)
    const route = plan.routed.find((f) => f.id === selection.id)!
    if (route.delayMs === null || !route.hops.length)
      return {
        t,
        available: 0,
        disconnected: true,
        from: selection.from,
        to: selection.to,
        other: 0,
        capacity: 0,
      }
    const { links } = distribute(plan)
    for (const { index, forward } of route.hops) {
      const link = links[index]
      const other = (forward ? link.forward : link.reverse).demand
      const available = Math.max(0, link.capacityMbps - other)
      if (!worst || available < worst.available)
        worst = {
          t,
          available,
          other,
          capacity: link.capacityMbps,
          disconnected: false,
          from: forward ? link.a : link.b,
          to: forward ? link.b : link.a,
        }
    }
  }
  return worst!
}

// El 100 % ya cuenta como saturación. Probar enteros con la misma fórmula del perfil.
export function userLimit(available: number, sale: SingleSale) {
  let low = 0,
    high = Number.MAX_SAFE_INTEGER
  while (low < high) {
    const users = low + Math.ceil((high - low) / 2)
    if (saleTraffic({ ...sale, users }).total < available) low = users
    else high = users - 1
  }
  return low
}
