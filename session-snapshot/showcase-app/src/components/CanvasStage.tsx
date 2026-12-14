import { useEffect, useRef } from 'react'
import { createSceneEngine, type SceneEngine, type StillZone } from '../canvas/engine'
import { useMission } from '../hooks/useMission'
import { usePrefersReducedMotion } from '../hooks/useReducedMotion'
import { useScene } from '../hooks/useScene'
import { subscribeTheme } from '../hooks/useTheme'

/** Sections that show the canvas through a transparent background. */
const ZONES = ['mission', 'orbit', 'missions'] as const

/**
 * Hosts the fixed, full-bleed orbital canvas. The engine owns the single rAF chain; this component only
 * wires inputs, theme, mission and visibility, so React never re-renders per frame.
 */
export function CanvasStage() {
  const ref = useRef<HTMLCanvasElement>(null)
  const engine = useRef<SceneEngine | null>(null)
  const { hero, scrub, mission, velocity } = useScene()
  const { id } = useMission()
  const reduced = usePrefersReducedMotion()

  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    const e = createSceneEngine(canvas, {
      hero: () => hero.get(),
      scrub: () => scrub.get(),
      mission: () => mission.get(),
      velocity: () => velocity.get(),
    })
    engine.current = e
    const offTheme = subscribeTheme(() => e.refreshTheme())

    const visible = new Set<string>()
    const io = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) visible.add(entry.target.id)
        else visible.delete(entry.target.id)
      }
      e.setActive(visible.size > 0)
      const zone: StillZone = visible.has('missions') ? 'mission' : visible.has('mission') ? 'hero' : 'none'
      e.setStillZone(zone)
    })
    for (const zone of ZONES) {
      const el = document.getElementById(zone)
      if (el) io.observe(el)
    }

    return () => {
      io.disconnect()
      offTheme()
      e.destroy()
      engine.current = null
    }
  }, [hero, scrub, mission, velocity])

  useEffect(() => {
    engine.current?.setMission(id)
  }, [id])

  useEffect(() => {
    engine.current?.setReducedMotion(reduced)
  }, [reduced])

  return <canvas ref={ref} className="scene-canvas" aria-hidden="true" />
}
