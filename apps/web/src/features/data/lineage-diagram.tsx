"use client";

import { Fragment, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";

import type { Evidence } from "@/shared/api/client";
import { EvidenceBadge } from "@/shared/ui/evidence";

import {
  buildLineage,
  columnOf,
  roundedPath,
  routeEdges,
  type CatalogueFacts,
  type ColumnId,
  type EvidenceKey,
  type NodeView,
  type Rect,
  type Route,
} from "./lineage";
import type { FollowNumber, Kind, SourceFacts } from "./provenance";
import { SourceCard } from "./source-card";

/** Below this width of the diagram (px) the boxes stack and the lines are left out; data.css
 *  switches the layout at the same width with a container query. */
const WIDE_MIN = 960;

const KIND_TAG: Record<Kind, string> = {
  observation: "OBS",
  derived_product: "DERIVED",
  model: "MODEL",
  calculation: "CALC",
  assumption: "ASSUMED",
  placeholder: "PLACEHOLDER",
};

/** The loaded evidence blocks the boxes can open. A block that has not arrived is absent. */
export type LineageEvidence = Partial<Record<EvidenceKey | "sun" | "earth", Evidence | null>>;

const COLUMN_HEAD: Record<ColumnId, { cls: string; text: string; span: number } | null> = {
  source: { cls: "source", text: "NASA files · where it starts", span: 1 },
  product: { cls: "makes", text: "What LUNARSEYE makes · the tag says how far to trust it", span: 3 },
  combine: null,
  view: { cls: "views", text: "What you see in the app", span: 1 },
};

const GRID_COLUMN: Record<ColumnId, number> = { source: 1, product: 3, combine: 5, view: 7 };

function Tag({ kind, evidence, title }: { kind: Kind; evidence: Evidence | null | undefined; title: string }) {
  return evidence ? (
    <EvidenceBadge title={title} evidence={evidence} />
  ) : (
    <span className={`ev ev-${kind}`} title="Tag set by the service's evidence records; the response behind it is not loaded here.">
      {KIND_TAG[kind]}
    </span>
  );
}

function Box({ node, evidence }: { node: NodeView; evidence: LineageEvidence }) {
  const own = node.evidenceKey ? evidence[node.evidenceKey] : null;
  const kind = own?.kind ?? node.defaultKind ?? null;
  const style = {
    "--col": GRID_COLUMN[node.column],
    "--row": node.row + 1,
    "--span": node.span,
  } as CSSProperties;
  const big = node.big;
  return (
    <article
      className={`node prod ${node.column}${node.trace ? " on-trace" : ""}${node.id === "catalogue" ? " cited" : ""}`}
      data-node={node.id}
      style={style}
      aria-label={node.title}
    >
      <header className="node-head">
        <h3>{node.title}</h3>
        {kind ? <Tag kind={kind} evidence={own} title={node.title} /> : null}
      </header>
      {node.lines.map((line) => (
        <p className="node-line" key={line}>
          {line}
        </p>
      ))}
      {node.id === "visibility" ? (
        <p className="node-line key-line">
          <span className="swatch swatch-sun" />
          Sun <span className="swatch swatch-earth" />
          Earth
        </p>
      ) : null}
      {big ? (
        <div className="node-big">
          <span className="num t-stat sun-text">
            {big.value}
            {big.unit ? <span className="t-unit">{big.unit}</span> : null}
          </span>
          <Tag kind="calculation" evidence={evidence[big.source]} title={`${node.title}: ${big.label}`} />
          <span className="node-line">{big.label}</span>
        </div>
      ) : null}
      {node.second ? (
        <p className="node-line">
          <span className="earth-text num node-second">{node.second.value}</span> {node.second.text}
        </p>
      ) : null}
      {node.note ? (
        <p className="node-line">
          {node.note.text} <Tag kind={node.note.kind} evidence={null} title={node.title} />
        </p>
      ) : null}
      {node.api ? <p className="node-api mono">{node.api}</p> : null}
      {node.from.length > 0 ? (
        <p className="lin-from">
          <span className="sr-only">Made from: </span>
          {joinWords(node.from)}
        </p>
      ) : null}
    </article>
  );
}

interface Layout {
  w: number;
  h: number;
  routes: Route[];
}

/** "A, B and C": a plain list in words. */
function joinWords(items: readonly string[]): string {
  return items.length < 2 ? (items[0] ?? "") : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

/**
 * Raw files on the left, what LUNARSEYE makes from them in the middle, the pages that show it on
 * the right. The boxes are an ordinary grid; the lines are drawn over it from the boxes' measured
 * positions, so they follow the text when it wraps or a font loads. Narrower than 960 px the boxes
 * stack, and each says what it is made from in words instead of lines.
 */
export function Lineage({
  sources,
  catalogue,
  follow,
  evidence,
}: {
  sources: SourceFacts[];
  catalogue: CatalogueFacts | null;
  follow: FollowNumber | null;
  evidence: LineageEvidence;
}) {
  const view = useMemo(
    () => buildLineage({ sources: new Map(sources.map((s) => [s.id, s])), catalogue, follow }),
    [sources, catalogue, follow],
  );
  const stage = useRef<HTMLDivElement>(null);
  const [layout, setLayout] = useState<Layout | null>(null);

  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const columns = Object.fromEntries(view.nodes.map((n) => [n.id, columnOf(n.id)]));
    const measure = () => {
      if (el.clientWidth < WIDE_MIN) return setLayout((prev) => (prev === null ? prev : null));
      const rects: Record<string, Rect> = {};
      for (const n of el.querySelectorAll<HTMLElement>("[data-node]")) {
        rects[n.dataset.node!] = { x: n.offsetLeft, y: n.offsetTop, w: n.offsetWidth, h: n.offsetHeight };
      }
      const next: Layout = { w: el.clientWidth, h: el.clientHeight, routes: routeEdges(view.edges, rects, columns) };
      setLayout((prev) => (prev && JSON.stringify(prev) === JSON.stringify(next) ? prev : next));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    for (const n of el.querySelectorAll("[data-node]")) observer.observe(n);
    void document.fonts?.ready.then(measure);
    return () => observer.disconnect();
  }, [view]);

  // The gold lines go on top, so no grey line hides part of one.
  const routes = layout ? [...layout.routes].sort((a, b) => Number(a.trace) - Number(b.trace)) : [];
  let lastColumn: ColumnId | null = null;
  return (
    <div className="lin-wrap">
      <div className="lin-stage" ref={stage}>
        {view.nodes.map((node) => {
          const head = node.column !== lastColumn ? COLUMN_HEAD[node.column] : null;
          lastColumn = node.column;
          const source = node.datasetId ? sources.find((s) => s.id === node.datasetId) : null;
          const style = { "--col": GRID_COLUMN[node.column], "--row": node.row + 1, "--span": node.span } as CSSProperties;
          return (
            <Fragment key={node.id}>
              {head ? (
                <h3 className={`lin-colhead ${head.cls}`} style={{ "--col": GRID_COLUMN[node.column], "--head-span": head.span } as CSSProperties}>
                  {head.text}
                </h3>
              ) : null}
              {source ? <SourceCard facts={source} nodeId={node.id} style={style} /> : <Box node={node} evidence={evidence} />}
            </Fragment>
          );
        })}
        {layout ? (
          <>
            <svg className="lin-edges" width={layout.w} height={layout.h} aria-hidden="true">
              <defs>
                <marker id="lin-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto">
                  <path d="M0 1L10 5L0 9z" className="lin-arrow" />
                </marker>
                <marker id="lin-arrow-trace" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto">
                  <path d="M0 1L10 5L0 9z" className="lin-arrow trace" />
                </marker>
              </defs>
              {routes.map((r) => (
                <path
                  key={r.key}
                  d={roundedPath(r.points)}
                  className={`lin-edge${r.trace ? " trace" : ""}`}
                  markerEnd={`url(#${r.trace ? "lin-arrow-trace" : "lin-arrow"})`}
                />
              ))}
            </svg>
            {routes.map((r) =>
              r.pill && r.verb ? (
                <span key={r.key} className={`lin-pill${r.trace ? " trace" : ""}`} style={{ left: r.pill[0], top: r.pill[1] }}>
                  {r.verb}
                </span>
              ) : null,
            )}
          </>
        ) : null}
      </div>
      <p className="lin-key">
        <span className="lin-key-item">
          <span className="lin-key-line trace" /> the path of the number above
        </span>
        <span className="lin-key-item">
          <span className="lin-key-line" /> other steps
        </span>
        <span className="lin-key-item">
          <span className="lin-key-dash" /> not in the dataset registry
        </span>
      </p>
    </div>
  );
}
