import { useState } from 'react'
import { Play, Pause, StepForward, RotateCcw, History } from 'lucide-react'
import type { useLab } from './useLab'
export function Controls({ lab }: { lab: ReturnType<typeof useLab> }) {
  const [rate, setRate] = useState<1 | 5>(1)
  const { step, speed, command, scenario } = lab
  const ended = step.t === 599
  return (
    <div className="controls" role="group" aria-label="Reproducción">
      <b role="timer" aria-label="Tiempo lógico">
        {step.t} s
      </b>
      <button
        className="play"
        disabled={ended}
        aria-label={ended ? 'Fin de la corrida' : speed ? 'Pausar' : 'Reproducir'}
        onClick={() => command(speed ? 0 : rate)}
      >
        {speed ? <Pause /> : <Play />}
        <span>{speed ? 'Pausar' : ended ? 'Fin' : 'Reproducir'}</span>
      </button>
      <button
        title="Avanzar un segundo"
        aria-label="Avanzar un segundo"
        disabled={!!speed || ended}
        onClick={lab.advance}
      >
        <StepForward />
      </button>
      <select
        aria-label="Velocidad"
        value={rate}
        onChange={(e) => {
          const value = e.target.value === '1' ? 1 : 5
          setRate(value)
          if (speed) command(value)
        }}
      >
        <option value="1">1×</option>
        <option value="5">5×</option>
      </select>
      <button
        title="Reproducir desde 0 con eventos"
        aria-label="Reproducir desde 0"
        onClick={() => lab.replay(rate)}
      >
        <History />
      </button>
      <button
        title="Reiniciar sin eventos"
        aria-label="Reiniciar"
        onClick={() => lab.change({ ...scenario, events: [] }, true)}
      >
        <RotateCcw />
        <span>Reiniciar</span>
      </button>
    </div>
  )
}
