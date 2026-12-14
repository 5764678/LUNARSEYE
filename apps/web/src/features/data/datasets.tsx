"use client";

import { useMemo } from "react";

import { keys, type Evidence } from "@/shared/api/client";
import { useDatasets } from "@/shared/api/queries";
import { BRAND } from "@/shared/brand";
import { dataAnswer } from "@/shared/lib/answers";
import { tightenUnits } from "@/shared/lib/format";
import { AnswerStrip } from "@/shared/ui/answer-strip";
import { LoadState } from "@/shared/ui/load-state";

const STATUS_LABEL: Record<string, string> = {
  acquired: "Acquired and verified locally",
  remote_window: "Read over HTTP byte ranges (not stored whole)",
  missing: "Not acquired",
  partial: "Partly acquired",
};

const mb = (bytes: number | null) =>
  bytes === null ? "size unknown" : bytes >= 1e9 ? `${(bytes / 1e9).toFixed(2)} GB` : `${(bytes / 1e6).toFixed(1)} MB`;

/** The counts in the answer are taken from the registry shown below, so they are a calculation. */
const COUNT_EVIDENCE: Evidence = {
  kind: "calculation",
  statement: "Counts of the datasets, files and SHA-256 hashes listed on this page.",
  method: "Counted from the dataset registry the service returns. No other source is used.",
  sources: [],
  assumptions: [],
  limitations: [
    "A hash proves a stored file is unchanged since it was acquired. It does not prove the source data is correct.",
  ],
};

/** What the app computes from: every dataset, who made it, how it is used, its hash. */
export function Datasets() {
  const registry = useDatasets();
  const { data } = registry;
  const answer = useMemo(() => (data ? dataAnswer(data.datasets) : null), [data]);
  return (
    <div className="page">
      <AnswerStrip
        eyebrow="Data sources"
        meta={`Every number in ${BRAND} traces to one of these. Acquired files are SHA-256 checked.`}
        answer={answer}
        evidence={{ registry: COUNT_EVIDENCE }}
        status={<LoadState query={registry} queryKey={keys.datasets} what="the list of datasets" />}
      />
      {data?.datasets.map((d) => (
        <section className="card" key={d.id} aria-label={d.title}>
          <div className="panel-head">
            <h2>{tightenUnits(d.title)}</h2>
            <span
              className={`flag ${d.local.status === "acquired" || d.local.status === "remote_window" ? "good" : "bad"}`}
            >
              {STATUS_LABEL[d.local.status] ?? d.local.status}
            </span>
          </div>
          <p>{tightenUnits(d.summary)}</p>
          <p className="dim small">
            {d.provider} · {d.category} · <span className="mono">{d.id}</span> ·{" "}
            <a href={d.source_page} target="_blank" rel="noreferrer">
              source page
            </a>
          </p>
          {d.usage ? <p className="small">{tightenUnits(d.usage)}</p> : null}
          <details className="more">
            <summary>
              Files, SHA-256 hashes, citation and notes ({d.files.length} file{d.files.length === 1 ? "" : "s"})
            </summary>
            {d.citation ? <p className="dim small">Cite: {d.citation}</p> : null}
            {d.required_by.length ? (
              <p className="dim small">Required by: {d.required_by.join(", ")}</p>
            ) : null}
            <div className="table-scroll">
              <table className="data files">
                <thead>
                  <tr>
                    <th>File</th>
                    <th>Role</th>
                    <th>Size</th>
                  </tr>
                </thead>
                {d.files.map((f) => (
                  <tbody key={f.name}>
                    <tr>
                      <th scope="row" className="mono">
                        {f.name}
                      </th>
                      <td>{f.role}</td>
                      <td>{mb(f.size_bytes)}</td>
                    </tr>
                    <tr className="hash-row">
                      <td colSpan={3} className="mono sha">
                        <span className="dim">SHA-256 </span>
                        {f.sha256 ?? "not hashed (remote file; HTTP validators used)"}
                      </td>
                    </tr>
                  </tbody>
                ))}
              </table>
            </div>
            {d.acquire_command && d.local.status !== "acquired" ? (
              <p className="mono small">{d.acquire_command}</p>
            ) : null}
            {d.notes.length ? (
              <ul className="small dim">
                {d.notes.map((n) => (
                  <li key={n}>{n}</li>
                ))}
              </ul>
            ) : null}
          </details>
        </section>
      ))}
    </div>
  );
}
