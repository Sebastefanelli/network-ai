import { saleBudget } from '../engine/sales'

self.onmessage = ({ data }: MessageEvent<Parameters<typeof saleBudget>>) =>
  self.postMessage(saleBudget(...data))
