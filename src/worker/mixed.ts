import { previewMix } from '../ml/mixed'

self.onmessage = ({ data }: MessageEvent<Parameters<typeof previewMix>>) =>
  self.postMessage(previewMix(...data))
