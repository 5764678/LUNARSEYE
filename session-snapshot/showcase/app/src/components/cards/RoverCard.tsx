import { FACTS } from '../../data/facts'
import { useNow } from '../../hooks/useUtcClock'
import { fmtIsoDate, fmtNum } from '../../lib/format'
import { marsSol } from '../../lib/orbit'
import { Num } from '../Num'
import { Term } from '../Term'
import { bigNumber, Card, Stat, unitText } from './CardShell'

const P = FACTS.perseverance
const SOL0_MS = Date.parse(P.sol0_start_utc)
const DOT = { active: 'bg-live', standby: 'bg-partial', limited: 'bg-partial', retired: 'bg-idle' } as const

/** Sol is computed from NASA's mission clock; temperature and instrument status are labelled reference values. */
export function RoverCard() {
  const now = useNow(60000)
  const sol = marsSol(now, SOL0_MS, P.sol_length_s)
  const t = P.temperature_reference
  const newest = P.instruments.reduce((a, i) => (i.as_of > a ? i.as_of : a), '')
  return (
    <Card
      id="rover"
      wide
      label="Mars · Perseverance rover"
      right={
        <span className="micro inline-flex items-center gap-1.5 whitespace-nowrap">
          <span aria-hidden="true" className="block h-1.5 w-1.5 rounded-full bg-idle" />
          Computed + reference
        </span>
      }
    >
      <div className="grid gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-14">
        <div className="flex flex-col">
          <p className="micro m-0 mb-2">
            Current <Term k="Sol">Sol</Term>
          </p>
          <p className="m-0 flex items-baseline gap-3 text-fg">
            <Num
              value={sol}
              minCh={5}
              duration={1.4}
              align="left"
              className="text-[clamp(3.5rem,7vw,6rem)] font-semibold leading-[0.9] tracking-[-0.04em]"
            />
          </p>
          <p className="m-0 mt-3 max-w-[34ch] text-[0.9375rem] leading-snug text-fg-2">
            Martian days since landing in {P.landing_site.split(',')[0]} on {fmtIsoDate(P.landing_utc.slice(0, 10))}. Counted from NASA’s mission clock.
          </p>

          <div className="mt-8 grid grid-cols-2 gap-6">
            <Stat
              label="Jezero air temperature, Apr 2021 range"
              caption="Seen by the MEDA weather station on sols 43 and 44. Reference, not a live reading."
              className="col-span-2"
            >
              <span className={`tnum ${bigNumber}`}>
                {fmtNum(t.low_c)} to {fmtNum(t.high_c)}
              </span>
              <span className={unitText}>°C</span>
            </Stat>
          </div>
        </div>

        <div>
          <p className="micro m-0 mb-4">Instruments · reference status</p>
          <ul className="m-0 grid list-none gap-x-8 gap-y-4 p-0 sm:grid-cols-2">
            {P.instruments.map((i) => (
              <li key={i.short} className="flex items-start gap-3">
                <span aria-hidden="true" className={`mt-[0.55rem] block h-2 w-2 shrink-0 rounded-full ${DOT[i.status]}`} />
                <span className="min-w-0">
                  <span className="block text-[1rem] font-medium leading-snug text-fg">{i.short}</span>
                  <span className="block text-[0.8125rem] leading-snug text-fg-2">{i.does}</span>
                  <span className="block text-[0.8125rem] leading-snug text-fg-2">{i.status_label}</span>
                </span>
              </li>
            ))}
          </ul>
          <p className="m-0 mt-6 text-[0.8125rem] leading-snug text-fg-2">
            Statuses come from NASA’s 2 Mar 2026 instrument review and raw-image activity up to {fmtIsoDate(newest)}. Perseverance has no
            open live feed, so these are not telemetry.
          </p>
        </div>
      </div>
    </Card>
  )
}
