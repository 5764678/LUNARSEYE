"use client";

import Link from "next/link";
import { useEffect, useRef, type ReactNode } from "react";

import { SitePicker } from "@/features/sites/site-list";
import { SiteNotFound } from "@/features/sites/site-not-found";
import { usePlayback } from "@/features/time/controls";
import { describeError } from "@/shared/api/client";
import { useHealth, useSelectedSite } from "@/shared/api/queries";
import { BRAND } from "@/shared/brand";
import { useMissionUrl } from "@/shared/state/url";
import "@/shared/ui/answers.css";
import { BrandMark } from "@/shared/ui/brand-mark";
import { EvidenceDrawer } from "@/shared/ui/evidence";

const NAV = [
  { path: "/", label: "Overview" },
  { path: "/illumination", label: "Illumination", extra: " & Earth" },
  { path: "/terrain", label: "Terrain" },
  { path: "/compare", label: "Compare" },
  { path: "/data", label: "Data" },
];

const HEALTH_OK = "API ready · SPICE kernels and DEM verified";

/** The detail after "API ready" drops out on narrow screens, where the title still has it. */
function HealthStatus() {
  const health = useHealth();
  if (health.isLoading) {
    return (
      <div className="health" role="status">
        Checking API…
      </div>
    );
  }
  if (health.data?.status === "ok") {
    return (
      <div className="health ok" role="status" title={HEALTH_OK}>
        <span>
          API ready<span className="health-detail"> · SPICE kernels and DEM verified</span>
        </span>
      </div>
    );
  }
  const failing =
    health.data?.checks
      .filter((c) => c.status !== "ok")
      .map((c) => c.name)
      .join(", ") ?? describeError(health.error);
  return (
    <div className="health bad" role="status">
      API degraded: {failing}
    </div>
  );
}

export function Shell({ children }: { children: ReactNode }) {
  const { pathname, href, window, setParams } = useMissionUrl();
  const { sites, siteId, unknownSiteParam } = useSelectedSite();
  usePlayback(window.startMs, window.endMs);
  // Compare and Data are about the whole catalogue, so they have no single-site list.
  const singleSite = pathname !== "/compare" && pathname !== "/data";

  // After a page change, focus moves to <main>, so Page Down and Space scroll the page and a
  // screen reader starts at the new content. Not on the first load: focus there would start
  // inside <main> and Tab could never reach the skip link before it. Comparing with the last
  // path (not a "first run" flag) also keeps React's double-run of effects in dev from focusing.
  const main = useRef<HTMLElement>(null);
  const lastPath = useRef(pathname);
  useEffect(() => {
    if (lastPath.current === pathname) return;
    lastPath.current = pathname;
    main.current?.focus({ preventScroll: true });
  }, [pathname]);

  return (
    <div className={singleSite ? "app" : "app no-sidebar"}>
      <a className="skip" href="#main">
        Skip to results
      </a>
      <header className="topbar">
        <div className="brand">
          <BrandMark size={40} />
          <span>{BRAND}</span>
        </div>
        <nav aria-label="Pages">
          {NAV.map((item) => (
            <Link
              key={item.path}
              href={href(item.path)}
              aria-current={pathname === item.path ? "page" : undefined}
            >
              <span>
                {item.label}
                {item.extra ? <span className="nav-extra">{item.extra}</span> : null}
              </span>
            </Link>
          ))}
        </nav>
        <HealthStatus />
      </header>

      {singleSite ? (
        <aside className="sidebar">
          {sites.isLoading ? <p className="dim pad">Loading the site catalogue…</p> : null}
          {sites.isError ? <p className="error pad">{describeError(sites.error)}</p> : null}
          {sites.data ? (
            <SitePicker data={sites.data} selectedId={siteId} onSelect={(id) => setParams({ site: id })} />
          ) : null}
        </aside>
      ) : null}

      <main className="main" id="main" tabIndex={-1} ref={main}>
        {singleSite && unknownSiteParam !== null ? (
          <SiteNotFound
            requested={unknownSiteParam}
            count={sites.data?.count ?? null}
            fallbackName={sites.data?.sites[0]?.name ?? null}
            onUseFallback={() => setParams({ site: null })}
          />
        ) : (
          children
        )}
      </main>
      <EvidenceDrawer />
    </div>
  );
}
