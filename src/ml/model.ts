import { z } from 'zod'
import { WINDOW, HORIZON, names } from './windows'
// Cada bifurcación solo puede consultar un atributo conocido y avanzar en el árbol.
const leaf = z.tuple([z.number()])
const branch = z.tuple([
  z
    .int()
    .min(0)
    .max(names.length - 1),
  z.number(),
  z.int(),
  z.int(),
])
const tree = z
  .array(z.union([leaf, branch]))
  .min(1)
  .max(63)
  .refine((nodes) =>
    nodes.every(
      (n, i) =>
        n.length === 1 ||
        (i < n[2] && n[2] < nodes.length && i < n[3] && n[3] < nodes.length && n[2] !== n[3]),
    ),
  )
const schema = z.object({
  version: z.literal(3),
  gain: z.number().positive(),
  offset: z.number(),
  window: z.literal(WINDOW),
  horizon: z.literal(HORIZON),
  names: z
    .array(z.string())
    .length(names.length)
    .refine((values) => names.every((name, i) => name === values[i])),
  trees: z.array(tree).min(1).max(400),
  intercept: z.number(),
  threshold: z.number().min(0).max(1),
  preferred: z.enum(['boosted', 'reference']),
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
  const values = x.map((v) => Math.round(v * 1e8) / 1e8)
  let logit = model.intercept
  for (const nodes of model.trees) {
    let node = nodes[0]
    while (node.length === 4) {
      const [feature, threshold, left, right] = node
      node = nodes[values[feature] <= threshold ? left : right]
    }
    logit += node[0]
  }
  const score = model.gain * logit + model.offset
  return score >= 0 ? 1 / (1 + Math.exp(-score)) : Math.exp(score) / (1 + Math.exp(score))
}
