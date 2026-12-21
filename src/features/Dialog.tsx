import { useId, useLayoutEffect, useRef, type ReactNode } from 'react'
import { X } from 'lucide-react'

type Props = { title: ReactNode; close: () => void; children: ReactNode; className?: string }

export function Dialog({ title, close, children, className }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  useLayoutEffect(() => {
    const element = ref.current!
    element.showModal()
    // Cerrar antes de desmontar devuelve el foco también al guardar o cambiar de panel.
    return () => element.close()
  }, [])
  return (
    <dialog className={className} ref={ref} aria-labelledby={titleId} onCancel={close}>
      <h2>
        <span id={titleId}>{title}</span>
        <button aria-label="Cerrar" onClick={close}>
          <X />
        </button>
      </h2>
      {children}
    </dialog>
  )
}
