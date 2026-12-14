// S05: perceived performance under a 4G-ish throttle + loading/error/empty states + layout shift.
import { launch, newCtx, attachLogs, save, waitReady, BASE, SHOTS, sleep, r1, med } from "./lib.mjs";
import fs from "node:fs";

const SITES = JSON.parse(fs.readFileSync("/tmp/claude-0/s/394161030896/scratchpad/data/sites.json", "utf8")).sites;
const idOf = (n) => SITES.find((s) => s.name === n).id;
const INIT = () => {
  window.__perf = { lcp: null, fcp: null, cls: 0, clsEntries: [], longTasks: 0, longTaskMs: 0 };
  const obs = (type, cb) => { try { new PerformanceObserver((l) => l.getEntries().forEach(cb)).observe({ type, buffered: true }); } catch {} };
  obs("largest-contentful-paint", (e) => { window.__perf.lcp = { t: Math.round(e.startTime), el: (e.element?.tagName ?? "?") + "." + String(e.element?.className ?? "").slice(0, 30), size: e.size }; });
  obs("paint", (e) => { if (e.name === "first-contentful-paint") window.__perf.fcp = Math.round(e.startTime); });
  obs("layout-shift", (e) => { if (!e.hadRecentInput) { window.__perf.cls += e.value; window.__perf.clsEntries.push({ t: Math.round(e.startTime), v: Math.round(e.value * 1000) / 1000, src: (e.sources || []).slice(0, 3).map((s) => (s.node?.nodeName || "?") + "." + String(s.node?.className || "").slice(0, 25) + ":" + Math.round(s.previousRect.y) + "->" + Math.round(s.currentRect.y)) }); } });
  obs("longtask", (e) => { window.__perf.longTasks++; window.__perf.longTaskMs += e.duration; });
};
const THROTTLE = { offline: false, latency: 150, downloadThroughput: (1.6 * 1000 * 1000) / 8, uploadThroughput: (0.75 * 1000 * 1000) / 8 };
const browser = await launch();
const out = { throttled: [], states: {} };

async function throttledLoad(label, path, kind, shots) {
  const ctx = await newCtx(browser, kind);
  await ctx.addInitScript(INIT);
  const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });
  await cdp.send("Network.emulateNetworkConditions", THROTTLE);
  const res = new Map();
  cdp.on("Network.requestWillBeSent", (e) => res.set(e.requestId, { url: e.request.url, t0: e.timestamp, type: e.type }));
  cdp.on("Network.responseReceived", (e) => { const r = res.get(e.requestId); if (r) { r.status = e.response.status; r.type = e.type; r.mime = e.response.mimeType; } });
  cdp.on("Network.loadingFinished", (e) => { const r = res.get(e.requestId); if (r) { r.bytes = e.encodedDataLength; r.t1 = e.timestamp; } });
  const t0 = Date.now();
  const nav = page.goto(BASE + path, { waitUntil: "commit", timeout: 180000 }).catch(() => {});
  const frames = [];
  if (shots) {
    for (const s of [1, 3, 8]) {
      const wait = s * 1000 - (Date.now() - t0);
      if (wait > 0) await sleep(wait);
      const f = `${SHOTS}/perf-${label}-${s}s.png`;
      try { await page.screenshot({ path: f, scale: "css", timeout: 15000 }); frames.push({ s, at: Date.now() - t0, file: f }); } catch (e) { frames.push({ s, error: String(e).slice(0, 80) }); }
    }
  }
  await nav;
  let readyMs = null;
  try { await waitReady(page, path, 180000); readyMs = Date.now() - t0; } catch {}
  await sleep(1500);
  const perf = await page.evaluate(() => ({ ...window.__perf, nav: (() => { const n = performance.getEntriesByType("navigation")[0]; return n ? { ttfb: Math.round(n.responseStart), dcl: Math.round(n.domContentLoadedEventEnd), load: Math.round(n.loadEventEnd), transfer: n.transferSize } : null; })() })).catch(() => null);
  const byType = {};
  let total = 0;
  for (const r of res.values()) { if (!r.bytes) continue; const k = r.type + (/\/api\//.test(r.url) ? ":api" : ""); byType[k] = byType[k] || { n: 0, bytes: 0 }; byType[k].n++; byType[k].bytes += r.bytes; total += r.bytes; }
  const top = [...res.values()].filter((r) => r.bytes).sort((a, b) => b.bytes - a.bytes).slice(0, 8).map((r) => ({ url: r.url.replace(BASE, "").slice(0, 70), kb: Math.round(r.bytes / 1024), type: r.type, ms: r.t1 && r.t0 ? Math.round((r.t1 - r.t0) * 1000) : null }));
  const apiTimes = [...res.values()].filter((r) => /\/api\//.test(r.url) && r.t1).map((r) => ({ url: r.url.replace(BASE, "").slice(0, 60), startS: r1(r.t0 - [...res.values()][0].t0), endS: r1(r.t1 - [...res.values()][0].t0), kb: Math.round((r.bytes || 0) / 1024) }));
  const rec = { label, path, kind, readyMs, frames, perf, totalKB: Math.round(total / 1024), byType: Object.fromEntries(Object.entries(byType).map(([k, v]) => [k, { n: v.n, kb: Math.round(v.bytes / 1024) }])), top, apiTimes, requests: res.size };
  out.throttled.push(rec);
  console.log(label, "ready", readyMs, "ms; total", rec.totalKB, "KB;", JSON.stringify(rec.byType), "FCP", perf?.fcp, "LCP", JSON.stringify(perf?.lcp), "CLS", perf ? Math.round(perf.cls * 1000) / 1000 : null);
  await ctx.close();
  await sleep(1800);
}

// ---------- A. throttled loads
for (let i = 1; i <= 3; i++) await throttledLoad(`overview-desktop-run${i}`, "/", "desktop", i === 1);
for (let i = 1; i <= 2; i++) await throttledLoad(`overview-phone-run${i}`, "/", "phone", i === 1);
for (const p of ["/illumination", "/terrain", "/compare", "/data"]) await throttledLoad(`page-${p.slice(1)}`, p, "desktop", p === "/illumination");
save("s05-throttled", out);

// ---------- B. states (no throttle)
async function stateRun(label, setup, path, shotsAt, finish) {
  const ctx = await newCtx(browser, "desktop");
  await ctx.addInitScript(INIT);
  const page = await ctx.newPage();
  const log = attachLogs(page);
  await setup(page, ctx);
  const t0 = Date.now();
  const nav = page.goto(BASE + path, { waitUntil: "domcontentloaded", timeout: 120000 }).catch(() => {});
  const frames = [];
  for (const s of shotsAt) { const w = s * 1000 - (Date.now() - t0); if (w > 0) await sleep(w); const f = `${SHOTS}/state-${label}-${s}s.png`; try { await page.screenshot({ path: f, scale: "css", timeout: 15000 }); frames.push(f); } catch {} }
  await nav;
  const info = finish ? await finish(page) : {};
  const text = await page.evaluate(() => ({ errors: [...document.querySelectorAll(".error, [role=alert]")].map((e) => e.textContent.trim().slice(0, 160)).filter(Boolean), health: document.querySelector(".health")?.textContent?.trim(), buttons: [...document.querySelectorAll("button,a")].map((b) => b.textContent.trim()).filter((t) => /retry|try again|reload|refresh/i.test(t)), placeholders: [...document.querySelectorAll(".lanes-placeholder, .globe-loading, .dim.pad")].map((e) => e.textContent.trim().slice(0, 140)), perf: window.__perf })).catch(() => ({}));
  out.states[label] = { frames, ...info, ...text, log };
  console.log("STATE", label, JSON.stringify({ errors: text.errors, health: text.health, retry: text.buttons, placeholders: text.placeholders, cls: text.perf ? Math.round(text.perf.cls * 1000) / 1000 : null }));
  await ctx.close();
  await sleep(1800);
}
const delay = (ms) => async (route) => { await sleep(ms); await route.continue().catch(() => {}); };
await stateRun("slow-timeline", async (p) => { await p.route("**/api/v1/sites/*/timeline*", delay(9000)); }, "/", [2, 6, 11], async (p) => { try { await waitReady(p, "/", 60000); } catch {} await sleep(1200); return { readyOk: true, clsEntries: await p.evaluate(() => window.__perf.clsEntries) }; });
await stateRun("slow-catalogue", async (p) => { await p.route("**/api/v1/sites", delay(9000)); }, "/", [3, 7], async (p) => { try { await waitReady(p, "/", 60000); } catch {} await sleep(800); return {}; });
await stateRun("api-down", async (p) => { await p.route("**/api/**", (r) => r.abort("failed")); }, "/", [3, 9], async (p) => { await sleep(1500); return {}; });
await stateRun("timeline-500", async (p) => { await p.route("**/api/v1/sites/*/timeline*", (r) => r.fulfill({ status: 500, contentType: "application/json", body: JSON.stringify({ error: { code: "internal_error", message: "Request failed (500).", details: [], request_id: "req-demo-0001" } }) })); }, "/", [4, 10], async (p) => { await sleep(1500); return {}; });
await stateRun("empty-earth-shackleton-rim", async () => {}, "/?site=" + idOf("Shackleton rim"), [4], async (p) => { try { await waitReady(p, "/", 90000); } catch {} await sleep(1500); await p.screenshot({ path: `${SHOTS}/state-empty-earth-overview.png`, scale: "css" }); return { atCursor: await p.evaluate(() => document.querySelector(".at-cursor")?.innerText.replace(/\s+/g, " ").slice(0, 400)) }; });
await stateRun("empty-earth-illumination", async () => {}, "/illumination?site=" + idOf("Shackleton rim"), [3], async (p) => { try { await waitReady(p, "/illumination", 90000); } catch {} await sleep(1500); await p.evaluate(() => { const h = [...document.querySelectorAll("h2")].find((x) => /^Earth-visible windows/.test(x.textContent)); h?.scrollIntoView({ block: "start" }); }); await sleep(400); await p.screenshot({ path: `${SHOTS}/state-empty-earth-windows.png`, scale: "css" }); return { earthCard: await p.evaluate(() => { const h = [...document.querySelectorAll("h2")].find((x) => /^Earth-visible windows/.test(x.textContent)); return h?.closest(".card, section")?.innerText.replace(/\s+/g, " ").slice(0, 420); }) }; });

// ---------- C. layout shift on a site switch (warm)
{
  const ctx = await newCtx(browser, "desktop");
  await ctx.addInitScript(INIT);
  const page = await ctx.newPage();
  await page.goto(BASE + "/", { waitUntil: "domcontentloaded", timeout: 120000 });
  await waitReady(page, "/"); await sleep(3000);
  await page.evaluate(() => { window.__perf.cls = 0; window.__perf.clsEntries = []; });
  const heights = {};
  heights.before = await page.evaluate(() => ({ summary: document.querySelector(".summary")?.getBoundingClientRect().height, lanes: document.querySelector(".lanes-grid")?.getBoundingClientRect().height, toprow: document.querySelector(".top-row")?.getBoundingClientRect().height, mainScrollH: document.querySelector("main").scrollHeight }));
  const t0 = Date.now();
  await page.getByRole("button", { name: /^Peak near Shackleton/ }).click();
  await sleep(700);
  heights.during = await page.evaluate(() => ({ summary: document.querySelector(".summary")?.getBoundingClientRect().height ?? null, summaryText: document.querySelector(".side")?.innerText.slice(0, 80), lanesOrPlaceholder: document.querySelector(".lanes-grid")?.getBoundingClientRect().height, placeholderH: document.querySelector(".lanes-placeholder")?.getBoundingClientRect().height ?? null, toprow: document.querySelector(".top-row")?.getBoundingClientRect().height, mainScrollH: document.querySelector("main").scrollHeight }));
  await page.screenshot({ path: `${SHOTS}/state-site-switch-during.png`, scale: "css" });
  await page.waitForFunction(() => [...document.querySelectorAll(".summary h2")].some((h) => /^Peak near/.test(h.textContent)), null, { timeout: 120000 });
  heights.switchMs = Date.now() - t0;
  await sleep(1500);
  heights.after = await page.evaluate(() => ({ summary: document.querySelector(".summary")?.getBoundingClientRect().height, lanes: document.querySelector(".lanes-grid")?.getBoundingClientRect().height, toprow: document.querySelector(".top-row")?.getBoundingClientRect().height, mainScrollH: document.querySelector("main").scrollHeight }));
  out.states.siteSwitch = { heights, cls: await page.evaluate(() => ({ cls: window.__perf.cls, entries: window.__perf.clsEntries })) };
  console.log("SWITCH", JSON.stringify(out.states.siteSwitch).slice(0, 900));
  await ctx.close();
}
save("s05-states-perf", out);
await browser.close();
