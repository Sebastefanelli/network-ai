import { parseScenario, type Scenario } from './scenario'
export type Session = { scenario: Scenario; t: number }
let connection: Promise<IDBDatabase> | undefined
function database() {
  return (connection ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('network-ai', 1)
    request.onupgradeneeded = () => request.result.createObjectStore('sessions')
    request.onsuccess = () => resolve(request.result)
    request.onblocked = request.onerror = () => reject(new Error('Almacenamiento no disponible'))
  }))
}
export async function load(): Promise<Session | undefined> {
  const db = await database()
  const saved = await new Promise<{ raw: string; t: number } | undefined>((resolve, reject) => {
    const request = db.transaction('sessions').objectStore('sessions').get('current')
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
  if (!saved) return
  return {
    scenario: parseScenario(saved.raw),
    t: Number.isInteger(saved.t) && saved.t >= 0 && saved.t < 600 ? saved.t : 0,
  }
}
export async function save({ scenario, t }: Session) {
  const db = await database()
  return new Promise<void>((resolve, reject) => {
    const tx = db.transaction('sessions', 'readwrite')
    tx.oncomplete = () => resolve()
    tx.onabort = () => reject(tx.error)
    tx.objectStore('sessions').put({ raw: JSON.stringify(scenario), t }, 'current')
  })
}
export async function readFile(file: File) {
  if (file.size > 2 * 1024 * 1024) throw new Error('El máximo es 2 MiB')
  return parseScenario(await file.text())
}
export function download(scenario: Scenario) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([JSON.stringify(scenario)], { type: 'application/json' }))
  a.download = 'network-ai.json'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}
