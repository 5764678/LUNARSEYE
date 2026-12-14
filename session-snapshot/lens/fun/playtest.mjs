// FUN-lens playtest: one curious non-expert session across all five pages (desktop 1440x900, cold cache,
// software GL). Read-only: GETs and UI clicks only (no form submits). One page, one session, relative timestamps.
// Every action is logged with t (s since session start) + a measurement; the human think-aloud is playtest.md.
import { BASE, OUT, sleep, Session, launch } from "./lib.mjs";
import { execFileSync } from "node:child_process";
import fs from "node:fs";

fs.mkdirSync(`${OUT}/shots`, { recursive: true });
const py = (script, args) => JSON.parse(execFileSync("python3", ["-I", `${OUT}/${script}`, ...args.map(String)], { encoding: "utf8" }));
const diff = (a, b) => { try { return py("imgdiff.py", [a, b]); } catch (e) { return { diff_error: String(e).slice(0, 80) }; } };
const detect = (png, w, h) => py("detect_markers.py", [png, 0, 0, w, h]);

const { browser, ctx } = await launch({ dsf: 1 });
const page = await ctx.newPage();
await page.addInitScript(() => {
  window.__lt = [];
  try { new PerformanceObserver((l) => l.getEntries().forEach((e) => window.__lt.push([e.startTime, e.duration]))).observe({ type: "longtask", buffered: true }); } catch (e) {}
  window.__raf = { on: false, n: 0, t0: 0, last: 0, gaps: [] };
  window.__rafStart = () => { const r = window.__raf; r.on = true; r.n = 0; r.gaps = []; r.t0 = performance.now(); r.last = r.t0; const f = (t) => { if (!r.on) return; r.n++; r.gaps.push(t - r.last); r.last = t; requestAnimationFrame(f); }; requestAnimationFrame(f); };
  window.__rafStop = () => { const r = window.__raf; r.on = false; const g = r.gaps.slice().sort((a, b) => a - b); const dur = performance.now() - r.t0; return { rAF_callbacks: r.n, dur_ms: Math.round(dur), rAF_per_s: +(r.n / (dur / 1000)).toFixed(1), median_gap_ms: +((g[Math.floor(g.length / 2)] || 0)).toFixed(1), p95_gap_ms: +((g[Math.floor(g.length * 0.95)] || 0)).toFixed(1), max_gap_ms: +((g[g.length - 1] || 0)).toFixed(1) }; };
});

const S = new Session("playtest", page);
const note = (kind, text, extra) => S.add(kind, text, extra);
const epoch = () => page.evaluate(() => { const t = document.querySelector(".epoch")?.textContent ?? ""; return { text: t.trim(), ms: Date.parse(t.replace(" UTC", "").trim().replace(" ", "T") + ":00Z") }; });
const box = (sel) => page.evaluate((s) => { const r = document.querySelector(s)?.getBoundingClientRect(); return r ? { x: r.x, y: r.y, width: r.width, height: r.height } : null; }, sel);
const ltNow = () => page.evaluate(() => window.__lt.length);
const ltSince = (i) => page.evaluate((i0) => { const a = window.__lt.slice(i0); return { count: a.length, total_ms: Math.round(a.reduce((s, x) => s + x[1], 0)), max_ms: Math.round(Math.max(0, ...a.map((x) => x[1]))) }; }, i);
const rafWindow = async (ms) => { const i = await ltNow(); await page.evaluate(() => window.__rafStart()); await sleep(ms); const r = await page.evaluate(() => window.__rafStop()); return { ...r, longtasks: await ltSince(i) }; };
const cursorAt = (x, y) => page.evaluate(([px, py2]) => { const e = document.elementFromPoint(px, py2); return e ? { tag: e.tagName, cls: String(e.className?.baseVal ?? e.className).slice(0, 40), cursor: getComputedStyle(e).cursor, title: e.getAttribute("title") } : null; }, [x, y]);
const inventory = () => page.evaluate(() => {
  const vh = innerHeight; const vis = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.top < vh && r.bottom > 0; };
  const all = [...document.querySelectorAll("body *")];
  const cur = {}; for (const e of all) { if (!vis(e)) continue; const c = getComputedStyle(e).cursor; if (c !== "auto" && c !== "default" && c !== "text") cur[c] = (cur[c] || 0) + 1; }
  const q = (s) => [...document.querySelectorAll(s)];
  return {
    in_fold: { buttons: q("button").filter(vis).length, links: q("a[href]").filter(vis).length, sliders: q("[role=slider]").filter(vis).length, canvases: q("canvas").filter(vis).length, inputs: q("input,select,textarea").filter(vis).length, details: q("details").filter(vis).length },
    whole_page: { buttons: q("button").length, links: q("a[href]").length, sliders: q("[role=slider]").length, canvases: q("canvas").length, inputs: q("input,select,textarea").length, title_attrs: q("[title]").length },
    cursor_styles_in_fold: cur,
    elements_with_nonzero_transition: all.filter((e) => getComputedStyle(e).transitionDuration.split(",").some((d) => parseFloat(d) > 0)).length,
    running_css_animations: document.getAnimations().length,
  };
});
const cssFacts = () => page.evaluate(() => {
  const o = { sheets: 0, rules: 0, keyframes: 0, rules_with_transition: 0, rules_with_animation: 0, reduced_motion_media: 0, hover_rules: 0, scroll_behavior_smooth: 0 };
  const walk = (rules) => { for (const r of rules) { o.rules++; if (r.type === CSSRule.KEYFRAMES_RULE) o.keyframes++; if (r.media && /prefers-reduced-motion/.test(r.media.mediaText)) o.reduced_motion_media++; if (r.style) { if ((r.style.transition || r.style.transitionDuration) && !/^(none|0s|all 0s ease 0s)?$/.test(r.style.transition || "")) o.rules_with_transition++; if (r.style.animationName && r.style.animationName !== "none") o.rules_with_animation++; if (/smooth/.test(r.style.scrollBehavior || "")) o.scroll_behavior_smooth++; if (/:hover/.test(r.selectorText || "")) o.hover_rules++; } if (r.cssRules) walk(r.cssRules); } };
  for (const s of document.styleSheets) { try { o.sheets++; walk(s.cssRules); } catch (e) {} }
  return o;
});
const waitSide = (name, timeout = 60000) => page.waitForFunction((n) => { const h = document.querySelector(".side .summary-head h2"); return h && h.textContent.trim() === n && document.querySelector(".side table"); }, name, { timeout, polling: 100 });

// ───────────────────────────── PHASE A: Overview ─────────────────────────────
note("do", "Type https://lunarseye.onrender.com/ and press Enter in a fresh browser (cold cache). I know nothing about lunar south-pole sites.");
const nav0 = Date.now();
await page.goto(BASE + "/", { waitUntil: "commit", timeout: 90000 });
await page.waitForSelector(".side table", { timeout: 90000 }).catch(() => note("error", "summary table never appeared"));
note("measure", "Numbers (summary table) visible", { s_after_enter: +((Date.now() - nav0) / 1000).toFixed(2) });
await sleep(1500);
await S.step("First full look, nothing touched yet", async () => {}, { label: "A0-landed", wait: 0 });
note("measure", "CSS facts for the whole stylesheet set", { css: await cssFacts() });
note("measure", "Inventory of what is on the first screen", { inv: await inventory() });
note("measure", "Hint text for the globe: is it visible?", await page.evaluate(() => { const d = document.querySelector("details.hud-note"); return { details_open: d?.open ?? null, hint_text_exists: !!d?.textContent.includes("Drag to rotate"), hint_visible_when_closed: d ? (() => { const b = d.querySelector(".hud-note-body"); return b ? b.getBoundingClientRect().height > 0 : false; })() : null }; }));

// hover over the globe (no button)
const G = await box(".globe .viz-fill");
note("measure", "Globe box", { G });
const gclip = { x: G.x, y: G.y, width: G.width, height: G.height };
const gcx = G.x + G.width / 2, gcy = G.y + G.height / 2;
const h0 = await S.shot("A2-hover-before", { clip: gclip });
await page.mouse.move(gcx - 200, gcy - 60, { steps: 6 });
await page.mouse.move(gcx + 200, gcy + 80, { steps: 14 });
await sleep(500);
const curGlobe = await cursorAt(gcx + 200, gcy + 80);
const h1 = await S.shot("A2-hover-after", { clip: gclip });
note("measure", "Hover the globe: cursor style and pixel change", { cursor: curGlobe, ...diff(h0, h1) });

// find the markers
const m0 = detect(h1, Math.round(G.width), Math.round(G.height));
const abs = m0.map((m) => ({ ...m, x: +(m.x + G.x).toFixed(1), y: +(m.y + G.y).toFixed(1) }));
const sel0 = abs.find((m) => m.selected);
const others = abs.filter((m) => !m.selected);
const isolation = (m) => Math.min(...abs.filter((o) => o !== m).map((o) => Math.hypot(o.x - m.x, o.y - m.y)));
others.sort((a, b) => isolation(b) - isolation(a));
const target = others[0];
note("measure", "Markers detected in the globe picture", { n_detected: abs.length, selected: sel0, isolated_target: target && { ...target, nearest_neighbour_px: +isolation(target).toFixed(1) } });

if (target) {
  await page.mouse.move(target.x, target.y, { steps: 10 });
  await sleep(500);
  const curMarker = await cursorAt(target.x, target.y);
  const h2 = await S.shot("A3-hover-marker", { clip: gclip });
  note("measure", "Hover directly on a marker: cursor style and pixel change vs plain hover", { cursor: curMarker, ...diff(h1, h2) });
}

// click the marker -> select a site
const hudName = () => page.evaluate(() => document.querySelector(".hud b")?.textContent.trim() ?? "");
const nameBefore = await hudName();
const hBefore = await S.shot("A4-before-marker-click", { clip: gclip });
const tClick = Date.now();
if (target) await page.mouse.click(target.x, target.y);
await page.waitForFunction((p) => (document.querySelector(".hud b")?.textContent.trim() ?? "") !== p, nameBefore, { timeout: 20000, polling: 30 }).catch(() => note("error", "HUD name never changed after marker click"));
const tName = Date.now() - tClick;
const nameAfter = await hudName();
const loadingText = await page.evaluate(() => document.querySelector(".side")?.innerText.slice(0, 80));
await waitSide(nameAfter).catch(() => note("error", "summary for " + nameAfter + " not shown in time"));
const tAnswer = Date.now() - tClick;
await sleep(700);
const hAfter = await S.shot("A4-after-marker-click", { clip: gclip });
const m1 = detect(hAfter, Math.round(G.width), Math.round(G.height));
const centroid = (a) => ({ x: a.reduce((s, m) => s + m.x, 0) / a.length, y: a.reduce((s, m) => s + m.y, 0) / a.length });
const c0 = centroid(m0), c1 = centroid(m1);
note("measure", "Click a marker: feedback timings and camera behaviour", { site_before: nameBefore, site_after: nameAfter, ms_until_hud_name_changed: tName, side_column_during_wait: loadingText, ms_until_numbers_shown: tAnswer, cluster_shift_px: +Math.hypot(c1.x - c0.x, c1.y - c0.y).toFixed(1), n_markers_before: m0.length, n_markers_after: m1.length, ...diff(hBefore, hAfter) });

// drag the globe + inertia test
const d0 = await S.shot("A5-drag-before", { clip: gclip });
await page.mouse.move(gcx, gcy);
await page.mouse.down();
const ltI = await ltNow();
await page.evaluate(() => window.__rafStart());
for (let i = 1; i <= 16; i++) { await page.mouse.move(gcx + i * 14, gcy + i * 3); await sleep(16); }
await page.mouse.up();
const dragRaf = await page.evaluate(() => window.__rafStop());
await sleep(60);
const dA = await S.shot("A5-drag-after-release-A", { clip: gclip });
await sleep(900);
const dB = await S.shot("A5-drag-after-release-B", { clip: gclip });
note("measure", "Drag the globe 224 px then let go: did it rotate, and does it keep gliding (inertia)?", { rotated: diff(d0, dA), keeps_moving_after_release_A_to_B: diff(dA, dB), raf_during_drag: dragRaf, longtasks_during_drag: await ltSince(ltI) });

// wheel zoom
const z0 = await S.shot("A6-zoom-before", { clip: gclip });
await page.mouse.move(gcx, gcy);
for (let i = 0; i < 4; i++) { await page.mouse.wheel(0, -300); await sleep(120); }
await sleep(500);
const z1 = await S.shot("A6-zoom-after", { clip: gclip });
note("measure", "Scroll-wheel zoom in 4 notches", { ...diff(z0, z1) });
for (let i = 0; i < 4; i++) { await page.mouse.wheel(0, 300); await sleep(100); }
await sleep(400);

// time controls: Play at default rate, then 5 d/s
const tr = await box(".track");
const e0 = await epoch();
note("do", "Press Play (default rate 1 d/s)", { epoch_before: e0.text });
const tPlay = Date.now();
await page.click(".controls .btn.primary");
const playLt = await ltNow();
await page.evaluate(() => window.__rafStart());
await sleep(1000);
const p1 = await S.shot("A7-play-1s", { clip: { x: 288, y: 0, width: 1152, height: 900 } });
await sleep(1000);
const p2 = await S.shot("A7-play-2s", { clip: { x: 288, y: 0, width: 1152, height: 900 } });
await sleep(1000);
const rafPlay = await page.evaluate(() => window.__rafStop());
const e1 = await epoch();
const wall = (Date.now() - tPlay) / 1000;
const simDays = (e1.ms - e0.ms) / 86400000;
note("measure", "Play at 1 d/s", { epoch_after: e1.text, wall_s: +wall.toFixed(2), sim_days_per_wall_s: +(simDays / wall).toFixed(2), raf_during_play: rafPlay, longtasks_during_play: await ltSince(playLt), full_year_would_take_s_at_this_rate: +(365 / (simDays / wall)).toFixed(0) });
note("measure", "Does the globe change while playing? (pixel change in globe region between 1 s and 2 s frames)", diff(p1, p2));
// 5 d/s
await page.click('.segmented[aria-label="Playback rate"] button:has-text("5 d/s")');
const e2 = await epoch(); const tF = Date.now();
await sleep(3000);
const e3 = await epoch(); const wallF = (Date.now() - tF) / 1000;
const simF = (e3.ms - e2.ms) / 86400000;
note("measure", "Play at 5 d/s (fastest preset)", { epoch_before: e2.text, epoch_after: e3.text, wall_s: +wallF.toFixed(2), sim_days_per_wall_s: +(simF / wallF).toFixed(2), full_year_would_take_s: +(365 / (simF / wallF)).toFixed(0) });
await S.step("Watching Play at 5 d/s", async () => {}, { label: "A7-play-5ds", wait: 0 });
await page.click(".controls .btn.primary"); // pause
await sleep(300);

// hover the lanes without pressing, then scrub
const tr2 = await box(".track");
const hv0 = await S.shot("A8-lane-hover-before", { clip: { x: tr2.x, y: tr2.y, width: tr2.width, height: tr2.height } });
await page.mouse.move(tr2.x + tr2.width * 0.2, tr2.y + 60, { steps: 6 });
await page.mouse.move(tr2.x + tr2.width * 0.6, tr2.y + 60, { steps: 20 });
await sleep(300);
const hvCur = await cursorAt(tr2.x + tr2.width * 0.6, tr2.y + 60);
const hv1 = await S.shot("A8-lane-hover-after", { clip: { x: tr2.x, y: tr2.y, width: tr2.width, height: tr2.height } });
note("measure", "Hover across the lanes without pressing: cursor and pixel change", { cursor: hvCur, ...diff(hv0, hv1) });
const eS0 = await epoch();
await page.mouse.move(tr2.x + tr2.width * 0.2, tr2.y + 60);
await page.mouse.down();
const ltS = await ltNow();
await page.evaluate(() => window.__rafStart());
for (let i = 0; i <= 24; i++) { await page.mouse.move(tr2.x + tr2.width * (0.2 + 0.6 * (i / 24)), tr2.y + 60); await sleep(16); }
await page.mouse.up();
const scrubRaf = await page.evaluate(() => window.__rafStop());
const eS1 = await epoch();
await sleep(500);
await S.step("Scrubbed the timeline from 20% to 80% in ~0.4 s", async () => {}, { label: "A8-scrubbed", wait: 0 });
note("measure", "Scrub across the lanes", { epoch_before: eS0.text, epoch_after: eS1.text, raf_during_scrub: scrubRaf, longtasks_during_scrub: await ltSince(ltS) });
// keyboard
await page.keyboard.press("ArrowRight"); await page.keyboard.press("ArrowRight"); const eK1 = await epoch();
await page.keyboard.press("PageUp"); const eK2 = await epoch();
note("measure", "Keyboard on the focused timeline slider", { start: eS1.text, after_2x_ArrowRight: eK1.text, after_PageUp: eK2.text });

// evidence modal
await page.click(".side button.inspect >> nth=1");
await page.waitForSelector("dialog[open]", { timeout: 5000 }).catch(() => note("error", "dialog did not open"));
const dlg = await page.evaluate(() => { const d = document.querySelector("dialog[open]"); const r = d?.getBoundingClientRect(); return d ? { w: Math.round(r.width), h: Math.round(r.height), words: d.innerText.split(/\s+/).length, viewport: [innerWidth, innerHeight] } : null; });
await S.step("Clicked a number: a modal dialog opens over the page", async () => {}, { label: "A9-evidence-modal", wait: 300 });
note("measure", "Evidence dialog size and length", dlg);
await page.keyboard.press("Escape"); await sleep(300);

// window switch
const wClick = Date.now();
await page.click('.segmented[aria-label="Analysis window"] button:has-text("30 days")');
await page.waitForFunction(() => !document.querySelector(".lanes-placeholder") && document.querySelectorAll(".track svg").length > 0, null, { timeout: 60000, polling: 50 }).catch(() => note("error", "30-day lanes never reappeared"));
note("measure", "Switch window to 30 days: time until lanes redrawn", { ms: Date.now() - wClick });
await S.step("30-day window", async () => {}, { label: "A10-30days", wait: 400 });
await page.click('.segmented[aria-label="Analysis window"] button:has-text("Year 2027")'); await sleep(800);

// list click + hover colours
const listBtn = page.locator(".sites-list button.site").nth(1);
const listName = (await listBtn.locator(".site-name").innerText()).replace(/\s*demo\s*$/, "").trim();
const lh = await listBtn.evaluate((e) => { const before = getComputedStyle(e).backgroundColor; return before; });
await listBtn.hover(); await sleep(60);
const lh2 = await listBtn.evaluate((e) => ({ bg: getComputedStyle(e).backgroundColor, transition: getComputedStyle(e).transitionDuration }));
note("measure", "Hover a site row: instant colour change, no transition", { bg_before: lh, bg_after_60ms: lh2.bg, transition_duration: lh2.transition });
const mA = detect(await S.shot("A11-before-list-click", { clip: gclip }), Math.round(G.width), Math.round(G.height));
const tL = Date.now();
await listBtn.click();
await waitSide(listName).catch(() => note("error", "summary for " + listName + " not shown"));
const tLa = Date.now() - tL;
await sleep(700);
const mB = detect(await S.shot("A11-after-list-click", { clip: gclip }), Math.round(G.width), Math.round(G.height));
const ca = centroid(mA), cb = centroid(mB);
note("measure", "Click a site in the list: time until numbers + camera behaviour", { site: listName, ms_until_numbers_shown: tLa, cluster_shift_px: +Math.hypot(cb.x - ca.x, cb.y - ca.y).toFixed(1) });
S.save();

// ───────────────────────────── PHASE B: Illumination ─────────────────────────────
await page.click(".segmented[aria-label=\"Playback rate\"] button:has-text(\"5 d/s\")");
const bNav = Date.now();
await page.click('.topbar nav a:has-text("Illumination")');
await page.waitForSelector("svg.sky-chart", { timeout: 60000 }).catch(() => note("error", "sky chart never appeared"));
note("measure", "Click 'Illumination & Earth': time until sky chart drawn (client-side navigation)", { ms: Date.now() - bNav });
await sleep(800);
await S.step("Illumination page, first look", async () => {}, { label: "B0-illumination", wait: 0 });
note("measure", "Inventory (Illumination)", { inv: await inventory() });
const sk = await box("svg.sky-chart");
const sk0 = await S.shot("B1-hover-before", { clip: { x: sk.x, y: sk.y, width: sk.width, height: sk.height } });
await page.mouse.move(sk.x + 200, sk.y + 100, { steps: 6 }); await page.mouse.move(sk.x + 700, sk.y + 160, { steps: 20 }); await sleep(300);
const skCur = await cursorAt(sk.x + 700, sk.y + 160);
const sk1 = await S.shot("B1-hover-after", { clip: { x: sk.x, y: sk.y, width: sk.width, height: sk.height } });
const eB0 = await epoch();
await page.mouse.click(sk.x + 700, sk.y + 160); await sleep(300);
const eB1 = await epoch();
note("measure", "Hover and click on the sky chart: cursor, pixel change, does a click move time?", { cursor: skCur, ...diff(sk0, sk1), epoch_before_click: eB0.text, epoch_after_click: eB1.text });
// play: sample the Sun dot x position
await page.click(".controls .btn.primary");
const sunTrack = await page.evaluate(async (ms) => { const out = []; const t0 = performance.now(); return await new Promise((res) => { const id = setInterval(() => { const c = document.querySelector(".sky-now.sun"); out.push([Math.round(performance.now() - t0), c ? +(+c.getAttribute("cx")).toFixed(1) : null, document.querySelector(".epoch")?.textContent.slice(0, 16)]); if (performance.now() - t0 >= ms) { clearInterval(id); res(out); } }, 200); }); }, 7000);
const jumps = sunTrack.slice(1).map((s, i) => Math.abs((s[1] ?? 0) - (sunTrack[i][1] ?? 0)));
await S.step("Play on the sky chart (5 d/s): the dots move", async () => {}, { label: "B2-play", wait: 0 });
await page.click(".controls .btn.primary"); await sleep(200);
note("measure", "Sun dot position sampled every 200 ms while playing at 5 d/s", { samples: sunTrack, max_single_step_px: +Math.max(...jumps).toFixed(0), chart_width_px: Math.round(sk.width) });
S.save();

// ───────────────────────────── PHASE C: Terrain ─────────────────────────────
const cNav = Date.now(); const ltC = await ltNow();
await page.click('.topbar nav a:has-text("Terrain")');
await page.waitForSelector(".terrain-view canvas, .scene canvas, canvas", { timeout: 60000 }).catch(() => note("error", "terrain canvas missing"));
note("measure", "Click 'Terrain': time until the 3D canvas exists", { ms: Date.now() - cNav });
await sleep(6000);
note("measure", "Main-thread long tasks during Terrain load (first 6+ s)", await ltSince(ltC));
await S.step("Terrain page after load", async () => {}, { label: "C0-terrain", wait: 0 });
note("measure", "Inventory (Terrain)", { inv: await inventory() });
const T = await box("canvas");
const tclip = { x: T.x, y: T.y, width: T.width, height: T.height };
const tcx = T.x + T.width / 2, tcy = T.y + T.height / 2;
const o0 = await S.shot("C1-orbit-before", { clip: tclip });
await page.mouse.move(tcx, tcy); await page.mouse.down();
for (let i = 1; i <= 16; i++) { await page.mouse.move(tcx + i * 16, tcy + i * 2); await sleep(16); }
await page.mouse.up(); await sleep(60);
const oA = await S.shot("C1-orbit-after-release-A", { clip: tclip });
await sleep(900);
const oB = await S.shot("C1-orbit-after-release-B", { clip: tclip });
note("measure", "Terrain: drag to orbit then release: rotated? keeps gliding?", { rotated: diff(o0, oA), keeps_moving_after_release: diff(oA, oB) });
// relief toggle
const rl0 = await ltNow();
await page.evaluate(() => window.__rafStart());
await page.click('.scene-tools button:has-text("4×")');
await sleep(2500);
const reliefRaf = await page.evaluate(() => window.__rafStop());
note("measure", "Click 'relief 4x': main-thread stall (mesh rebuild) and frame gaps", { ...reliefRaf, longtasks: await ltSince(rl0) });
await S.step("Relief 4x applied", async () => {}, { label: "C2-relief4x", wait: 0 });
await page.click('.scene-tools button:has-text("1×")'); await sleep(1200);
// pins
const tp = detect(await S.shot("C3-find-pins", { clip: tclip }), Math.round(T.width), Math.round(T.height));
note("measure", "Pins detected in the terrain picture", { n: tp.length });
const tabs = tp.map((m) => ({ ...m, x: m.x + T.x, y: m.y + T.y })).filter((m) => !m.selected);
if (tabs.length) {
  const pin = tabs[0];
  await page.mouse.move(pin.x, pin.y, { steps: 8 }); await sleep(300);
  const pc = await cursorAt(pin.x, pin.y);
  const hudBefore = await page.evaluate(() => document.querySelector(".hud")?.innerText.slice(0, 60));
  const pb = await S.shot("C3-pin-before-click", { clip: tclip });
  await page.mouse.click(pin.x, pin.y); await sleep(1800);
  const pa = await S.shot("C3-pin-after-click", { clip: tclip });
  note("measure", "Terrain: hover then click a pin", { cursor_on_pin: pc, hud_before: hudBefore, hud_after: await page.evaluate(() => document.querySelector(".hud")?.innerText.slice(0, 60)), ...diff(pb, pa) });
}
// thresholds form: type a number (client-side only)
const slope = page.locator('input[inputmode="decimal"]').first();
if (await slope.count()) {
  await slope.scrollIntoViewIfNeeded();
  await slope.fill("5"); await slope.press("Enter"); await sleep(600);
  await S.step("Typed 5 into the slope limit: results flag instantly", async () => {}, { label: "C4-threshold", wait: 200 });
}
S.save();

// ───────────────────────────── PHASE D: Compare ─────────────────────────────
const dNav = Date.now();
await page.click('.topbar nav a:has-text("Compare")');
await page.waitForSelector(".recommendation", { timeout: 90000 }).catch(() => note("error", "recommendation never appeared"));
note("measure", "Click 'Compare': time until the recommendation card is on screen", { ms: Date.now() - dNav });
await sleep(800);
await S.step("Compare page first look", async () => {}, { label: "D0-compare", wait: 0 });
const rec = await page.evaluate(() => ({ name: document.querySelector(".rec-name")?.textContent, score: document.querySelector(".rec-score")?.textContent, conf: document.querySelector(".conf-chip")?.textContent, headline: document.querySelector(".rec-headline")?.textContent, top_px: Math.round(document.querySelector(".recommendation")?.getBoundingClientRect().top), pick_is_first_card_text: document.querySelector("main")?.innerText.slice(0, 120) }));
note("measure", "Compare: where is the answer to 'where would you land?'", rec);
note("measure", "Inventory (Compare)", { inv: await inventory() });
const hashRec = () => page.evaluate(() => document.querySelector(".recommendation")?.innerText.length + "|" + document.querySelector(".rec-name")?.textContent + "|" + document.querySelector(".rec-score")?.textContent);
const hr0 = await hashRec();
const qC = Date.now();
await page.locator(".question").first().locator('button:has-text("Critical")').click();
await page.waitForFunction((h) => { const r = document.querySelector(".recommendation"); return !r || (r.innerText.length + "|" + document.querySelector(".rec-name")?.textContent + "|" + document.querySelector(".rec-score")?.textContent) !== h; }, hr0, { timeout: 20000, polling: 30 }).catch(() => note("friction", "no visible change after changing a mission answer within 20 s (or same answer)"));
const hr1 = await hashRec();
note("measure", "Change one mission answer (first question -> Critical): time until the recommendation block changed", { ms: Date.now() - qC, changed: hr0 !== hr1, before: hr0, after: hr1 });
await sleep(800);
await S.step("After changing one answer", async () => {}, { label: "D1-after-answer", wait: 0 });
const rst = page.locator('button:has-text("Reset answers")'); if (await rst.count()) await rst.click(); await sleep(800);
S.save();

// ───────────────────────────── PHASE E: Data ─────────────────────────────
await page.click('.topbar nav a:has-text("Data")'); await sleep(1500);
await S.step("Data page", async () => {}, { label: "E0-data", wait: 0 });
note("measure", "Inventory (Data)", { inv: await inventory(), text_length_words: await page.evaluate(() => document.querySelector("main")?.innerText.split(/\s+/).length) });
S.save();
note("done", "playtest finished");
S.save();
await browser.close();
