// Browser-zoom / reflow emulation: viewport 720x450 DSF2 (= 200% zoom on a 1440x900 window) and 320x568 (= WCAG 1.4.10 reflow width).
// One page at a time, gentle pacing. Usage: node zoom.mjs <w> <h> <dsf> <pages,comma>
import { createRequire } from "node:module";
import fs from "node:fs";
const require = createRequire("/opt/node22/lib/node_modules/");
const { chromium } = require("playwright");
const OUT = "/tmp/claude-0/s/394161030896/scratchpad/lens/type";
const BASE = "https://lunarseye.onrender.com";
const GL = ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--no-sandbox", "--enable-webgl", "--use-gl=angle"];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const W = Number(process.argv[2] || 720), H = Number(process.argv[3] || 450), DSF = Number(process.argv[4] || 2);
const want = (process.argv[5] || "overview,compare").split(",");
const PAGES = {
  overview: { route: "/", wait: ".lanes-grid", extra: 6000 },
  illumination: { route: "/illumination", wait: ".sky-chart", extra: 3000 },
  terrain: { route: "/terrain", wait: "table.data", extra: 5000 },
  compare: { route: "/compare", wait: "table", extra: 3000 },
  data: { route: "/data", wait: ".card", extra: 2500 },
};
const probe = () => {
  const vw = document.documentElement.clientWidth;
  const sel = (el) => {
    const p = [];
    for (let e = el, i = 0; e && e.nodeType === 1 && i < 4; e = e.parentElement, i++) {
      p.unshift(e.tagName.toLowerCase() + (e.classList.length ? "." + [...e.classList].slice(0, 2).join(".") : ""));
    }
    return p.join(" > ");
  };
  const clipAncestor = (el) => {
    for (let e = el.parentElement; e && e !== document.body && e !== document.documentElement; e = e.parentElement) {
      const cs = getComputedStyle(e);
      if (/(auto|scroll|hidden|clip)/.test(cs.overflowX)) return e;
    }
    return null;
  };
  const over = [];
  for (const el of document.querySelectorAll("body *")) {
    const cs = getComputedStyle(el);
    if (cs.display === "none" || cs.visibility === "hidden") continue;
    if (el.closest(".sr-only")) continue;
    const r = el.getBoundingClientRect();
    if (r.width === 0 && r.height === 0) continue;
    if (clipAncestor(el)) continue;
    if (r.right > vw + 0.5 || r.left < -0.5) over.push({ sel: sel(el), left: +r.left.toFixed(1), right: +r.right.toFixed(1), w: +r.width.toFixed(1), txt: (el.textContent || "").trim().slice(0, 40) });
  }
  over.sort((a, b) => b.right - a.right);
  // scroll containers actually scrolling (horizontal)
  const scrollers = [];
  for (const el of document.querySelectorAll("body *")) {
    const cs = getComputedStyle(el);
    if (/(auto|scroll)/.test(cs.overflowX) && el.scrollWidth > el.clientWidth + 1 && el.clientWidth > 0) scrollers.push({ sel: sel(el), sw: el.scrollWidth, cw: el.clientWidth });
  }
  // text sizes
  const sizes = {};
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let n = 0, minSize = 999;
  while (walker.nextNode()) {
    const t = walker.currentNode; if (!t.textContent.trim()) continue;
    const el = t.parentElement; if (!el || el.closest(".sr-only")) continue;
    const cs = getComputedStyle(el); if (cs.display === "none") continue;
    const s = parseFloat(cs.fontSize); sizes[s] = (sizes[s] || 0) + t.textContent.trim().length; n++; if (s < minSize) minSize = s;
  }
  // sticky/fixed bars share of viewport height
  const fixed = [];
  for (const el of document.querySelectorAll("body *")) {
    const cs = getComputedStyle(el);
    if (cs.position === "fixed" || cs.position === "sticky") {
      const r = el.getBoundingClientRect();
      if (r.height > 0 && r.width > 0) fixed.push({ sel: sel(el), pos: cs.position, h: +r.height.toFixed(1), w: +r.width.toFixed(1), top: +r.top.toFixed(1) });
    }
  }
  return { vw, vh: innerHeight, docScrollW: document.documentElement.scrollWidth, docScrollH: document.documentElement.scrollHeight, over: over.slice(0, 12), overCount: over.length, scrollers: scrollers.slice(0, 12), sizes, minSize, nodes: n, fixed, dpr: devicePixelRatio, rootPx: getComputedStyle(document.documentElement).fontSize };
};
const browser = await chromium.launch({ args: GL });
for (const id of want) {
  const p = PAGES[id]; if (!p) continue;
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: DSF });
  const page = await ctx.newPage();
  try {
    await page.goto(BASE + p.route, { waitUntil: "domcontentloaded", timeout: 180000 });
    await page.waitForSelector(p.wait, { timeout: 240000 });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForLoadState("networkidle", { timeout: 60000 }).catch(() => {});
    await sleep(p.extra);
    const data = await page.evaluate(probe);
    await page.screenshot({ path: `${OUT}/shots/zoom-${W}-${id}.png` });
    fs.writeFileSync(`${OUT}/json/zoom-${W}-${id}.json`, JSON.stringify(data));
    console.log("ok", id, W + "x" + H, "docScrollW", data.docScrollW, "vw", data.vw, "overCount", data.overCount, "minSize", data.minSize, "scrollers", data.scrollers.length, "scrollH", data.docScrollH);
  } catch (e) { console.log("FAIL", id, String(e).slice(0, 200)); }
  await ctx.close();
  await sleep(1800);
}
await browser.close();
