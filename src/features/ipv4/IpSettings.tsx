import { useState, type FormEvent } from 'react'
import { Settings2, Plus, Trash2 } from 'lucide-react'
import { Dialog } from '../Dialog'
import type { Scenario } from '../../domain/scenario'
import { ipv4, mask, readPrefix, type IpConfig, type StaticRoute } from '../../domain/ipv4'
import './ip.css'

export function IpMode({
  base,
  toggle,
  open,
}: {
  base: Scenario
  toggle: () => void
  open: () => void
}) {
  return (
    <div className="ip-mode">
      <div role="group" aria-label="Modo de ping">
        <button aria-pressed={!base.advanced} onClick={() => base.advanced && toggle()}>
          Simple
        </button>
        <button aria-pressed={!!base.advanced} onClick={() => !base.advanced && toggle()}>
          Avanzado
        </button>
      </div>
      {base.advanced && (
        <button
          className="ip-open"
          onClick={open}
          disabled={!base.nodes.some((n) => n.kind !== 'switch')}
        >
          <Settings2 size={16} />
          Configurar IP
        </button>
      )}
      <small>
        {base.advanced
          ? 'El ping usa IPv4. Los Mbps se simulan por topología.'
          : 'Ping por cables · Avanzado usa IP y rutas.'}
      </small>
    </div>
  )
}

type Props = { base: Scenario; initial: string; close: () => void; save: (s: Scenario) => void }
export function IpSettings({ base, initial, close, save }: Props) {
  const choices = base.nodes.filter((n) => n.kind !== 'switch')
  const [id, select] = useState(initial || choices[0].id)
  return (
    <Dialog title="Configurar IPv4" className="editor ip-settings" close={close}>
      <label>
        Equipo IPv4
        <select value={id} onChange={(e) => select(e.target.value)}>
          {choices.map((n) => (
            <option key={n.id} value={n.id}>
              {n.name} · {n.id}
              {!n.ip ? ' · Sin IP' : ''}
            </option>
          ))}
        </select>
      </label>
      <IpForm key={id} base={base} id={id} save={save} />
    </Dialog>
  )
}

function addressFields(key: string, ip?: { address: string; prefix: number }) {
  return (
    <div className="fields">
      <label>
        Dirección IP
        <input
          name={'ip' + key}
          placeholder="192.168.1.10"
          defaultValue={ip?.address}
          inputMode="decimal"
        />
      </label>
      <label>
        Máscara
        <input name={'mask' + key} defaultValue={ip ? mask(ip.prefix) : '/24'} placeholder="/24" />
      </label>
    </div>
  )
}
function IpForm({ base, id, save }: { base: Scenario; id: string; save: (s: Scenario) => void }) {
  const node = base.nodes.find((n) => n.id === id)!
  const router = node.kind === 'router'
  const host = node.ip?.kind === 'host' ? node.ip : undefined
  const config = node.ip?.kind === 'router' ? node.ip : undefined
  const wires = base.links.filter((l) => l.a === id || l.b === id)
  const [rows, setRows] = useState<{ key: number; route?: StaticRoute }[]>(
    () => config?.routes.map((route, key) => ({ key, route })) ?? [],
  )
  const [error, setError] = useState('')
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const data = new FormData(e.currentTarget)
    const text = (name: string) => String(data.get(name) ?? '').trim()
    function prefix(name: string, route = false) {
      const n = readPrefix(text(name))
      if (n < (route ? 0 : 1) || n > (route ? 32 : 30))
        throw Error(
          route
            ? 'En rutas usá /0 a /32 o una máscara continua.'
            : 'Máscara inválida. Usá /1 a /30 o una máscara continua como 255.255.255.0.',
        )
      return n
    }
    try {
      let ip: IpConfig | undefined
      if (router) {
        const ports = wires.flatMap((l, i) =>
          text('ip' + i)
            ? [{ address: text('ip' + i), prefix: prefix('mask' + i), link: l.id }]
            : [],
        )
        const routes = rows.map(({ key }) => ({
          network: text('network' + key),
          prefix: prefix('prefix' + key, true),
          via: text('via' + key),
        }))
        ip = { kind: 'router', ports, routes }
      } else if (text('ip') || text('gateway')) {
        ip = { kind: 'host', address: text('ip'), prefix: prefix('mask'), gateway: text('gateway') }
      }
      if (ip) {
        const check = ipv4.safeParse(ip)
        if (!check.success) {
          const issue = check.error.issues[0]
          const [field, index] = issue.path
          const label =
            field === 'routes'
              ? 'Ruta ' + (Number(index) + 1)
              : field === 'ports'
                ? 'Interfaz ' + (Number(index) + 1)
                : field === 'gateway'
                  ? 'Gateway'
                  : 'IPv4'
          throw Error(
            label +
              ' · ' +
              (issue.code === 'invalid_union'
                ? 'Usá una IP válida o dejá el gateway vacío.'
                : issue.message),
          )
        }
      }
      save({ ...base, nodes: base.nodes.map((n) => (n.id === id ? { ...n, ip } : n)) })
    } catch (err) {
      setError((err as Error).message)
    }
  }
  return (
    <form onSubmit={submit}>
      <p className="ip-hint">
        {router
          ? 'Cada cable tiene su propia IP. Dejá en blanco las interfaces sin usar. Las redes conectadas se conocen automáticamente.'
          : 'Usá una IP única y una máscara como /24 o 255.255.255.0. Para salir de esta red, el gateway debe ser la IP del router de tu lado.'}
      </p>
      {router ? (
        <>
          {!wires.length && (
            <p>Conectá un cable al router para que aparezca su primera interfaz.</p>
          )}
          {wires.map((l, i) => (
            <fieldset key={l.id}>
              <legend>
                Hacia {base.nodes.find((n) => n.id === (l.a === id ? l.b : l.a))!.name} · {l.id}
              </legend>
              {addressFields(
                String(i),
                config?.ports.find((p) => p.link === l.id),
              )}
            </fieldset>
          ))}
          <h3>Rutas estáticas</h3>
          <p>
            Indicá la red de destino y la IP del router vecino. Para la ruta por defecto usá 0.0.0.0
            con /0.
          </p>
          {rows.map(({ key, route }, i) => (
            <fieldset key={key}>
              <legend>Ruta {i + 1}</legend>
              <div className="fields">
                <label>
                  Red de destino
                  <input
                    required
                    name={'network' + key}
                    placeholder="192.168.2.0"
                    defaultValue={route?.network}
                  />
                </label>
                <label>
                  Máscara de ruta
                  <input
                    required
                    name={'prefix' + key}
                    defaultValue={'/' + (route?.prefix ?? 24)}
                  />
                </label>
              </div>
              <label>
                Siguiente salto
                <input
                  required
                  name={'via' + key}
                  placeholder="10.0.0.2"
                  defaultValue={route?.via}
                />
              </label>
              <button
                type="button"
                className="delete"
                onClick={() => setRows(rows.filter((r) => r.key !== key))}
              >
                <Trash2 size={16} />
                Quitar ruta {i + 1}
              </button>
            </fieldset>
          ))}
          <button
            type="button"
            disabled={rows.length >= 64}
            onClick={() => setRows([...rows, { key: (rows.at(-1)?.key ?? -1) + 1 }])}
          >
            <Plus size={16} />
            Agregar ruta
          </button>
        </>
      ) : (
        <>
          {addressFields('', host)}
          <label>
            Gateway predeterminado
            <input
              name="gateway"
              placeholder="Opcional · 192.168.1.1"
              defaultValue={host?.gateway}
            />
          </label>
        </>
      )}
      {error && <p role="alert">{error}</p>}
      <button className="action">Guardar IPv4</button>
    </form>
  )
}
