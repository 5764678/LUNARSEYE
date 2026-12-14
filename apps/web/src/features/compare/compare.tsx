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
import { deg, duration, pct, quantity, tightenUnits, withUnit } from "@/shared/lib/format";
import { useMissionUrl } from "@/shared/state/url";
import { AnswerStrip, type EvidenceBySource } from "@/shared/ui/answer-strip";
import { EvidenceBadge, EvidenceValue } from "@/shared/ui/evidence";
import { Icon } from "@/shared/ui/icons";
import { LoadState } from "@/shared/ui/load-state";
import { AnswerLine, Stat } from "@/shared/ui/stat";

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

type Cell = SiteComparison["rows"][number]["cells"][string];

function formatCell(key: string, cell: Cell): string | null {
  const value = cell.value;
  if (value === null || value === undefined) return null;
  const censored = (cell.limitations ?? []).some((l) => l.startsWith("Longest run touches the window edge"));
  switch (cell.unit) {
    case "fraction":
      return pct(value);
    case "s":
      return duration(value, censored);
    case "deg":
      return key.startsWith("horizon") ? deg(value, 2) : `${value.toFixed(2)}°`;
    case "m":
      return quantity(value, key === "roughness_rms_m" ? 3 : 0, "m");
    default:
      return String(Math.round(value));
  }
}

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

function ComparisonTable({ data }: { data: SiteComparison }) {
  const leaders = new Map(data.summary.leaders.map((l) => [l.key, l]));
  const trails = new Map(
    data.summary.sites.map((s) => [s.site_id, new Set(s.trails)] as const),
  );
  const recommended = data.summary.recommendation.site_id;
  return (
    <div className="card table-scroll">
      <h2>Measures</h2>
      <table className="data compare">
        <thead>
          <tr>
            <th>Measure</th>
            <th>Better</th>
            {data.rows.map((r) => (
              <th key={r.site_id} className="site-col">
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
                  {col.better === "higher" ? "Higher" : col.better === "lower" ? "Lower" : "—"}
                </td>
                {data.rows.map((r) => {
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
        worst. This is a rank, not a pass or a fail. Only measures with a declared direction are ranked; hover “Better” for why. A measure needs
        values for two or more sites to rank.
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

const points = (score: number | null | undefined) =>
  score === null || score === undefined ? "–" : (score * 100).toFixed(1);

function Recommendation({ data }: { data: SiteComparison }) {
  const rec = data.summary.recommendation;
  const top = rec.ranking.find((e) => e.site_id === rec.site_id);
  return (
    <div className={`card recommendation conf-${rec.confidence}`}>
      <div className="panel-head">
        <div className="eyebrow">Recommended site for this mission</div>
        <span className="dim small">weights and scales are assumptions</span>
      </div>
      <div className="rec-pick">
        <span className="rec-name">{rec.name ?? "No site qualifies"}</span>
        <span className="conf-chip">{CONFIDENCE[rec.confidence]}</span>
      </div>
      {top ? (
        <Stat
          value={points(top.score)}
          unit="/ 100"
          label="Mission-fit score"
          tag={<EvidenceBadge title="Mission-fit score" evidence={rec.evidence} value={`${points(top.score)} / 100`} />}
        />
      ) : null}
      <AnswerLine size="title">{tightenUnits(rec.headline)}</AnswerLine>
      {rec.reasons.length + rec.tradeoffs.length > 0 ? (
        <div className="rec-why">
          <div>
            <h3>Why</h3>
            <ul>
              {rec.reasons.map((reason) => (
                <li key={reason}>{tightenUnits(reason)}</li>
              ))}
            </ul>
          </div>
          <div>
            <h3>What it gives up</h3>
            {rec.tradeoffs.length > 0 ? (
              <ul>
                {rec.tradeoffs.map((tradeoff) => (
                  <li key={tradeoff}>{tightenUnits(tradeoff)}</li>
                ))}
              </ul>
            ) : (
              <p className="dim">Nothing among the needs this mission weights.</p>
            )}
          </div>
        </div>
      ) : null}
      {rec.robustness ? (
        <p className={rec.robustness.flips.length > 0 ? "rec-robust shaky" : "rec-robust"}>
          {rec.robustness.flips.length > 0 ? <Icon name="info" size={14} /> : null}{" "}
          {tightenUnits(rec.robustness.statement)}
        </p>
      ) : null}
      {rec.caveats.map((caveat) => (
        <p key={caveat} className="caveat">
          {tightenUnits(caveat)}
        </p>
      ))}
      <h3>All compared sites</h3>
      <div className="table-scroll">
        <table className="data ranking">
          <thead>
            <tr>
              <th>#</th>
              <th>Site</th>
              <th>Mission fit (0–100)</th>
              {rec.needs.map((need) => (
                <th key={need.need} className={need.weight === 0 ? "off" : ""}>
                  {need.label}
                  <div className="dim small">
                    {need.weight === 0 ? "not counted" : `${pct(need.weight, 0)} of the score`}
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rec.ranking.map((entry) => (
              <tr key={entry.site_id} className={`status-${entry.status}`}>
                <td>{entry.rank ?? "–"}</td>
                <th scope="row">{entry.name}</th>
                <td>
                  {entry.score === null || entry.score === undefined ? (
                    <span className="dim">
                      {entry.status === "excluded" ? "Excluded: " : "No score: "}
                      {(entry.reasons ?? []).join("; ")}
                    </span>
                  ) : (
                    <span className="fit">
                      <span className="fit-bar">
                        <i style={{ width: `${entry.score * 100}%` }} />
                      </span>
                      {points(entry.score)}
                    </span>
                  )}
                </td>
                {rec.needs.map((need) => (
                  <td key={need.need} className={need.weight === 0 ? "off" : ""}>
                    {points(entry.need_scores?.[need.need])}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="dim small">
        Each need is scored on fixed scales, so a site's score does not change when other sites are
        added or removed. Open the ASSUMED tag for every weight, scale and limit. {tightenUnits(rec.method)}
      </p>
    </div>
  );
}

function Verdict({ data }: { data: SiteComparison }) {
  const { summary } = data;
  return (
    <div className="card verdict">
      <div className="eyebrow">Trade-offs, measure by measure</div>
      <p className="verdict-text">{tightenUnits(summary.verdict)}</p>
      <p className="dim small">
        Built only from per-measure leads, trails and Pareto dominance. No weights are involved.{" "}
        {tightenUnits(summary.method)}
      </p>
      <ul className="standings">
        {summary.sites.map((s) => (
          <li key={s.site_id}>
            <b>{s.name}</b> · {tightenUnits(s.dominance)}
          </li>
        ))}
      </ul>
    </div>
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
  const answer = useMemo(() => (data ? compareAnswer(data) : null), [data]);
  const evidence = useMemo(() => recommendedEvidence(data), [data]);
  const noneChosen = sites.data !== undefined && ids.length === 0;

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
        {data && compare.isFetching ? (
          <span className="dim small" role="status">
            Updating… the first read of each site's 20&nbsp;m terrain and horizon takes a while.
          </span>
        ) : null}
      </div>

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
      {ids.length > 0 && compare.isError && data ? (
        <div className="load-state failed" role="alert">
          <p>
            <b>Could not update the comparison.</b> The numbers below are from your last choice.
          </p>
          <p className="dim small">{describeError(compare.error)}</p>
          <button type="button" className="btn small" onClick={() => void compare.refetch({ cancelRefetch: true })}>
            Try again
          </button>
        </div>
      ) : null}

      {data ? (
        <>
          <Recommendation data={data} />
          <Verdict data={data} />
          <ComparisonTable data={data} />
          <div className="card">
            <h3>Assumptions</h3>
            <ul>
              {data.assumptions.map((a) => (
                <li key={a}>{tightenUnits(a)}</li>
              ))}
            </ul>
          </div>
        </>
      ) : null}
    </div>
  );
}
