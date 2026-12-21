import type { LinkResult } from '../engine/simulate'

export function status(link: LinkResult) {
  const load = Math.max(link.forward.load ?? 0, link.reverse.load ?? 0)
  if (!link.up) return { label: 'Fuera de servicio', tone: 'red' }
  if (load >= 1) return { label: 'Saturado', tone: 'orange' }
  if (load >= 0.8) return { label: 'Cerca del límite', tone: 'gold' }
  return { label: 'Operativo', tone: 'green' }
}
const format = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 2 })
export const number = (value: number) => format.format(value)
export const percent = (value: number | null) => (value === null ? '—' : number(value * 100) + ' %')
