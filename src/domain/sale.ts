import { z } from 'zod'

// Supuestos editables de la tienda de ejemplo. kB y Mbps decimales.
export const saleDefaults = { users: 1000, orders: 10, pageKB: 250, interval: 20, orderKB: 250 }
export type Sale = typeof saleDefaults
export const peakStart = 25
export const peakEnd = 45

export function saleTraffic({ users, orders, pageKB, interval, orderKB }: Sale) {
  const browsing = (((users * pageKB) / interval) * 8) / 1000
  const checkout = (orders * orderKB * 8) / 1000
  return { browsing, checkout, total: browsing + checkout }
}

export const saleSchema = z
  .object({
    users: z.int().nonnegative(),
    orders: z.number().nonnegative(),
    pageKB: z.number().positive(),
    interval: z.number().positive(),
    orderKB: z.number().positive(),
  })
  .refine((s) => saleTraffic(s).total <= 100000, 'El pico supera los 100 000 Mbps por demanda.')

export function saleProfile(sale: Sale) {
  const { total } = saleTraffic(sale)
  return [
    { t: 0, mbps: total / 2 },
    { t: 15, mbps: (total * 95) / 120 },
    { t: peakStart, mbps: total },
    { t: peakEnd, mbps: total / 2 },
  ]
}
