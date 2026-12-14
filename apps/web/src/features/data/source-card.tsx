"use client";

import { useMemo, type CSSProperties } from "react";

import { CopyButton } from "@/shared/ui/copy-button";
import { EvidenceBadge } from "@/shared/ui/evidence";
import { Icon } from "@/shared/ui/icons";

import { formatBytes, shortHash, sourceEvidence, type SourceFacts, type SourceState } from "./provenance";

const STATE: Record<SourceState, { text: string; cls: string }> = {
  stored: { text: "Stored and verified", cls: "ok" },
  remote: { text: "Read remotely, no hash", cls: "warn" },
  incomplete: { text: "Not fully stored", cls: "bad" },
};

/** Three states, told apart by shape and words as well as colour: a tick, a half-filled circle, a cross. */
export function StateFlag({ state }: { state: SourceState }) {
  const { text, cls } = STATE[state];
  return (
    <span className={`state-flag ${cls}`}>
      {state === "stored" ? (
        <Icon name="check" size={14} />
      ) : state === "remote" ? (
        <svg className="icon" width="14" height="14" viewBox="0 0 16 16" aria-hidden="true">
          <circle cx="8" cy="8" r="5.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
          <path d="M8 2.5a5.5 5.5 0 0 1 0 11z" fill="currentColor" />
        </svg>
      ) : (
        <Icon name="close" size={14} />
      )}
      {text}
    </span>
  );
}

/**
 * A dataset at a glance: what it gives, what it covers, how sharp, how big, who made it, the
 * short SHA-256 with a copy button, and whether the file is stored and verified. The long hash,
 * the citation and every file are in the list further down the page.
 */
export function SourceCard({ facts, nodeId, style }: { facts: SourceFacts; nodeId?: string; style?: CSSProperties }) {
  const evidence = useMemo(() => sourceEvidence(facts), [facts]);
  const { main } = facts;
  const hashed = facts.hashedFiles;
  return (
    <article className={`node src-card ${facts.state}`} data-node={nodeId} style={style} aria-label={facts.name}>
      <header className="node-head">
        <h3>{facts.name}</h3>
        <EvidenceBadge title={facts.name} evidence={evidence} />
      </header>
      <p className="node-line">{facts.gives}</p>
      <dl className="src-facts">
        {facts.coverageLatDeg !== null ? (
          <div>
            <dt>Covers</dt>
            <dd>{facts.coverageLatDeg}°S to the pole</dd>
          </div>
        ) : null}
        {facts.resolutionM !== null ? (
          <div>
            <dt>Detail</dt>
            <dd>{facts.resolutionM} m a pixel</dd>
          </div>
        ) : null}
        <div>
          <dt>Size</dt>
          <dd>
            {formatBytes(facts.bytesTotal)} · {facts.files.length} {facts.files.length === 1 ? "file" : "files"}
          </dd>
        </div>
      </dl>
      <div className="src-hash">
        <span className="src-hash-label">SHA-256</span>
        {main?.sha256 ? (
          <>
            <code className="mono num-id src-stub">{shortHash(main.sha256)}…</code>
            <CopyButton value={main.sha256} label={`the SHA-256 of ${main.name}`} />
          </>
        ) : (
          <span className="src-hash-none">none</span>
        )}
        <StateFlag state={facts.state} />
      </div>
      <p className="node-note src-from">
        {facts.provider}
        {main?.sha256 ? ` · hash of ${main.name}${facts.files.length > 1 ? `, ${hashed} of ${facts.files.length} files hashed` : ""}` : ""}
      </p>
    </article>
  );
}
