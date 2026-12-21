import '@xyflow/react/dist/style.css'
import './style.css'
import { Lab } from './features/Lab'
import './accessibility.css'
import { createRoot } from 'react-dom/client'
import { parseScenario } from './domain/scenario'
import raw from './scenarios/branch-backup.json?raw'

const scenario = parseScenario(raw)
createRoot(document.getElementById('root')!).render(<Lab scenario={scenario} />)
