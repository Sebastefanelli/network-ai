import { EmptyMap } from './Start'
import { Echo, PingPanel, usePing } from './traffic/Ping'
import type { Hop } from '../engine/ping'
import type { Forecast } from '../ml/forecast'
import { Packets, cablePath } from './traffic/Packets'
import type { Issue } from '../ml/monitor'
import { badges } from './forecast/Monitor'
import { Palette, SymbolDevice, dragType, type Tool, type Kind } from './Palette'
import { devices, type Selection } from './Editor'
import { newId } from '../domain/edit'
import { useEffect, useRef, useState } from 'react'
import {
  ReactFlow,
  Background,
  Position,
  Handle,
  EdgeLabelRenderer,
  BaseEdge,
  type Edge,
  type EdgeProps,
  type Node,
  type NodeProps,
  type ReactFlowInstance,
} from '@xyflow/react'
import { Scan, Minus, Plus, Unplug, LocateFixed } from 'lucide-react'
import type { Scenario } from '../domain/scenario'
import type { LinkResult } from '../engine/simulate'
import { number, status } from './status'

type Device = Node<{ node: Scenario['nodes'][number]; active: boolean; stopped: boolean }>
type Wire = Edge<{
  hop?: Hop
  trace: string
  issue?: Issue
  size: number
  branch: boolean
  dense: boolean
  link: LinkResult
  inspect: () => void
  selected: boolean
}>

function DeviceView({ data: { node, active, stopped } }: NodeProps<Device>) {
  return (
    <div className={'device ' + node.kind + (node.up ? ' ' : ' down ') + (active ? 'active' : '')}>
      <Handle type="target" position={Position.Left} />
      <SymbolDevice kind={node.kind} />
      {stopped && (
        <b className="stop-badge" aria-label="Tráfico detenido">
          !
        </b>
      )}
      <span>
        {node.name}
        {!node.up && ' · Apagado'}
      </span>
      <Handle type="source" position={Position.Right} />
    </div>
  )
}
function WireView({ id, sourceX: x, sourceY: y, targetX: u, targetY: v, data }: EdgeProps<Wire>) {
  const { hop, trace, size, issue, dense, link, inspect, selected } = data!
  const active = link.forward.demand + link.reverse.demand > 0
  const tone =
    issue?.kind === 'risk' || issue?.kind === 'reference'
      ? issue.kind
      : !link.up
        ? 'broken'
        : !active
          ? 'idle'
          : Math.max(link.forward.load ?? 0, link.reverse.load ?? 0) >= 1
            ? 'over'
            : 'live'
  const mid = (x + u) / 2
  const path = cablePath(x, y, u, v, size)
  return (
    <>
      {issue?.kind === 'risk' && <path d={path} className="risk-halo" aria-hidden="true" />}
      <BaseEdge id={id} path={path} className={'wire ' + tone + trace} />
      {hop && <Echo key={hop.leg} path={path} hop={hop} />}
      <Packets
        path={path}
        link={link}
        tone={tone}
        short={dense || size < 70 || Math.hypot(x - u, y - v) < 180}
      />
      <EdgeLabelRenderer>
        <button
          data-tight={(Math.abs(y - v) < 32 && Math.abs(u - x) < 116 && !dense) || undefined}
          title={issue?.kind === 'risk' ? 'Riesgo de saturación · Probar solución' : undefined}
          data-flight={!!hop}
          className={'wire-label nodrag nopan ' + tone + (selected ? ' selected' : '')}
          onClick={(event) => {
            event.stopPropagation()
            inspect()
          }}
          data-branch={data!.branch || undefined}
          data-side={link.a === 'a' ? 'left' : 'right'}
          data-row={link.a === 'b' || link.b === 'b' ? 'top' : 'bottom'}
          aria-haspopup="dialog"
          style={{ transform: `translate(-50%,-50%) translate(${mid}px,${(y + v) / 2}px)` }}
        >
          <span className="sr-only">Inspeccionar enlace {link.id} · </span>
          {!link.up ? (
            <>
              <Unplug size={15} />
              Caído
            </>
          ) : issue ? (
            <>
              {issue.kind === 'risk' && <span className="sr-only">Probar solución · </span>}
              <strong className="signal">{badges[issue.kind]}</strong>
              <span>{Math.round((issue.kind === 'risk' ? issue.score : issue.load)! * 100)} %</span>
            </>
          ) : dense ? (
            <span>
              {number(link.capacityMbps)}
              <span className="wire-unit"> Mbps</span>
              <span className="sr-only"> · {number(link.delayMs)} ms</span>
            </span>
          ) : (
            <>
              <span>{number(link.capacityMbps)} Mbps</span>
              <i />
              <span>{number(link.delayMs)} ms</span>
              <span className="sr-only"> · {status(link).label}</span>
            </>
          )}
        </button>
      </EdgeLabelRenderer>
    </>
  )
}
const nodeTypes = { device: DeviceView }
const edgeTypes = { wire: WireView }
const fit = { padding: 0.25, maxZoom: 1.25 }
type Diagram = ReactFlowInstance<Device, Wire>
export function Topology({
  toggleLink,
  configureIp,
  probing,
  forecast,
  scenario,
  issues,
  links,
  stops,
  path,
  selected,
  inspect,
  move,
  edit,
  paused,
  base,
  change,
  error,
  pause,
  time,
}: {
  configureIp: (id: string) => void
  toggleLink: (link: LinkResult) => void
  probing: boolean
  forecast: Forecast
  scenario: Scenario
  issues: Issue[]
  links: LinkResult[]
  stops: string[]
  path: string[]
  selected: string | null
  inspect: (id: string) => void
  move: (id: string, x: number, y: number) => void
  edit: (selection: Selection) => void
  base: Scenario
  change: (scenario: Scenario, reset: boolean) => void
  error: (message: string) => void
  pause: () => void
  time: number
  paused: boolean
}) {
  const control = usePing(base, time, probing)
  const { probe, hop } = control
  const placed = useRef<string | null>(null)
  const [view, setView] = useState<Diagram>()
  const container = useRef<HTMLDivElement>(null)
  const [compact, setCompact] = useState(false)
  const empty = scenario.nodes.length === 0
  useEffect(() => {
    let height = container.current!.clientHeight
    let width = container.current!.clientWidth
    setCompact(width < 645)
    const observer = new ResizeObserver(([entry]) => {
      if (
        Math.abs(height - entry.contentRect.height) < 1 &&
        Math.abs(width - entry.contentRect.width) < 1
      )
        return
      height = entry.contentRect.height
      width = entry.contentRect.width
      setCompact(entry.contentRect.width < 645)
      if (view && !empty) requestAnimationFrame(() => view.fitView(fit))
    })
    observer.observe(container.current!)
    return () => observer.disconnect()
  }, [view, empty])

  const [drag, setDrag] = useState<{ id: string; position: { x: number; y: number } }>()
  const [focus, setFocus] = useState<string>()
  const sx = compact ? 0.53 : 1.22,
    sy = compact ? 0.98 : 1.22
  const center =
    scenario.nodes.find((n) => n.id === focus) ??
    scenario.nodes.find((n) => path.includes(n.id)) ??
    scenario.nodes[0]
  useEffect(() => {
    if (!view) return
    if (placed.current) {
      placed.current = null
      return
    }
    // Con el lienzo vacío React Flow aplaza fitView hasta que aparece el primer nodo.
    if (empty) {
      void view.setViewport({ x: 0, y: 0, zoom: 1 })
      return
    }
    const frame = requestAnimationFrame(() => view.fitView(fit))
    return () => cancelAnimationFrame(frame)
  }, [view, compact, scenario.nodes.length, scenario.id, empty])
  const size = compact ? 52 : 70
  const [tool, setTool] = useState<Tool>()
  const [origin, setOrigin] = useState<string>()
  const [cutting, cut] = useState(false)
  const blocked = (link: LinkResult) =>
    scenario.nodes.some((n) => !n.up && (link.a === n.id || link.b === n.id))
  function activate(id: string) {
    if (!cutting) return inspect(id)
    const link = links.find((l) => l.id === id)!
    cut(false)
    if (blocked(link)) return inspect(id)
    toggleLink(link)
  }
  function choose(next?: Tool) {
    cut(false)
    if (next && !paused) pause()
    setOrigin(undefined)
    setTool(next)
  }
  useEffect(() => {
    setTool(undefined)
    setOrigin(undefined)
    cut(false)
  }, [base, selected, probing])
  useEffect(() => {
    if (!paused && !cutting) {
      setTool(undefined)
      setOrigin(undefined)
      return
    }
    if (!tool && !cutting) return
    function cancel(e: KeyboardEvent) {
      if (e.key === 'Escape') choose()
    }
    window.addEventListener('keydown', cancel)
    return () => window.removeEventListener('keydown', cancel)
  }, [tool, paused, cutting])
  function configure(selection: Selection) {
    choose()
    edit(selection)
  }
  function place(kind: Kind, event: { clientX: number; clientY: number }) {
    if (!view) return
    const pos = view.screenToFlowPosition({ x: event.clientX, y: event.clientY })
    const id = newId(base.nodes, 'n')
    let number = base.nodes.length + 1
    const prefix = devices[kind] + ' '
    while (base.nodes.some((n) => n.name === prefix + number)) number++
    const node = {
      kind,
      id,
      up: true,
      name: prefix + number,
      x: Math.round((pos.x - size / 2) / sx),
      y: Math.round((pos.y - size / 2) / sy),
    }
    if (
      base.nodes.some(
        (n) => Math.abs(n.x - node.x) * sx < size + 8 && Math.abs(n.y - node.y) * sy < size + 24,
      )
    ) {
      error('Ese lugar está ocupado. Elegí un espacio libre en el mapa.')
      return
    }
    if (time && !confirm('Agregar un equipo reinicia el historial en 0 s. ¿Continuar?')) return
    try {
      change({ ...base, nodes: [...base.nodes, node] }, true)
      placed.current = id
      setFocus(id)
      choose()
    } catch (err) {
      error((err as Error).message)
    }
  }
  const nodes: Device[] = scenario.nodes.map((node) => ({
    id: node.id,
    position: drag?.id === node.id ? drag.position : { x: node.x * sx, y: node.y * sy },
    type: 'device',
    className: probing
      ? [
          control.from === node.id ? 'origin' : '',
          control.to === node.id ? 'destination' : '',
          probe?.problem?.node === node.id || probe?.off.includes(node.id) ? 'blocked' : '',
        ].join(' ')
      : [origin === node.id ? 'origin' : '', stops.includes(node.id) ? 'traffic-stop' : ''].join(
          ' ',
        ),
    width: size,
    height: size,
    measured: { width: size, height: size },
    handles: [
      { type: 'target', position: Position.Left, x: 0, y: size / 2, width: 1, height: 1 },
      { type: 'source', position: Position.Right, x: size, y: size / 2, width: 1, height: 1 },
    ],
    data: {
      node,
      stopped: !probing && stops.includes(node.id),
      active: probing ? !!probe?.out.includes(node.id) : path.includes(node.id),
    },
  }))
  const dense = nodes.length >= 7
  const alerts = new Map([...issues].reverse().map((issue) => [issue.id, issue]))
  // Un aviso preventivo también es accionable si el otro sentido ya se saturó.
  for (const issue of issues)
    if (issue.kind === 'risk' && alerts.get(issue.id)?.kind !== 'risk') alerts.set(issue.id, issue)
  const edges: Wire[] = links.map((link) => ({
    id: link.id,
    source: link.a,
    target: link.b,
    type: 'wire',
    data: {
      hop: hop?.id === link.id ? hop : undefined,
      trace: probe?.broken.includes(link.id)
        ? ' blocked'
        : probe?.hops.some((h) => h.id === link.id)
          ? ' traced'
          : '',
      branch: scenario.id === 'branch-backup' && nodes.length === 4,
      size,
      issue: alerts.get(link.id),
      dense,
      link,
      inspect: () => activate(link.id),
      selected: selected === link.id,
    },
  }))
  return (
    <>
      {probing ? (
        <PingPanel
          applyIp={(id, ip) => {
            try {
              change(
                { ...base, nodes: base.nodes.map((n) => (n.id === id ? { ...n, ip } : n)) },
                false,
              )
            } catch (err) {
              error((err as Error).message)
            }
          }}
          advanced={!!base.advanced}
          configureIp={configureIp}
          control={control}
          nodes={scenario.nodes}
          links={links}
          time={time}
          inspect={inspect}
          forecast={forecast}
        />
      ) : (
        <Palette
          cutting={cutting}
          cut={() => {
            choose()
            cut(!cutting)
          }}
          wired={links.length > 0}
          tool={tool}
          source={scenario.nodes.find((n) => n.id === origin)?.name}
          count={nodes.length}
          choose={choose}
          edit={configure}
        />
      )}
      <div
        onDragOver={(e) => {
          if (e.dataTransfer.types.includes(dragType)) {
            e.preventDefault()
            e.dataTransfer.dropEffect = 'copy'
          }
        }}
        onDrop={(e) => {
          e.preventDefault()
          const kind = e.dataTransfer.getData(dragType)
          if (Object.hasOwn(devices, kind)) place(kind as Kind, e)
        }}
        ref={container}
        className={
          'diagram' +
          (cutting ? ' cutting' : '') +
          (probing ? ' probing' : '') +
          (dense ? ' dense' : '') +
          (compact ? ' compact' : '') +
          (tool === 'cable' ? ' wiring' : tool ? ' placing' : '')
        }
        role="group"
        aria-label="Topología de red"
      >
        <ReactFlow
          onFocusCapture={(event) => {
            const target = event.target
            if (!view || !target.matches('.wire-label:focus-visible')) return
            const frame = container.current!.getBoundingClientRect()
            const rect = target.getBoundingClientRect()
            if (
              rect.left < frame.left ||
              rect.right > frame.right ||
              rect.top < frame.top ||
              rect.bottom > frame.bottom
            ) {
              const center = view.screenToFlowPosition({
                x: rect.left + rect.width / 2,
                y: rect.top + rect.height / 2,
              })
              void view.setCenter(center.x, center.y, { zoom: 1 })
            }
          }}
          aria-label="Diagrama interactivo. Usá Equipos para mover nodos y Conectar para crear enlaces. Cortar permite cortar o restaurar cables."
          nodes={nodes}
          edges={edges}
          nodeTypes={nodeTypes}
          edgeTypes={edgeTypes}
          onInit={setView}
          fitViewOptions={fit}
          minZoom={0.01}
          maxZoom={2}
          nodesDraggable={paused && !tool && !probing}
          onPaneClick={(event) => {
            if (tool && tool !== 'cable') place(tool, event)
          }}
          onNodeClick={(_, node) => {
            setFocus(node.id)
            if (probing) {
              if (base.advanced && node.data.node.kind === 'switch') {
                error('El switch solo reenvía paquetes. Elegí un cliente, servidor o router.')
                return
              }
              control.pick(node.id)
              return
            }
            if (tool === 'cable') {
              if (!origin || origin === node.id) setOrigin(origin ? undefined : node.id)
              else configure({ key: 'links', endpoints: [origin, node.id] })
            } else if (!tool) configure({ key: 'nodes', id: node.id })
          }}
          onNodeDrag={(_, node) => setDrag({ id: node.id, position: node.position })}
          onNodeDragStop={(_, node) => {
            setDrag(undefined)
            setFocus(node.id)
            move(node.id, Math.round(node.position.x / sx), Math.round(node.position.y / sy))
          }}
          nodesConnectable={false}
          elementsSelectable={false}
          nodesFocusable={false}
          edgesFocusable={false}
          zoomOnScroll={false}
          zoomOnDoubleClick={false}
          zoomOnPinch={false}
          zoomActivationKeyCode={null}
          preventScrolling={false}
          onEdgeClick={(_, edge) => activate(edge.id)}
          proOptions={{ hideAttribution: true }}
        >
          <Background gap={19} size={1.25} color="var(--dots)" />
        </ReactFlow>
        {empty && !tool && <EmptyMap />}
        {cutting && (
          <div className="cut-picker">
            <select aria-label="Elegir enlace" value="" onChange={(e) => activate(e.target.value)}>
              <option value="" disabled>
                Elegí un enlace o tocá el cable
              </option>
              {links.map((l) => (
                <option key={l.id} value={l.id} disabled={blocked(l)}>
                  {blocked(l) ? 'Equipo apagado' : l.up ? 'Cortar' : 'Restaurar'} ·{' '}
                  {scenario.nodes.find((n) => n.id === l.a)?.name} ↔{' '}
                  {scenario.nodes.find((n) => n.id === l.b)?.name} ({l.id})
                </option>
              ))}
            </select>
            <button onClick={() => cut(false)}>Cancelar</button>
          </div>
        )}
        <div className="zoom">
          <button aria-label="Acercar" onClick={() => view?.zoomIn()}>
            <Plus />
          </button>
          <button aria-label="Alejar" onClick={() => view?.zoomOut()}>
            <Minus />
          </button>
          <button
            aria-label="Centrar selección"
            disabled={!center}
            onClick={() =>
              center && view?.setCenter(center.x * sx + 30, center.y * sy + 30, { zoom: 1.2 })
            }
          >
            <LocateFixed />
          </button>
          <button
            title="Ajustar a pantalla"
            aria-label="Ajustar a pantalla"
            disabled={empty}
            onClick={() => view?.fitView(fit)}
          >
            <Scan />
          </button>
        </div>
      </div>
    </>
  )
}
