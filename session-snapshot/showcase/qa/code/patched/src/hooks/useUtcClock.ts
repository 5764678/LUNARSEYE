import { useEffect, useState } from 'react'
import { fmtClock } from '../lib/format'

/** HH:MM:SS in UTC, ticking on the second boundary with a single timer. */
export function useUtcClock(): string {
  const [text, setText] = useState(() => fmtClock(new Date()))
  useEffect(() => {
    let timer = 0
    const tick = (): void => {
      const now = Date.now()
      setText(fmtClock(new Date(now)))
      timer = window.setTimeout(tick, 1000 - (now % 1000) + 4)
    }
    tick()
    return () => window.clearTimeout(timer)
  }, [])
  return text
}

/** A coarse "now" for relative-time labels. */
export function useNow(intervalMs: number): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), intervalMs)
    return () => window.clearInterval(id)
  }, [intervalMs])
  return now
}
