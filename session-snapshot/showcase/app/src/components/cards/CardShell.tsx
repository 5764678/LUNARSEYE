import type { ReactNode } from 'react'
import type { FetchResult } from '../../hooks/nasaContext'
import { useNow } from '../../hooks/useUtcClock'
import { fmtAgo } from '../../lib/format'
import { effectiveStatus } from '../../lib/status'

/** Per-card honesty label: Live (with a time-ago), Cached, or the named reference state. Never claims more than happened. */
export function Provenance({
  result,
  reference,
  onImage = false,
}: {
  result: FetchResult<unknown>
  reference: string
  onImage?: boolean
}) {
  const now = useNow(30000)
  const ago = fmtAgo(now - (result.fetchedAt ?? now))
  const status = effectiveStatus(result, now)
  const text =
    status === 'live'
      ? `Live · ${ago}`
      : status === 'cached'
        ? `${result.status === 'live' ? 'Fetched' : 'Cached'} · ${ago}`
        : reference
  const dot = status === 'live' ? 'bg-live' : status === 'cached' ? 'bg-partial' : 'bg-idle'
  // on a picture the label gets the same dark chip as the date badge, so it reads on any image
  return (
    <span
      className={`micro inline-flex items-center gap-1.5 whitespace-nowrap ${onImage ? 'rounded-full bg-black/60 px-3 py-1.5 text-white' : ''}`}
    >
      <span aria-hidden="true" className={`block h-1.5 w-1.5 rounded-full ${onImage ? 'bg-white/80' : dot}`} />
      {text}
    </span>
  )
}

interface CardProps {
  id: string
  label: string
  right?: ReactNode
  className?: string
  /** a full-width card has room for the label and the chip on one row from md up; the narrow ones only from xl */
  wide?: boolean
  children: ReactNode
}

/**
 * The hairline-bordered bento surface. The hover scale lives here; the scroll reveal lives on the wrapper.
 * The header stacks the label above its status chip until there is room for both on one line, so a longer chip text
 * ("Live · 1 min ago") can never re-wrap the label and make the card grow while someone is reading it.
 */
export function Card({ id, label, right, className = '', wide = false, children }: CardProps) {
  const row = wide ? 'md:flex-row md:justify-between md:gap-4' : 'xl:flex-row xl:justify-between xl:gap-4'
  return (
    <article aria-labelledby={`${id}-label`} className={`bento-card flex h-full flex-col p-6 sm:p-8 ${className}`}>
      <div className={`mb-6 flex flex-col items-start gap-1.5 ${row}`}>
        <h3 id={`${id}-label`} className="micro m-0">
          {label}
        </h3>
        {right}
      </div>
      {children}
    </article>
  )
}

export function Stat({
  label,
  children,
  caption,
  className = '',
  captionClassName = '',
}: {
  label: ReactNode
  children: ReactNode
  caption?: ReactNode
  className?: string
  /** reserve the caption's line count when the text varies with the data, so the card keeps its height */
  captionClassName?: string
}) {
  return (
    <div className={className}>
      <p className="micro m-0 mb-2">{label}</p>
      <p className="m-0 flex flex-wrap items-baseline gap-x-2 text-fg">{children}</p>
      {caption ? <p className={`m-0 mt-2 text-[0.8125rem] leading-snug text-fg-2 ${captionClassName}`}>{caption}</p> : null}
    </div>
  )
}

export const bigNumber = 'text-[clamp(1.75rem,2.7vw,2.5rem)] font-semibold leading-none tracking-[-0.03em]'
export const unitText = 'text-[0.9375rem] font-medium text-fg-2'
