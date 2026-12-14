import { useCallback, useId, useRef, useState, type ReactNode } from 'react'
import { glossaryEntry } from '../data/facts'
import { Popover } from './Popover'

/** A jargon term with a plain-language explanation on tap, click, Enter or Space (never hover-only). */
export function Term({ k, children }: { k: string; children?: ReactNode }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLButtonElement>(null)
  const id = useId()
  const close = useCallback(() => setOpen(false), [])
  const entry = glossaryEntry(k)
  return (
    <>
      <button
        ref={ref}
        type="button"
        className="term"
        aria-expanded={open}
        aria-describedby={open ? id : undefined}
        onClick={() => setOpen((o) => !o)}
      >
        {children ?? entry.term}
      </button>
      <Popover open={open} onClose={close} anchorRef={ref} id={id}>
        <span className="micro mb-1.5 block">
          {entry.term} <span aria-hidden="true">/</span> {entry.heading}
        </span>
        {entry.plain}
      </Popover>
    </>
  )
}
