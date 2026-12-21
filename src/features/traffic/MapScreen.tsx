import { useEffect, useState, type RefObject } from 'react'
import { Maximize, Minimize } from 'lucide-react'
export function MapScreen({ target }: { target: RefObject<HTMLElement | null> }) {
  const [expanded, setExpanded] = useState(false)
  useEffect(() => {
    const map = target.current!
    function sync() {
      setExpanded(document.fullscreenElement === map)
    }
    function escape(e: KeyboardEvent) {
      if (
        e.key === 'Escape' &&
        !document.fullscreenElement &&
        !document.querySelector('dialog[open]')
      )
        setExpanded(false)
    }
    document.addEventListener('fullscreenchange', sync)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('fullscreenchange', sync)
      document.removeEventListener('keydown', escape)
    }
  }, [target])
  useEffect(() => {
    const map = target.current!
    map.classList.toggle('expanded', expanded)
    if (!expanded) return
    const siblings: Element[] = []
    for (
      let el: HTMLElement | null = map;
      el?.parentElement && el !== document.body;
      el = el.parentElement
    )
      for (const child of el.parentElement.children)
        if (child !== el && !child.matches('dialog,[inert]')) siblings.push(child)
    siblings.forEach((el) => el.setAttribute('inert', ''))
    return () => siblings.forEach((el) => el.removeAttribute('inert'))
  }, [expanded, target])
  async function toggle() {
    const map = target.current!
    if (expanded) {
      if (document.fullscreenElement === map) await document.exitFullscreen()
      setExpanded(false)
    } else {
      setExpanded(true)
      // Si el navegador bloquea la API, el mapa sigue ocupando toda la ventana.
      if (document.fullscreenEnabled) await map.requestFullscreen().catch(() => {})
    }
  }
  const label = expanded ? 'Salir de pantalla completa' : 'Pantalla completa'
  return (
    <button onClick={toggle} aria-label={label} title={label}>
      {expanded ? <Minimize size={17} /> : <Maximize size={17} />}
    </button>
  )
}
