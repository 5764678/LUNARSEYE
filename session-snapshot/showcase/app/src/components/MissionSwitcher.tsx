import { LayoutGroup, motion } from 'framer-motion'
import { useRef, type KeyboardEvent } from 'react'
import { MISSIONS, type MissionId } from '../data/missions'
import { useMission } from '../hooks/useMission'
import { useScene } from '../hooks/useScene'
import { APPLE_EASE } from '../lib/motion'
import { RichText } from './RichText'
import { Term } from './Term'

/**
 * Segmented pill with a shared-layout active indicator. The canvas geometry, the accent glow and the spec panels
 * all follow the same mission id, and the panels stack in one grid cell so the section never changes height.
 */
export function MissionSwitcher() {
  const { missionRef } = useScene()
  const { id, setId } = useMission()
  const tabs = useRef<Partial<Record<MissionId, HTMLButtonElement | null>>>({})

  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>): void => {
    const i = MISSIONS.findIndex((m) => m.id === id)
    let next = i
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = (i + 1) % MISSIONS.length
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = (i - 1 + MISSIONS.length) % MISSIONS.length
    else if (e.key === 'Home') next = 0
    else if (e.key === 'End') next = MISSIONS.length - 1
    else return
    e.preventDefault()
    const target = MISSIONS[next]
    if (!target) return
    setId(target.id)
    tabs.current[target.id]?.focus()
  }

  return (
    <section
      id="missions"
      ref={missionRef}
      aria-labelledby="missions-title"
      className="mission-section relative flex min-h-[100svh] flex-col justify-end pb-[max(2rem,env(safe-area-inset-bottom))] pt-[calc(var(--header-h)+2rem)]"
    >
      {/* the side padding lives inside the 1200 px box, like the header and the bento, so every section shares one left edge */}
      <div className="mission-inner mx-auto w-full max-w-[1200px] px-5 sm:px-8">
        <p className="micro mb-4 hidden sm:block">Mission switcher</p>
        <h2 id="missions-title" className="sr-only">
          Choose a mission
        </h2>

        <div className="grid">
          {MISSIONS.map((m) => {
            const active = m.id === id
            return (
              <motion.div
                key={m.id}
                role="tabpanel"
                id={`panel-${m.id}`}
                aria-labelledby={`tab-${m.id}`}
                data-active={active}
                initial={false}
                animate={{ opacity: active ? 1 : 0, y: active ? 0 : 14 }}
                // the leaving panel is gone in 0.2 s before the new one arrives, so two mission names never sit on top of each other
                transition={{ duration: active ? 0.5 : 0.2, delay: active ? 0.12 : 0, ease: APPLE_EASE }}
                className="mission-panel [grid-area:1/1]"
              >
                <p className="micro m-0 mb-3">
                  <RichText text={m.regime} />
                </p>
                <h3 className="mission-name display m-0 text-[clamp(2rem,4.6vw,4rem)] text-fg">{m.name}</h3>
                <p className="mission-tagline lede mt-4">{m.tagline}</p>
                <dl className="mission-specs m-0 mt-8 grid grid-cols-2 gap-x-6 gap-y-6 sm:mt-10 md:grid-cols-4 md:gap-x-10">
                  {m.specs.map((s) => (
                    <div key={s.label} className="border-t border-hairline pt-4">
                      <dt className="micro mb-2">{s.term ? <Term k={s.term}>{s.label}</Term> : s.label}</dt>
                      <dd className="tnum m-0 flex flex-wrap items-baseline gap-x-1.5 text-fg">
                        <span className="text-[clamp(1.25rem,2.2vw,1.875rem)] font-semibold leading-tight tracking-[-0.02em]">{s.value}</span>
                        {s.unit ? <span className="text-[0.875rem] font-medium text-fg-2">{s.unit}</span> : null}
                      </dd>
                    </div>
                  ))}
                </dl>
              </motion.div>
            )
          })}
        </div>

        <LayoutGroup id="mission-switcher">
          <div
            role="tablist"
            aria-label="Mission"
            className="mission-tabs relative mx-auto mt-10 flex w-fit max-w-full rounded-full border border-hairline bg-surface-2 p-1 sm:mt-14"
          >
            {MISSIONS.map((m) => {
              const active = m.id === id
              return (
                <button
                  key={m.id}
                  ref={(el) => {
                    tabs.current[m.id] = el
                  }}
                  type="button"
                  role="tab"
                  id={`tab-${m.id}`}
                  aria-selected={active}
                  aria-controls={`panel-${m.id}`}
                  tabIndex={active ? 0 : -1}
                  onClick={() => setId(m.id)}
                  onKeyDown={onKeyDown}
                  className="relative min-h-11 rounded-full px-3.5 text-[0.9375rem] font-medium sm:px-7"
                >
                  {active ? (
                    <motion.span
                      layoutId="mission-pill"
                      aria-hidden="true"
                      transition={{ type: 'spring', stiffness: 420, damping: 36 }}
                      className="absolute inset-0 rounded-full bg-pill shadow-pill"
                    />
                  ) : null}
                  <span className={`relative z-10 transition-colors duration-300 ${active ? 'text-fg' : 'text-fg-2'}`}>{m.tab}</span>
                </button>
              )
            })}
          </div>
        </LayoutGroup>
      </div>
    </section>
  )
}
