import { campus } from '../scenarios/campus'
import { IpMode, IpSettings } from './ipv4/IpSettings'
import { TrafficMap } from './traffic/TrafficMap'
import { office } from '../scenarios/office'
import { diagnose } from '../ml/monitor'
import { Monitor } from './forecast/Monitor'
import { Theme } from './Theme'
import { Guide } from './Guide'
import { peak } from '../scenarios/peak'
import { ForecastPanel } from './forecast/ForecastPanel'
import type { View } from '../worker/analysis'
import { Analysis } from './analysis/Analysis'
import { Routes } from './Routes'
import { useRef, useState } from 'react'
import {
  Network,
  Radar,
  Scissors,
  CircleHelp,
  ChartNoAxesCombined,
  PlugZap,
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

function officeHint(t: number, unmet: number, alert: boolean) {
  if (unmet > 0)
    return 'Falta capacidad o una ruta. Pulsá Ver soluciones para probar cambios en una copia.'
  if (t < 20)
    return 'Internet y Usuarios comparten el camino al servidor web. Pulsá Simular mi red para ver si alcanza la capacidad.'
  if (alert)
    return 'Tocá la alerta del mapa para ver qué envíos comparten el cable. Avanzá 10 s para comprobar el pronóstico.'
  return 'La red cubre la demanda actual. Probá cortar el cable del router a Switch A para ver cómo funciona el respaldo.'
}

export function Lab({ scenario: example }: { scenario: Scenario }) {
  const lab = useLab(example)
  const { scenario, step, speed, change, command, setError } = lab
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
  const [demoId, setDemoId] = useState(0)
  const [busy, setBusy] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const nodes = deviceState(scenario, step.t)
  const down = new Set(nodes.filter((n) => !n.up).map((n) => n.id))
  const current = step.links.find((l) => l.id === selected)
  const shortcutId =
    scenario.id === example.id ? 'ab' : scenario.id === office.id ? 'ra' : undefined
  const primary = step.links.find((link) => link.id === shortcutId)
  const cableName =
    primary && scenario.id === office.id
      ? name(primary.a) + ' ↔ ' + name(primary.b)
      : 'enlace principal'
  function name(id: string) {
    return scenario.nodes.find((n) => n.id === id)?.name ?? id
  }
  function inspect(id: string) {
    lab.pauseForInspection()
    select(id)
  }
  function edit(selection: Selection) {
    if (speed) command(0)
    select(null)
    setEditor(selection)
  }
  function toggle(link: typeof primary) {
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
  function openOffice() {
    command(0)
    if (
      confirm(
        'Abrir la red de oficina con ocho equipos y tráfico de ejemplo. Podés volver con Deshacer. ¿Continuar?',
      )
    )
      change(office, true)
  }
  const rush = scenario.id === peak.id
  function demo() {
    if (
      !confirm(
        'Vamos a abrir Hora pico y simular 30 segundos a 5×. Usá Deshacer para volver a tu red. ¿Empezar?',
      )
    )
      return
    setDemoId((id) => id + 1)
    change(peak, true)
    lab.setRate(5)
    command(5, peak, 0, 30)
    requestAnimationFrame(() => {
      const panel = document.getElementById('pronostico')
      panel?.focus()
      panel?.scrollIntoView({ block: 'start' })
    })
  }
  const first =
    diagnosis.issues.find((i) => i.kind !== 'down') ?? diagnosis.highest ?? diagnosis.issues[0]
  const forecast = (
    <ForecastPanel
      key={scenario.id + ':' + demoId}
      step={step}
      priority={first && JSON.stringify([first.id, first.direction])}
      forecast={lab.forecast}
      model={lab.model}
      name={name}
    />
  )
  return (
    <div inert={busy}>
      <nav className="skip" aria-label="Accesos rápidos">
        <a href="#laboratorio">Ir al laboratorio</a>
        <a href="#resumen">Ir al resumen</a>
        <a href="#enlaces">Ir a los enlaces</a>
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
              const choice = e.target.value
              if (choice === 'office') return openOffice()
              command(0)
              if (
                confirm(
                  'Abrir otro escenario reinicia el historial. Podés deshacer el cambio. ¿Continuar?',
                )
              ) {
                change(
                  choice === 'campus'
                    ? campus
                    : choice === 'empty'
                      ? {
                          ...example,
                          id: 'custom',
                          name: 'Mi red',
                          nodes: [],
                          links: [],
                          flows: [],
                        }
                      : choice === 'peak'
                        ? peak
                        : example,
                  true,
                )
              }
            }}
          >
            <option value="" disabled>
              Escenarios
            </option>
            <option value="demo">Sucursal con respaldo</option>
            <option value="office">Red de oficina</option>
            <option value="campus">Dos redes con IPv4</option>
            <option value="peak">Hora pico</option>
            <option value="empty">Nueva red vacía</option>
          </select>
          <button
            className="help"
            aria-label="Guía del laboratorio"
            title="Guía del laboratorio"
            aria-haspopup="dialog"
            onClick={() => {
              if (speed) command(0)
              showGuide(true)
            }}
          >
            <CircleHelp size={21} />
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
              {scenario.advanced
                ? scenario.id === campus.id
                  ? 'Probá Ping de PC a Servidor. Quitá la ruta del Router B y repetí la prueba para ver qué pasa con la respuesta.'
                  : 'Usá Configurar IP para preparar cada equipo. Los switches reenvían el ping sin necesitar IP.'
                : scenario.id === office.id
                  ? officeHint(step.t, step.totals.unmet, diagnosis.issues.length > 0)
                  : rush
                    ? step.t >= 30
                      ? 'Abrí el registro y compará la predicción de los 20 s con la carga que hubo a los 30 s.'
                      : speed
                        ? 'Mirá cómo sube la carga. La primera predicción aparece a los 19 s.'
                        : 'Pulsá Reproducir. La primera predicción aparece a los 19 s.'
                    : primary
                      ? step.totals.disconnected
                        ? 'El tráfico no tiene ruta. Restaurá un enlace para volver a conectar los equipos.'
                        : primary.up
                          ? speed
                            ? 'Seguí los sobres azules. Cortá el enlace principal para ver el desvío.'
                            : 'Pulsá Ver tráfico y cortá el enlace principal para seguir los sobres por el respaldo.'
                          : step.totals.unmet
                            ? 'El tráfico tomó el respaldo. Compará las mejoras para recuperar la capacidad que falta.'
                            : 'El enlace principal sigue caído. La red cubre la demanda actual.'
                      : nodes.length < 2
                        ? 'Elegí un cliente y un servidor en la bandeja. Tocá el mapa para colocar cada uno.'
                        : !step.links.length
                          ? 'Elegí Cable y tocá dos equipos para unirlos.'
                          : !step.flows.length
                            ? 'Abrí Demandas para enviar tráfico entre dos equipos.'
                            : 'Tocá un equipo o enlace para inspeccionarlo.'}
            </p>
            <div className="ai-entry">
              {scenario.id !== office.id && (
                <button onClick={openOffice}>
                  <Network size={18} />
                  Abrir red de oficina
                </button>
              )}

              <button onClick={demo} title="Abre la demo Hora pico">
                <Radar size={18} />
                {lab.model === null ? 'Probar pronóstico' : 'Probar IA'} · 6 s
              </button>

              {step.links.length > 0 && (
                <a href="#monitor">
                  <Activity size={16} />
                  Diagnóstico en vivo
                </a>
              )}
            </div>
          </div>
          <div className="experiment">
            <button
              className="reset analyze"
              onClick={() => analyze(step.totals.unmet ? 'improvements' : 'paths')}
            >
              <ChartNoAxesCombined size={18} />
              {step.totals.unmet ? 'Comparar mejora' : 'Analizar red'}
            </button>
            {primary && (
              <button
                className={'action ' + (primary.up ? 'cut' : '')}
                disabled={down.has(primary.a) || down.has(primary.b)}
                onClick={() => toggle(primary)}
              >
                {primary.up ? (
                  <>
                    <Scissors />
                    Cortar {cableName}
                  </>
                ) : (
                  <>
                    <PlugZap />
                    Restaurar {cableName}
                  </>
                )}
              </button>
            )}
          </div>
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
        {rush && forecast}
        <div className="grid">
          <TrafficMap
            mode={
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
            }
            tools={
              <div className="tools">
                <button onClick={() => edit({ key: 'nodes', id: nodes[0]?.id })}>
                  <Settings2 />
                  Equipos
                </button>
                <button onClick={() => edit({ key: 'links' })}>
                  <Cable />
                  Conectar
                </button>
                <button onClick={() => edit({ key: 'flows' })}>
                  <Activity />
                  Demandas
                </button>
                <button disabled={!lab.canUndo} onClick={lab.revert}>
                  <Undo2 />
                  Deshacer
                </button>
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
            active={step.totals.delivered > 0}
            toggle={() => command(speed ? 0 : lab.rate)}
            risk={diagnosis.issues.some((i) => i.kind === 'risk' || i.kind === 'reference')}
          >
            {(probing) => (
              <Topology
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
                path={step.flows.flatMap((f) => f.path)}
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
            {step.links.length > 0 && (
              <Monitor
                diagnosis={diagnosis}
                rerouted={!!lab.reroute}
                step={step}
                name={name}
                model={!!lab.model}
                playing={!!speed}
                inspect={inspect}
                compare={() => analyze('improvements')}
                edit={() => edit({ key: 'flows' })}
                run={(stop) => {
                  lab.setRate(5)
                  command(5, scenario, step.t, stop)
                }}
              />
            )}
            <FlowSummary playing={!!speed} snapshot={step} name={name} inspect={inspect} />
          </div>
        </div>
        {!rush && forecast}
        <Timeline history={lab.history} events={scenario.events} />
        <Routes step={step} name={name} edit={(id) => edit({ key: 'flows', id })} />
        <Links
          failures={() => analyze('failures')}
          links={step.links}
          name={name}
          inspect={inspect}
        />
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
          <Editor
            configureIp={configureIp}
            scenario={scenario}
            step={step}
            selection={editor}
            close={() => setEditor(undefined)}
            change={change}
          />
        )}
      </main>
    </div>
  )
}
