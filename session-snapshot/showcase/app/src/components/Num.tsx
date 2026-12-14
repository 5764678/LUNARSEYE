import { animate, useInView } from 'framer-motion'
import { useCallback, useEffect, useLayoutEffect, useRef } from 'react'
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion'
import { fmtNum } from '../lib/format'
import { APPLE_EASE } from '../lib/motion'

interface NumProps {
  value: number
  decimals?: number
  format?: (v: number) => string
  className?: string
  /** reserve width so neighbours never move when digits change */
  minCh?: number
  duration?: number
  /** right-aligned by default (digits grow leftwards inside the reserved width); left for a figure that sits on a label edge */
  align?: 'left' | 'right'
}

/**
 * A tabular-figure counter. Text is written imperatively (no React renders per frame), counts up once
 * when first revealed and eases between live values afterwards. It never changes its box.
 */
export function Num({ value, decimals = 0, format, className = '', minCh, duration = 1.2, align = 'right' }: NumProps) {
  const ref = useRef<HTMLSpanElement>(null)
  const reduced = usePrefersReducedMotion()
  const inView = useInView(ref, { once: true, margin: '0px 0px -8% 0px' })
  const shown = useRef(0)
  const revealed = useRef(false)
  const fmt = useCallback((v: number) => (format ? format(v) : fmtNum(v, decimals)), [format, decimals])

  const paint = useCallback(
    (v: number) => {
      shown.current = v
      if (ref.current) ref.current.textContent = fmt(v)
    },
    [fmt],
  )

  // first paint happens before the browser draws, so the box is never empty or shifting. Until the counter has
  // been revealed it simply shows its real value (so nothing off-screen is ever a placeholder zero).
  useLayoutEffect(() => {
    paint(revealed.current ? shown.current : value)
  }, [paint, value])

  useEffect(() => {
    if (reduced || !inView) {
      if (!revealed.current) paint(value)
      return
    }
    const from = revealed.current ? shown.current : 0
    const controls = animate(from, value, {
      duration: revealed.current ? 0.5 : duration, // a live update is a quick glide, not another count-up
      ease: APPLE_EASE,
      onUpdate: paint,
    })
    revealed.current = true
    return () => controls.stop()
  }, [value, inView, reduced, paint, duration])

  return (
    <span
      ref={ref}
      className={`tnum inline-block whitespace-nowrap ${align === 'left' ? 'text-left' : 'text-right'} ${className}`}
      style={minCh ? { minWidth: `${minCh}ch` } : undefined}
    />
  )
}
