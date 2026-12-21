import { advanceForecast, type Forecast } from '../ml/forecast'
import { loadModel, type Model } from '../ml/model'
import { useEffect, useRef, useState } from 'react'
import { simulate, type Snapshot } from '../engine/simulate'
import { parseScenario, type Scenario } from '../domain/scenario'
import { load, save, type Session } from '../domain/storage'
import { appendStep, type Command, type Reply, type Speed } from '../worker/clock'

type State = { scenario: Scenario; history: Snapshot[]; forecast: Forecast }
function initial({ scenario, t }: Session): State {
  const step = simulate(scenario, t)
  return { scenario, history: [step], forecast: advanceForecast(new Map(), step, null) }
}

export function useLab(example: Scenario) {
  const [state, setState] = useState(() => initial({ scenario: example, t: 0 }))
  const [model, setModel] = useState<Model | null>()
  const artifact = useRef<Model | null>(null)
  const [ready, setReady] = useState(false)
  const [unavailable, setUnavailable] = useState(false)
  const [saved, setSaved] = useState<Session>()

  const [rate, setRate] = useState<1 | 5>(1)
  const [speed, setSpeed] = useState<Speed>(0)
  const [undo, setUndo] = useState<State[]>([])
  const [error, setError] = useState('')
  const worker = useRef<Worker | null>(null)
  const run = useRef(0)
  const { scenario, history } = state
  const step = history[history.length - 1]
  useEffect(() => {
    const clock = new Worker(new URL('../worker/runtime.ts', import.meta.url), { type: 'module' })
    worker.current = clock
    clock.onmessage = ({ data }: MessageEvent<Reply>) => {
      if (data.run !== run.current) return
      const current = artifact.current
      setState((old) =>
        data.run !== run.current
          ? old
          : {
              ...old,
              history: appendStep(old.history, data, run.current),
              forecast: advanceForecast(old.forecast, data.step, current),
            },
      )
      if (data.stopped || data.step.t === 599) setSpeed(0)
    }
    let active = true
    void loadModel().then((result) => {
      if (active) {
        artifact.current = result
        setModel(result)
      }
    })
    load()
      .then((saved) => {
        if (saved && active) setState(initial(saved))
      })
      .catch(() => setUnavailable(true))
      .finally(() => {
        if (active) setReady(true)
      })
    return () => {
      active = false
      clock.terminate()
    }
  }, [])
  useEffect(() => {
    if (!ready || unavailable) return
    let active = true
    save({ scenario, t: step.t })
      .then(() => {
        if (active) setSaved({ scenario, t: step.t })
      })
      .catch(() => setUnavailable(true))
    return () => {
      active = false
    }
  }, [scenario, step.t, ready, unavailable])

  function command(speed: Speed, next = scenario, t = step.t, stopAt?: number) {
    const message: Command = { run: ++run.current, scenario: next, t, speed, stopAt }
    worker.current?.postMessage(message)
    setSpeed(speed)
  }
  function replace(next: State) {
    command(0, next.scenario, next.history.at(-1)!.t)
    setState(next)
    setError('')
  }
  function change(candidate: Scenario, reset = false) {
    const next = parseScenario(JSON.stringify(candidate))
    setUndo((old) => [...old.slice(-9), state])
    if (reset) return replace(initial({ scenario: next, t: 0 }))
    const updated = simulate(next, step.t)
    replace({
      scenario: next,
      history: [...history.slice(0, -1), updated],
      forecast: advanceForecast(state.forecast, updated, artifact.current),
    })
  }
  function revert() {
    const last = undo.at(-1)
    if (last) {
      setUndo(undo.slice(0, -1))
      replace(last)
    }
  }
  function replay(speed: Speed) {
    setState(initial({ scenario, t: 0 }))
    command(speed, scenario, 0)
  }
  function advance() {
    if (step.t < 599) command(0, scenario, step.t + 1)
  }
  return {
    scenario,
    rate,
    setRate,
    step,
    history,
    model,
    forecast: state.forecast,
    storage: unavailable
      ? 'Solo en memoria'
      : saved?.scenario === scenario && saved.t === step.t
        ? 'Guardado local'
        : 'Guardando…',
    ready,
    error,
    setError,
    speed,
    command,
    change,
    canUndo: !!undo.length,
    revert,
    replay,
    advance,
  }
}
