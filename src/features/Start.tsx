import {
  ShoppingBag,
  Clapperboard,
  LibraryBig,
  ArrowRight,
  Route,
  Building2,
  Waypoints,
  TrendingUp,
  Layers,
} from 'lucide-react'
import { SymbolDevice } from './Palette'
import studioRaw from '../scenarios/studio.json?raw'
import libraryRaw from '../scenarios/lan.json?raw'
import { parseScenario, type Scenario } from '../domain/scenario'
import { store } from '../scenarios/store'
import { office } from '../scenarios/office'
import { campus } from '../scenarios/campus'
import { peak } from '../scenarios/peak'

const studio = parseScenario(studioRaw)
const library = parseScenario(libraryRaw)

export const emptyNetwork: Scenario = {
  schemaVersion: 1,
  id: 'custom',
  name: 'Mi red',
  seed: 42,
  nodes: [],
  links: [],
  events: [],
  flows: [],
}
export function examples(branch: Scenario) {
  return [
    { key: 'demo', scenario: branch, icon: Route, hint: 'Cortá un cable y seguí el desvío.' },
    {
      key: 'office',
      scenario: office,
      icon: Building2,
      hint: 'Probá la IA y prevení una saturación.',
    },
    {
      key: 'store',
      scenario: store,
      icon: ShoppingBag,
      hint: 'Probá la IA y elegí entre ampliar o desviar.',
    },
    { key: 'campus', scenario: campus, icon: Waypoints, hint: 'Configurá rutas y probá un ping.' },
    {
      key: 'peak',
      scenario: peak,
      icon: TrendingUp,
      hint: 'Compará el pronóstico con lo que pasó.',
    },
    {
      key: 'studio',
      scenario: studio,
      icon: Clapperboard,
      hint: '81 % de carga a los 20 s y en aumento.',
    },
    {
      key: 'lan',
      scenario: library,
      icon: LibraryBig,
      hint: 'El mismo 81 %, con tráfico estable.',
    },
  ]
}
export function Examples({ branch, open }: { branch: Scenario; open: (s: Scenario) => void }) {
  return (
    <aside id="resumen" tabIndex={-1} className="card examples">
      <h2>
        <Layers />
        Escenarios guiados
      </h2>
      <p>Elegí una red lista para probar.</p>
      {examples(branch).map(({ key, scenario, icon: Icon, hint }) => (
        <button key={key} onClick={() => open(scenario)}>
          <Icon />
          <span>
            <b>{scenario.name}</b>
            <small>{hint}</small>
          </span>
          <ArrowRight size={17} />
        </button>
      ))}
    </aside>
  )
}
export function EmptyMap() {
  return (
    <div className="empty-map">
      <div aria-hidden="true">
        <SymbolDevice kind="client" />
        <i />
        <SymbolDevice kind="router" />
        <i />
        <SymbolDevice kind="server" />
      </div>
      <strong>Armá tu red desde cero</strong>
      <p>
        Elegí un cliente y tocá el mapa para colocarlo. Después agregá un servidor y unilos con
        Cable.
      </p>
    </div>
  )
}
