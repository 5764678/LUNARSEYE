import { motion, useTransform, type MotionValue } from 'framer-motion'
import { ArrowDown } from 'lucide-react'
import { useCallback } from 'react'
import { FACTS, type StageFact } from '../data/facts'
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion'
import { useScene } from '../hooks/useScene'
import { STAGE_WINDOWS, stageFocus } from '../lib/stages'
import { RichText } from './RichText'

/** The first sentence of a stage's sourced explanation: one tight line for the keynote callout. */
function lead(body: string): string {
  const end = body.indexOf('. ')
  return end === -1 ? body : body.slice(0, end + 1)
}

function stageAt(index: number): StageFact | undefined {
  return FACTS.stages[index]
}

/** "24+ hours" -> number "24+" and unit "hours"; punctuation is tucked in because monospace commas are very wide. */
function BigFact({ value, className = '' }: { value: string; className?: string }) {
  const space = value.indexOf(' ')
  const num = space === -1 ? value : value.slice(0, space)
  const unit = space === -1 ? '' : value.slice(space + 1)
  const parts = num.split(/(,)/)
  return (
    <p className={`tnum m-0 flex items-baseline gap-[0.18em] font-semibold leading-none tracking-[-0.03em] text-fg ${className}`}>
      <span>
        {parts.map((p, i) =>
          p === ',' ? (
            <span key={i} className="mx-[-0.14em]">
              ,
            </span>
          ) : (
            p
          ),
        )}
      </span>
      {unit ? <span className="text-[0.42em] font-medium tracking-normal text-fg-2">{unit}</span> : null}
    </p>
  )
}

function Callout({ fact, index, progress }: { fact: StageFact; index: number; progress: MotionValue<number> }) {
  const w = STAGE_WINDOWS[index] ?? STAGE_WINDOWS[0]
  const opacity = useTransform(progress, [w[0], w[1], w[2], w[3]], [0, 1, 1, 0])
  const y = useTransform(progress, [w[0], w[1], w[2], w[3]], [32, 0, 0, -32])
  return (
    <motion.div style={{ opacity, y }} className="callout [grid-area:1/1]">
      <p className="micro">
        Stage 0{fact.id} <span aria-hidden="true">/</span> 03
      </p>
      <h2 className="callout-title display display-md m-0 text-fg">{fact.title}</h2>
      <div>
        <BigFact value={fact.fact_big} className="callout-big text-[clamp(2.5rem,5.2vw,4.5rem)]" />
        <p className="callout-label m-0 mt-2 max-w-[28rem] text-[0.9375rem] leading-snug text-fg-2">{fact.fact_big_label}</p>
      </div>
      <p className="callout-body m-0 max-w-[34rem] text-[1.0625rem] leading-relaxed text-fg-2">{lead(fact.body)}</p>
    </motion.div>
  )
}

/** One stage tick: a progress bar that is also a button, so a visitor can step from stage to stage. */
function Tick({ index, progress, onJump }: { index: number; progress: MotionValue<number>; onJump: (index: number) => void }) {
  const fill = useTransform(progress, [index / 3, (index + 1) / 3], [0, 1], { clamp: true })
  const w = STAGE_WINDOWS[index] ?? STAGE_WINDOWS[0]
  const label = useTransform(progress, [w[0] - 0.04, w[1], w[2], w[3] + 0.02], [0.4, 1, 1, 0.4])
  return (
    <button
      type="button"
      onClick={() => onJump(index)}
      // the name contains the visible tick text ("01"), per WCAG 2.5.3 Label in Name
      aria-label={`Go to stage 0${index + 1} of 03`}
      // the pseudo-element grows the hit area to a comfortable size without moving the bars
      className="relative block w-8 rounded-full text-left before:absolute before:-inset-x-1 before:-inset-y-3 before:content-[''] min-[360px]:w-12 sm:w-20"
    >
      <motion.span style={{ opacity: label }} className="micro mb-1.5 block" aria-hidden="true">
        0{index + 1}
      </motion.span>
      <span className="block h-[3px] overflow-hidden rounded-full bg-surface-2" aria-hidden="true">
        <motion.span style={{ scaleX: fill }} className="block h-full origin-left rounded-full bg-fg" />
      </span>
    </button>
  )
}

function StageList() {
  return (
    <ol className="sr-only">
      {FACTS.stages.map((s) => (
        <li key={s.id}>
          <h3>{s.title}</h3>
          <p>
            {s.fact_big}: {s.fact_big_label}
          </p>
          <p>{s.body}</p>
        </li>
      ))}
    </ol>
  )
}

/** Reduced motion: no pinning, no scroll-linked transforms. The three stages become ordinary cards. */
function StaticStages() {
  const { trackRef } = useScene()
  return (
    <section
      id="orbit"
      ref={trackRef}
      aria-labelledby="orbit-title"
      className="relative mx-auto max-w-[1200px] px-5 py-24 sm:px-8"
    >
      <p className="micro mb-4">Orbit</p>
      <h2 id="orbit-title" className="display display-lg m-0 max-w-[16ch] text-fg">
        Three stories from the edge of space.
      </h2>
      <ol className="m-0 mt-12 grid list-none gap-4 p-0 md:grid-cols-3">
        {FACTS.stages.map((s) => (
          <li key={s.id} className="rounded-[28px] border border-hairline bg-surface p-7 shadow-card">
            <p className="micro mb-3">Stage 0{s.id} / 03</p>
            <h3 className="display m-0 text-[1.625rem] text-fg">{s.title}</h3>
            <BigFact value={s.fact_big} className="mt-6 text-[2.5rem]" />
            <p className="m-0 mt-2 text-[0.9375rem] leading-snug text-fg-2">{s.fact_big_label}</p>
            <p className="m-0 mt-5 text-[1rem] leading-relaxed text-fg-2">
              <RichText text={s.body} />
            </p>
          </li>
        ))}
      </ol>
      <a
        href="#telemetry"
        className="mt-8 inline-flex min-h-11 items-center gap-2 rounded-full text-[0.9375rem] text-link"
      >
        Skip to telemetry <ArrowDown className="h-4 w-4" aria-hidden="true" />
      </a>
    </section>
  )
}

/**
 * The 300vh scrub. The track is a plain block; the sticky stage inside it is the only pinned element and none of
 * its ancestors clip or transform, so position: sticky keeps working at every size.
 */
export function OrbitalScrub() {
  const { trackRef, scrub } = useScene()
  const reduced = usePrefersReducedMotion()
  // the stage chrome appears as the stage pins, so it never floats in the middle of the hero
  const chrome = useTransform(scrub, [0, 0.025], [0, 1])
  // ... and only takes clicks once it is visible
  const chromeEvents = useTransform(chrome, (v) => (v > 0.6 ? 'auto' : 'none'))
  // land in the middle of a stage's hold (the track is 300svh, the pinned travel 200svh)
  const jumpTo = useCallback(
    (index: number) => {
      const track = trackRef.current
      if (!track) return
      const top = track.getBoundingClientRect().top + window.scrollY
      window.scrollTo({ top: top + (track.offsetHeight - window.innerHeight) * stageFocus(index), behavior: 'smooth' })
    },
    [trackRef],
  )
  if (reduced) return <StaticStages />
  return (
    <section id="orbit" ref={trackRef} aria-labelledby="orbit-title" className="track-300 relative">
      <div className="stage-sticky">
        <h2 id="orbit-title" className="sr-only">
          Three stages of space telemetry
        </h2>
        <StageList />
        <motion.div
          className="pointer-events-none absolute inset-x-0 top-[calc(var(--header-h)+0.75rem)] z-10 focus-within:!opacity-100"
          style={{ paddingTop: 'env(safe-area-inset-top, 0px)', opacity: chrome }}
        >
          <div className="mx-auto flex max-w-[1200px] items-start justify-between gap-4 px-5 sm:px-8">
            <motion.div style={{ pointerEvents: chromeEvents }} className="flex items-start gap-2 min-[360px]:gap-3 sm:gap-4">
              {[0, 1, 2].map((i) => (
                <Tick key={i} index={i} progress={scrub} onJump={jumpTo} />
              ))}
            </motion.div>
          </div>
        </motion.div>
        <div className="pointer-events-none absolute inset-x-0 top-[calc(var(--header-h)+0.25rem)] z-10 pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)]">
          <div className="mx-auto flex max-w-[1200px] justify-end px-2 sm:px-5">
            <motion.a
              href="#telemetry"
              style={{ opacity: chrome, pointerEvents: chromeEvents }}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 text-[0.875rem] text-fg-2 transition-colors duration-300 hover:text-fg focus-visible:!opacity-100"
            >
              Skip to telemetry <ArrowDown className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            </motion.a>
          </div>
        </div>
        <div
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 z-10 pb-[max(1.5rem,env(safe-area-inset-bottom))] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)]"
        >
          <div className="mx-auto grid max-w-[1200px] px-5 sm:px-8">
            {[0, 1, 2].map((i) => {
              const fact = stageAt(i)
              return fact ? <Callout key={fact.id} fact={fact} index={i} progress={scrub} /> : null
            })}
          </div>
        </div>
      </div>
    </section>
  )
}
