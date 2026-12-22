import { testCapacity } from '../engine/prevention'

self.onmessage = ({ data }: MessageEvent<Parameters<typeof testCapacity>>) =>
  self.postMessage(testCapacity(...data))
