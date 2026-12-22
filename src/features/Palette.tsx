import { Cable, Scissors, X } from 'lucide-react'
import type { Device } from '../domain/edit'
import { devices, type Selection } from './Editor'
import './palette.css'

export type Kind = Device['kind']
export type Tool = Kind | 'cable'
export const dragType = 'application/x-network-ai-device'
const drawings = {
  client: (
    <>
      <rect x="4" y="4" width="40" height="25" rx="3" />
      <path d="M20 29v5l-6 2h20l-6-2v-5M5 24h38" />
      <path className="shine" d="M10 10h15m-15 5h9" />
    </>
  ),
  router: (
    <>
      <path d="M4 14v12a20 10 0 0 0 40 0V14" />
      <ellipse cx="24" cy="14" rx="20" ry="10" />
      <path className="shine" d="m14 10 6 3h-5m19 5-6-3h5m-5-2 6-3h-5m-9 5-6 3h5M11 29h3m4 1h2" />
    </>
  ),
  switch: (
    <>
      <path d="M3 17 12 8h26l7 9v14H3zM3 17h42" />
      <path className="shine" d="M8 23h3v3H8zm8 0h3v3h-3zm8 0h3v3h-3zm8 0h3v3h-3zm7 0v3M17 12h13" />
    </>
  ),
  server: (
    <>
      {[3, 15, 27].map((y) => (
        <g key={y}>
          <rect x="7" y={y} width="34" height="10" rx="2" />
          <path className="shine" d={`M12 ${y + 5}h1m5 0h1m7 0h10`} />
        </g>
      ))}
    </>
  ),
}
export function SymbolDevice({ kind }: { kind: Kind }) {
  return (
    <svg
      aria-hidden="true"
      className={'symbol ' + kind}
      viewBox="0 0 48 40"
      fill="currentColor"
      stroke="currentColor"
      strokeLinejoin="round"
      strokeLinecap="round"
      strokeWidth="1.8"
    >
      {drawings[kind]}
    </svg>
  )
}

type Props = {
  cutting: boolean
  cut: () => void
  wired: boolean
  tool?: Tool
  source?: string
  count: number
  choose: (tool?: Tool) => void
  edit: (selection: Selection) => void
}
export function Palette({ cutting, cut, wired, tool, source, count, choose, edit }: Props) {
  const hint =
    tool === 'cable'
      ? source
        ? 'Desde ' + source + ' · Tocá el otro equipo.'
        : 'Tocá el equipo de origen y después el de destino.'
      : tool
        ? 'Tocá un espacio libre para colocar el ' + devices[tool].toLowerCase() + '.'
        : count < 2
          ? 'Colocá dos equipos para empezar.'
          : 'Arrastrá un equipo o elegilo y tocá el mapa.'
  return (
    <div className="dock" role="group" aria-label="Agregar dispositivos">
      <div className="palette">
        {(Object.keys(devices) as Kind[]).map((kind) => (
          <button
            key={kind}
            draggable
            aria-pressed={tool === kind}
            aria-label={'Agregar ' + devices[kind]}
            onDragStart={(e) => {
              e.dataTransfer.setData(dragType, kind)
              e.dataTransfer.effectAllowed = 'copy'
              choose(kind)
            }}
            onDragEnd={() => choose()}
            onClick={() => choose(tool === kind ? undefined : kind)}
          >
            <SymbolDevice kind={kind} />
            {devices[kind]}
          </button>
        ))}
        <button
          disabled={count < 2}
          aria-pressed={tool === 'cable'}
          onClick={() => choose(tool === 'cable' ? undefined : 'cable')}
        >
          <Cable />
          Cable
        </button>
        <button
          aria-label="Cortar enlace"
          title="Cortar o restaurar un enlace"
          aria-pressed={cutting}
          disabled={!wired}
          onClick={cut}
        >
          <Scissors />
          Cortar
        </button>
      </div>
      <div className="dock-info">
        <span aria-live="polite">
          {cutting ? 'Tocá un cable para cortarlo o restaurarlo.' : hint}
        </span>
        {tool && (
          <div>
            <button
              onClick={() =>
                edit(tool === 'cable' ? { key: 'links' } : { key: 'nodes', kind: tool })
              }
            >
              Configurar
            </button>
            <button onClick={() => choose()}>
              <X size={15} />
              Cancelar
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
