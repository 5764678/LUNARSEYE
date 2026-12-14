"use client";

import { useCallback, useMemo, useState } from "react";

import type { BodySeries, SiteTimeline } from "@/shared/api/client";
import { TimeControls } from "@/features/time/controls";
import { describeSeconds, longestVisible, periodInfo } from "@/shared/lib/answers";
import { pct, withUnit } from "@/shared/lib/format";
import { formatUtc } from "@/shared/lib/time/time";
import { useTime } from "@/shared/state/time";
import { EvidenceBadge } from "@/shared/ui/evidence";
import { Icon } from "@/shared/ui/icons";

import { DiscCloseup } from "./disc-closeup";
import { discSentence, discView, spellAround, spellSentence } from "./disc-model";
import { ShareBar } from "./share-bar";
import { skyFacts, skyHeadline, skySubline, type Seg, type SkyFacts } from "./sky-facts";
import { SkyPanorama } from "./sky-panorama";
import { SkyStrip } from "./sky-strip";
import { earthShares, sunShares, trailRange, type Frame } from "./sky-model";
import s from "./sky.module.css";

const visOf = (b: BodySeries): readonly number[] => b.terrain_visible_fraction ?? b.astronomical_visible_fraction;

function Sentence({ segs }: { segs: readonly Seg[] }) {
  return (
    <>
      {segs.map((seg, i) => (seg.tone ? <span key={i} className={s[seg.tone]}>{seg.text}</span> : <span key={i}>{seg.text}</span>))}
    </>
  );
}

/** A half-and-half glyph for the key: the same shapes as the day dots on the chart. */
const GLYPH = { whole: s.gWhole, part: s.gPart, hidden: s.gHidden, cursor: s.gCursor } as const;
function Glyph({ kind }: { kind: keyof typeof GLYPH }) {
  return <span className={`${s.glyph} ${GLYPH[kind]}`} aria-hidden="true" />;
}

/** Two shortcuts that move the time cursor into the longest spells the headline talks about. */
function JumpRow({ facts, epochs, onJump }: { facts: SkyFacts; epochs: readonly number[]; onJump: (ms: number) => void }) {
  const first = epochs[0]!;
  const last = epochs[epochs.length - 1]!;
  const jumps = [
    { key: "dark", label: "Go to the longest Sun spell hidden", fact: facts.dark, tone: s.jumpSun },
    { key: "out", label: "Go to the longest Earth outage", fact: facts.outage, tone: s.jumpEarth },
  ].filter((j) => j.fact?.midMs != null && j.fact.midMs >= first && j.fact.midMs <= last);
  if (jumps.length === 0) return null;
  return (
    <div className={s.jumps}>
      {jumps.map((j) => (
        <button key={j.key} type="button" className={`btn small ${j.tone}`} onClick={() => onJump(j.fact!.midMs!)}>
          {j.label}
          {j.fact!.span ? <span className={s.jumpSpan}>{j.fact!.span}</span> : null}
        </button>
      ))}
    </div>
  );
}

function HowTo({ stretch, trailDays, hasPasses }: { stretch: number | null; trailDays: number; hasPasses: boolean }) {
  return (
    <div className={s.howto}>
      <p>
        <Icon name="info" size={14} /> <b>How to read this.</b> Across: the compass all the way round, north at both ends. Up: height above the level
        horizon{stretch ? (
          <>
            , <b>stretched ×{stretch.toFixed(1)}</b> so small angles can be seen
          </>
        ) : null}
        . One dot is one day, and time runs <b>right to left</b>
        {hasPasses ? ", so each Sun lap starts at the right edge. The dates there are listed by height, not by date, and the bold one is the lap you are on" : ""}.
      </p>
      <p>
        <b>Bright</b> is the {trailDays} days around the cursor (the dashed box in the strip below); <b>faint</b> is the rest of the period. Click a dot to move the
        cursor there.
      </p>
      <ul className={s.key}>
        <li>
          <Glyph kind="whole" /> whole disc
        </li>
        <li>
          <Glyph kind="part" /> part hidden
        </li>
        <li>
          <Glyph kind="hidden" /> hidden (hatched)
        </li>
        <li>
          <Glyph kind="cursor" /> time cursor
        </li>
      </ul>
    </div>
  );
}

function Readout({ tl, epochs, index }: { tl: SiteTimeline; epochs: readonly number[]; index: number }) {
  const { sun, earth } = tl;
  const rows = [
    { name: "Sun", cls: s.rowSun, b: sun },
    { name: "Earth", cls: s.rowEarth, b: earth },
  ];
  return (
    <div className={s.readout}>
      <header>
        <h3>
          At the cursor <EvidenceBadge title="Sun and Earth positions" evidence={sun.geometry_evidence} />{" "}
          <EvidenceBadge title="Visible share of the disc" evidence={sun.evidence} />
        </h3>
        <time dateTime={new Date(epochs[index]!).toISOString()}>{formatUtc(epochs[index]!, false)} UTC</time>
      </header>
      <table>
        <thead>
          <tr>
            <th scope="col">
              <span className="sr-only">Body</span>
            </th>
            <th scope="col">Az</th>
            <th scope="col">El</th>
            <th scope="col">Skyline</th>
            <th scope="col">Visible</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ name, cls, b }) => {
            const sky = b.terrain_horizon_elevation_deg?.[index];
            const el = b.elevation_deg[index]!;
            return (
              <tr key={name} className={cls}>
                <td>{name}</td>
                <td>{b.azimuth_deg[index]!.toFixed(1)}°</td>
                <td>{`${el < 0 ? "−" : ""}${Math.abs(el).toFixed(2)}°`}</td>
                <td>{sky == null ? "N/C" : `${sky < 0 ? "−" : ""}${Math.abs(sky).toFixed(2)}°`}</td>
                <td>{Math.round(visOf(b)[index]! * 100)}&nbsp;%</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p>
        <b>skyline</b> = the ground&rsquo;s edge in that compass direction. A body below it is hidden; a body across it is partly hidden.
      </p>
    </div>
  );
}

function DiscCard({
  name,
  tone,
  tl,
  epochs,
  index,
}: {
  name: "Sun" | "Earth";
  tone: "sun" | "earth";
  tl: SiteTimeline;
  epochs: readonly number[];
  index: number;
}) {
  const body = name === "Sun" ? tl.sun : tl.earth;
  const summary = body.terrain ?? body.astronomical;
  const period = useMemo(() => periodInfo(tl.start_utc, tl.end_utc), [tl]);
  const stepMs = tl.step_s * 1000;
  const vis = visOf(body);
  const r = body.angular_radius_deg[index]!;
  const view = useMemo(
    () => discView(body.azimuth_deg, body.elevation_deg, r, index, stepMs),
    [body.azimuth_deg, body.elevation_deg, r, index, stepMs],
  );
  const skylineEl = body.terrain_horizon_elevation_deg?.[index] ?? 0;
  const v = vis[index]!;
  const sentence = discSentence({
    name,
    vis: v,
    el: body.elevation_deg[index]!,
    radius: r,
    skylineEl,
    nextVis: index + 1 < vis.length ? vis[index + 1]! : null,
    los: body.line_of_sight?.[index] ?? null,
  });
  const when = spellSentence(spellAround(summary.visible_windows, tl.start_utc, tl.end_utc, epochs[index]!), epochs[index]!, period);
  const lv = longestVisible(summary, tl.start_utc, tl.end_utc, period);
  const count = summary.visible_windows.length;
  const shares =
    name === "Sun"
      ? (() => {
          const g = sunShares(summary);
          return [
            { key: "whole", label: "whole disc", frac: g.whole, fill: s.fillSun, text: pct(g.whole) },
            { key: "part", label: "partly hidden", frac: g.partial, fill: s.hatchedSun, text: pct(g.partial) },
            { key: "none", label: "hidden", frac: g.hidden, fill: s.fillNone, text: pct(g.hidden) },
          ];
        })()
      : (() => {
          const g = earthShares(summary, body.line_of_sight);
          return [
            { key: "whole", label: "whole disc", frac: g.whole, fill: s.fillEarth, text: pct(g.whole) },
            { key: "cut", label: "cut by the skyline", frac: g.cut, fill: s.hatchedEarth, text: pct(g.cut) },
            { key: "blocked", label: "blocked by terrain", frac: g.blocked, fill: s.fillGround, text: pct(g.blocked) },
            { key: "below", label: "below the level horizon", frac: g.below, fill: s.fillNone, text: pct(g.below) },
          ];
        })();
  const lower = name.toLowerCase();
  return (
    <section className={s.dcard} aria-label={`${name} at the cursor`}>
      <div className={s.dhead}>
        <h3>{name} at the cursor</h3>
        <EvidenceBadge title={`${name} azimuth and elevation`} evidence={body.geometry_evidence} />
        <EvidenceBadge title={`${name} visible share`} evidence={body.evidence} />
        <div className={s.dkick}>
          True size · disc {(2 * r).toFixed(2)}° wide · {(2 * view.half).toFixed(1)}° × {(2 * view.half).toFixed(1)}° view
        </div>
      </div>
      <div className={s.dbody}>
        <DiscCloseup
          tone={tone}
          horizonEl={tl.horizon.elevation_deg!}
          body={{ azimuth_deg: body.azimuth_deg, elevation_deg: body.elevation_deg, radius_deg: body.angular_radius_deg, vis }}
          index={index}
          view={view}
          skylineEl={skylineEl}
          label={`The ${name}, drawn at its true size against the skyline: ${Math.round(v * 100)} percent visible`}
        />
        <div className={s.dtext}>
          <div className={s.dbig}>
            <span className={s.dnum}>
              {Math.round(v * 100)}
              <small>%</small>
            </span>
            <span className={s.dcap}>
              of the <span className={`${lower}-text`}>{name}</span> is visible
            </span>
          </div>
          <p>{sentence}</p>
          <p className="dim">{when}</p>
        </div>
      </div>
      <ShareBar
        title={`${name} ${period.in}`}
        badge={<EvidenceBadge title={`${name} shares of the period`} evidence={body.evidence} />}
        segments={shares}
      />
      <p className={s.note}>
        {count} {name === "Sun" ? (count === 1 ? "sunlit stretch" : "sunlit stretches") : count === 1 ? "stretch in view" : "stretches in view"}; the longest lasts{" "}
        <b>
          {lv.censored ? "at least " : ""}
          {describeSeconds(lv.durationS)}
        </b>
        {lv.censored ? " (it is cut off at an edge of the period, so it may be longer)" : ""}.
        {name === "Earth" ? " This is geometric line of sight only, not a radio link." : ""}
      </p>
    </section>
  );
}

/**
 * The Illumination page's sky card: the computed headline, the 360° panorama with the Sun's and
 * the Earth's tracks, a read-out at the time cursor, the window strip, and a true-size close-up of
 * each disc with the shares of the period.
 */
export function SkyCard({ timeline, index }: { timeline: SiteTimeline; index: number }) {
  const { horizon, sun } = timeline;
  const setEpoch = useTime((st) => st.setEpoch);
  const epochs = useMemo(() => timeline.epochs_utc.map((e) => Date.parse(e)), [timeline]);
  const facts = useMemo(() => skyFacts(timeline, epochs), [timeline, epochs]);
  const trail = useMemo(() => trailRange(index, epochs, timeline.step_s * 1000), [index, epochs, timeline.step_s]);
  const [frame, setFrame] = useState<Frame | null>(null);
  const onFrame = useCallback((f: Frame) => setFrame(f), []);
  const trailDays = Math.round(((trail.b - trail.a) * timeline.step_s) / 86_400);

  if (!horizon.available || !facts) {
    return (
      <div className="card">
        <div className="panel-head">
          <h2>
            Sky from the site <EvidenceBadge title="Terrain skyline" evidence={horizon.evidence} />
          </h2>
        </div>
        <p className="dim">
          N/C · terrain skyline not computed{horizon.unavailable_reason ? `: ${horizon.unavailable_reason}` : ""}. The tables below report the
          astronomical horizon only.
        </p>
        <TimeControls />
      </div>
    );
  }
  const headline = skyHeadline(facts);
  return (
    <div className="card">
      <div className={s.head}>
        <h2>
          Sky from the site <EvidenceBadge title="Terrain skyline and sky chart" evidence={horizon.evidence} />
        </h2>
        <span className={s.cursor}>cursor {formatUtc(epochs[index]!, false)} UTC</span>
      </div>
      <p className={s.headline}>
        <Sentence segs={headline} /> <EvidenceBadge title="Sky headline" evidence={sun.evidence} />
      </p>
      <p className={s.sub}>
        <Sentence segs={skySubline(facts)} />
      </p>

      <SkyPanorama tl={timeline} epochs={epochs} index={index} facts={facts} trail={trail} onFrame={onFrame} onPick={setEpoch} />
      <TimeControls />
      <JumpRow facts={facts} epochs={epochs} onJump={setEpoch} />

      <div className={s.keyrow}>
        <HowTo stretch={frame?.stretch ?? null} trailDays={trailDays} hasPasses />
        <Readout tl={timeline} epochs={epochs} index={index} />
      </div>

      <section className={s.strip} aria-label="When">
        <h3>
          When, over {facts.period.all} <EvidenceBadge title="Sunlit and Earth-visible windows" evidence={sun.evidence} />
        </h3>
        <SkyStrip tl={timeline} epochs={epochs} index={index} trail={trail} />
        <p className={s.note}>
          Gold: some of the Sun is above the skyline. Blue: the Earth is in line of sight. Hatched: out of sight. The triangle is the time cursor; the dashed box is
          the {trailDays} days drawn bright above.
        </p>
      </section>

      <div className={s.discs}>
        <DiscCard name="Sun" tone="sun" tl={timeline} epochs={epochs} index={index} />
        <DiscCard name="Earth" tone="earth" tl={timeline} epochs={epochs} index={index} />
      </div>

      <div className={s.foot}>
        <p>
          <b>Earth visibility is geometric line of sight only</b> — it does not imply a radio link. The disc drawings show the computed geometry to scale; the
          percentages are the computed values.
        </p>
        <p>
          Skyline: LOLA 240&nbsp;m terrain map, {horizon.azimuth_deg!.length} directions ({(360 / horizon.azimuth_deg!.length).toFixed(2)}°), rays to{" "}
          {withUnit(horizon.max_range_m! / 1000, "km")}
          {horizon.truncated_count
            ? `; ${horizon.truncated_count} directions where the ray left the map, so the skyline there is a lower bound (marked ▲)`
            : "; no ray left the map"}
          . Eye {horizon.observer_height_m} m above the surface. Positions of the Sun and Earth: JPL DE440.
        </p>
      </div>
    </div>
  );
}
