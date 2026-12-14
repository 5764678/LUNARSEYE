import { useCallback, useId, useRef, useState } from 'react'
import { useNow } from '../hooks/useUtcClock'
import { useNasa } from '../hooks/nasaContext'
import { summarizeStatus } from '../lib/status'
import { Popover } from './Popover'

const DOT = { live: 'bg-live', partial: 'bg-partial', reference: 'bg-idle' } as const

/** Telemetry status. It only says "Live" when at least one live request really succeeded. */
export function StatusDot() {
  const data = useNasa()
  const now = useNow(15000)
  const summary = summarizeStatus(data, now)
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLButtonElement>(null)
  const id = useId()
  const close = useCallback(() => setOpen(false), [])
  return (
    <>
      <button
        ref={ref}
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-describedby={open ? id : undefined}
        aria-label={`Data status: ${summary.label}. Show sources`}
        className="inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-full px-2"
      >
        <span
          aria-hidden="true"
          className={`block h-2.5 w-2.5 rounded-full ${DOT[summary.level]} ${summary.level === 'live' ? 'pulse-opacity' : ''}`}
        />
        <span className="micro hidden w-[5.75rem] text-left text-nav sm:inline-block" aria-hidden="true">
          {summary.label}
        </span>
      </button>
      <span className="sr-only" role="status">
        Data status: {summary.label}
      </span>
      <Popover open={open} onClose={close} anchorRef={ref} id={id}>
        <span className="micro mb-2 block">Data status: {summary.label}</span>
        <ul className="m-0 grid list-none gap-1.5 p-0">
          {summary.lines.map((l) => (
            <li key={l.name}>{l.text}</li>
          ))}
        </ul>
      </Popover>
    </>
  )
}
