import { createClock, type Command } from './clock'
const receive = createClock((reply) => self.postMessage(reply))
self.onmessage = (event: MessageEvent<Command>) => receive(event.data)
