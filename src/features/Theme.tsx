import { Moon, Sun } from 'lucide-react'
import { useState } from 'react'

const key = 'network-ai-theme'
function initialTheme() {
  try {
    const saved = localStorage.getItem(key)
    if (saved === 'light' || saved === 'dark') return saved
  } catch {
    /* El laboratorio también funciona con el almacenamiento bloqueado. */
  }
  return matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}
document.documentElement.dataset.theme = initialTheme()

export function Theme() {
  const [dark, setDark] = useState(document.documentElement.dataset.theme === 'dark')
  const label = dark ? 'Activar modo claro' : 'Activar modo noche'
  return (
    <button
      className="help"
      title={label}
      aria-label={label}
      onClick={() => {
        const theme = dark ? 'light' : 'dark'
        document.documentElement.dataset.theme = theme
        setDark(!dark)
        try {
          localStorage.setItem(key, theme)
        } catch {
          /* Preferencia temporal. */
        }
      }}
    >
      {dark ? <Sun size={21} /> : <Moon size={21} />}
    </button>
  )
}
