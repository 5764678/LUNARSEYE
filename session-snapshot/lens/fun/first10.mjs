// FIRST-10-SECONDS capture for the FUN lens (read-only GET of one page, cold cache, one browser page).
// usage: node first10.mjs <fast|slow4g> <run#> [path] [label]
// Records: CDP screencast frames (swap timestamps), a network waterfall, paint/LCP/long-task entries,
// and the moment each key element first appears in the DOM. All times are seconds after the moment
// we asked the browser to navigate (t0), i.e. what a visitor perceives.
import { chromium, GL, BASE, OUT, sleep } from "./lib.mjs";
import fs from "node:fs";

const mode = process.argv[2] ?? "fast";
const run = process.argv[3] ?? "1";
const path = process.argv[4] ?? "/";
const label = process.argv[5] ?? "overview";
const WATCH_MS = Number(process.env.WATCH_MS ?? (mode === "slow4g" ? 22000 : 13000));
const dir = `${OUT}/${mode === "fast" ? "frames" : "frames-throttled"}/${label}-run${run}`;
fs.mkdirSync(`${dir}/all`, { recursive: true });

const browser = await chromium.launch({ args: GL });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, serviceWorkers: "block" });
const page = await ctx.newPage();

await page.addInitScript(() => {
  const T = (window.__fun = { paints: [], lcp: [], longtasks: [], seen: {}, anims: [] });
  const po = (type, fn) => { try { new PerformanceObserver((l) => l.getEntries().forEach(fn)).observe({ type, buffered: true }); } catch (e) {} };
  po("paint", (e) => T.paints.push([e.name, +e.startTime.toFixed(0)]));
  po("largest-contentful-paint", (e) => T.lcp.push([(e.element && e.element.tagName) || "?", +e.startTime.toFixed(0), e.size]));
  po("longtask", (e) => T.longtasks.push([+e.startTime.toFixed(0), +e.duration.toFixed(0)]));
  const sel = {
    topbar: ".topbar nav a", intro: ".intro", sitelist: ".sites-list button.site", globeLoading: ".globe-loading",
    canvas: ".globe canvas", hud: ".globe .hud", sunReady: ".hud .ev-model", summaryTable: ".side table",
    lanesSvg: ".track svg", atcursor: ".at-cursor", health: ".health.ok",
  };
  const check = () => { for (const k in sel) if (!(k in T.seen) && document.querySelector(sel[k])) T.seen[k] = +performance.now().toFixed(0); };
  new MutationObserver(check).observe(document, { subtree: true, childList: true });
  setInterval(() => { T.anims.push([+performance.now().toFixed(0), document.getAnimations().length]); }, 250);
});

const cdp = await ctx.newCDPSession(page);
await cdp.send("Network.enable");
await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });
if (mode === "slow4g") {
  // Lighthouse "slow 4G" mobile preset: 1.6 Mbit/s down, 750 kbit/s up, 150 ms RTT.
  await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 150, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8 });
}

const reqs = new Map();
cdp.on("Network.requestWillBeSent", (e) => reqs.set(e.requestId, { url: e.request.url, wall: e.wallTime, mono: e.timestamp, type: e.type }));
cdp.on("Network.responseReceived", (e) => { const r = reqs.get(e.requestId); if (r) { r.status = e.response.status; r.respMono = e.timestamp; r.mime = e.response.mimeType; } });
cdp.on("Network.loadingFinished", (e) => { const r = reqs.get(e.requestId); if (r) { r.finMono = e.timestamp; r.bytes = e.encodedDataLength; } });

const frames = [];
cdp.on("Page.screencastFrame", async (f) => {
  frames.push({ ts: f.metadata.timestamp, data: f.data });
  try { await cdp.send("Page.screencastFrameAck", { sessionId: f.sessionId }); } catch (e) {}
});
await cdp.send("Page.startScreencast", { format: "jpeg", quality: 60, maxWidth: 1440, maxHeight: 900, everyNthFrame: 1 });

const t0 = Date.now() / 1000;
await page.goto(BASE + path, { waitUntil: "commit", timeout: 90000 });
await sleep(WATCH_MS);
await cdp.send("Page.stopScreencast");

const T = await page.evaluate(() => ({ ...window.__fun, timeOrigin: performance.timeOrigin, nowAtEnd: performance.now() }));
const off = T.timeOrigin / 1000 - t0; // seconds between "asked to navigate" and the document's own time origin
const toRel = (ms) => +(ms / 1000 + off).toFixed(2);

const net = [...reqs.values()].map((r) => ({
  url: r.url.replace(BASE, "").slice(0, 110), type: r.type, status: r.status, mime: r.mime,
  start_s: +(r.wall - t0).toFixed(2),
  resp_s: r.respMono ? +(r.wall - t0 + (r.respMono - r.mono)).toFixed(2) : null,
  end_s: r.finMono ? +(r.wall - t0 + (r.finMono - r.mono)).toFixed(2) : null,
  kB: r.bytes ? +(r.bytes / 1024).toFixed(1) : null,
}));

const rel = frames.map((f) => +(f.ts - t0).toFixed(3));
const targets = [0.3, 1, 2, 4, 8, 10];
const picks = {};
for (const tt of targets) {
  let idx = -1;
  for (let i = 0; i < rel.length; i++) if (rel[i] <= tt) idx = i;
  picks[tt] = idx >= 0 ? { frame: idx, at_s: rel[idx] } : { frame: null, at_s: null };
  if (idx >= 0) fs.writeFileSync(`${dir}/t${tt}s.jpg`, Buffer.from(frames[idx].data, "base64"));
}
frames.forEach((f, i) => fs.writeFileSync(`${dir}/all/f${String(i).padStart(4, "0")}_${rel[i].toFixed(2)}.jpg`, Buffer.from(f.data, "base64")));

const out = {
  mode, run, path, label, watch_ms: WATCH_MS, doc_origin_offset_s: +off.toFixed(2),
  frames: frames.length, frame_times_s: rel,
  paints: T.paints.map(([n, ms]) => [n, toRel(ms)]),
  lcp: T.lcp.map(([el, ms, size]) => [el, toRel(ms), size]),
  long_tasks_s: T.longtasks.map(([ms, d]) => [toRel(ms), d]),
  seen_s: Object.fromEntries(Object.entries(T.seen).map(([k, ms]) => [k, toRel(ms)])),
  css_animations_max: Math.max(0, ...T.anims.map((a) => a[1])),
  css_animation_samples: T.anims.length,
  picks, net,
};
fs.writeFileSync(`${OUT}/first10-${label}-${mode}-${run}.json`, JSON.stringify(out, null, 2));
console.log(JSON.stringify({ label, mode, run, frames: frames.length, seen_s: out.seen_s, paints: out.paints, lcp: out.lcp, css_animations_max: out.css_animations_max, longtasks: out.long_tasks_s.length }, null, 1));
await browser.close();
