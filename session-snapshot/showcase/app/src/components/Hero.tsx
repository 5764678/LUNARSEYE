import { motion, useTransform } from 'framer-motion'
import { ArrowDown } from 'lucide-react'
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion'
import { useScene } from '../hooks/useScene'

/**
 * 100svh hero. The headline scales back and fades as the page scrolls, uncovering the canvas stage.
 * Everything is driven by the spring-smoothed hero progress and only touches transform and opacity.
 */
export function Hero() {
  const { heroRef, hero } = useScene()
  const reduced = usePrefersReducedMotion()
  const scale = useTransform(hero, [0, 0.7], [1, 0.82])
  // the headline hands over to the first stage callout instead of leaving a blank beat of bare globe
  const opacity = useTransform(hero, [0, 0.85], [1, 0])
  const y = useTransform(hero, [0, 1], [0, 90])
  const cue = useTransform(hero, [0, 0.12], [1, 0])

  return (
    <section
      id="mission"
      ref={heroRef}
      aria-labelledby="hero-title"
      className="vh-hero relative flex flex-col items-center justify-center px-5 pb-[14svh] pt-[calc(var(--header-h)+1rem)] text-center sm:px-8"
    >
      <motion.div style={reduced ? undefined : { scale, opacity, y }} className="mx-auto w-full max-w-[1100px]">
        <p className="micro mb-5 sm:mb-7">NASA open data, composed</p>
        <h1 id="hero-title" className="display display-hero m-0 text-fg">
          Telemetry at the Edge of&nbsp;Space.
        </h1>
        <p className="hero-sub lede mx-auto mt-6 text-center sm:mt-8">
          Asteroids, Mars and the space station, set like a product launch. Scroll to fly the orbit.
        </p>
      </motion.div>
      <motion.a
        href="#orbit"
        aria-label="Scroll to the orbital stage"
        style={reduced ? undefined : { opacity: cue }}
        className="absolute bottom-[max(1.25rem,env(safe-area-inset-bottom))] left-1/2 flex min-h-11 min-w-11 -translate-x-1/2 flex-col items-center justify-center gap-1 rounded-full text-fg-2 focus-visible:!opacity-100"
      >
        <span className="cue-bob block">
          <ArrowDown className="h-5 w-5" strokeWidth={1.5} aria-hidden="true" />
        </span>
      </motion.a>
    </section>
  )
}
