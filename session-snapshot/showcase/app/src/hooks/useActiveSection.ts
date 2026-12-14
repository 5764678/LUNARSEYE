import { useEffect, useState } from 'react'

/**
 * The id of the page section that currently crosses the middle of the viewport ("you are here" for the nav).
 * A one-pixel-tall band at 45 % of the viewport is observed, so exactly one of the stacked sections matches at a time.
 */
export function useActiveSection(ids: readonly string[]): string | null {
  const [active, setActive] = useState<string | null>(null)
  const key = ids.join('|')
  useEffect(() => {
    const names = key.split('|')
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) setActive(e.target.id)
      },
      { rootMargin: '-45% 0px -54.9% 0px', threshold: 0 },
    )
    for (const id of names) {
      const el = document.getElementById(id)
      if (el) io.observe(el)
    }
    return () => io.disconnect()
  }, [key])
  return active
}
