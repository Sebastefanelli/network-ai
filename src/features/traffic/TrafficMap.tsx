import { useEffect, useRef, useState, type ReactNode } from 'react'
import { MapScreen } from './MapScreen'
import { Radio, Mail, Workflow, Play, Pause } from 'lucide-react'
import type { RouteChange } from '../../engine/traffic'
import { RouteNotice } from './RouteNotice'
import './traffic.css'

type Props = {
  children: (probing: boolean) => ReactNode
  empty: boolean
  mode: ReactNode
  tools: ReactNode
  change?: RouteChange
  name: (id: string) => string
  dense: boolean
  risk: boolean
  speed: number
  time: number
  toggle: () => void
  active: boolean
}

export function TrafficMap({
  children,
  empty,
  mode,
  tools,
  change,
  name,
  dense,
  risk,
  speed,
  time,
  toggle,
  active,
}: Props) {
  const map = useRef<HTMLElement>(null)
  const [probing, probe] = useState(false)
  useEffect(() => {
    if (speed || empty) probe(false)
  }, [speed, empty])
  const [packets, show] = useState(true)
  const [preview, setPreview] = useState(false)
  const previous = useRef(change)
  useEffect(() => {
    const changed = previous.current !== change
    previous.current = change
    if (
      !changed ||
      !change ||
      speed ||
      !active ||
      !packets ||
      matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      setPreview(false)
      return
    }
    setPreview(true)
    const timer = setTimeout(() => setPreview(false), 3600)
    return () => clearTimeout(timer)
  }, [change, speed, active, packets])

  return (
    <section
      ref={map}
      className="card map"
      data-probing={probing}
      data-packets={packets ? 'on' : 'off'}
      data-motion={speed ? 'running' : preview ? 'preview' : 'paused'}
      data-speed={speed}
    >
      <div className="map-head">
        <h2>
          <Workflow />
          Topología de red{dense && ' · Mbps'}
        </h2>
        <div className="packet-actions">
          <small className="clock-state">
            {preview ? 'Vista previa' : speed ? 'En marcha' : 'En pausa'} · {time} s
          </small>
          <button
            className="ping-toggle"
            aria-pressed={probing}
            onClick={() => {
              if (speed) toggle()
              probe(!probing)
            }}
          >
            <Radio size={16} />
            Ping
          </button>
          <button
            className="packet-toggle"
            aria-pressed={packets}
            onClick={() => show(!packets)}
            title="Los sobres representan el tráfico que cruza cada cable"
          >
            <Mail size={16} />
            Paquetes
          </button>
          <button
            disabled={time === 599}
            onClick={toggle}
            className="map-play"
            aria-label={speed ? 'Pausar tráfico' : 'Ver tráfico'}
          >
            {speed ? <Pause size={15} /> : <Play size={15} />}
            {speed ? 'Pausar' : 'Ver tráfico'}
          </button>
          <MapScreen target={map} />
        </div>
      </div>
      {mode}
      <div className="canvas">{children(probing)}</div>
      {change && <RouteNotice change={change} name={name} />}
      {!empty && (
        <div className="legend">
          <span>Ruta activa</span>
          <span>En reserva</span>
          <span>Saturado</span>
          {risk && <span className="risk-key">Riesgo previsto</span>}
          <span>Caído</span>
        </div>
      )}
      {tools}
    </section>
  )
}
