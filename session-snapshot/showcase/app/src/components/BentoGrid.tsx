import { motion, useScroll, useSpring, useTransform } from 'framer-motion'
import { useRef, type ReactNode } from 'react'
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion'
import { SCROLL_SPRING } from '../hooks/useScene'
import { ApodCard } from './cards/ApodCard'
import { IssCard } from './cards/IssCard'
import { NeoCard } from './cards/NeoCard'
import { RoverCard } from './cards/RoverCard'
import { Term } from './Term'

/** Scroll-linked rise: the card's own progress through the viewport, run through the owner's spring. */
function Rise({ children, className = '' }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const reduced = usePrefersReducedMotion()
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'start 0.72'] })
  const p = useSpring(scrollYProgress, SCROLL_SPRING)
  const y = useTransform(p, [0, 1], [56, 0])
  const opacity = useTransform(p, [0, 0.6], [0.35, 1])
  const scale = useTransform(p, [0, 1], [0.97, 1])
  return (
    <motion.div ref={ref} style={reduced ? undefined : { y, opacity, scale }} className={`relative ${className}`}>
      {children}
    </motion.div>
  )
}

export function BentoGrid() {
  return (
    <section
      id="telemetry"
      aria-labelledby="telemetry-title"
      className="relative rounded-t-[2.5rem] border-t border-hairline bg-bg transition-colors duration-500 pb-24 pt-24 sm:pb-32 sm:pt-32"
    >
      <div className="mx-auto max-w-[1200px] px-5 sm:px-8">
        <p className="micro mb-5">Telemetry</p>
        <h2 id="telemetry-title" className="display display-lg m-0 max-w-[14ch] text-fg">
          The numbers behind the orbit.
        </h2>
        <p className="lede mt-6">
          Four windows onto NASA’s open data. <Term k="Telemetry">Telemetry</Term> is simply what a mission radios home, and each card
          says plainly whether it is live, cached, modelled or a reference value.
        </p>

        <div className="mt-14 grid grid-cols-1 gap-4 sm:mt-20 md:grid-cols-2 lg:grid-cols-12 lg:gap-5">
          <Rise className="md:col-span-2 lg:col-span-7 lg:row-span-2">
            <ApodCard />
          </Rise>
          <Rise className="lg:col-span-5">
            <NeoCard />
          </Rise>
          <Rise className="lg:col-span-5">
            <IssCard />
          </Rise>
          <Rise className="md:col-span-2 lg:col-span-12">
            <RoverCard />
          </Rise>
        </div>
      </div>
    </section>
  )
}
