import { comparePrevention } from '../engine/diversion'

self.onmessage = ({ data }: MessageEvent<Parameters<typeof comparePrevention>>) =>
  self.postMessage(comparePrevention(...data))
