"use client";

import { useMemo, useRef, useState, type KeyboardEvent } from "react";

import type { SiteList } from "@/shared/api/client";
import { formatLatitude, formatLongitude } from "@/shared/lib/geo/selenographic";
import { pct } from "@/shared/lib/format";
import { sortSites, type SiteShares, type SiteSort } from "@/shared/lib/answers";
import { EvidenceBadge } from "@/shared/ui/evidence";
import { Icon } from "@/shared/ui/icons";
import { LoadState } from "@/shared/ui/load-state";

import "./site-list.css";
import { useSiteShares } from "./use-site-shares";

const SORTS: Array<{ id: SiteSort; label: string }> = [
  { id: "name", label: "Name" },
  { id: "sunlit", label: "Sunlit" },
  { id: "earth", label: "Earth" },
];

/** `Sun 73.5 %` and `Earth 54.2 %`; a site without a number shows a dash, never a guess. */
function Shares({ shares, settled }: { shares: SiteShares | undefined; settled: boolean }) {
  const show = (value: number | null | undefined) =>
    value === null || value === undefined ? (
      <span className="dim">{settled ? <abbr className="nc" title="Not computed">N/C</abbr> : "…"}</span>
    ) : (
      pct(value)
    );
  return (
    <span className="site-shares">
      <span>
        <span className="sun-text">Sun</span> {show(shares?.sunlit)}
      </span>
      <span>
        <span className="earth-text">Earth</span> {show(shares?.earth)}
      </span>
    </span>
  );
}

/**
 * The 27-site catalogue, ranked. Each row shows the share of 2027 with the Sun up and with
 * Earth in view, as the service computed them; the list sorts by either, or by name. Wide
 * screens keep it as a sidebar list. Narrow screens show the selected site on one line that
 * opens the list below it, so the page content is not pushed down by a strip of sites.
 *
 * The list is one stop in the Tab order: Tab enters it at the selected site and the arrow
 * keys move between sites, so a keyboard user does not tab through 27 buttons on every page.
 */
export function SitePicker({
  data,
  selectedId,
  onSelect,
}: {
  data: SiteList;
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [sort, setSort] = useState<SiteSort>("name");
  const [focusId, setFocusId] = useState<string | null>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const current = data.sites.find((site) => site.id === selectedId) ?? null;
  const stats = useSiteShares(data.sites);
  const ordered = useMemo(() => sortSites(data.sites, stats.shares, sort), [data.sites, stats.shares, sort]);
  const tabbable = (focusId && ordered.some((s) => s.id === focusId) ? focusId : null) ?? selectedId ?? ordered[0]?.id;
  const settled = !stats.pending;

  const onKeyDown = (event: KeyboardEvent<HTMLUListElement>) => {
    const keys = ["ArrowDown", "ArrowUp", "Home", "End"];
    if (!keys.includes(event.key)) return;
    const buttons = [...(list.current?.querySelectorAll<HTMLButtonElement>("button.site") ?? [])];
    const at = buttons.indexOf(document.activeElement as HTMLButtonElement);
    if (at < 0) return;
    event.preventDefault();
    const next =
      event.key === "Home" ? 0 : event.key === "End" ? buttons.length - 1 : Math.min(Math.max(at + (event.key === "ArrowDown" ? 1 : -1), 0), buttons.length - 1);
    buttons[next]?.focus();
  };

  return (
    <div className="sites">
      <div className="panel-head">
        <h2>Candidate sites</h2>
        <span className="dim">{data.count} sites</span>
      </div>
      <p className="caveat">
        Map-tile centres from NASA terrain data, <b>not chosen landing spots</b>.{" "}
        <EvidenceBadge title="Catalogue site coordinates" evidence={data.coordinate_evidence} />
      </p>

      <button
        ref={toggle}
        type="button"
        className="site-toggle"
        aria-expanded={open}
        aria-controls="site-list"
        onClick={() => setOpen(!open)}
      >
        <span className="site-toggle-text">
          <span className="site-name">
            <span className="sr-only">Selected site: </span>
            {current?.name ?? "Choose a site"}
          </span>
          {current ? (
            <span className="mono dim">
              {formatLatitude(current.latitude_deg)} · {formatLongitude(current.longitude_deg)}
            </span>
          ) : null}
        </span>
        {current ? <Shares shares={stats.shares.get(current.id)} settled={settled} /> : null}
        <Icon name="chevron" className="chev" />
      </button>

      <div id="site-list" className="sites-list" data-open={open}>
        <div className="sort-row">
          <span className="dim small" id="sort-label">
            Sort by
          </span>
          <div className="segmented" role="group" aria-labelledby="sort-label">
            {SORTS.map((option) => (
              <button
                key={option.id}
                type="button"
                aria-pressed={sort === option.id}
                onClick={() => setSort(option.id)}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>
        <p className="share-note">
          Share of all 2027 with the <span className="sun-text">Sun</span> up{" "}
          {stats.evidence.sunlit || settled ? (
            <EvidenceBadge title="Sunlit share, all of 2027" evidence={stats.evidence.sunlit} />
          ) : null}{" "}
          and <span className="earth-text">Earth</span> in view{" "}
          {stats.evidence.earth || settled ? (
            <EvidenceBadge title="Earth-in-view share, all of 2027" evidence={stats.evidence.earth} />
          ) : null}
          . “demo” marks the 3 example sites.
        </p>
        {stats.pending && stats.done === 0 ? (
          <LoadState
            query={stats.query}
            what="the sunlit and Earth shares"
            wait="They fill in a moment; the list works without them."
          />
        ) : stats.failed > 0 ? (
          <div className="load-state failed" role="alert">
            <p>
              <b>Some shares did not load.</b> Those sites show N/C.
            </p>
            <button type="button" className="btn small" onClick={() => void stats.retry()}>
              Try again
            </button>
          </div>
        ) : null}

        <ul ref={list} aria-label="Candidate sites" onKeyDown={onKeyDown}>
          {ordered.map((site) => {
            const region = site.catalog?.artemis_iii_2022_region;
            // A note that only repeats the site's name adds nothing.
            const showRegion = region && region.trim().toLowerCase() !== site.name.trim().toLowerCase();
            return (
              <li key={site.id}>
                <button
                  type="button"
                  className="site"
                  aria-pressed={site.id === selectedId}
                  tabIndex={site.id === tabbable ? 0 : -1}
                  onFocus={() => setFocusId(site.id)}
                  onClick={() => {
                    onSelect(site.id);
                    setOpen(false);
                    toggle.current?.focus();
                  }}
                >
                  <span className="site-main">
                    <span className="site-name">
                      {site.name}
                      {site.catalog?.demo_trio ? <span className="tag">demo</span> : null}
                    </span>
                    <span className="mono dim">
                      {formatLatitude(site.latitude_deg)} · {formatLongitude(site.longitude_deg)}
                    </span>
                  </span>
                  <Shares shares={stats.shares.get(site.id)} settled={settled} />
                  {showRegion ? <span className="dim small site-region">Artemis III region (2022): {region}</span> : null}
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
