// S06: resilience: 200 % zoom, 320 px reflow (WCAG 1.4.10), text-only zoom, reduced motion, laptop fold.
import { launch, attachLogs, save, waitReady, BASE, SHOTS, sleep, r1 } from "./lib.mjs";

const browser = await launch();
const out = { zoom200: {}, reflow320: {}, textZoom: {}, reducedMotion: {}, fold: {} };
const PAGES = ["/", "/illumination", "/terrain", "/compare", "/data"];
const nm = (p) => (p === "/" ? "overview" : p.slice(1));

const overflowFn = () => {
  const vw = document.documentElement.clientWidth;
  const bad = [];
  for (const e of document.querySelectorAll("body *")) {
    const r = e.getBoundingClientRect();
    if (r.width > 0 && r.height > 0 && (r.right > vw + 1 || r.left < -1) && !e.closest(".table-scroll, nav, dialog, .sr-only, .sky-chart-wrap")) bad.push(`${e.tagName.toLowerCase()}.${String(e.className).split(" ")[0]}[${Math.round(r.left)}..${Math.round(r.right)}]`);
  }
  const clipped = [];
  for (const e of document.querySelectorAll("body *")) {
    const cs = getComputedStyle(e);
    if ((cs.overflowX === "hidden" || cs.overflowX === "clip") && e.scrollWidth > e.clientWidth + 2 && e.clientWidth > 0 && !e.closest(".lane, svg")) clipped.push(`${e.tagName.toLowerCase()}.${String(e.className).split(" ")[0]} sw=${e.scrollWidth} cw=${e.clientWidth}`);
    if ((cs.overflowY === "hidden" || cs.overflowY === "clip") && e.scrollHeight > e.clientHeight + 2 && e.clientHeight > 0 && !e.closest(".lane, svg, canvas, .sr-only") && !/^(CANVAS|svg)$/.test(e.tagName) && e.className?.toString().indexOf("sr-only") < 0) clipped.push(`Y:${e.tagName.toLowerCase()}.${String(e.className).split(" ")[0]} sh=${e.scrollHeight} ch=${e.clientHeight}`);
  }
  const tb = document.querySelector(".topbar")?.getBoundingClientRect();
  const navLinks = [...document.querySelectorAll("nav[aria-label=Pages] a")].map((a) => { const r = a.getBoundingClientRect(); return { t: a.textContent.trim().slice(0, 14), l: Math.round(r.left), r: Math.round(r.right), b: Math.round(r.bottom) }; });
  return { vw, docScrollW: document.documentElement.scrollWidth, hScroll: document.documentElement.scrollWidth > vw + 1, offenders: [...new Set(bad)].slice(0, 8), clipped: [...new Set(clipped)].slice(0, 8), topbarBottom: tb ? Math.round(tb.bottom) : null, topbarH: tb ? Math.round(tb.height) : null, navLinks, navScrollW: document.querySelector("nav[aria-label=Pages]")?.scrollWidth, navClientW: document.querySelector("nav[aria-label=Pages]")?.clientWidth };
};

async function pass(label, ctxOpts, paths, bucket, extraStyle, shotPaths = ["/", "/compare"]) {
  const ctx = await browser.newContext(ctxOpts);
  const page = await ctx.newPage();
  attachLogs(page);
  if (extraStyle) await ctx.addInitScript((css) => { const add = () => { const s = document.createElement("style"); s.textContent = css; document.documentElement.appendChild(s); }; if (document.documentElement) add(); else document.addEventListener("DOMContentLoaded", add); }, extraStyle);
  for (const p of paths) {
    await page.goto(BASE + p, { waitUntil: "domcontentloaded", timeout: 120000 });
    try { await waitReady(page, p, 120000); } catch {}
    await sleep(1800);
    const r = await page.evaluate(overflowFn);
    out[bucket][nm(p)] = r;
    if (shotPaths.includes(p)) await page.screenshot({ path: `${SHOTS}/${label}-${nm(p)}.png`, scale: "css" });
    console.log(label, nm(p), "hScroll", r.hScroll, `${r.docScrollW}/${r.vw}`, "offenders", r.offenders.length, "clipped", r.clipped.length, "topbar", r.topbarH);
    await sleep(1500);
  }
  await ctx.close();
}

// 200 % browser zoom of a 1440x900 window => 720x450 CSS px at DPR 2
await pass("zoom200", { viewport: { width: 720, height: 450 }, deviceScaleFactor: 2 }, PAGES, "zoom200");
// WCAG 1.4.10: 320 CSS px wide (= 400 % zoom of 1280), 256 px tall
await pass("reflow320", { viewport: { width: 320, height: 256 }, deviceScaleFactor: 2 }, PAGES, "reflow320");
// text-only zoom 200 % (root font-size doubles; px-based boxes do not)
await pass("textzoom200", { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 }, ["/", "/illumination", "/compare"], "textZoom", "html{font-size:200% !important}");

// reduced motion + idle rAF count + Play under reduce
{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
  await ctx.addInitScript(() => { window.__raf = 0; const o = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = (cb) => o((t) => { window.__raf++; cb(t); }); });
  const page = await ctx.newPage();
  await page.goto(BASE + "/", { waitUntil: "domcontentloaded", timeout: 120000 });
  await waitReady(page, "/"); await sleep(3000);
  const r = await page.evaluate(async () => {
    const q = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const anims = document.getAnimations().length;
    let trans = 0; const samples = [];
    for (const e of document.querySelectorAll("*")) { const cs = getComputedStyle(e); const d = parseFloat(cs.transitionDuration) || 0; const a = parseFloat(cs.animationDuration) || 0; if (d > 0 || a > 0) { trans++; if (samples.length < 5) samples.push(`${e.tagName.toLowerCase()}.${String(e.className).split(" ")[0]} t=${cs.transitionDuration} a=${cs.animationDuration}`); } }
    const sheets = [...document.styleSheets].map((s) => { try { return [...s.cssRules].filter((x) => x.cssText.includes("prefers-reduced-motion")).length; } catch { return 0; } }).reduce((a, b) => a + b, 0);
    const r0 = window.__raf; await new Promise((res) => setTimeout(res, 3000)); const idleRaf = window.__raf - r0;
    return { matches: q, runningAnimations: anims, elementsWithTransitionOrAnimation: trans, samples, reducedMotionRules: sheets, idleRafPer3s: idleRaf };
  });
  out.reducedMotion = r;
  // Play under reduced motion
  const before = await page.locator(".epoch").textContent();
  await page.locator(".btn.primary", { hasText: /^Play$/ }).click();
  await sleep(2000);
  const during = await page.locator(".epoch").textContent();
  await page.locator(".btn.primary", { hasText: /^Pause$/ }).click();
  out.reducedMotion.play = { before, during, animatesUnderReduce: before !== during };
  console.log("REDUCED", JSON.stringify(out.reducedMotion));
  await ctx.close();
}
await sleep(1500);
// the fold at two common laptop sizes
for (const [label, vp] of [["laptop1366x768", { width: 1366, height: 768 }], ["desktop1440x900", { width: 1440, height: 900 }]]) {
  const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  await page.goto(BASE + "/", { waitUntil: "domcontentloaded", timeout: 120000 });
  await waitReady(page, "/"); await sleep(2500);
  out.fold[label] = await page.evaluate(() => { const top = (s, m) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return Math.round(r.top); }; const row = (re) => { const e = [...document.querySelectorAll(".summary th")].find((t) => re.test(t.textContent)); return e ? Math.round(e.getBoundingClientRect().bottom) : null; }; return { vh: innerHeight, introBottom: Math.round(document.querySelector(".intro").getBoundingClientRect().bottom), globeTop: top(".globe"), globeBottom: Math.round(document.querySelector(".globe").getBoundingClientRect().bottom), summaryLongestDarkBottom: row(/Longest darkness/), timelineTop: top(".timeline"), playTop: top(".controls .btn.primary"), lane1Top: top(".lanes-grid .track"), atCursorTop: top(".at-cursor"), firstLaneVisible: top(".lanes-grid .track") < innerHeight - 40 }; });
  await page.screenshot({ path: `${SHOTS}/fold-${label}.png` });
  console.log("FOLD", label, JSON.stringify(out.fold[label]));
  await ctx.close();
  await sleep(1500);
}
save("s06-resilience", out);
await browser.close();
