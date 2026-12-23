import { deviceLabel, flowLabel } from './sales/flowLabels'
import { saleProfile, saleSchema } from '../domain/sale'
import { Dialog } from './Dialog'
import { Profile } from './Profile'
import { useState, type FormEvent } from 'react'
import { Trash2 } from 'lucide-react'
import { deviceState, newId, record, remove, type Collection, type Device } from '../domain/edit'
import { parseScenario, type Scenario } from '../domain/scenario'
import type { Snapshot } from '../engine/simulate'

const titles = { nodes: 'Equipo', links: 'Enlace', flows: 'Demanda' }
export const devices = { client: 'Cliente', router: 'Router', switch: 'Switch', server: 'Servidor' }
export type Selection = {
  key: Collection
  id?: string
  kind?: Device['kind']
  trial?: boolean
  endpoints?: [string, string]
}
type Props = {
  configureIp: (id: string) => void
  scenario: Scenario
  step: Snapshot
  selection: Selection
  close: () => void
  change: (next: Scenario, reset: boolean) => void
}

export function Editor({ configureIp, scenario: s, selection, step, close, change }: Props) {
  const { key, kind } = selection
  const [id, setId] = useState(selection.id ?? '')
  const [error, setError] = useState('')
  const [endpoints, setEndpoints] = useState<{ from?: string; to?: string }>({})
  const node = s.nodes.find((n) => n.id === id)
  const link = step.links.find((l) => l.id === id)
  const flow = s.flows.find((f) => f.id === id)
  const from = endpoints.from ?? flow?.from ?? selection.endpoints?.[0] ?? s.nodes[0]?.id
  const to = endpoints.to ?? flow?.to ?? selection.endpoints?.[1] ?? s.nodes[1]?.id
  const current = deviceState(s, step.t).find((n) => n.id === id)
  const title = titles[key]
  const needsEndpoints = key !== 'nodes' && s.nodes.length < 2
  const type = (key === 'nodes' ? node?.kind : undefined) ?? kind ?? 'router'
  const slot = s.nodes.length
  function apply(next: Scenario, reset: boolean) {
    const validated = parseScenario(JSON.stringify(next))
    if (
      reset &&
      !confirm(
        'Este cambio reinicia el historial en 0 s. Los eventos compatibles se conservan. ¿Continuar?',
      )
    )
      return
    change(validated, reset)
    close()
  }
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const data = new FormData(e.currentTarget)
    const text = (key: string) => String(data.get(key))
    const value = (key: string) => Number(data.get(key))
    const a = text('a'),
      b = text('b')
    try {
      if (key === 'nodes') {
        const next: Device = {
          id: id || newId(s.nodes, 'n'),
          ip: node?.kind === text('kind') ? node.ip : undefined,
          kind: text('kind') as Device['kind'],
          name: text('name').trim(),
          x: value('x'),
          y: value('y'),
          up: node?.up ?? true,
        }
        apply(
          { ...s, nodes: node ? s.nodes.map((n) => (n.id === id ? next : n)) : [...s.nodes, next] },
          !node || node.kind !== next.kind,
        )
      } else if (key === 'links') {
        const capacityMbps = value('capacity'),
          delayMs = value('delay')
        if (!link) {
          apply(
            {
              ...s,
              links: [
                ...s.links,
                { id: newId(s.links, 'l'), a, b, capacityMbps, delayMs, up: true },
              ],
            },
            true,
          )
        } else if (delayMs !== link.delayMs || capacityMbps !== link.capacityMbps) {
          const retimed = delayMs !== link.delayMs
          const next = retimed
            ? { ...s, links: s.links.map((l) => (l.id === id ? { ...l, delayMs } : l)) }
            : s
          apply(
            capacityMbps === link.capacityMbps
              ? next
              : record(next, { kind: 'capacity', id, t: step.t, capacityMbps }),
            retimed,
          )
        } else close()
      } else {
        const settings = data.get('sale')
        if (settings === '') throw new Error('Revisá los valores del pico antes de guardar.')
        const sale = settings ? saleSchema.parse(JSON.parse(String(settings))) : undefined
        const seconds = data.getAll('t')
        const profile = sale
          ? saleProfile(sale)
          : data.getAll('mbps').map((mbps, i) => ({ t: Number(seconds[i]), mbps: Number(mbps) }))
        const next = { id: id || newId(s.flows, 'f'), from: a, to: b, profile, sale }
        apply(
          { ...s, flows: flow ? s.flows.map((f) => (f.id === id ? next : f)) : [...s.flows, next] },
          true,
        )
      }
    } catch (err) {
      setError((err as Error).message)
    }
  }
  function erase() {
    const { next, removed } = remove(s, key, id)
    if (
      confirm(
        'Eliminar ' +
          title.toLowerCase() +
          ' ' +
          id +
          ' y reiniciar el historial en 0 s. ' +
          (removed.length ? 'Se quitarán también estas referencias: ' + removed.join(', ') : '') +
          ' ¿Continuar?',
      )
    ) {
      change(next, true)
      close()
    }
  }
  const options = s.nodes.map((n) => (
    <option key={n.id} value={n.id}>
      {key === 'flows' ? deviceLabel(s, n.id) : n.name + ' (' + n.id + ')'}
    </option>
  ))
  return (
    <Dialog className="editor" title={title} close={close}>
      <label>
        Seleccionar {title.toLowerCase()}
        <select
          value={id}
          onChange={(e) => {
            setEndpoints({})
            setId(e.target.value)
            setError('')
          }}
        >
          <option value="">Crear {title.toLowerCase()}</option>
          {s[key].map((item) => (
            <option key={item.id} value={item.id}>
              {'from' in item
                ? flowLabel(s, item)
                : item.id + ' · ' + ('name' in item ? item.name : item.a + ' ↔ ' + item.b)}
            </option>
          ))}
        </select>
      </label>
      {key === 'flows' && (
        <p className="flow-help">
          La lista muestra los recorridos guardados y cómo se calcula su tráfico. Elegí uno o creá
          una demanda entre dos equipos.
        </p>
      )}
      {key === 'nodes' && current && (
        <p className="node-state">
          {current.up ? 'Operativo' : 'Apagado'} · Equipo {current.id} · {step.t} s
        </p>
      )}
      {s.advanced && key === 'nodes' && node && node.kind !== 'switch' && (
        <button className="reset" onClick={() => configureIp(node.id)}>
          Configurar IP de {node.name}
        </button>
      )}
      {needsEndpoints ? (
        <p>Agregá al menos dos equipos antes de continuar.</p>
      ) : (
        <form key={id} onSubmit={submit}>
          {selection.trial && (
            <p className="hint">
              Para probar la IA necesitás tráfico. Elegí los equipos, definí los Mbps o usá el pico
              de ejemplo. Guardá la demanda y volvé a pulsar Probar IA.
            </p>
          )}
          {key === 'nodes' ? (
            <>
              <label>
                Nombre
                <input
                  name="name"
                  required
                  defaultValue={node?.name ?? devices[type] + ' ' + (slot + 1)}
                />
              </label>
              <label>
                Tipo
                <select name="kind" defaultValue={type}>
                  {Object.entries(devices).map(([value, label]) => (
                    <option value={value} key={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              <div className="fields">
                <label>
                  Posición X
                  <input
                    name="x"
                    type="number"
                    required
                    step="any"
                    defaultValue={node?.x ?? 40 + (slot % 4) * 230}
                  />
                </label>
                <label>
                  Posición Y
                  <input
                    name="y"
                    type="number"
                    required
                    step="any"
                    defaultValue={node?.y ?? 50 + Math.floor(slot / 4) * 370}
                  />
                </label>
              </div>
              {current && (
                <button
                  type="button"
                  onClick={() =>
                    apply(record(s, { t: step.t, kind: 'nodeState', id, up: !current.up }), false)
                  }
                >
                  {current.up ? 'Apagar' : 'Encender'} equipo en {step.t} s
                </button>
              )}
            </>
          ) : (
            <>
              <div className="fields">
                <label>
                  Origen
                  <select
                    name="a"
                    onChange={(e) => setEndpoints({ ...endpoints, from: e.target.value })}
                    disabled={key === 'links' && !!id}
                    defaultValue={
                      key === 'links'
                        ? (link?.a ?? selection.endpoints?.[0] ?? s.nodes[0]?.id)
                        : from
                    }
                  >
                    {options}
                  </select>
                </label>
                <label>
                  Destino
                  <select
                    name="b"
                    onChange={(e) => setEndpoints({ ...endpoints, to: e.target.value })}
                    disabled={key === 'links' && !!id}
                    defaultValue={
                      key === 'links' ? (link?.b ?? selection.endpoints?.[1] ?? s.nodes[1]?.id) : to
                    }
                  >
                    {options}
                  </select>
                </label>
              </div>
              {key === 'links' ? (
                <>
                  <div className="fields">
                    <label>
                      Capacidad (Mbps)
                      <input
                        name="capacity"
                        type="number"
                        min="0"
                        max="100000"
                        step="any"
                        required
                        defaultValue={id ? link?.capacityMbps : 100}
                      />
                    </label>
                    <label>
                      Retardo (ms)
                      <input
                        name="delay"
                        type="number"
                        min="0"
                        max="10000"
                        step="any"
                        required
                        defaultValue={link?.delayMs ?? 5}
                      />
                    </label>
                  </div>
                  {link && (
                    <p>
                      La capacidad se registra en {step.t} s. Cambiar el retardo reinicia el
                      historial.
                    </p>
                  )}
                </>
              ) : (
                <Profile
                  base={s}
                  route={{ id: id || newId(s.flows, 'f'), from, to }}
                  settings={flow?.sale}
                  initial={flow?.profile ?? [{ t: 0, mbps: 20 }]}
                />
              )}
            </>
          )}
          {error && <p role="alert">{error}</p>}
          <button className="action" type="submit">
            {id ? 'Guardar cambios' : 'Agregar ' + title.toLowerCase()}
          </button>
          {id && (
            <button type="button" className="delete" onClick={erase}>
              <Trash2 />
              Eliminar {title.toLowerCase()}
            </button>
          )}
        </form>
      )}
    </Dialog>
  )
}
