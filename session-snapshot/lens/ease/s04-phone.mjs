// S04: phone (390x844, touch, DPR 2): T1, T2, T3, T4, T8 + target sizes on all pages + scroll-trap tests.
import { launch, newCtx, attachLogs, save, waitReady, viewportTextFn, interactiveSnapshotFn, BASE, SHOTS, sleep, r1 } from "./lib.mjs";
import fs from "node:fs";

const SITES = JSON.parse(fs.readFileSync("/tmp/claude-0/s/394161030896/scratchpad/data/sites.json", "utf8")).sites;
const browser = await launch();
const ctx = await newCtx(browser, "phone");
await ctx.addInitScript(() => { window.__perf = { cls: 0, lcp: null }; try { new PerformanceObserver((l) => l.getEntries().forEach((e) => { if (!e.hadRecentInput) window.__perf.cls += e.value; })).observe({ type: "layout-shift", buffered: true }); } catch {} try { new PerformanceObserver((l) => l.getEntries().forEach((e) => { window.__perf.lcp = Math.round(e.startTime); })).observe({ type: "largest-contentful-paint", buffered: true }); } catch {} });
const page = await ctx.newPage();
const log = attachLogs(page);
const cdp = await ctx.newCDPSession(page);
const out = { tasks: {}, sizes: {}, scroll: {}, overflow: {} };
const shot = (name) => page.screenshot({ path: `${SHOTS}/phone-${name}.png` });
const scrollY = () => page.evaluate(() => Math.round(window.scrollY));
const swipe = async (x, y, dy) => { await cdp.send("Input.synthesizeScrollGesture", { x, y, xDistance: 0, yDistance: -dy, gestureSourceType: "touch", speed: 900, preventFling: true }); await sleep(450); };
const rowTop = (re) => page.evaluate((src) => { const r = new RegExp(src, "i"); const el = [...document.querySelectorAll("th,dt,h2,h3,b")].find((e) => r.test(e.textContent)); if (!el) return null; const b = el.getBoundingClientRect(); return { docTop: Math.round(b.top + scrollY), vpTop: Math.round(b.top) }; }, re.source);

// ---- T1
let t0 = Date.now();
await page.goto(BASE + "/", { waitUntil: "domcontentloaded", timeout: 120000 });
await waitReady(page, "/");
const T1 = { readyMs: Date.now() - t0 };
await sleep(2500);
T1.vt = await page.evaluate(viewportTextFn); T1.vt.text = T1.vt.text.slice(0, 900);
T1.layout = await page.evaluate(() => { const r = (s) => { const e = document.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); return { top: Math.round(b.top + scrollY), h: Math.round(b.height), w: Math.round(b.width) }; }; return { topbar: r(".topbar"), sites: r(".sites"), intro: r(".intro"), introActions: r(".intro-actions"), globe: r(".globe"), summary: r(".summary"), timeline: r(".timeline"), lanes: r(".lanes-grid"), atCursor: r(".at-cursor"), doc: document.documentElement.scrollHeight, vh: innerHeight }; });
const inter0 = (await page.evaluate(interactiveSnapshotFn)).filter((i) => i.visible && i.inViewport && i.tag !== "canvas");
T1.interactiveInViewport = inter0.length;
T1.introAnswerVisible = await page.evaluate(() => { const p = document.querySelector(".intro p"); if (!p) return null; const b = p.getBoundingClientRect(); return { top: Math.round(b.top), bottom: Math.round(b.bottom), fullyInViewport: b.bottom <= innerHeight }; });
T1.canvasCss = await page.evaluate(() => { const c = document.querySelector("canvas"); const chain = []; for (let e = c; e && e !== document.body; e = e.parentElement) chain.push(`${e.tagName.toLowerCase()}.${String(e.className).split(" ")[0]}:${getComputedStyle(e).touchAction}`); return chain; });
await shot("T1-first-screen");
out.tasks.T1 = T1;
console.log("T1", JSON.stringify({ ready: T1.readyMs, words: T1.vt.words, inter: T1.interactiveInViewport, layout: T1.layout, intro: T1.introAnswerVisible }));

// ---- T2/T4 on phone: choose a site via the picker
const T2 = { taps: [] };
const tapT = async (loc, d) => { const a = Date.now(); await loc.tap(); T2.taps.push({ d, ms: Date.now() - a }); };
await tapT(page.locator(".site-toggle"), "open site picker");
await sleep(500);
T2.listOpen = await page.evaluate(() => { const l = document.querySelector(".sites-list"); const r = l.getBoundingClientRect(); return { h: Math.round(r.height), scrollH: l.scrollHeight, top: Math.round(r.top), rows: l.querySelectorAll(".site").length }; });
await shot("T2-picker-open");
const peak = page.locator(".site", { hasText: "Peak near Shackleton" }).first();
t0 = Date.now();
await peak.scrollIntoViewIfNeeded();
await tapT(peak, "tap Peak near Shackleton");
await page.waitForFunction(() => [...document.querySelectorAll(".summary h2")].some((h) => /^Peak near/.test(h.textContent)) && !!document.querySelector(".lanes-grid .track svg"), null, { timeout: 120000 });
T2.selectMs = Date.now() - t0;
await sleep(800);
T2.afterSelect = { scrollY: await scrollY(), summaryTop: (await page.evaluate(() => Math.round(document.querySelector(".summary").getBoundingClientRect().top))), vh: 844, toggleText: (await page.locator(".site-toggle").innerText()).replace(/\s+/g, " "), focus: await page.evaluate(() => document.activeElement?.className) };
T2.numbersVisibleWithoutScroll = T2.afterSelect.summaryTop < 700;
await shot("T2-after-select");
// scroll to the sunlight number
const sunRow = await rowTop(/Time with direct sunlight/);
T2.sunRow = sunRow;
const y0 = await scrollY();
await page.evaluate((y) => window.scrollTo(0, y - 140), sunRow.docTop);
await sleep(400);
T2.scrollToNumbersPx = (await scrollY()) - y0;
await shot("T2-numbers");
out.tasks.T2 = T2;
console.log("T2", JSON.stringify({ list: T2.listOpen, select: T2.selectMs, after: T2.afterSelect, sunRow, scroll: T2.scrollToNumbersPx }));

// ---- T3 on phone: longest darkness position + drawer
const T3 = {};
T3.darkRow = await rowTop(/Longest darkness/);
T3.scrollFromTopPx = T3.darkRow.docTop;
await page.evaluate((y) => window.scrollTo(0, y - 140), T3.darkRow.docTop);
await sleep(300);
await page.locator('.summary button.inspect[aria-label*="Longest darkness (terrain horizon)"]').tap();
await page.waitForSelector("dialog[open]");
await sleep(400);
T3.drawer = await page.evaluate(() => { const d = document.querySelector("dialog[open]"); const r = d.getBoundingClientRect(); const c = d.querySelector('button[aria-label="Close evidence"]').getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height), closeBtn: { w: Math.round(c.width), h: Math.round(c.height), top: Math.round(c.top), right: Math.round(innerWidth - c.right) }, textLen: d.innerText.length }; });
await shot("T3-drawer");
await page.keyboard.press("Escape").catch(() => {});
await page.locator('button[aria-label="Close evidence"]').tap().catch(() => {});
await sleep(300);
out.tasks.T3 = T3;
console.log("T3", JSON.stringify(T3));

// ---- T8 on phone: tap the track at Apr 15
const T8 = {};
const track = page.locator(".track");
await track.scrollIntoViewIfNeeded();
await sleep(300);
const box = await track.boundingBox();
T8.trackW = Math.round(box.width);
T8.hoursPerPx = r1((365 * 24) / box.width);
const startMs = Date.UTC(2027, 0, 1), target = Date.UTC(2027, 3, 15);
const frac = (target - startMs) / (365 * 86400000);
const px = box.x + frac * box.width;
await page.touchscreen.tap(px, box.y + 40);
await sleep(300);
T8.afterTap = await track.getAttribute("aria-valuetext");
T8.atText = (await page.locator(".at-cursor-head").innerText()).replace(/\s+/g, " ");
T8.atCursorVisibleWithTrack = await page.evaluate(() => { const a = document.querySelector(".at-cursor-head").getBoundingClientRect(); const t = document.querySelector(".track").getBoundingClientRect(); return { trackTop: Math.round(t.top), trackBottom: Math.round(t.bottom), atTop: Math.round(a.top), vh: innerHeight, sameScreen: a.bottom < innerHeight && t.top >= 0 }; });
T8.playVisible = await page.evaluate(() => { const b = [...document.querySelectorAll(".btn.primary")].find((x) => /Play|Pause/.test(x.textContent)); const r = b.getBoundingClientRect(); return { top: Math.round(r.top), inViewport: r.top >= 0 && r.bottom <= innerHeight }; });
// finger imprecision: +-22 px (a 44 px contact patch) around the target
T8.errorPerFinger = {};
for (const dx of [-22, 22]) { await page.touchscreen.tap(px + dx, box.y + 40); await sleep(200); T8.errorPerFinger[dx] = await track.getAttribute("aria-valuetext"); }
T8.daysPer22px = r1((22 * T8.hoursPerPx) / 24);
await shot("T8-cursor");
// does a vertical swipe that starts on the lanes move the cursor?
const before = await track.getAttribute("aria-valuetext");
const tb = await track.boundingBox();
await swipe(tb.x + tb.width * 0.8, tb.y + 60, 120);
T8.afterVerticalSwipeOnLanes = { before, after: await track.getAttribute("aria-valuetext"), scrollYDelta: null };
out.tasks.T8 = T8;
console.log("T8", JSON.stringify(T8));

// ---- scroll-trap tests on Overview (fresh load)
await sleep(1500);
await page.goto(BASE + "/", { waitUntil: "domcontentloaded" });
await waitReady(page, "/"); await sleep(2000);
const S = {};
const globeBox = await page.locator(".globe").boundingBox();
S.globe = { top: Math.round(globeBox.y), h: Math.round(globeBox.height), vh: 844 };
S.globeShareOfFirstViewport = r1((Math.min(844, globeBox.y + globeBox.height) - globeBox.y) / 844 * 100);
await swipe(195, 700, 300); S.swipeOnGlobe = { start: "y=700 (globe)", scrollY: await scrollY() };
await page.evaluate(() => window.scrollTo(0, 0)); await sleep(300);
await swipe(195, 330, 300); S.swipeOnIntro = { start: "y=330 (intro)", scrollY: await scrollY() };
await page.evaluate(() => window.scrollTo(0, 0)); await sleep(300);
// globe fully in view: scroll so globe is centred, then swipe starting in its middle
await page.evaluate(() => { const g = document.querySelector(".globe").getBoundingClientRect(); window.scrollTo(0, g.top + scrollY - 200); }); await sleep(400);
const y1 = await scrollY(); await swipe(195, 420, 200); S.swipeOnGlobeMid = { startScrollY: y1, scrollY: await scrollY() };
// the one-finger swipe on the globe: does it rotate it? (compare canvas pixels)
S.canvasStyle = await page.evaluate(() => { const c = document.querySelector("canvas"); const chain = []; for (let e = c; e && e !== document.body; e = e.parentElement) chain.push(`${e.tagName.toLowerCase()}.${String(e.className).split(" ")[0]}:${getComputedStyle(e).touchAction}`); return chain; });
out.scroll = S;
console.log("SCROLL", JSON.stringify(S));

// ---- target sizes + overflow + nav fit on all pages (phone)
for (const path of ["/", "/illumination", "/terrain", "/compare", "/data"]) {
  await sleep(1600);
  await page.goto(BASE + path, { waitUntil: "domcontentloaded", timeout: 120000 });
  try { await waitReady(page, path, 120000); } catch {}
  await sleep(1500);
  const name = path === "/" ? "overview" : path.slice(1);
  const inter = (await page.evaluate(interactiveSnapshotFn)).filter((i) => i.visible && i.tag !== "canvas");
  const small = (lim) => inter.filter((i) => Math.min(i.w, i.h) < lim);
  const group = (arr) => { const g = {}; for (const i of arr) { const k = `${i.tag}.${i.cls.split(" ")[0] || "-"}`; g[k] = g[k] || { n: 0, w: i.w, h: i.h, eg: i.name.slice(0, 28) }; g[k].n++; } return g; };
  const ov = await page.evaluate(() => { const vw = innerWidth; const bad = []; for (const e of document.querySelectorAll("body *")) { const r = e.getBoundingClientRect(); if (r.width > 0 && r.right > vw + 1 && !e.closest(".table-scroll, nav, dialog, .sky-chart-wrap, .sr-only")) bad.push(`${e.tagName.toLowerCase()}.${String(e.className).split(" ")[0]}:${Math.round(r.right)}`); } const nav = document.querySelector("nav[aria-label=Pages]"); return { docScrollW: document.documentElement.scrollWidth, vw, hScroll: document.documentElement.scrollWidth > vw + 1, offenders: [...new Set(bad)].slice(0, 6), nav: { sw: nav.scrollWidth, cw: nav.clientWidth, links: [...nav.querySelectorAll("a")].map((a) => ({ t: a.textContent.trim(), left: Math.round(a.getBoundingClientRect().left), right: Math.round(a.getBoundingClientRect().right), h: Math.round(a.getBoundingClientRect().height) })) }, cmpFirstCol: (() => { const th = document.querySelector("table.compare th"); return th ? Math.round(th.getBoundingClientRect().width) : null; })(), docH: document.documentElement.scrollHeight }; });
  out.sizes[name] = { total: inter.length, lt24: small(24).length, lt32: small(32).length, lt44: small(44).length, groups44: group(small(44)), groups32: group(small(32)), titleOnly: await page.evaluate(() => document.querySelectorAll("[title]").length) };
  out.overflow[name] = ov;
  console.log(name, JSON.stringify({ total: out.sizes[name].total, lt24: out.sizes[name].lt24, lt32: out.sizes[name].lt32, lt44: out.sizes[name].lt44, hScroll: ov.hScroll, nav: ov.nav.sw + "/" + ov.nav.cw, docH: ov.docH }));
  if (name === "compare") await shot("compare-fold");
}
out.logs = log;
save("s04-phone", out);
await browser.close();
