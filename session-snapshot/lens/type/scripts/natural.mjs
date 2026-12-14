// Natural (un-gated) cold-visit FOUT test: Slow-4G-ish network + 4x CPU slowdown, cache disabled; then a warm repeat visit.
import { createRequire } from "node:module";
import fs from "node:fs";
const require = createRequire("/opt/node22/lib/node_modules/");
const { chromium } = require("playwright");
const OUT = "/tmp/claude-0/s/394161030896/scratchpad/lens/type";
const BASE = "https://lunarseye.onrender.com";
const GL = ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--no-sandbox", "--enable-webgl", "--use-gl=angle"];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const init = () => {
  window.__ls = []; window.__paint = []; window.__fontsAtPaint = null; window.__fontDone = [];
  new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__ls.push({ t: Math.round(e.startTime), v: +e.value.toFixed(5), recent: e.hadRecentInput, n: (e.sources || []).slice(0, 3).map((s) => s.node ? s.node.nodeName + "." + (typeof s.node.className === "string" ? s.node.className.split(" ")[0] : "") : "?") }); }).observe({ type: "layout-shift", buffered: true });
  new PerformanceObserver((l) => { for (const e of l.getEntries()) { window.__paint.push([e.name, Math.round(e.startTime)]); if (e.name === "first-contentful-paint" && document.fonts) window.__fontsAtPaint = [...document.fonts].filter((f) => !/Fallback/.test(f.family)).map((f) => f.family + " " + f.weight + " " + f.status).join("; "); } }).observe({ type: "paint", buffered: true });
  document.addEventListener("DOMContentLoaded", () => document.fonts.addEventListener("loadingdone", () => window.__fontDone.push(Math.round(performance.now()))));
};
const runs = [];
const browser = await chromium.launch({ args: GL });
async function one(label, vp, warmRepeat) {
  const ctx = await browser.newContext({ viewport: vp.v, deviceScaleFactor: 1, ...(vp.mobile ? { isMobile: true, hasTouch: true } : {}) });
  await ctx.addInitScript(init);
  const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.setCacheDisabled", { cacheDisabled: !warmRepeat });
  await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 150, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8 });
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  const read = async () => page.evaluate(() => {
    const fonts = performance.getEntriesByType("resource").filter((e) => /\.woff2/.test(e.name)).map((e) => ({ f: e.name.split("/").pop().slice(0, 22), start: Math.round(e.startTime), end: Math.round(e.responseEnd), tx: e.transferSize }));
    const nav = performance.getEntriesByType("navigation")[0];
    return { paint: window.__paint, fontsAtPaint: window.__fontsAtPaint, fontDone: window.__fontDone, ls: window.__ls, fonts, ttfb: Math.round(nav.responseStart), dcl: Math.round(nav.domContentLoadedEventEnd) };
  });
  const go = async () => {
    await page.goto(BASE + "/", { waitUntil: "domcontentloaded", timeout: 240000 });
    await page.waitForSelector(".lanes-grid", { timeout: 240000 });
    await sleep(6000);
  };
  await go();
  let r = await read();
  if (warmRepeat) { // first visit warms the cache; the numbers we want come from the second visit
    await page.goto("about:blank"); await sleep(500);
    await go(); r = await read();
  }
  const fcp = (r.paint.find((p) => p[0] === "first-contentful-paint") || [0, 0])[1];
  const fontEnd = Math.min(...r.fonts.map((f) => f.end).filter(Boolean));
  const fontLast = Math.max(...r.fonts.map((f) => f.end));
  const cls = r.ls.filter((s) => !s.recent).reduce((a, s) => a + s.v, 0);
  const swapCls = r.ls.filter((s) => !s.recent && s.t >= fontEnd - 250 && s.t <= fontLast + 600).reduce((a, s) => a + s.v, 0);
  const out = { label, fcp, fontFirstEnd: fontEnd, fontLastEnd: fontLast, fontsAtPaint: r.fontsAtPaint, cls: +cls.toFixed(4), swapCls: +swapCls.toFixed(4), shifts: r.ls.filter((s) => !s.recent).map((s) => [s.t, s.v, s.n.join("|")]), ttfb: r.ttfb, fontTx: r.fonts.map((f) => f.tx) };
  runs.push(out);
  console.log(label, "FCP", fcp, "fonts end", fontEnd, "-", fontLast, "| fonts at FCP:", (r.fontsAtPaint || "").replace(/plex/g, "").slice(0, 110), "| CLS", out.cls, "swapCLS", out.swapCls, "| transferred", out.fontTx.join(","));
  await ctx.close();
  await sleep(2000);
}
for (let i = 1; i <= 3; i++) await one(`mobile-cold-${i}`, { v: { width: 390, height: 844 }, mobile: true }, false);
await one("desktop-cold-1", { v: { width: 1440, height: 900 } }, false);
await one("mobile-warm-repeat", { v: { width: 390, height: 844 }, mobile: true }, true);
fs.writeFileSync(`${OUT}/json/natural-fout.json`, JSON.stringify(runs, null, 1));
await browser.close();
