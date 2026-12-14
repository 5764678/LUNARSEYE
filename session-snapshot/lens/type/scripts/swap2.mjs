// Controlled FOUT test: fonts delayed so the page first renders with the *Arial-metric* fallback that next/font
// generated (Liberation Sans stands in for Arial here; same advance widths), then the real Plex swaps in.
// Records text-box geometry before and after, layout-shift entries around the swap, and screenshots.
import { createRequire } from "node:module";
import fs from "node:fs";
const require = createRequire("/opt/node22/lib/node_modules/");
const { chromium } = require("playwright");
const OUT = "/tmp/claude-0/s/394161030896/scratchpad/lens/type";
const BASE = "https://lunarseye.onrender.com";
const GL = ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--no-sandbox", "--enable-webgl", "--use-gl=angle"];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const DELAY = 14000; // ms the font files are held back
const geom = fs.readFileSync(`${OUT}/scripts/geom.js`, "utf8");

const PAGES = [
  { id: "overview", route: "/", wait: ".lanes-grid" },
  { id: "illumination", route: "/illumination", wait: ".sky-chart" },
  { id: "compare", route: "/compare", wait: "table" },
  { id: "terrain", route: "/terrain", wait: "table.data" },
];
const DEVICES = [
  { name: "d1440", opts: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 } },
  { name: "m390", opts: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true } },
];
const only = process.argv[2] ? process.argv[2].split(",") : null;
const browser = await chromium.launch({ args: GL });
const summary = [];
for (const dev of DEVICES) {
  for (const p of PAGES) {
    if (only && !only.includes(p.id)) continue;
    const ctx = await browser.newContext(dev.opts);
    await ctx.addInitScript(() => {
      window.__ls = [];
      new PerformanceObserver((l) => {
        for (const e of l.getEntries()) {
          window.__ls.push({ t: Math.round(e.startTime), v: e.value, recent: e.hadRecentInput, src: (e.sources || []).slice(0, 6).map((s) => ({ n: (s.node && (s.node.nodeName + (s.node.className && typeof s.node.className === "string" ? "." + s.node.className.split(" ")[0] : ""))) || "?", p: s.previousRect && [Math.round(s.previousRect.x), Math.round(s.previousRect.y), Math.round(s.previousRect.width), Math.round(s.previousRect.height)], c: s.currentRect && [Math.round(s.currentRect.x), Math.round(s.currentRect.y), Math.round(s.currentRect.width), Math.round(s.currentRect.height)] })) });
        }
      }).observe({ type: "layout-shift", buffered: true });
    });
    const page = await ctx.newPage();
    let released = 0;
    await page.route(/\.woff2(\?|$)/, async (route) => {
      await sleep(DELAY);
      if (!released) released = Date.now();
      await route.continue();
    });
    const t0 = Date.now();
    await page.goto(BASE + p.route, { waitUntil: "domcontentloaded", timeout: 180000 });
    await page.waitForSelector(p.wait, { timeout: 240000 });
    // Arial is not installed here; Liberation Sans is metric-identical to Arial, so stand it in for local("Arial").
    await page.addStyleTag({ content: `
      @font-face{font-family:"plexSans Fallback";src:local("Liberation Sans");ascent-override:101.35%;descent-override:27.19%;line-gap-override:0%;size-adjust:101.13%}
      @font-face{font-family:"plexMono Fallback";src:local("Liberation Sans");ascent-override:77.95%;descent-override:20.91%;line-gap-override:0%;size-adjust:131.49%}` });
    await sleep(4500);
    const fonts1 = await page.evaluate(() => [...document.fonts].map((f) => f.family + " " + f.weight + " " + f.status).join("; "));
    const before = await page.evaluate(geom);
    const lsBefore = await page.evaluate(() => window.__ls.length);
    await page.screenshot({ path: `${OUT}/shots/swap-${p.id}-${dev.name}-fallback2.png` });
    // wait for the held fonts to arrive and swap
    while (!released || Date.now() - released < 3500) await sleep(500);
    await page.evaluate(() => document.fonts.ready);
    await sleep(1500);
    const after = await page.evaluate(geom);
    await page.screenshot({ path: `${OUT}/shots/swap-${p.id}-${dev.name}-plex2.png` });
    const ls = await page.evaluate(() => window.__ls);
    const fontEnds = await page.evaluate(() => performance.getEntriesByType("resource").filter((e) => /\.woff2/.test(e.name)).map((e) => Math.round(e.responseEnd)));
    const fontStart = Math.min(...fontEnds) - 250;
    const swapEntries = ls.filter((s) => s.t >= fontStart && !s.recent);
    const swapCLS2 = swapEntries.reduce((a, s) => a + s.v, 0);
    const fonts2 = await page.evaluate(() => [...document.fonts].map((f) => f.family + " " + f.weight + " " + f.status).join("; "));
    const swapShifts = ls.slice(lsBefore);
    const swapCLS = swapShifts.filter((s) => !s.recent).reduce((a, s) => a + s.v, 0);
    const out = { fontEnds, swapEntries, swapCLS2, allEntries: ls, page: p.id, dev: dev.name, fonts1, fonts2, before, after, swapShifts, swapCLS, allShiftsTotal: ls.reduce((a, s) => a + s.v, 0), lsBeforeCount: lsBefore };
    fs.writeFileSync(`${OUT}/json/swap2-${p.id}-${dev.name}.json`, JSON.stringify(out));
    summary.push({ page: p.id, dev: dev.name, swapCLS: +swapCLS.toFixed(4), shifts: swapShifts.length, docH: [before.docH, after.docH], elems: before.items.length });
    console.log("ok", p.id, dev.name, "swapCLS2", swapCLS2.toFixed(4), "entries", swapEntries.length, "fontEnds", fontEnds.join(","), "swapCLS(old)", swapCLS.toFixed(4), "n", swapShifts.length, "docH", before.docH, "->", after.docH, "|", fonts1.slice(0, 120));
    await ctx.close();
    await sleep(1800);
  }
}
await browser.close();
