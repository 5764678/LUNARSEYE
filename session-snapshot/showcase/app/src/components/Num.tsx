import { animate, useInView } from 'framer-motion'
import { useCallback, useEffect, useLayoutEffect, useRef } from 'react'
import { usePrefersReducedMotion } from '../hooks/useReducedMotion'
import { fmtNum } from '../lib/format'

interface NumProps {
  value: number
  decimals?: number
  format?: (v: number) => string
  className?: string
  /** reserve width so neighbours never move when digits change */
  minCh?: number
  duration?: number
}

/**
 * A tabular-figure counter. Text is written imperatively (no React renders per frame), counts up once
 * when first revealed and eases between live values afterwards. It never changes its box.
 */
export function Num({ value, decimals = 0, format, className = '', minCh, duration = 1.2 }: NumProps) {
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

  // first paint happens before the browser draws, so there is never an empty or shifting box
  useLayoutEffect(() => {
    paint(shown.current)
  }, [paint])

  useEffect(() => {
    if (reduced) {
      paint(value)
      return
    }
    if (!inView) return
    const controls = animate(shown.current, value, {
      duration: revealed.current ? 0.9 : duration,
      ease: [0.2, 0.8, 0.2, 1],
      onUpdate: paint,
    })
    revealed.current = true
    return () => controls.stop()
  }, [value, inView, reduced, paint, duration])

  return (
    <span
      ref={ref}
      className={`tnum inline-block whitespace-nowrap text-right ${className}`}
      style={minCh ? { minWidth: `${minCh}ch` } : undefined}
    />
  )
}
