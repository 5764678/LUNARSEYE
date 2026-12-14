import { createContext, useContext, useMemo, useRef, type ReactNode, type RefObject } from 'react'
import { useScroll, useSpring, useVelocity, type MotionValue } from 'framer-motion'

/** The owner's spring: weighted, buttery inertia on every scroll-linked value. */
export const SCROLL_SPRING = { stiffness: 100, damping: 30, restDelta: 0.001 } as const

export interface SceneValues {
  heroRef: RefObject<HTMLElement>
  trackRef: RefObject<HTMLElement>
  missionRef: RefObject<HTMLElement>
  hero: MotionValue<number>
  scrub: MotionValue<number>
  mission: MotionValue<number>
  /** 0..1 as the mission section leaves the screen upwards (the footer sliding over it) */
  missionExit: MotionValue<number>
  velocity: MotionValue<number>
}

const SceneContext = createContext<SceneValues | null>(null)

export function SceneProvider({ children }: { children: ReactNode }) {
  const heroRef = useRef<HTMLElement>(null)
  const trackRef = useRef<HTMLElement>(null)
  const missionRef = useRef<HTMLElement>(null)

  const { scrollY } = useScroll()
  const { scrollYProgress: heroRaw } = useScroll({ target: heroRef, offset: ['start start', 'end start'] })
  const { scrollYProgress: scrubRaw } = useScroll({ target: trackRef, offset: ['start start', 'end end'] })
  const { scrollYProgress: missionRaw } = useScroll({ target: missionRef, offset: ['start end', 'center center'] })
  const { scrollYProgress: missionExit } = useScroll({ target: missionRef, offset: ['end end', 'end start'] })

  const hero = useSpring(heroRaw, SCROLL_SPRING)
  const scrub = useSpring(scrubRaw, SCROLL_SPRING)
  const mission = useSpring(missionRaw, SCROLL_SPRING)
  // scroll velocity is in px/s, so its rest threshold is half a pixel per second (0.001 would keep the spring's rAF loop
  // alive for about four seconds after every flick)
  const velocity = useSpring(useVelocity(scrollY), { ...SCROLL_SPRING, restDelta: 0.5 })

  const value = useMemo<SceneValues>(
    () => ({ heroRef, trackRef, missionRef, hero, scrub, mission, missionExit, velocity }),
    [hero, scrub, mission, missionExit, velocity],
  )
  return <SceneContext.Provider value={value}>{children}</SceneContext.Provider>
}

export function useScene(): SceneValues {
  const value = useContext(SceneContext)
  if (!value) throw new Error('useScene must be used inside <SceneProvider>')
  return value
}
