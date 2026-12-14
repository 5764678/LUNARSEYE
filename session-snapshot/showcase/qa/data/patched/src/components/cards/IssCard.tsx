import { useNasa } from '../../hooks/nasaContext'
import { FACTS } from '../../data/facts'
import { fmtLat, fmtLon, fmtNum } from '../../lib/format'
import { Num } from '../Num'
import { Term } from '../Term'
import { bigNumber, Card, Provenance, Stat, unitText } from './CardShell'

export function IssCard() {
  const { iss } = useNasa()
  const d = iss.data
  const live = iss.status === 'live'
  const nominalAlt = FACTS.iss.nominal_altitude_km
  const nominalVel = FACTS.iss.nominal_velocity_km_s
  return (
    <Card id="iss" label="ISS orbital telemetry" right={<Provenance result={iss} reference="Modelled" />}>
      <p className="micro m-0 mb-2">Ground position</p>
      <p className="m-0 flex flex-col gap-1 text-fg">
        <Num
          value={d.lat}
          format={fmtLat}
          minCh={9}
          duration={1}
          className="!text-left text-[clamp(2.25rem,3.8vw,3.25rem)] font-semibold leading-[1.05] tracking-[-0.03em]"
        />
        <Num
          value={d.lon}
          format={fmtLon}
          minCh={10}
          duration={1}
          className="!text-left text-[clamp(2.25rem,3.8vw,3.25rem)] font-semibold leading-[1.05] tracking-[-0.03em]"
        />
      </p>
      <p className="m-0 mt-3 min-h-[3.61rem] max-w-[32ch] text-[0.875rem] leading-snug text-fg-2">
        {live
          ? 'A live fix, refreshed every few seconds while this tab is open.'
          : 'A modelled orbit track, anchored to a real fix. It switches to a live fix when one arrives.'}
      </p>

      <div className="mt-auto pt-8">
        <div className="mb-5 h-px w-full bg-hairline" />
        <div className="grid grid-cols-2 gap-6">
          <Stat
            label={
              <>
                Altitude <span className="normal-case tracking-normal">(<Term k="LEO">LEO</Term>)</span>
              </>
            }
            caption={`Nominal ${fmtNum(nominalAlt)} km`}
          >
            <Num value={d.altitudeKm} decimals={0} minCh={3} className={bigNumber} />
            <span className={unitText}>km</span>
          </Stat>
          <Stat label="Velocity" caption={`Nominal ${fmtNum(nominalVel, 2)} km/s`}>
            <Num value={d.velocityKmS} decimals={2} minCh={4} className={bigNumber} />
            <span className={unitText}>km/s</span>
          </Stat>
        </div>
      </div>
    </Card>
  )
}
