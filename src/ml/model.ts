import { z } from 'zod'
import { WINDOW, HORIZON, names } from './windows'
const vector = z.array(z.number()).length(names.length)
const schema = z.object({
  version: z.literal(2),
  gain: z.number().positive(),
  offset: z.number(),
  window: z.literal(WINDOW),
  horizon: z.literal(HORIZON),
  names: z
    .array(z.string())
    .length(names.length)
    .refine((values) => names.every((name, i) => name === values[i])),
  means: vector,
  scales: z.array(z.number().positive()).length(names.length),
  coefficients: vector,
  intercept: z.number(),
  threshold: z.number().min(0).max(1),
  preferred: z.enum(['logistic', 'reference']),
})
export type Model = z.infer<typeof schema>
export function parseModel(input: unknown) {
  return schema.safeParse(input).data ?? null
}
export async function loadModel() {
  try {
    const response = await fetch(import.meta.env.BASE_URL + 'ml/model.json', {
      signal: AbortSignal.timeout(5000),
    })
    return response.ok ? parseModel(await response.json()) : null
  } catch {
    return null
  }
}
export function probability(model: Model, x: number[]) {
  const logit = x.reduce(
    (sum, v, i) => sum + model.coefficients[i] * ((v - model.means[i]) / model.scales[i]),
    model.intercept,
  )
  const score = model.gain * logit + model.offset
  return score >= 0 ? 1 / (1 + Math.exp(-score)) : Math.exp(score) / (1 + Math.exp(score))
}
