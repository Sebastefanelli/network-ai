import { z } from 'zod'

// Supuestos editables de la tienda de ejemplo. kB y Mbps decimales.
export const saleDefaults = { users: 1000, orders: 10, pageKB: 250, interval: 20, orderKB: 250 }
export const activitySchema = z.enum(['web', 'streaming', 'calls', 'downloads'])
export type Activity = z.infer<typeof activitySchema>

// kbit/s por usuario en la dirección elegida. Las tasas son supuestos de simulación.
const ratesKbps: Record<Activity, number> = {
  web: 100,
  streaming: 5000,
  calls: 1200,
  downloads: 10000,
}
export function activityMbps(activity: Activity, users = 1) {
  return (ratesKbps[activity] * users) / 1000
}

const users = z.int().nonnegative()
const mixed = z.strictObject({
  activity: z.literal('mixed'),
  counts: z
    .record(activitySchema, users)
    .refine(
      (counts) => Object.values(counts).some((count) => count > 0),
      'Ingresá al menos un usuario.',
    ),
})
export type MixedSale = z.infer<typeof mixed>
const trafficSettings = z.union([
  mixed,
  z.strictObject({ activity: activitySchema, users }),
  z.object({
    activity: z.undefined().optional(),
    users,
    orders: z.number().nonnegative(),
    pageKB: z.number().positive(),
    interval: z.number().positive(),
    orderKB: z.number().positive(),
  }),
])
export type Sale = z.infer<typeof trafficSettings>
export type SingleSale = Exclude<Sale, MixedSale>
export const defaultActivity: SingleSale = { activity: 'web', users: 10 }

export const peakStart = 25
export const peakEnd = 45

export function saleTraffic(settings: Sale) {
  if (settings.activity === 'mixed') {
    const kbps = activitySchema.options.reduce(
      (sum, id) => sum + ratesKbps[id] * settings.counts[id],
      0,
    )
    return { browsing: activityMbps('web', settings.counts.web), checkout: 0, total: kbps / 1000 }
  }
  if (settings.activity) {
    const total = activityMbps(settings.activity, settings.users)
    return { browsing: total, checkout: 0, total }
  }
  const { users, orders, pageKB, interval, orderKB } = settings
  const browsing = (((users * pageKB) / interval) * 8) / 1000
  const checkout = (orders * orderKB * 8) / 1000
  return { browsing, checkout, total: browsing + checkout }
}

export const saleSchema = trafficSettings.refine(
  (s) => saleTraffic(s).total <= 100000,
  'El pico supera los 100 000 Mbps por demanda.',
)

export function saleProfile(sale: Sale) {
  const { total } = saleTraffic(sale)
  return [
    { t: 0, mbps: total / 2 },
    { t: 15, mbps: (total * 95) / 120 },
    { t: peakStart, mbps: total },
    { t: peakEnd, mbps: total / 2 },
  ]
}
