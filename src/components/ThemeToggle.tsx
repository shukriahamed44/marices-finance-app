import { useEffect, useState } from 'react'
import { Sun, Moon } from 'lucide-react'

// Initial theme is applied pre-paint by the inline script in index.html.
export default function ThemeToggle() {
  const [dark, setDark] = useState(() => document.documentElement.classList.contains('dark'))

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark)
    localStorage.setItem('theme', dark ? 'dark' : 'light')
  }, [dark])

  return (
    <button
      type="button"
      role="switch"
      aria-checked={dark}
      aria-label="Toggle dark mode"
      onClick={() => setDark(d => !d)}
      className="theme-toggle"
      data-dark={dark}
    >
      <span className="theme-toggle-knob">
        <Sun className="tt-icon tt-sun" size={13} strokeWidth={2.5} />
        <Moon className="tt-icon tt-moon" size={12} strokeWidth={2.5} />
      </span>
    </button>
  )
}
