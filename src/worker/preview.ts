import { preview } from '../engine/preview'
self.onmessage = ({ data }: MessageEvent<Parameters<typeof preview>>) =>
  self.postMessage(preview(...data))
