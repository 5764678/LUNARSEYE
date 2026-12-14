import { ArrowUp } from 'lucide-react'
import { FACTS, type Source } from '../data/facts'
import { FALLBACK_META } from '../data/fallback'
import { fmtIsoDate } from '../lib/format'
import { ThemeToggle } from './ThemeToggle'

function collectSources(): Source[] {
  const all: Source[] = [
    ...FACTS.iss.sources,
    ...FACTS.perseverance.sources,
    ...FACTS.perseverance.instruments.map((i) => i.source),
    FACTS.perseverance.temperature_reference.source,
    ...FACTS.jwst.sources,
    ...FACTS.stages.flatMap((s) => s.sources),
  ]
  const seen = new Set<string>()
  const out: Source[] = []
  for (const s of all) {
    if (seen.has(s.url)) continue
    seen.add(s.url)
    out.push(s)
  }
  return out.sort((a, b) => a.label.localeCompare(b.label))
}

const SOURCES = collectSources()
const linkClass = 'inline-flex min-h-11 items-center rounded-full text-[0.9375rem] text-fg-2 transition-colors duration-300 hover:text-fg'

export function Footer() {
  return (
    <footer className="relative z-10 rounded-t-[2.5rem] border-t border-hairline bg-bg pb-[max(2.5rem,env(safe-area-inset-bottom))] pt-16 transition-colors duration-500">
      {/* the side padding lives inside the 1200 px box, like the header and the bento, so every section shares one left edge */}
      <div className="mx-auto max-w-[1200px] px-5 sm:px-8">
        <div className="grid gap-12 md:grid-cols-[1.5fr_1fr_1fr]">
          <div>
            <p className="m-0 text-[1.25rem] font-semibold tracking-tight text-fg">
              Data via{' '}
              <a
                href="https://api.nasa.gov/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center underline decoration-hairline underline-offset-4 hover:decoration-current"
              >
                NASA Open APIs
              </a>
            </p>
            <p className="m-0 mt-3 max-w-[44ch] text-[0.9375rem] leading-relaxed text-fg-2">
              Orbital Telemetry is an independent showcase. It is not affiliated with or endorsed by NASA, and it does not use NASA’s
              logo or insignia.
            </p>
          </div>
          <div>
            <p className="micro m-0 mb-3">Appearance</p>
            <ThemeToggle labelled />
          </div>
          <nav aria-label="Footer">
            <p className="micro m-0 mb-3">Explore</p>
            <ul className="m-0 flex list-none flex-col gap-0.5 p-0">
              <li>
                <a href="#mission" className={linkClass}>
                  <ArrowUp className="mr-2 h-4 w-4" aria-hidden="true" />
                  Back to top
                </a>
              </li>
              <li>
                <a href="#telemetry" className={linkClass}>
                  Telemetry
                </a>
              </li>
              <li>
                <a href="#missions" className={linkClass}>
                  Missions
                </a>
              </li>
              <li>
                <a href="https://www.nasa.gov/nasa-brand-center/images-and-media/" target="_blank" rel="noopener noreferrer" className={linkClass}>
                  NASA media usage
                  <span className="sr-only"> (opens in a new tab)</span>
                </a>
              </li>
            </ul>
          </nav>
        </div>

        <details className="group mt-12 border-t border-hairline pt-2">
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 text-[0.9375rem] text-fg-2 transition-colors duration-300 hover:text-fg [&::-webkit-details-marker]:hidden">
            <span>Sources and credits</span>
            <span aria-hidden="true" className="tnum text-[1.25rem] leading-none transition-transform duration-300 group-open:rotate-45">
              +
            </span>
          </summary>
          <div className="pb-4 pt-4">
            <p className="m-0 max-w-[70ch] text-[0.875rem] leading-relaxed text-fg-2">
              Featured image: {FALLBACK_META.title}, {FALLBACK_META.credit} (
              <a href={FALLBACK_META.source_url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center underline underline-offset-4">
                NASA Photojournal {FALLBACK_META.id}
              </a>
              ). Live feeds: NASA APOD and NeoWs (api.nasa.gov), the wheretheiss.at and Open Notify station trackers. Fonts: Inter and
              JetBrains Mono, SIL Open Font License.
            </p>
            <ul className="m-0 mt-6 grid list-none gap-x-10 gap-y-1 p-0 text-[0.8125rem] leading-snug text-fg-2 md:grid-cols-2">
              {SOURCES.map((s) => (
                <li key={s.url}>
                  <a href={s.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center underline-offset-4 hover:text-fg hover:underline">
                    {s.label}
                    <span className="sr-only"> (opens in a new tab)</span>
                  </a>{' '}
                  <span className="tnum text-[0.75rem]">{fmtIsoDate(s.retrieved)}</span>
                </li>
              ))}
            </ul>
          </div>
        </details>

        <p className="m-0 mt-10 text-[0.8125rem] text-fg-2">
          NASA content is generally not subject to copyright in the United States. Numbers marked Reference or Modelled are not live
          telemetry.
        </p>
      </div>
    </footer>
  )
}
