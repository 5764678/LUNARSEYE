import { useEffect, useLayoutEffect, useRef, type ReactNode, type RefObject } from 'react'
import { createPortal } from 'react-dom'

interface PopoverProps {
  open: boolean
  onClose: () => void
  anchorRef: RefObject<HTMLElement>
  id: string
  children: ReactNode
}

/**
 * Anchored, portalled popover: opens on tap/click/Enter (never hover-only), closes on Esc,
 * outside press, focus moving elsewhere, scroll or resize, and is clamped to the viewport so it can't clip at screen edges.
 */
export function Popover({ open, onClose, anchorRef, id, children }: PopoverProps) {
  const ref = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    if (!open) return
    const el = ref.current
    const anchor = anchorRef.current
    if (!el || !anchor) return
    const a = anchor.getBoundingClientRect()
    const p = el.getBoundingClientRect()
    const vw = document.documentElement.clientWidth
    const vh = window.innerHeight
    const left = Math.max(8, Math.min(a.left + a.width / 2 - p.width / 2, vw - p.width - 8))
    let top = a.bottom + 10
    if (top + p.height > vh - 8 && a.top - p.height - 10 > 8) top = a.top - p.height - 10
    el.style.transform = `translate(${Math.round(left)}px, ${Math.round(top)}px)`
    el.dataset.ready = 'true'
  }, [open, anchorRef])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') {
        onClose()
        anchorRef.current?.focus()
      }
    }
    const onDown = (e: PointerEvent): void => {
      const t = e.target
      if (t instanceof Node && (ref.current?.contains(t) || anchorRef.current?.contains(t))) return
      onClose()
    }
    // a tooltip must not outlive the keyboard focus that opened it: Tab away and it closes
    const onFocusIn = (e: FocusEvent): void => {
      const t = e.target
      if (t instanceof Node && !ref.current?.contains(t) && !anchorRef.current?.contains(t)) onClose()
    }
    const away = (): void => onClose()
    document.addEventListener('keydown', onKey)
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('focusin', onFocusIn)
    window.addEventListener('scroll', away, { passive: true, once: true })
    window.addEventListener('resize', away)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('pointerdown', onDown)
      document.removeEventListener('focusin', onFocusIn)
      window.removeEventListener('scroll', away)
      window.removeEventListener('resize', away)
    }
  }, [open, onClose, anchorRef])

  if (!open) return null
  return createPortal(
    <div ref={ref} id={id} role="tooltip" className="popover">
      {children}
    </div>,
    document.body,
  )
}
