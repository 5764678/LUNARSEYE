"use client";

import { describeError } from "@/shared/api/client";
import { useDatasets } from "@/shared/api/queries";
import { BRAND } from "@/shared/brand";
import { tightenUnits } from "@/shared/lib/format";

const STATUS_LABEL: Record<string, string> = {
  acquired: "Acquired and verified locally",
  remote_window: "Read over HTTP byte ranges (not stored whole)",
  missing: "Not acquired",
  partial: "Partly acquired",
};

const mb = (bytes: number | null) =>
  bytes === null ? "size unknown" : bytes >= 1e9 ? `${(bytes / 1e9).toFixed(2)} GB` : `${(bytes / 1e6).toFixed(1)} MB`;

/** What the app computes from: every dataset, who made it, how it is used, its hash. */
export function Datasets() {
  const { data, isLoading, isError, error } = useDatasets();
  return (
    <div className="page">
      <div className="page-head">
        <h1>Data sources</h1>
        <span className="dim">
          Every number in {BRAND} traces to one of these. Acquired files are SHA-256 checked.
        </span>
      </div>
      {isLoading ? <p className="dim pad">Loading the registry…</p> : null}
      {isError ? <p className="error">{describeError(error)}</p> : null}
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
