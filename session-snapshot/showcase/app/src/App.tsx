import { animate, useMotionValue, useTransform } from 'framer-motion'
import { useEffect, useMemo } from 'react'
import { BentoGrid } from './components/BentoGrid'
import { CanvasStage } from './components/CanvasStage'
import { Footer } from './components/Footer'
import { Glow } from './components/Glow'
import { Header } from './components/Header'
import { Hero } from './components/Hero'
import { MissionSwitcher } from './components/MissionSwitcher'
import { OrbitalScrub } from './components/OrbitalScrub'
import type { MissionId } from './data/missions'
import { NasaDataContext } from './hooks/nasaContext'
import { MissionProvider, useMission } from './hooks/useMission'
import { useNasaData } from './hooks/useNasaData'
import { usePrefersReducedMotion } from './hooks/usePrefersReducedMotion'
import { SceneProvider, useScene } from './hooks/useScene'
import { useSystemThemeSync } from './hooks/useTheme'
import { smoothstep } from './lib/math'
import { APPLE_EASE } from './lib/motion'

/** One accent glow per mission; the selected one fades up as the switcher section arrives. */
function MissionGlow({ mid, tone }: { mid: MissionId; tone: 'cobalt' | 'amber' | 'duo' }) {
  const { mission } = useScene()
  const { id } = useMission()
  const reduced = usePrefersReducedMotion()
  const selected = useMotionValue(id === mid ? 1 : 0)
  useEffect(() => {
    const target = id === mid ? 1 : 0
    if (reduced) {
      selected.set(target)
      return
    }
    const controls = animate(selected, target, { duration: 0.9, ease: APPLE_EASE })
    return () => controls.stop()
  }, [id, mid, reduced, selected])
  const opacity = useTransform([mission, selected], ([m, s]: number[]) =>
    (reduced ? 1 : smoothstep(0.05, 0.95, m ?? 0)) * (s ?? 0),
  )
  return <Glow tone={tone} style={{ opacity }} />
}

/** Fixed, static horizon glows and studio daylight behind the canvas. Only opacity moves. */
function Backdrop() {
  const { hero, mission } = useScene()
  const reduced = usePrefersReducedMotion()
  const horizon = useTransform([hero, mission], ([h, m]: number[]) =>
    reduced ? 1 : (1 - Math.min(1, (m ?? 0) * 1.6)) * (1 - 0.55 * (h ?? 0)),
  )
  return (
    <div className="glow-layer" aria-hidden="true">
      <Glow tone="daylight" />
      <Glow tone="duo" style={{ opacity: horizon }} />
      <MissionGlow mid="iss" tone="cobalt" />
      <MissionGlow mid="perseverance" tone="amber" />
      <MissionGlow mid="jwst" tone="duo" />
    </div>
  )
}

function Shell() {
  return (
    <>
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <Backdrop />
      <CanvasStage />
      <Header />
      <main id="main" tabIndex={-1} className="relative z-10 outline-none">
        <Hero />
        <OrbitalScrub />
        <BentoGrid />
        <MissionSwitcher />
      </main>
      <Footer />
    </>
  )
}

export function App() {
  const { apod, neo, iss } = useNasaData()
  const data = useMemo(() => ({ apod, neo, iss }), [apod, neo, iss])
  const reduced = usePrefersReducedMotion()
  useSystemThemeSync()
  return (
    <NasaDataContext.Provider value={data}>
      <MissionProvider>
        {/* The scroll-linked tree (useScroll targets, inline motion styles, the canvas observers) is built for one motion
            preference. Flipping the OS setting while the page is open remounts it cleanly; fetched data and the chosen
            mission live above this key and survive. */}
        <SceneProvider key={reduced ? 'static' : 'scroll'}>
          <Shell />
        </SceneProvider>
      </MissionProvider>
    </NasaDataContext.Provider>
  )
}

