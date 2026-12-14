import { motion, useTransform } from 'framer-motion'
import { useEffect, useLayoutEffect, useRef } from 'react'
import { createSceneEngine, type SceneEngine, type StillZone } from '../canvas/engine'
import { useMission } from '../hooks/useMission'
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion'
import { useScene } from '../hooks/useScene'
import { subscribeTheme } from '../hooks/useTheme'

/** Sections that show the canvas through a transparent background. */
const ZONES = ['mission', 'orbit', 'missions'] as const

/**
 * Hosts the fixed, full-bleed orbital canvas. The engine owns the single rAF chain; this component only
 * wires inputs, theme, mission and visibility, so React never renders per frame.
 */
export function CanvasStage() {
  const ref = useRef<HTMLCanvasElement>(null)
  const engine = useRef<SceneEngine | null>(null)
  const { hero, scrub, mission, missionExit, velocity } = useScene()
  const { id } = useMission()
  const reduced = usePrefersReducedMotion()
  // the mission copy scrolls away with its section but the canvas is fixed: fade it out (opacity only) as the footer
  // slides over, so wire lines never cross the stat strip on its way up
  const fade = useTransform(missionExit, [0, 0.4], [1, 0])

  // a layout effect, so the first globe frame is committed with the first paint instead of popping in after it
  useLayoutEffect(() => {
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
    return () => {
      offTheme()
      e.destroy()
      engine.current = null
    }
  }, [hero, scrub, mission, velocity])

  // The sections are looked up here, after the engine exists, and again whenever the motion preference changes:
  // the orbit section is a different DOM node in the reduced-motion layout, and an observer left on the old node
  // would never report the canvas as visible again.
  useEffect(() => {
    const e = engine.current
    if (!e) return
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
    return () => io.disconnect()
  }, [hero, scrub, mission, velocity, reduced])

  useEffect(() => {
    engine.current?.setMission(id)
  }, [id])

  useEffect(() => {
    engine.current?.setReducedMotion(reduced)
  }, [reduced])

  return <motion.canvas ref={ref} className="scene-canvas" aria-hidden="true" style={reduced ? undefined : { opacity: fade }} />
}
