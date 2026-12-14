"use client";

import { useMemo, useState } from "react";

import { WINDOWS } from "@/features/time/windows";
import {
  describeError,
  keys,
  type MissionAnswers,
  type SiteComparison,
  type SiteList,
} from "@/shared/api/client";
import { useCompare, useSites } from "@/shared/api/queries";
import { compareAnswer } from "@/shared/lib/answers";
import { deg, tightenUnits, withUnit } from "@/shared/lib/format";
import { useMissionUrl } from "@/shared/state/url";
import { AnswerStrip, type EvidenceBySource } from "@/shared/ui/answer-strip";
import { EvidenceValue } from "@/shared/ui/evidence";
import { Icon } from "@/shared/ui/icons";
import { LoadState } from "@/shared/ui/load-state";

import { formatCell } from "./cells";
import { GapPanel, HoldPanel } from "./decision-panels";
import { Better } from "./glyphs";
import { plainAnswer } from "./headline";
import { buildLadder, type Ladder } from "./ladder";
import { LadderPanel } from "./ladder-panel";
import { STRIP_SITES, useSiteStrips } from "./year-strips";
import "./compare.css";
import {
  isDefaultMission,
  LIMIT_QUESTIONS,
  NEED_QUESTIONS,
  parseLimit,
  parseMission,
  PRIORITY_OPTIONS,
  RESET_MISSION,
} from "./mission";

const MAX_SITES = 10;

/** The `sites` value that means "I unchecked every site". With no `sites` at all the page
 *  starts from the demo trio, so an empty choice has to be written down or it would snap back. */
const NO_SITES = "none";

/** Sites in the compared set: the URL's `sites`, else the cited demo trio. */
function useSelection(sites: SiteList | undefined) {
  const { params, setParams } = useMissionUrl();
  const raw = params.get("sites");
  const ids = useMemo(() => {
    const known = new Set(sites?.sites.map((s) => s.id) ?? []);
    if (raw !== null) return raw.split(",").filter((id) => known.has(id)).slice(0, MAX_SITES);
    return (sites?.sites ?? []).filter((s) => s.catalog?.demo_trio).map((s) => s.id);
  }, [raw, sites]);
  const toggle = (id: string) => {
    const next = ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id].slice(0, MAX_SITES);
    setParams({ sites: next.join(",") || NO_SITES });
  };
  /** Back to the demo trio (the URL then carries no `sites`). */
  const reset = () => setParams({ sites: null });
  return { ids, toggle, reset };
}

function Picker({
  sites,
  ids,
  toggle,
}: {
  sites: SiteList;
  ids: string[];
  toggle: (id: string) => void;
}) {
  return (
    <div className="card">
      <div className="panel-head">
        <h2>Sites to compare</h2>
        <span className="dim small">
          {ids.length} of {MAX_SITES} max · coordinates are DEM tile centres, not landing points
        </span>
      </div>
      <ul className="chips">
        {sites.sites.map((s) => {
          const on = ids.includes(s.id);
          const full = !on && ids.length >= MAX_SITES;
          return (
            <li key={s.id}>
              <label className={`chip ${on ? "on" : ""}`}>
                <input
                  type="checkbox"
                  checked={on}
                  disabled={full}
                  onChange={() => toggle(s.id)}
                />
                <span className="chip-box" aria-hidden="true">
                  {on ? <Icon name="check" size={12} /> : null}
                </span>
                {s.name}
                {s.catalog?.demo_trio ? <span className="tag">demo</span> : null}
              </label>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function ComparisonTable({ data, ladder }: { data: SiteComparison; ladder: Ladder | null }) {
  const leaders = new Map(data.summary.leaders.map((l) => [l.key, l]));
  const trails = new Map(
    data.summary.sites.map((s) => [s.site_id, new Set(s.trails)] as const),
  );
  const recommended = data.summary.recommendation.site_id;
  // Best first, the way the ladder lists them; a site with no score goes last.
  const rank = new Map(ladder?.sites.map((s) => [s.siteId, s.rank] as const));
  const rows = [...data.rows].sort((a, b) => (rank.get(a.site_id) ?? 99) - (rank.get(b.site_id) ?? 99));
  return (
    <div className="card table-scroll">
      <h2>Measures</h2>
      <table className="data compare">
        <thead>
          <tr>
            <th>Measure</th>
            <th>Better</th>
            {rows.map((r) => (
              <th key={r.site_id} className="site-col">
                {rank.has(r.site_id) ? (
                  <span className="rank-disc sm" aria-label={`Rank ${rank.get(r.site_id)}`}>
                    {rank.get(r.site_id)}
                  </span>
                ) : null}
                {r.name}
                {r.site_id === recommended ? <span className="tag pick-tag">recommended</span> : null}
                <div className="dim small">
                  {deg(r.latitude_deg)} / {r.longitude_deg.toFixed(2)}°E
                </div>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.columns.map((col) => {
            const lead = leaders.get(col.key);
            return (
              <tr key={col.key}>
                <th scope="row" title={col.description}>
                  {col.label}
                </th>
                <td className="dim small" title={col.better_rationale ?? undefined}>
                  {col.better === "higher" || col.better === "lower" ? (
                    <span className="better">
                      <Better dir={col.better === "higher" ? "up" : "down"} />
                      <span className="sr-only">{col.better === "higher" ? "Higher is better" : "Lower is better"}</span>
                      <span aria-hidden="true">{col.better === "higher" ? "Higher" : "Lower"}</span>
                    </span>
                  ) : (
                    "—"
                  )}
                </td>
                {rows.map((r) => {
                  const cell = r.cells[col.key];
                  const text = formatCell(col.key, cell);
                  const best = lead?.site_ids.includes(r.site_id) ?? false;
                  const worst = trails.get(r.site_id)?.has(col.key) ?? false;
                  return (
                    <td key={r.site_id} className={best ? "best" : worst ? "worst" : ""}>
                      {text === null ? (
                        <span className="dim" title={cell.reason ?? undefined}>
                          not computed
                        </span>
                      ) : (
                        <EvidenceValue
                          title={`${col.label} · ${r.name}`}
                          evidence={cell.evidence ? { ...cell.evidence, limitations: cell.limitations } : null}
                          value={text}
                        />
                      )}
                      {best ? (
                        <span className="mark best-mark" title="Best or tied">
                          <Icon name="rank-best" size={14} />
                          <span className="sr-only">best or tied</span>
                        </span>
                      ) : null}
                      {worst ? (
                        <span className="mark worst-mark" title="Worst">
                          <Icon name="rank-worst" size={14} />
                          <span className="sr-only">worst</span>
                        </span>
                      ) : null}
                      {cell.baseline_m ? (
                        <div className="dim small">baseline {withUnit(cell.baseline_m.toFixed(0), "m")}</div>
                      ) : null}
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="dim small">
        <span className="best-mark">
          <Icon name="rank-best" size={14} />
        </span>{" "}
        best or tied among the compared sites ·{" "}
        <span className="worst-mark">
          <Icon name="rank-worst" size={14} />
        </span>{" "}
        worst. This is a rank, not a pass or a fail, so it is grey, never red or green. Only measures with a declared direction are ranked;
        hover “Better” for why. A measure needs values for two or more sites to rank. ≥ marks a lower bound: the run touches the edge of the window.
      </p>
    </div>
  );
}

type SetParams = (changes: Record<string, string | null>) => void;

/** A limit is committed on blur or Enter, so a half-typed number does not refetch. */
function LimitInput({
  label,
  unit,
  placeholder,
  value,
  onCommit,
}: {
  label: string;
  unit: string;
  placeholder: string;
  value: number | null;
  onCommit: (value: number | null) => void;
}) {
  const text = value === null ? "" : String(value);
  const [draft, setDraft] = useState(text);
  const [seen, setSeen] = useState(value);
  if (seen !== value) {
    setSeen(value);
    setDraft(text);
  }
  const commit = () => {
    const parsed = parseLimit(draft);
    if (parsed === value) setDraft(text);
    else onCommit(parsed);
  };
  return (
    <label className="field">
      {label}
      <span className="limit-field">
        <input
          inputMode="decimal"
          value={draft}
          placeholder={placeholder}
          onChange={(event) => setDraft(event.target.value)}
          onBlur={commit}
          onKeyDown={(event) => event.key === "Enter" && commit()}
        />
        <span className="dim">{unit}</span>
      </span>
    </label>
  );
}

function MissionQuestions({ mission, setParams }: { mission: MissionAnswers; setParams: SetParams }) {
  return (
    <div className="card mission">
      <div className="panel-head">
        <h2>What does this mission need?</h2>
        {isDefaultMission(mission) ? (
          <span className="dim small">
            Starting point: every need counts as Important, no limits. Change any answer to override.
          </span>
        ) : (
          <button type="button" className="btn" onClick={() => setParams(RESET_MISSION)}>
            Reset answers
          </button>
        )}
      </div>
      <div className="questions">
        {NEED_QUESTIONS.map((q) => (
          <div className="question" key={q.id}>
            <div>
              <div className="question-text">{q.question}</div>
              <div className="dim small">{q.hint}</div>
            </div>
            <div className="segmented" role="group" aria-label={q.question}>
              {PRIORITY_OPTIONS.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  aria-pressed={mission[q.id] === option.id}
                  onClick={() => setParams({ [q.id]: option.id === "medium" ? null : option.id })}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
      <h3>Hard limits (optional)</h3>
      <p className="dim small">
        A site that breaks a limit is excluded and listed with the reason. It is never just scored
        lower. Leave a field empty for no limit.
      </p>
      <div className="form limits">
        {LIMIT_QUESTIONS.map((limit) => (
          <LimitInput
            key={limit.id}
            label={limit.question}
            unit={limit.unit}
            placeholder={limit.placeholder}
            value={mission[limit.id]}
            onCommit={(value) => setParams({ [limit.param]: value === null ? null : String(value) })}
          />
        ))}
      </div>
    </div>
  );
}

type Rec = SiteComparison["summary"]["recommendation"];

const CONFIDENCE: Record<Rec["confidence"], string> = {
  clear: "Clear lead",
  moderate: "Moderate lead",
  narrow: "Narrow lead",
  tie: "Tie",
  only_option: "Only option",
  none: "No pick",
};

/** No site has a score: every one broke a limit, or could not be scored. Say why, site by site. */
function NoFit({ rec }: { rec: Rec }) {
  return (
    <div className="card recommendation conf-none">
      <div className="panel-head">
        <h2>No site fits this mission</h2>
        <span className="conf-chip">{CONFIDENCE[rec.confidence]}</span>
      </div>
      <p>{tightenUnits(rec.headline)}</p>
      <ul className="gives-up">
        {rec.ranking.map((entry) => (
          <li key={entry.site_id}>
            <span>
              <b>{entry.name}</b>
              {entry.reasons && entry.reasons.length > 0 ? `: ${tightenUnits(entry.reasons.join("; "))}` : ""}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** How the score is worked out, in the service's own words, for anyone who wants to check it. */
function Method({ data }: { data: SiteComparison }) {
  const rec = data.summary.recommendation;
  return (
    <details className="more card method">
      <summary>How the score and the trade-offs are worked out</summary>
      <p className="dim">{tightenUnits(rec.method)}</p>
      {rec.reasons.length > 0 ? (
        <>
          <h3>Why, in the service&apos;s words</h3>
          <ul>
            {rec.reasons.map((reason) => (
              <li key={reason}>{tightenUnits(reason)}</li>
            ))}
          </ul>
        </>
      ) : null}
      <h3>Trade-offs, measure by measure (no weights)</h3>
      <p>{tightenUnits(data.summary.verdict)}</p>
      <ul className="standings">
        {data.summary.sites.map((s) => (
          <li key={s.site_id}>
            <b>{s.name}</b> · {tightenUnits(s.dominance)}
          </li>
        ))}
      </ul>
      <p className="dim small">
        Built only from per-measure leads, trails and Pareto dominance. {tightenUnits(data.summary.method)}
      </p>
    </details>
  );
}

/** The three numbers for the recommended site, each with the evidence of the cell it came from. */
function recommendedEvidence(data: SiteComparison | undefined): EvidenceBySource {
  if (!data) return {};
  const rec = data.summary.recommendation;
  const row = data.rows.find((r) => r.site_id === rec.site_id);
  const cell = (key: string) => {
    const c = row?.cells[key];
    return c?.evidence ? { ...c.evidence, limitations: c.limitations } : null;
  };
  return {
    sun: cell("sun_illuminated_fraction"),
    earth: cell("earth_visible_fraction"),
    terrain: cell("slope_at_site_deg"),
    mission: rec.evidence,
  };
}

export function Compare() {
  const { windowId, window, params, setParams } = useMissionUrl();
  const sites = useSites();
  const { ids, toggle, reset } = useSelection(sites.data);
  const query = params.toString();
  const mission = useMemo(() => parseMission(new URLSearchParams(query)), [query]);
  const compare = useCompare(ids, window, mission);
  // With no site chosen the query is off, but it would still hand back the last result.
  const data = ids.length > 0 ? compare.data : undefined;
  const ladder = useMemo(() => (data ? buildLadder(data) : null), [data]);
  const answer = useMemo(() => (data ? plainAnswer(data, ladder, compareAnswer(data)) : null), [data, ladder]);
  const evidence = useMemo(() => recommendedEvidence(data), [data]);
  const strips = useSiteStrips(ladder?.sites.slice(0, STRIP_SITES).map((s) => s.siteId) ?? [], window);
  const noneChosen = sites.data !== undefined && ids.length === 0;
  const rec = data?.summary.recommendation;
  const pick = ladder?.sites[0];

  return (
    <div className="page">
      <AnswerStrip
        eyebrow="Compare sites"
        meta={`Up to ${MAX_SITES} cited sites, same window. Say what the mission needs and get one recommended site, with a number and its evidence in every cell.`}
        answer={answer}
        evidence={evidence}
        idle={noneChosen}
        status={
          sites.isError || sites.isPending ? (
            <LoadState query={sites} queryKey={keys.sites} what="the list of sites" />
          ) : noneChosen ? (
            <p className="dim">No site is chosen, so there is nothing to compare yet. Tick a site below.</p>
          ) : (
            <LoadState
              query={compare}
              queryKey={keys.compare(ids, window, mission)}
              what="the comparison"
              wait="The first read of each site takes about 10 to 15 seconds; after that it is cached."
              slowAfterMs={45_000}
            />
          )
        }
      />
      <div className="controls">
        <div className="segmented" role="group" aria-label="Analysis window">
          {WINDOWS.map((w) => (
            <button
              key={w.id}
              type="button"
              aria-pressed={windowId === w.id}
              onClick={() => setParams({ window: w.id === "2027" ? null : w.id })}
            >
              {w.label}
            </button>
          ))}
        </div>
        <a className="jump" href="#compare-inputs">
          Change the mission or the sites
        </a>
        {data && compare.isFetching ? (
          <span className="dim small" role="status">
            Updating… the first read of each site's 20&nbsp;m terrain and horizon takes a while.
          </span>
        ) : null}
      </div>

      {ids.length > 0 && compare.isError && data ? (
        <div className="load-state failed" role="alert">
          <p>
            <b>Could not update the comparison.</b> The numbers on this page are from your last choice.
          </p>
          <p className="dim small">{describeError(compare.error)}</p>
          <button type="button" className="btn small" onClick={() => void compare.refetch({ cancelRefetch: true })}>
            Try again
          </button>
        </div>
      ) : null}

      {!data && ids.length > 0 && compare.isPending ? (
        <div className="card ladder-skeleton" aria-hidden="true">
          <span className="dim small">The ranking appears here.</span>
        </div>
      ) : null}

      {data && rec ? (
        ladder && pick ? (
          <>
            <LadderPanel ladder={ladder} strips={strips} evidence={rec.evidence} confidence={rec.confidence} confidenceLabel={CONFIDENCE[rec.confidence]} />
            <GapPanel data={data} ladder={ladder} evidence={rec.evidence} />
            <HoldPanel rec={rec} pickName={pick.name} />
          </>
        ) : (
          <NoFit rec={rec} />
        )
      ) : null}
      {data ? <ComparisonTable data={data} ladder={ladder} /> : null}
      {data ? <Method data={data} /> : null}

      <div id="compare-inputs" className="inputs-anchor" />
      <MissionQuestions mission={mission} setParams={setParams} />
      {sites.data ? <Picker sites={sites.data} ids={ids} toggle={toggle} /> : null}
      {noneChosen ? (
        <div className="load-state notice" role="status">
          <p>
            <b>No site is chosen.</b> The comparison is cleared until you tick one. You can also start again from the 3
            demo sites.
          </p>
          <button type="button" className="btn small" onClick={reset}>
            Use the 3 demo sites
          </button>
        </div>
      ) : null}

      {data ? (
        <div className="card">
          <h3>Assumptions</h3>
          <ul>
            {data.assumptions.map((a) => (
              <li key={a}>{tightenUnits(a)}</li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
