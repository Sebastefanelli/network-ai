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
import {
  Monitor,
  Router,
  Server,
  Network,
  Maximize,
  Minus,
  Plus,
  Unplug,
  LocateFixed,
} from 'lucide-react'
import type { Scenario } from '../domain/scenario'
import type { LinkResult } from '../engine/simulate'
import { number, status } from './status'

type Device = Node<{ node: Scenario['nodes'][number]; active: boolean }>
type Wire = Edge<{ link: LinkResult; inspect: () => void; selected: boolean }>
const icons = { client: Monitor, server: Server, router: Router, switch: Network }
function DeviceView({ data: { node, active } }: NodeProps<Device>) {
  const Icon = icons[node.kind]
  return (
    <div className={'device ' + node.kind + (node.up ? ' ' : ' down ') + (active ? 'active' : '')}>
      <Handle type="target" position={Position.Left} />
      <Icon size={32} strokeWidth={1.8} />
      <span>
        {node.name}
        {!node.up && ' · Apagado'}
      </span>
      <Handle type="source" position={Position.Right} />
    </div>
  )
}
function WireView({ id, sourceX: x, sourceY: y, targetX: u, targetY: v, data }: EdgeProps<Wire>) {
  const { link, inspect, selected } = data!
  const active = link.forward.demand + link.reverse.demand > 0
  const tone = !link.up
    ? 'broken'
    : !active
      ? 'idle'
      : Math.max(link.forward.load ?? 0, link.reverse.load ?? 0) >= 1
        ? 'over'
        : 'live'
  const mid = (x + u) / 2
  const path = 'M' + x + ',' + y + ' C' + mid + ',' + y + ' ' + mid + ',' + v + ' ' + u + ',' + v
  return (
    <>
      <BaseEdge id={id} path={path} className={'wire ' + tone} />
      {link.forward.demand > 0 && (
        <path
          className={'arrow ' + tone}
          d="M-4 -5 L2 0 L-4 5"
          transform={`translate(${u - 17} ${v + (y - v) * 0.015}) rotate(${v > y ? 14 : -14})`}
        />
      )}
      {link.reverse.demand > 0 && (
        <path
          className={'arrow ' + tone}
          d="M-4 -5 L2 0 L-4 5"
          transform={`translate(${x + 17} ${y + (v - y) * 0.015}) rotate(180)`}
        />
      )}
      <EdgeLabelRenderer>
        <button
          className={'wire-label nodrag nopan ' + tone + (selected ? ' selected' : '')}
          onClick={inspect}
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
  scenario,
  links,
  path,
  selected,
  inspect,
  move,
  edit,
  paused,
}: {
  scenario: Scenario
  links: LinkResult[]
  path: string[]
  selected: string | null
  inspect: (id: string) => void
  move: (id: string, x: number, y: number) => void
  edit: (id: string) => void
  paused: boolean
}) {
  const [view, setView] = useState<Diagram>()
  const container = useRef<HTMLDivElement>(null)
  const [compact, setCompact] = useState(false)
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      setCompact(entry.contentRect.width < 645)
      if (view) requestAnimationFrame(() => view.fitView(fit))
    })
    observer.observe(container.current!)
    return () => observer.disconnect()
  }, [view])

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
    const frame = requestAnimationFrame(() => view.fitView(fit))
    return () => cancelAnimationFrame(frame)
  }, [view, compact, scenario.nodes.length, scenario.id])
  const size = compact ? 52 : 70
  const nodes: Device[] = scenario.nodes.map((node) => ({
    id: node.id,
    position: drag?.id === node.id ? drag.position : { x: node.x * sx, y: node.y * sy },
    type: 'device',
    width: size,
    height: size,
    measured: { width: size, height: size },
    handles: [
      { type: 'target', position: Position.Left, x: 0, y: size / 2, width: 1, height: 1 },
      { type: 'source', position: Position.Right, x: size, y: size / 2, width: 1, height: 1 },
    ],
    data: { node, active: path.includes(node.id) },
  }))
  const edges: Wire[] = links.map((link) => ({
    id: link.id,
    source: link.a,
    target: link.b,
    type: 'wire',
    data: { link, inspect: () => inspect(link.id), selected: selected === link.id },
  }))
  return (
    <div
      ref={container}
      className={compact ? 'diagram compact' : 'diagram'}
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
        aria-label="Diagrama interactivo. Usá Equipos para mover nodos y Conectar para crear enlaces."
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        onInit={setView}
        fitViewOptions={fit}
        minZoom={0.01}
        maxZoom={2}
        nodesDraggable={paused}
        onNodeClick={(_, node) => {
          setFocus(node.id)
          edit(node.id)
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
        onEdgeClick={(_, edge) => inspect(edge.id)}
        proOptions={{ hideAttribution: true }}
      >
        <Background gap={19} size={1.25} color="#ced9ea" />
      </ReactFlow>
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
        <button aria-label="Ajustar a pantalla" onClick={() => view?.fitView(fit)}>
          <Maximize />
        </button>
      </div>
    </div>
  )
}
