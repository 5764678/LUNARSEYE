import { AnimatePresence, motion } from 'framer-motion'
import { Menu, X } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useUtcClock } from '../hooks/useUtcClock'
import { StatusDot } from './StatusDot'
import { ThemeToggle } from './ThemeToggle'

const LINKS = [
  { href: '#mission', label: 'Overview' },
  { href: '#orbit', label: 'Orbit' },
  { href: '#telemetry', label: 'Telemetry' },
  { href: '#missions', label: 'Missions' },
] as const

function UtcClock() {
  const text = useUtcClock()
  return (
    <div className="hidden items-center sm:flex">
      <span className="sr-only">Mission clock, Coordinated Universal Time</span>
      <span aria-hidden="true" className="tnum inline-block w-[12ch] text-right text-[0.8125rem] text-fg-2">
        UTC {text}
      </span>
    </div>
  )
}

function MobileMenu() {
  const [open, setOpen] = useState(false)
  const button = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLElement>(null)
  const close = useCallback(() => setOpen(false), [])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') {
        setOpen(false)
        button.current?.focus()
      }
    }
    const onDown = (e: PointerEvent): void => {
      const t = e.target
      if (t instanceof Node && (panel.current?.contains(t) || button.current?.contains(t))) return
      setOpen(false)
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('pointerdown', onDown)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('pointerdown', onDown)
    }
  }, [open])

  return (
    <div className="relative lg:hidden">
      <button
        ref={button}
        type="button"
        aria-expanded={open}
        aria-controls="section-menu"
        aria-label={open ? 'Close section menu' : 'Open section menu'}
        onClick={() => setOpen((o) => !o)}
        className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full text-fg"
      >
        {open ? <X className="h-5 w-5" strokeWidth={1.75} /> : <Menu className="h-5 w-5" strokeWidth={1.75} />}
      </button>
      <AnimatePresence>
        {open && (
          <motion.nav
            ref={panel}
            id="section-menu"
            aria-label="Sections"
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.22, ease: [0.2, 0.8, 0.2, 1] }}
            className="absolute right-0 top-full mt-2 w-60 rounded-2xl border border-hairline bg-pop p-2 shadow-pop"
          >
            <ul className="m-0 grid list-none gap-0.5 p-0">
              {LINKS.map((l) => (
                <li key={l.href}>
                  <a
                    href={l.href}
                    onClick={close}
                    className="flex min-h-12 items-center rounded-xl px-4 text-[1.0625rem] text-fg transition-colors duration-200 hover:bg-surface-2"
                  >
                    {l.label}
                  </a>
                </li>
              ))}
            </ul>
          </motion.nav>
        )}
      </AnimatePresence>
    </div>
  )
}

export function Header() {
  return (
    <header className="site-header">
      <div className="mx-auto flex h-14 max-w-[1200px] items-center justify-between gap-3 px-5 sm:px-8">
        <a href="#mission" aria-label="Orbital Telemetry, back to the top" className="flex min-h-11 items-center gap-2.5 rounded-full">
          <svg viewBox="0 0 32 32" aria-hidden="true" className="h-[1.375rem] w-[1.375rem] text-fg" fill="none" stroke="currentColor" strokeWidth="1.8">
            <circle cx="16" cy="16" r="6" />
            <ellipse cx="16" cy="16" rx="12.5" ry="4.8" transform="rotate(-24 16 16)" stroke="var(--c-cobalt)" />
            <circle cx="26.6" cy="11" r="2.2" fill="var(--c-amber)" stroke="none" />
          </svg>
          <span className="whitespace-nowrap text-[0.9375rem] font-semibold tracking-tight text-fg">
            Orbital<span className="hidden font-normal text-fg-2 min-[360px]:inline"> / Telemetry</span>
          </span>
        </a>
        <div className="flex items-center gap-0.5 sm:gap-2">
          <nav aria-label="Primary" className="hidden lg:block">
            <ul className="m-0 flex list-none items-center gap-1 p-0">
              {LINKS.map((l) => (
                <li key={l.href}>
                  <a
                    href={l.href}
                    className="flex min-h-11 items-center rounded-full px-3.5 text-[0.875rem] text-fg-2 transition-colors duration-300 hover:text-fg"
                  >
                    {l.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
          <UtcClock />
          <StatusDot />
          <ThemeToggle />
          <MobileMenu />
        </div>
      </div>
    </header>
  )
}
