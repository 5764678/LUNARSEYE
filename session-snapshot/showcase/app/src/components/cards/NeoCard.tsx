import { useNasa } from '../../hooks/nasaContext'
import type { NeoObject } from '../../data/fallback'
import { fmtIsoDate, fmtNum } from '../../lib/format'
import { Num } from '../Num'
import { RichText } from '../RichText'
import { Term } from '../Term'
import { bigNumber, Card, Provenance, Stat, unitText } from './CardShell'

/** Passes closer than a million km are shown in km: "0.0 million km" would tell the reader nothing. */
function fmtMissKm(km: number): string {
  return km >= 1e6 ? `${fmtNum(km / 1e6, 1)} million km` : `${fmtNum(km)} km`
}

/** "24–55 m across", or null when NASA lists no size. */
function sizeText(o: NeoObject): string | null {
  const { diameterMinM: lo, diameterMaxM: hi } = o
  if (lo === null || hi === null || hi <= 0) return null
  return `${fmtNum(lo)}–${fmtNum(hi)} m across`
}

export function NeoCard() {
  const { neo } = useNasa()
  const { count, closest, date } = neo.data
  const approach = closest?.approachUtc?.match(/(\d{2}:\d{2})$/)?.[1]
  const size = closest ? sizeText(closest) : null
  const hazard = closest
    ? `${size ? `${size}. ` : ''}${
        closest.hazardous
          ? 'Classed as a potentially hazardous asteroid (PHA): a technical orbit label, not a forecast.'
          : 'Not classified as a potentially hazardous asteroid (PHA).'
      }`
    : count === 0
      ? 'No close approaches are listed for this day.'
      : 'Close-approach details are not available.'

  return (
    <Card id="neo" label="Near-Earth objects" right={<Provenance result={neo} reference="Reference" />}>
      <p className="micro m-0 mb-2">
        Approaches on {fmtIsoDate(date)} <RichText text="(UTC)" />
      </p>
      <p className="m-0 flex items-baseline gap-3 text-fg">
        <Num
          value={count}
          minCh={String(count).length}
          align="left"
          className="text-[clamp(4rem,7vw,6rem)] font-semibold leading-[0.9] tracking-[-0.04em]"
        />
        <span className="text-[1.0625rem] text-fg-2">{count === 1 ? 'object' : 'objects'}</span>
      </p>
      <p className="m-0 mt-3 max-w-[30ch] text-[0.9375rem] leading-snug text-fg-2">
        <RichText text="Asteroids and comets (NEOs) making a close pass of Earth that day." />
      </p>

      <div className="mt-auto pt-8">
        <div className="mb-5 h-px w-full bg-hairline" />
        <p className="micro m-0 mb-4 truncate">Closest: {closest ? closest.name : 'none listed'}</p>
        <div className="grid grid-cols-2 gap-6">
          <Stat
            label="Miss distance"
            caption={closest ? fmtMissKm(closest.missDistanceKm) : 'Not available'}
            captionClassName="min-h-[2.23rem] max-sm:min-h-[3.35rem]"
          >
            {closest ? (
              <>
                <Num value={closest.missDistanceLd} decimals={closest.missDistanceLd < 1 ? 2 : 1} minCh={5} className={bigNumber} />
                <Term k="LD">LD</Term>
              </>
            ) : (
              <span className={`tnum ${bigNumber}`}>–</span>
            )}
          </Stat>
          <Stat
            label="Velocity"
            caption={closest ? `Relative to Earth${approach ? `, passes ${approach} UTC` : ''}` : 'Not available'}
            captionClassName="min-h-[2.23rem] max-sm:min-h-[3.35rem]"
          >
            {closest ? (
              <>
                <Num value={closest.velocityKmS} decimals={2} minCh={5} className={bigNumber} />
                <span className={unitText}>km/s</span>
              </>
            ) : (
              <span className={`tnum ${bigNumber}`}>–</span>
            )}
          </Stat>
        </div>
        <p className="m-0 mt-6 min-h-[3.35rem] text-[0.8125rem] leading-snug text-fg-2">
          <RichText text={hazard} />
        </p>
      </div>
    </Card>
  )
}
