"use client";

import { tightenUnits } from "@/shared/lib/format";
import { CopyButton } from "@/shared/ui/copy-button";

import { formatBytes, type SourceFacts } from "./provenance";
import { StateFlag } from "./source-card";

/**
 * Every file of every dataset with its size and full SHA-256, then the citation, the source link and
 * the registry's notes. Nothing the old page showed is lost; it is only no longer the first thing
 * on the page. The hash and the copy button are in view, not inside a closed section.
 */
export function FileList({ facts }: { facts: SourceFacts[] }) {
  return (
    <section className="card files-card" aria-labelledby="files-title">
      <div className="panel-head">
        <h2 id="files-title">Every file and its fingerprint</h2>
      </div>
      <p className="dim">The full SHA-256 of each file, the citation to use, and the registry's own notes.</p>
      {facts.map((f) => (
        <div className="file-block" key={f.id}>
          <div className="panel-head">
            <h3>{f.name}</h3>
            <StateFlag state={f.state} />
          </div>
          <p className="dim small">
            {f.provider} · <span className="mono">{f.id}</span> ·{" "}
            <a href={f.sourcePage} target="_blank" rel="noreferrer">
              source page
            </a>
          </p>
          <div className="table-scroll">
            <table className="data files">
              <thead>
                <tr>
                  <th>File</th>
                  <th>Role</th>
                  <th className="num">Size</th>
                </tr>
              </thead>
              {f.files.map((file) => (
                <tbody key={file.name}>
                  <tr>
                    <th scope="row" className="mono">
                      {file.name}
                    </th>
                    <td>{file.role}</td>
                    <td className="num">{formatBytes(file.bytes)}</td>
                  </tr>
                  <tr className="hash-row">
                    <td colSpan={3} className="mono sha">
                      <span className="dim">SHA-256 </span>
                      {file.sha256 ? (
                        <>
                          <span className="num-id">{file.sha256}</span> <CopyButton value={file.sha256} label={`the SHA-256 of ${file.name}`} />
                        </>
                      ) : (
                        "none: read in small pieces over the web, never stored whole"
                      )}
                    </td>
                  </tr>
                </tbody>
              ))}
            </table>
          </div>
          <details className="more">
            <summary>Citation, terms and notes</summary>
            {f.citation ? <p className="small">{tightenUnits(f.citation)}</p> : null}
            {f.usage ? <p className="small dim">{tightenUnits(f.usage)}</p> : null}
            {f.requiredBy.length > 0 ? <p className="small dim">Feeds: {f.requiredBy.join(", ")}.</p> : null}
            {f.notes.length > 0 ? (
              <ul className="small dim">
                {f.notes.map((n) => (
                  <li key={n}>{tightenUnits(n)}</li>
                ))}
              </ul>
            ) : null}
          </details>
        </div>
      ))}
    </section>
  );
}
