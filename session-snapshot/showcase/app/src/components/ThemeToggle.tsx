import { Moon, Sun } from 'lucide-react'
import { useTheme } from '../hooks/useTheme'

/** Tactile Sun/Moon pill. The knob moves by transform only; the name (and the visible label, so voice control matches) stays "Light mode" and aria-checked carries the state. */
export function ThemeToggle({ labelled = false }: { labelled?: boolean }) {
  const { theme, toggle } = useTheme()
  const light = theme === 'light'
  const Icon = light ? Sun : Moon
  return (
    <button
      type="button"
      role="switch"
      aria-checked={light}
      aria-label="Light mode"
      onClick={toggle}
      className="inline-flex min-h-11 min-w-11 items-center justify-center gap-3 rounded-full px-1"
    >
      <span
        aria-hidden="true"
        className="relative block h-9 w-[4.25rem] rounded-full border border-hairline bg-surface-2"
      >
        <Moon className="absolute left-[0.7rem] top-1/2 h-4 w-4 -translate-y-1/2 text-nav" strokeWidth={1.75} />
        <Sun className="absolute right-[0.7rem] top-1/2 h-4 w-4 -translate-y-1/2 text-nav" strokeWidth={1.75} />
        <span
          className="absolute left-[3px] top-[3px] flex h-7 w-7 items-center justify-center rounded-full bg-fg text-bg shadow-sm transition-[transform,color] duration-500 ease-apple"
          style={{ transform: light ? 'translateX(2rem)' : 'translateX(0)' }}
        >
          <Icon className="h-4 w-4" strokeWidth={2} />
        </span>
      </span>
      {labelled && <span className="text-left text-sm text-fg-2">Light mode</span>}
    </button>
  )
}
