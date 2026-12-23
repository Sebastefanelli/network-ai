import { TrafficModel } from './sales/trafficModel'
import { SaleDiagnostic } from './sales/SaleCapacity'
import { TrafficIssue } from './ipv4/TrafficIssue'
import { campus } from '../scenarios/campus'
import { IpMode, IpSettings } from './ipv4/IpSettings'
import { TrafficMap } from './traffic/TrafficMap'
import { emptyNetwork, Examples, examples } from './Start'
import { planTrial, startTrial, type Trial } from '../ml/trial'
import type { LinkResult } from '../engine/simulate'
import { HORIZON } from '../ml/windows'
import './workspace.css'
import { diagnose } from '../ml/monitor'
import { Monitor } from './forecast/Monitor'
import { Theme } from './Theme'
import { Guide } from './Guide'

import { ForecastPanel } from './forecast/ForecastPanel'
import type { View } from '../worker/analysis'
import { Analysis } from './analysis/Analysis'
import { Routes } from './Routes'
import { useRef, useState } from 'react'
import {
  Network,
  Radar,
  BookOpen,
  ChartNoAxesCombined,
  Download,
  Upload,
  Undo2,
  Cable,
  Activity,
  Settings2,
} from 'lucide-react'
import type { Scenario } from '../domain/scenario'
import { record, deviceState } from '../domain/edit'
import { download, readFile } from '../domain/storage'
import { Topology } from './Topology'
import { FlowSummary } from './FlowSummary'
import { Inspector, Links } from './Links'
import { Controls } from './Controls'
import { Timeline } from './Timeline'
import { Editor, type Selection } from './Editor'
import { useLab } from './useLab'
import './lab.css'

export function Lab({ scenario: example }: { scenario: Scenario }) {
  const lab = useLab(emptyNetwork)
  const { scenario, step, speed, change, command, setError } = lab
  const [direction, setDirection] = useState<'forward' | 'reverse'>()
  const [selected, select] = useState<string | null>(null)
  const [editor, setEditor] = useState<Selection>()
  const [ipId, showIp] = useState<string>()
  function configureIp(id = '') {
    if (speed) command(0)
    setEditor(undefined)
    showIp(id)
  }
  const [analysis, setAnalysis] = useState<View>()
  function analyze(view: View) {
    if (speed) command(0)
    setAnalysis(view)
  }
  const [guide, showGuide] = useState(false)
  const [trial, setTrial] = useState<Trial & { base: Scenario }>()
  const [busy, setBusy] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const nodes = deviceState(scenario, step.t)
  const down = new Set(nodes.filter((n) => !n.up).map((n) => n.id))
  const current = step.links.find((l) => l.id === selected)
  function name(id: string) {
    return scenario.nodes.find((n) => n.id === id)?.name ?? id
  }
  function inspect(id: string, direction?: 'forward' | 'reverse') {
    setDirection(direction)
    lab.pauseForInspection()
    select(id)
  }
  function edit(selection: Selection) {
    if (speed) command(0)
    select(null)
    setEditor(selection)
  }
  function toggle(link: LinkResult) {
    if (!link) return
    try {
      lab.switchLink(
        record(scenario, { kind: 'linkState', id: link.id, t: step.t, up: !link.up }),
        selected !== null,
      )
      select(null)
    } catch (err) {
      setError((err as Error).message)
    }
  }
  async function open(file: File) {
    setBusy(true)
    try {
      change(await readFile(file), true)
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }
  if (!lab.ready) return <p className="wrap">Abriendo laboratorio…</p>
  const diagnosis = diagnose(step, lab.forecast)
  const failures = step.flows.filter((f) => f.problem && f.demand)
  const stops = failures.map(
    (f) => f.partial?.at(-1) ?? scenario.flows.find((d) => d.id === f.id)!.from,
  )
  const empty = !nodes.length
  const wired = !!step.links.length
  const plan = planTrial(step, diagnosis.samples)
  const activeTrial =
    trial?.base === scenario && step.t >= trial.start && step.t <= trial.stop ? trial : undefined
  const checking = activeTrial?.stop === step.t && diagnosis.ready > 0 && step.t + HORIZON <= 599
  function openScenario(next: Scenario) {
    if (
      nodes.length &&
      !confirm('Abrir otro escenario reinicia el historial. Podés deshacer el cambio. ¿Continuar?')
    )
      return
    setTrial(undefined)
    change(next, true)
  }
  function run(stop: number) {
    setTrial({ base: scenario, ...startTrial(step, stop, diagnosis, lab.forecast) })
    command(5, scenario, step.t, stop)
    const panel = document.getElementById('monitor')
    panel?.focus({ preventScroll: true })
    panel?.scrollIntoView({ block: 'nearest' })
  }
  function testNetwork() {
    if (checking) return run(step.t + HORIZON)
    if (plan.create) {
      const link = step.links.find((l) => l.up)
      edit({ key: 'flows', endpoints: link ? [link.a, link.b] : undefined, trial: true })
    } else if (plan.stop !== undefined) run(plan.stop)
    else if (plan.message) setError(plan.message)
  }
  const first =
    diagnosis.issues.find((i) => i.kind !== 'down') ?? diagnosis.highest ?? diagnosis.issues[0]
  const forecast = (
    <ForecastPanel
      base={scenario}
      paused={!speed}
      key={scenario.id}
      step={step}
      priority={first && JSON.stringify([first.id, first.direction])}
      forecast={lab.forecast}
      model={lab.model}
      name={name}
    />
  )
  return (
    <div inert={busy} className={empty ? 'starting' : undefined}>
      <nav className="skip" aria-label="Accesos rápidos">
        <a href="#laboratorio">Ir al laboratorio</a>
        <a href="#resumen">Ir al resumen</a>
        {!empty && <a href="#enlaces">Ir a los enlaces</a>}
      </nav>
      <header>
        <div className="wrap">
          <div className="brand">
            <Network />
            Network AI
          </div>
          <select
            className="scenario"
            aria-label="Escenario"
            value=""
            onChange={(e) => {
              const next =
                examples(example).find((x) => x.key === e.target.value)?.scenario ?? emptyNetwork
              openScenario(next)
            }}
          >
            <option value="" disabled>
              Escenarios
            </option>
            {examples(example).map((x) => (
              <option key={x.key} value={x.key}>
                {x.scenario.name}
              </option>
            ))}
            <option value="empty">Nueva red vacía</option>
          </select>
          <button
            className="help functions"
            aria-haspopup="dialog"
            onClick={() => {
              if (speed) command(0)
              showGuide(true)
            }}
          >
            <BookOpen size={17} />
            Funciones
          </button>
          <Theme />
          <Controls lab={lab} />
        </div>
      </header>
      <main className="wrap" tabIndex={-1} id="laboratorio">
        <div className="intro">
          <div>
            <h1>{scenario.name}</h1>
            <p>
              {empty
                ? 'Empezá en el mapa o elegí un escenario guiado para ver cómo funciona.'
                : nodes.length < 2
                  ? 'Agregá otro equipo para poder conectarlos.'
                  : !wired
                    ? 'Elegí Cable y tocá dos equipos para unirlos.'
                    : !step.flows.length
                      ? 'Probá Ping para comprobar la conexión o creá una demanda para simular tráfico.'
                      : failures.length
                        ? 'El signo de exclamación marca dónde se frena el tráfico. Revisá el diagnóstico en vivo.'
                        : step.totals.disconnected
                          ? 'Hay equipos sin ruta. Revisá los cables y los equipos apagados.'
                          : step.totals.unmet
                            ? 'La red no cubre la demanda. Compará las mejoras antes de aplicar cambios.'
                            : scenario.id === campus.id && scenario.advanced
                              ? 'Quitá la ruta del Router A para frenar el tráfico o la del Router B para probar la vuelta con Ping.'
                              : speed
                                ? 'Seguí el tráfico y revisá los avisos sobre los cables.'
                                : 'Reproducí el tráfico, probá un ping o cortá un enlace para ver qué cambia.'}
            </p>
          </div>
          {wired && (
            <div className="experiment">
              <button
                className="reset analyze"
                onClick={() => analyze(step.totals.unmet ? 'improvements' : 'paths')}
              >
                <ChartNoAxesCombined size={18} />
                {step.totals.unmet ? 'Comparar mejora' : 'Analizar red'}
              </button>
              <button
                className="action test-network"
                onClick={testNetwork}
                disabled={!!activeTrial && !!speed}
                title="Prueba guiada sobre esta red a 5×"
              >
                <Radar size={18} />
                {activeTrial && speed
                  ? 'Evaluando…'
                  : checking
                    ? 'Comprobar en 10 s'
                    : lab.model === null
                      ? 'Probar pronóstico'
                      : 'Probar IA'}
              </button>
            </div>
          )}
        </div>
        {lab.storage === 'Solo en memoria' && (
          <p role="alert">
            El almacenamiento local no está disponible. Exportá el JSON para conservar tu trabajo.
          </p>
        )}
        {lab.error && (
          <p role="alert">
            {lab.error} <button onClick={() => setError('')}>Cerrar</button>
          </p>
        )}

        <div className="grid">
          <TrafficMap
            empty={empty}
            mode={
              !empty && (
                <IpMode
                  base={scenario}
                  toggle={() => {
                    try {
                      change({ ...scenario, advanced: !scenario.advanced })
                    } catch (err) {
                      setError((err as Error).message)
                    }
                  }}
                  open={() => configureIp()}
                />
              )
            }
            tools={
              <div className="tools">
                <button onClick={() => edit({ key: 'nodes', id: nodes[0]?.id })}>
                  <Settings2 />
                  Equipos
                </button>
                {nodes.length >= 2 && (
                  <>
                    <button onClick={() => edit({ key: 'links' })}>
                      <Cable />
                      Conectar
                    </button>
                    <button onClick={() => edit({ key: 'flows' })}>
                      <Activity />
                      Demandas
                    </button>
                  </>
                )}
                {(!empty || lab.canUndo) && (
                  <button disabled={!lab.canUndo} onClick={lab.revert}>
                    <Undo2 />
                    Deshacer
                  </button>
                )}
                <small role="status">{speed ? 'En marcha' : lab.storage}</small>
                <input
                  ref={input}
                  hidden
                  type="file"
                  accept=".json,application/json"
                  aria-label="Archivo JSON"
                  onChange={(e) => {
                    const file = e.target.files?.[0]
                    e.target.value = ''
                    if (file) void open(file)
                  }}
                />
                <button
                  onClick={() => {
                    command(0)
                    input.current?.click()
                  }}
                >
                  <Upload />
                  Importar
                </button>
                <button onClick={() => download(scenario)}>
                  <Download />
                  Exportar
                </button>
              </div>
            }
            change={lab.reroute}
            name={name}
            speed={speed}
            dense={nodes.length >= 7}
            time={step.t}
            active={step.links.some((l) => l.forward.delivered || l.reverse.delivered)}
            toggle={() => command(speed ? 0 : lab.rate)}
            risk={diagnosis.issues.some((i) => i.kind === 'risk' || i.kind === 'reference')}
          >
            {(probing) => (
              <Topology
                toggleLink={toggle}
                configureIp={configureIp}
                probing={probing}
                forecast={lab.forecast}
                key={scenario.id}
                issues={diagnosis.issues}
                scenario={{ ...scenario, nodes }}
                base={scenario}
                change={change}
                error={setError}
                pause={() => command(0)}
                time={step.t}
                links={step.links}
                stops={stops}
                path={step.flows.flatMap((f) => f.partial ?? f.path)}
                selected={selected}
                inspect={inspect}
                paused={!speed}
                edit={edit}
                move={(id, x, y) =>
                  change({
                    ...scenario,
                    nodes: scenario.nodes.map((n) => (n.id === id ? { ...n, x, y } : n)),
                  })
                }
              />
            )}
          </TrafficMap>
          <div className="side-panel">
            {empty ? (
              <Examples branch={example} open={openScenario} />
            ) : (
              <>
                {step.links.length > 0 && (
                  <Monitor
                    failure={
                      failures.length ? (
                        <TrafficIssue
                          base={scenario}
                          step={step}
                          name={name}
                          open={configureIp}
                          apply={change}
                        />
                      ) : undefined
                    }
                    threshold={lab.model?.threshold}
                    diagnosis={diagnosis}
                    rerouted={!!lab.reroute}
                    step={step}
                    name={name}
                    model={!!lab.model}
                    playing={!!speed}
                    inspect={inspect}
                    trial={activeTrial}
                    forecast={lab.forecast}
                  >
                    <SaleDiagnostic
                      issues={diagnosis.issues}
                      base={scenario}
                      edit={(id) => edit({ key: 'flows', id })}
                    />
                  </Monitor>
                )}
                {(!wired || step.flows.length > 0) && (
                  <FlowSummary playing={!!speed} snapshot={step} name={name} inspect={inspect} />
                )}{' '}
              </>
            )}
          </div>
        </div>
        {forecast}
        {wired && <Timeline history={lab.history} events={scenario.events} />}
        {wired && <Routes step={step} name={name} edit={(id) => edit({ key: 'flows', id })} />}
        {!empty && (
          <Links
            failures={() => analyze('failures')}
            links={step.links}
            name={name}
            inspect={inspect}
          />
        )}
        {guide && <Guide close={() => showGuide(false)} />}
        {analysis && (
          <Analysis
            initial={analysis}
            name={name}
            scenario={scenario}
            step={step}
            close={() => setAnalysis(undefined)}
            apply={(event) => change(record(scenario, event))}
          />
        )}
        {current && (
          <Inspector
            initialDirection={direction}
            issues={diagnosis.issues.filter((issue) => issue.id === current.id)}
            base={scenario}
            step={step}
            compare={() => {
              select(null)
              analyze('improvements')
            }}
            apply={(event) => {
              change(record(scenario, event))
              select(null)
            }}
            link={current}
            name={name}
            close={() => select(null)}
            blocked={down.has(current.a) || down.has(current.b)}
            toggle={() => toggle(current)}
            edit={() => edit({ key: 'links', id: current.id })}
          />
        )}
        {ipId !== undefined && (
          <IpSettings
            initial={ipId}
            base={scenario}
            close={() => showIp(undefined)}
            save={(next) => {
              change(next)
              showIp(undefined)
            }}
          />
        )}
        {editor && (
          <TrafficModel.Provider value={lab.model}>
            <Editor
              configureIp={configureIp}
              scenario={scenario}
              step={step}
              selection={editor}
              close={() => setEditor(undefined)}
              change={change}
            />
          </TrafficModel.Provider>
        )}
      </main>
    </div>
  )
}
