import { useEffect, useState } from 'react'
import { Send, Repeat2 } from 'lucide-react'
import type { Scenario } from '../../domain/scenario'
import { ping, type Hop, type Probe } from '../../engine/ping'
import type { LinkResult } from '../../engine/simulate'
import type { Forecast } from '../../ml/forecast'
import { HORIZON, WINDOW } from '../../ml/windows'
import { number, percent } from '../status'
import './ping.css'

export function usePing(base: Scenario, time: number, enabled: boolean) {
  const [from, start] = useState('')
  const [to, end] = useState('')
  const [run, setRun] = useState<{
    base: Scenario
    time: number
    from: string
    to: string
    probe: Probe
  }>()
  const probe =
    enabled && run?.base === base && run.time === time && run.from === from && run.to === to
      ? run.probe
      : undefined
  const [index, step] = useState(0)
  const hop = probe?.hops[index]
  useEffect(() => {
    setRun(undefined)
    if (!enabled) {
      start('')
      end('')
    } else {
      if (!base.nodes.some((n) => n.id === from)) start('')
      if (!base.nodes.some((n) => n.id === to)) end('')
    }
  }, [enabled, base, time, from, to])
  useEffect(() => {
    if (!hop || !probe) return
    const timer = setTimeout(() => step(index + 1), 750)
    return () => clearTimeout(timer)
  }, [index, hop, probe])
  function send() {
    const next = ping(base, time, from, to)
    setRun({ base, time, from, to, probe: next })
    step(matchMedia('(prefers-reduced-motion: reduce)').matches ? next.hops.length : 0)
  }
  function pick(id: string) {
    if (!from || to) {
      start(id)
      end('')
    } else if (from !== id) end(id)
  }
  return {
    from,
    to,
    start,
    end,
    pick,
    send,
    hop,
    probe,
    finish: () => step(probe?.hops.length ?? 0),
  }
}

function forecastText(
  hops: Hop[],
  links: LinkResult[],
  forecast: Forecast,
  time: number,
  name: (id: string) => string,
) {
  const active = hops.filter(
    (h) => links.find((l) => l.id === h.id)![h.forward ? 'forward' : 'reverse'].demand > 0,
  )
  if (!active.length)
    return 'Sin tráfico en esta ruta. Agregá una demanda para estudiar la congestión.'
  if (time + HORIZON > 599) return 'Faltan segundos de simulación para evaluar el pronóstico.'
  const predictions = active.flatMap((h) => {
    const track = forecast.get(JSON.stringify([h.id, h.forward ? 'forward' : 'reverse']))
    const p = track?.records.at(-1)
    return track?.points.length === WINDOW && p?.t === time && p.observed === undefined
      ? [{ h, p }]
      : []
  })
  const best = predictions.sort((a, b) => (b.p.score ?? -1) - (a.p.score ?? -1))[0]
  if (!best) return 'IA · Reuniendo historial. Simulá 20 s sin cambios y repetí el ping.'
  if (best.p.score === null)
    return (
      'Referencia por umbral · ' +
      (predictions.some((x) => x.p.reference)
        ? 'Hay tramos al 80 % o más.'
        : 'Carga inferior al 80 % en los tramos evaluados.')
    )
  return (
    'IA · ' +
    name(best.h.from) +
    ' → ' +
    name(best.h.to) +
    ' tiene un ' +
    percent(best.p.score) +
    ' de probabilidad de saturarse en los próximos ' +
    HORIZON +
    ' s.' +
    (best.p.logistic ? ' Revisá qué envíos comparten ese cable.' : '')
  )
}

type Props = {
  control: ReturnType<typeof usePing>
  nodes: Scenario['nodes']
  links: LinkResult[]
  forecast: Forecast
  time: number
  inspect: (id: string) => void
}
export function PingPanel({ control, nodes, links, forecast, time, inspect }: Props) {
  const { from, to, start, end, send, hop, probe } = control
  const name = (id: string) => nodes.find((n) => n.id === id)?.name ?? id
  const route = (ids: string[]) => ids.map(name).join(' → ')
  const busy = probe?.hops.find(
    (h) => (links.find((l) => l.id === h.id)![h.forward ? 'forward' : 'reverse'].load ?? 0) >= 1,
  )
  return (
    <div className="ping-panel">
      <div className="ping-controls">
        {(['Origen', 'Destino'] as const).map((label, i) => (
          <label key={label}>
            {label}
            <select value={i ? to : from} onChange={(e) => (i ? end : start)(e.target.value)}>
              <option value="">Elegí equipo</option>
              {nodes.map((n) => (
                <option key={n.id} value={n.id} disabled={n.id === (i ? from : to)}>
                  {n.name}
                  {nodes.some((o) => o.id !== n.id && o.name === n.name) ? ' · ' + n.id : ''}
                </option>
              ))}
            </select>
          </label>
        ))}
        <button disabled={!from || !to} onClick={hop ? control.finish : send}>
          {probe ? <Repeat2 size={16} /> : <Send size={15} />}
          {hop ? 'Ver resultado' : probe ? 'Repetir ping' : 'Enviar ping'}
        </button>
      </div>
      <div role="status">
        {hop ? (
          <strong>
            {hop.leg} · {route([hop.from, hop.to])}
          </strong>
        ) : !probe ? (
          <>
            {nodes.length < 2
              ? 'Salí de Ping y agregá al menos dos equipos.'
              : !from
                ? 'Tocá el origen y después el destino en el mapa.'
                : !to
                  ? 'Tocá el destino.'
                  : 'Todo listo para probar la conexión.'}{' '}
            Ping simulado sin IP ni ICMP. El reloj queda en pausa.
          </>
        ) : probe.rtt === null ? (
          <div className="ping-error">
            <strong>
              Sin respuesta ·{' '}
              {probe.out.length > 1
                ? 'La ida llegó hasta ' + name(probe.out.at(-1)!)
                : 'Sin ruta desde ' + name(from)}
            </strong>
            {probe.off.map((id) => (
              <p key={id}>
                {name(id)} está apagado. Salí de Ping, tocá el equipo y elegí Encender.
              </p>
            ))}
            {probe.broken.map((id) => {
              const l = links.find((l) => l.id === id)!
              return (
                <p key={id}>
                  Cable caído entre {name(l.a)} y {name(l.b)}.{' '}
                  <button onClick={() => inspect(id)}>Revisar y restaurar enlace {id}</button>
                </p>
              )
            })}
            {probe.disconnected && (
              <p>
                Falta un camino entre {name(from)} y {name(to)}. Salí de Ping y usá Cable para
                unirlos directamente o mediante switches o routers. Los clientes y servidores no
                reenvían paquetes.
              </p>
            )}
            {probe.repair && (
              <p>
                Al reparar lo indicado, la prueba en una copia da {number(probe.repair.rtt)} ms de
                ida y vuelta. Entrega total de la red · {number(probe.repair.previous)} →{' '}
                {number(probe.repair.delivered)} Mbps.
                {probe.repair.affected.length > 0 &&
                  ' Baja la entrega de ' + probe.repair.affected.join(', ') + '.'}
              </p>
            )}
            <p>El mapa identifica los cortes. La IA estima el riesgo de congestión.</p>
          </div>
        ) : (
          <>
            <strong>Respuesta en {number(probe.rtt)} ms · ida y vuelta sin colas</strong>
            <p>Ida · {route(probe.out)}</p>
            <p>Vuelta · {route(probe.back)}</p>
            {busy && (
              <p>
                Hay conexión, pero {route([busy.from, busy.to])} está al límite.{' '}
                <button onClick={() => inspect(busy.id)}>Revisar capacidad</button>
              </p>
            )}
            <p>{forecastText(probe.hops, links, forecast, time, name)}</p>
          </>
        )}
      </div>
    </div>
  )
}

export function Echo({ path, hop }: { path: string; hop: Hop }) {
  return (
    <g
      className="echo"
      data-leg={hop.leg}
      pointerEvents="none"
      aria-hidden="true"
      style={{
        offsetPath: 'path("' + path + '")',
        animationDirection: hop.forward ? 'normal' : 'reverse',
        offsetRotate: hop.forward ? 'auto' : 'reverse',
      }}
    >
      <circle r="15" />
      <path d="M-7 0H6M0 -6L6 0L0 6" />
    </g>
  )
}
