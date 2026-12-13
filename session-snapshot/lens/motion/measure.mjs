#!/usr/bin/env node
// LUNARSEYE motion measurement protocol  (re-runnable, plain node, no build step)
//
//   node measure.mjs <url> [options]
//
//   <url>              site root, e.g. https://lunarseye.onrender.com  or  http://localhost:3000
//   --only a,b,c       run only these scenarios (default: all). Names:
//                      idle  load  drag  wheel  scrub  play  hover  panels  site  relief  routes  reduced  offscreen  dpr
//   --repeat N         repeats for the repeatable scenarios (default 3; median + min..max are reported)
//   --throttle N       also repeat play/drag/scrub with CPU throttling Nx (Emulation.setCPUThrottlingRate, default 4; 0 = off)
//   --idle S           idle window length in seconds (default 10)
//   --win S            interaction window length in seconds (default 5)
//   --pages p1,p2      pages for the idle scenario (default /,/illumination,/terrain,/compare,/data)
//   --viewport WxH     default 1440x900
//   --mobile           phone profile (isMobile, hasTouch); use with --viewport 390x844 --dpr 3
//   --dpr N            deviceScaleFactor (default 1; R3F caps its own DPR to the [1,2] range the app declares)
//   --gl soft|default  soft = SwiftShader flags (default; works headless on any box), default = Chromium's own choice
//   --nodraw           GPU-free mode: WebGL draw calls are counted but NOT executed, so the numbers isolate the app's JS / React /
//                      DOM / layout cost from software-GL cost (use it next to a normal run; the canvas will be blank)
//   --trace            add one traced pass per scenario (Paint / Layout / DrawFrame counts from Chrome tracing)
//   --json FILE        write every raw window to FILE
//   --out DIR          directory for evidence (default: next to this script)
//
// WHAT IT MEASURES (per window): rAF callbacks the APP makes, frame cadence (own rAF sampler, interactions only: an
// idle window must not run a sampler or it would force frames), JS ms per frame (time inside rAF callbacks), long tasks
// and long-animation-frames, CDP Performance.getMetrics deltas (LayoutCount, RecalcStyleCount, ScriptDuration,
// TaskDuration = main-thread busy), CPU seconds per second of the renderer / GPU / browser processes
// (SystemInfo.getProcessInfo; with software GL the GPU process is the proxy for GPU work), WebGL calls (draw calls,
// triangles, render passes, textures, programs) through prototype patches, DOM mutations, layout shift, pointer->commit
// latency, camera distance/orientation recovered from the sphere's modelView matrix (for damping curves).
//
// CAVEAT (print this next to any number you publish): software GL on a shared VM. Absolute fps / frame times are NOT what
// users see. Compare scenarios with each other, and use per-frame structural numbers (draws, tris, layouts, JS ms).

import { createRequire } from "node:module";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));

// ---------------------------------------------------------------------------------------------- options
const argv = process.argv.slice(2);
const flag = (n, d) => { const i = argv.indexOf("--" + n); if (i < 0) return d; const v = argv[i + 1]; return v === undefined || v.startsWith("--") ? true : v; };
const BASE = (argv[0] && !argv[0].startsWith("--") ? argv[0] : "https://lunarseye.onrender.com").replace(/\/$/, "");
const OPT = {
  only: flag("only", "") ? String(flag("only", "")).split(",").filter(Boolean) : [],
  repeat: +flag("repeat", 3), throttle: +flag("throttle", 4), idle: +flag("idle", 10), win: +flag("win", 5),
  pages: String(flag("pages", "/,/illumination,/terrain,/compare,/data")).split(","),
  viewport: String(flag("viewport", "1440x900")).split("x").map(Number),
  mobile: !!flag("mobile", false), dpr: +flag("dpr", 1), gl: String(flag("gl", "soft")),
  trace: !!flag("trace", false), nodraw: !!flag("nodraw", false), json: flag("json", ""), out: String(flag("out", HERE)),
};
const want = (name) => OPT.only.length === 0 || OPT.only.includes(name);
fs.mkdirSync(OPT.out, { recursive: true });

function loadPlaywright() {
  const bases = [process.cwd() + "/", HERE + "/", "/opt/node22/lib/node_modules/", "/usr/lib/node_modules/", "/usr/local/lib/node_modules/"];
  for (const b of bases) { try { return createRequire(b)("playwright"); } catch { /* next */ } }
  throw new Error("playwright not found; install it or run from a folder that can resolve it");
}
const { chromium } = loadPlaywright();

// selectors that tie the protocol to LUNARSEYE's DOM; edit here when pointing it at something else
const SEL = {
  canvas: "canvas", track: "[role=slider]", play: ".controls .btn.primary", site: ".sites-list .site, aside .site",
  nav: ".topbar nav a", main: ".main", inspect: "button.inspect", drawer: "dialog.drawer", hud: ".hud-note summary",
  relief: ".scene-tools button", lane: ".lane svg",
};

// ---------------------------------------------------------------------------------------------- in-page instrumentation
const INIT = `(() => {
  if (window.__m) return;
  const rawRaf = window.requestAnimationFrame.bind(window);
  const M = (window.__m = {});
  const reset = () => {
    M.t0 = performance.now(); M.frames = []; M.samples = []; M.cam = []; M.ptr = []; M.mut = 0; M.mutT = []; M.long = []; M.loaf = []; M.ls = []; M.ev = [];
    M.gl = { draws: 0, tris: 0, points: 0, lines: 0, clears: 0, fbPasses: 0, perFrame: new Map(), big: {}, bufBytes: 0, texUp: 0 };
    M.lat = { commit: [], draw: [] }; M.pendingPtr = null; M.pendingDraw = null;
  };
  M.curTs = -1; M.camOn = false; M.gls = []; M.tex = []; M.progs = 0; M.fbos = 0; M.rbs = []; M.bootDraw = null; M.bootT = performance.now();
  reset();
  // --- app rAF wrapper: counts the APP's frames and the time its callbacks take. Does not add frames.
  window.requestAnimationFrame = (cb) => rawRaf((ts) => {
    M.curTs = ts; const s = performance.now();
    try { cb(ts); } finally { const d = performance.now() - s; if (M.frames.length < 30000) M.frames.push([ts, d, s]); M.curTs = -1; }
  });
  // --- optional sampler (own rAF loop). Never on during idle windows.
  let samplerOn = false;
  const loop = (ts) => { if (!samplerOn) return; if (M.samples.length < 30000) M.samples.push(ts); rawRaf(loop); };
  M.setSampler = (on) => { if (on && !samplerOn) { samplerOn = true; rawRaf(loop); } else if (!on) samplerOn = false; };
  // --- WebGL patches
  const triOf = (mode, n) => (mode === 4 ? n / 3 : mode === 5 || mode === 6 ? Math.max(0, n - 2) : 0);
  const draw = (mode, n, inst) => {
    const G = M.gl; G.draws++;
    const t = triOf(mode, n) * (inst || 1); G.tris += t; if (mode === 0) G.points += n; else if (mode >= 1 && mode <= 3) G.lines += n;
    let pf = G.perFrame.get(M.curTs); if (!pf) { pf = { d: 0, t: 0, c: 0, f: 0 }; if (G.perFrame.size < 4000) G.perFrame.set(M.curTs, pf); }
    pf.d++; pf.t += t; if (n > 20000) G.big[n] = (G.big[n] || 0) + 1;
    if (M.bootDraw === null) M.bootDraw = performance.now();
    if (M.pendingDraw !== null) { M.lat.draw.push(performance.now() - M.pendingDraw); M.pendingDraw = null; }
  };
  const NODRAW = !!window.__NODRAW;
  const patch = (C) => {
    if (!C) return; const P = C.prototype;
    const wrap = (name, fn, skip) => { const o = P[name]; if (!o) return; P[name] = function (...a) { try { fn(a); } catch (e) {} if (skip && NODRAW) return; return o.apply(this, a); }; };
    wrap("drawElements", (a) => draw(a[0], a[1], 1), true);
    wrap("drawArrays", (a) => draw(a[0], a[2], 1), true);
    wrap("drawElementsInstanced", (a) => draw(a[0], a[1], a[4]), true);
    wrap("drawArraysInstanced", (a) => draw(a[0], a[2], a[3]), true);
    wrap("drawRangeElements", (a) => draw(a[0], a[3], 1), true);
    wrap("clear", () => { const pf = M.gl.perFrame.get(M.curTs); M.gl.clears++; if (pf) pf.c++; });
    wrap("bindFramebuffer", (a) => { if (a[1]) { M.gl.fbPasses++; const pf = M.gl.perFrame.get(M.curTs); if (pf) pf.f++; } });
    wrap("createProgram", () => { M.progs++; });
    wrap("createFramebuffer", () => { M.fbos++; });
    wrap("bufferData", (a) => { const d = a[1]; M.gl.bufBytes += typeof d === "number" ? d : d && d.byteLength ? d.byteLength : 0; });
    wrap("texImage2D", (a) => { M.gl.texUp++; let w, h; if (a.length >= 9) { w = a[3]; h = a[4]; } else { const s = a[5]; w = s && (s.width || s.videoWidth); h = s && (s.height || s.videoHeight); } if (a[1] === 0 && M.tex.length < 200) M.tex.push({ w, h, fmt: a[2], t: Math.round(performance.now()) }); });
    wrap("texStorage2D", (a) => { if (M.tex.length < 200) M.tex.push({ w: a[3], h: a[4], fmt: a[2], levels: a[1], storage: true, t: Math.round(performance.now()) }); });
    wrap("renderbufferStorageMultisample", (a) => { M.rbs.push({ samples: a[1], w: a[3], h: a[4] }); });
    wrap("renderbufferStorage", (a) => { M.rbs.push({ samples: 0, w: a[2], h: a[3] }); });
    const u = P.uniformMatrix4fv;
    P.uniformMatrix4fv = function (loc, tr, v, ...r) {
      if (M.camOn && v && v.length === 16) { const z = v[14]; if (Math.abs(v[12]) < 1e-3 && Math.abs(v[13]) < 1e-3 && z < -1.05 && z > -8 && M.cam.length < 20000) M.cam.push([performance.now(), v[2], v[6], v[10], -z]); }
      return u.call(this, loc, tr, v, ...r);
    };
  };
  patch(window.WebGLRenderingContext); patch(window.WebGL2RenderingContext);
  const gc = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (type, ...r) {
    const ctx = gc.call(this, type, ...r);
    if (ctx && /webgl/.test(type) && !this.__seen) { this.__seen = true; try { const dbg = ctx.getExtension("WEBGL_debug_renderer_info"); M.gls.push({ type, attrs: ctx.getContextAttributes(), maxTex: ctx.getParameter(ctx.MAX_TEXTURE_SIZE), renderer: dbg ? ctx.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : null, canvas: this }); } catch (e) {} }
    return ctx;
  };
  // --- observers
  const obs = [];
  const watch = (type, fn, extra) => { try { const o = new PerformanceObserver((l) => l.getEntries().forEach(fn)); o.observe(Object.assign({ type }, extra || {})); obs.push([o, fn]); } catch (e) {} };
  watch("longtask", (e) => M.long.push([e.startTime, e.duration]));
  watch("long-animation-frame", (e) => M.loaf.push({ t: e.startTime, d: e.duration, b: e.blockingDuration, rs: e.renderStart, sl: e.styleAndLayoutStart, sc: (e.scripts || []).reduce((a, s) => a + s.duration, 0), inv: (e.scripts || []).map((s) => s.invoker || s.sourceFunctionName || "").slice(0, 2).join("|") }));
  watch("layout-shift", (e) => M.ls.push([e.startTime, e.value, e.hadRecentInput]));
  watch("event", (e) => M.ev.push([e.name, e.startTime, e.duration, e.processingStart - e.startTime, e.processingEnd - e.processingStart]), { durationThreshold: 16 });
  // --- pointer -> DOM commit latency and pointer -> first draw latency
  window.addEventListener("pointermove", (e) => { if (M.ptr.length < 5000) M.ptr.push([e.timeStamp, performance.now()]); if (M.pendingPtr === null) M.pendingPtr = e.timeStamp; if (M.pendingDraw === null) M.pendingDraw = e.timeStamp; }, { capture: true, passive: true });
  const mo = new MutationObserver((list) => { M.mut += list.length; if (M.pendingPtr !== null) { M.lat.commit.push(performance.now() - M.pendingPtr); M.pendingPtr = null; } });
  const startMo = () => mo.observe(document.documentElement, { subtree: true, childList: true, attributes: true, characterData: true });
  if (document.documentElement) startMo(); else document.addEventListener("DOMContentLoaded", startMo);
  M.reset = (o) => { obs.forEach(([x]) => x.takeRecords()); reset(); M.camOn = !!(o && o.cam); M.setSampler(!!(o && o.sampler)); };
  M.dump = () => {
    obs.forEach(([x, fn]) => x.takeRecords().forEach(fn)); M.setSampler(false);
    const pf = [...M.gl.perFrame.entries()].filter(([k]) => k >= 0).map(([k, v]) => [k, v.d, v.t, v.c, v.f]);
    return { dur: performance.now() - M.t0, frames: M.frames, samples: M.samples, cam: M.cam, ptr: M.ptr, mut: M.mut, long: M.long, loaf: M.loaf, ls: M.ls, ev: M.ev,
      gl: { draws: M.gl.draws, tris: M.gl.tris, points: M.gl.points, lines: M.gl.lines, clears: M.gl.clears, fbPasses: M.gl.fbPasses, bufBytes: M.gl.bufBytes, texUp: M.gl.texUp, big: M.gl.big, perFrame: pf },
      lat: M.lat };
  };
  M.scene = () => ({
    gls: M.gls.map((g) => ({ type: g.type, attrs: g.attrs, maxTex: g.maxTex, renderer: g.renderer, cssW: g.canvas.clientWidth, cssH: g.canvas.clientHeight, w: g.canvas.width, h: g.canvas.height, ratioX: g.canvas.width / Math.max(1, g.canvas.clientWidth) })),
    textures: M.tex.slice(), programs: M.progs, framebuffers: M.fbos, renderbuffers: M.rbs.slice(), devicePixelRatio, bootDrawMs: M.bootDraw === null ? null : Math.round(M.bootDraw),
    reducedMotion: matchMedia("(prefers-reduced-motion: reduce)").matches, visibility: document.visibilityState,
  });
})();`;

// ---------------------------------------------------------------------------------------------- stats helpers
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sorted = (a) => [...a].sort((x, y) => x - y);
const q = (a, p) => { if (!a.length) return null; const s = sorted(a); const i = (s.length - 1) * p; const lo = Math.floor(i), hi = Math.ceil(i); return s[lo] + (s[hi] - s[lo]) * (i - lo); };
const med = (a) => q(a.filter((x) => x !== null && x !== undefined && !Number.isNaN(x)), 0.5);
const sum = (a) => a.reduce((x, y) => x + y, 0);
const fx = (v, d = 1) => (v === null || v === undefined || Number.isNaN(v) ? "-" : Number(v).toFixed(d));

function summarise(win, m0, m1, p0, p1, wallS) {
  const D = (k) => (m1[k] ?? 0) - (m0[k] ?? 0);
  // app frames = distinct rAF timestamps; JS ms per frame = sum of callback durations sharing a timestamp
  const byTs = new Map();
  for (const [ts, d] of win.frames) byTs.set(ts, (byTs.get(ts) || 0) + d);
  const appFrames = byTs.size;
  const jsPer = [...byTs.values()];
  const samples = win.samples, deltas = [];
  for (let i = 1; i < samples.length; i++) deltas.push(samples[i] - samples[i - 1]);
  const perFrame = win.gl.perFrame;
  const drawFrames = perFrame.filter((r) => r[1] > 0).length;
  const cpu = (a, b, t) => (b.filter((x) => x.type === t).reduce((s, x) => s + x.cpuTime, 0) - a.filter((x) => x.type === t).reduce((s, x) => s + x.cpuTime, 0)) / wallS;
  const cls = sum(win.ls.filter((l) => !l[2]).map((l) => l[1]));
  return {
    wallS: +wallS.toFixed(2),
    appFrames, appFps: +(appFrames / wallS).toFixed(2),
    sampler: deltas.length ? { n: deltas.length, p50: q(deltas, 0.5), p95: q(deltas, 0.95), p99: q(deltas, 0.99), max: Math.max(...deltas), over16: deltas.filter((d) => d > 16.7).length, over33: deltas.filter((d) => d > 33.4).length, over50: deltas.filter((d) => d > 50).length } : null,
    jsMsPerFrame: jsPer.length ? { p50: q(jsPer, 0.5), p95: q(jsPer, 0.95), max: Math.max(...jsPer), total: sum(jsPer) } : null,
    longTasks: win.long.length, longTaskMs: +sum(win.long.map((l) => l[1])).toFixed(0), longTaskMax: win.long.length ? Math.max(...win.long.map((l) => l[1])) : 0,
    loaf: win.loaf.length, loafMax: win.loaf.length ? Math.max(...win.loaf.map((l) => l.d)) : 0, loafBlocking: +sum(win.loaf.map((l) => l.b)).toFixed(0),
    layoutCount: D("LayoutCount"), recalcCount: D("RecalcStyleCount"), layoutMs: +(D("LayoutDuration") * 1000).toFixed(1), recalcMs: +(D("RecalcStyleDuration") * 1000).toFixed(1),
    scriptMs: +(D("ScriptDuration") * 1000).toFixed(1), taskMs: +(D("TaskDuration") * 1000).toFixed(1),
    mainBusyPct: +((D("TaskDuration") / wallS) * 100).toFixed(1), mainCpuPct: +((D("ThreadTime") / wallS) * 100).toFixed(1), scriptPct: +((D("ScriptDuration") / wallS) * 100).toFixed(1),
    heapDeltaMB: +(D("JSHeapUsedSize") / 1e6).toFixed(2), nodes: m1.Nodes,
    cpuRenderer: +cpu(p0, p1, "renderer").toFixed(3), cpuGpu: +cpu(p0, p1, "GPU").toFixed(3), cpuBrowser: +cpu(p0, p1, "browser").toFixed(3),
    glDraws: win.gl.draws, glDrawsPerS: +(win.gl.draws / wallS).toFixed(1), glFramesWithDraw: drawFrames,
    drawsPerFrame: drawFrames ? +(win.gl.draws / drawFrames).toFixed(1) : 0, trisPerFrame: drawFrames ? Math.round(win.gl.tris / drawFrames) : 0,
    fbPassesPerFrame: drawFrames ? +(win.gl.fbPasses / drawFrames).toFixed(2) : 0, clearsPerFrame: drawFrames ? +(win.gl.clears / drawFrames).toFixed(2) : 0,
    bigDraws: win.gl.big, mutations: win.mut, mutPerFrame: appFrames ? +(win.mut / appFrames).toFixed(2) : null,
    cls: +cls.toFixed(4), clsAll: +sum(win.ls.map((l) => l[1])).toFixed(4),
    latCommit: win.lat.commit.length ? { n: win.lat.commit.length, p50: q(win.lat.commit, 0.5), p95: q(win.lat.commit, 0.95), max: Math.max(...win.lat.commit) } : null,
    latDraw: win.lat.draw.length ? { n: win.lat.draw.length, p50: q(win.lat.draw, 0.5), p95: q(win.lat.draw, 0.95), max: Math.max(...win.lat.draw) } : null,
    events: win.ev.length ? { n: win.ev.length, maxDur: Math.max(...win.ev.map((e) => e[2])), maxInputDelay: Math.max(...win.ev.map((e) => e[3])) } : null,
    layoutPerFrame: appFrames ? +(D("LayoutCount") / appFrames).toFixed(2) : null, recalcPerFrame: appFrames ? +(D("RecalcStyleCount") / appFrames).toFixed(2) : null,
    load: +os.loadavg()[0].toFixed(2),
  };
}

// ---------------------------------------------------------------------------------------------- harness
const GL_ARGS = ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--no-sandbox", "--enable-webgl", "--use-gl=angle"];
const RESULTS = [];
let browser;

async function openPage(extra = {}) {
  const ctx = await browser.newContext({
    viewport: { width: OPT.viewport[0], height: OPT.viewport[1] }, deviceScaleFactor: extra.dpr ?? OPT.dpr,
    isMobile: OPT.mobile, hasTouch: OPT.mobile, reducedMotion: extra.reduced ? "reduce" : "no-preference",
  });
  const page = await ctx.newPage();
  await page.addInitScript((nd) => { window.__NODRAW = nd; }, OPT.nodraw);
  await page.addInitScript(INIT);
  const cdp = await ctx.newCDPSession(page);
  await cdp.send("Performance.enable");
  const bs = await browser.newBrowserCDPSession();
  const metrics = async () => Object.fromEntries((await cdp.send("Performance.getMetrics")).metrics.map((m) => [m.name, m.value]));
  const procs = async () => (await bs.send("SystemInfo.getProcessInfo")).processInfo;
  return { ctx, page, cdp, metrics, procs };
}

async function settle(h, url, { ms = 3000, wait = null } = {}) {
  const t0 = Date.now();
  await h.page.goto(url, { waitUntil: "load", timeout: 120000 });
  try { await h.page.waitForLoadState("networkidle", { timeout: 60000 }); } catch { /* keep going */ }
  if (wait) { try { await h.page.waitForSelector(wait, { timeout: 60000 }); } catch { /* keep going */ } }
  await sleep(ms);
  return Date.now() - t0;
}

async function windowRun(h, scenario, page, rep, throttle, opts, driver) {
  const { sampler = true, cam = false, trace = false, label = "" } = opts;
  if (throttle) await h.cdp.send("Emulation.setCPUThrottlingRate", { rate: throttle });
  await h.page.evaluate((o) => window.__m.reset(o), { sampler, cam });
  const m0 = await h.metrics(), p0 = await h.procs(); const t0 = performance.now();
  if (trace) await browser.startTracing(h.page, { categories: ["devtools.timeline", "disabled-by-default-devtools.timeline.frame"] });
  const extra = await driver();
  const wallS = (performance.now() - t0) / 1000;
  const m1 = await h.metrics(), p1 = await h.procs();
  let traced = null;
  if (trace) { const buf = await browser.stopTracing(); const ev = JSON.parse(buf.toString()).traceEvents || []; const c = {}; for (const e of ev) if (e.ph !== "M") c[e.name] = (c[e.name] || 0) + 1; traced = { Paint: c.Paint || 0, Layout: c.Layout || 0, UpdateLayoutTree: c.UpdateLayoutTree || 0, BeginFrame: c.BeginFrame || 0, DrawFrame: c.DrawFrame || 0, Commit: c.Commit || 0, FireAnimationFrame: c.FireAnimationFrame || 0, DroppedFrame: c.DroppedFrame || 0, PrePaint: c.PrePaint || 0 }; }
  const win = await h.page.evaluate(() => window.__m.dump());
  if (throttle) await h.cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 });
  const s = summarise(win, m0, m1, p0, p1, wallS);
  const row = { scenario, label, page, rep, throttle: throttle || 1, ...s, traced, extra: extra || null, _cam: cam ? win.cam : undefined, _frames: opts.keepFrames ? win.frames.map((f) => [f[0], f[1]]) : undefined, _samples: opts.keepFrames ? win.samples : undefined };
  RESULTS.push(row);
  return row;
}

// ---------------------------------------------------------------------------------------------- input helpers
async function paceMoves(page, ms, stepFn, hz = 60) {
  const t0 = performance.now(); let i = 0;
  while (performance.now() - t0 < ms) {
    const t = (performance.now() - t0) / ms; const [x, y] = stepFn(t, i++);
    await page.mouse.move(x, y);
    const next = t0 + i * (1000 / hz); const wait = next - performance.now(); if (wait > 0) await sleep(wait);
  }
}
const box = async (page, sel) => { const b = await page.locator(sel).first().boundingBox(); if (!b) throw new Error("no box for " + sel); return b; };

// ---------------------------------------------------------------------------------------------- scenarios
async function sceneInfo(h) { return await h.page.evaluate(() => window.__m.scene()); }

async function scIdle() {
  for (let rep = 0; rep < OPT.repeat; rep++) {
    for (const p of OPT.pages) {
      if (rep >= 2 && (p === "/compare" || p === "/data")) continue; // no canvas: the floor needs only two samples
      const h = await openPage();
      try {
        const loadMs = await settle(h, BASE + p, { ms: 3500 });
        const scene = rep === 0 ? await sceneInfo(h) : null;
        const row = await windowRun(h, "idle", p, rep, 0, { sampler: false, trace: OPT.trace && rep === 0 }, async () => { await sleep(OPT.idle * 1000); return rep === 0 ? { loadMs, scene } : { loadMs }; });
        console.log(`  idle ${p} #${rep + 1}: app rAF ${row.appFps}/s, draws ${row.glDrawsPerS}/s, GPU cpu ${row.cpuGpu}, main busy ${row.mainBusyPct}%`);
      } finally { await h.ctx.close(); }
      await sleep(1500);
    }
  }
}

async function scLoad() {
  // boot sequence: when do the canvas, the first draw, the texture and the lanes appear (cold context each time)
  for (let rep = 0; rep < Math.min(OPT.repeat, 2); rep++) {
    const h = await openPage();
    await h.page.evaluate(() => 0).catch(() => {});
    const t0 = Date.now();
    const nav = h.page.goto(BASE + "/", { waitUntil: "commit", timeout: 120000 });
    await nav;
    const marks = {};
    const poll = async (name, fn, timeout = 60000) => { const s = Date.now(); while (Date.now() - s < timeout) { try { if (await h.page.evaluate(fn)) { marks[name] = Date.now() - t0; return; } } catch { /* page navigating */ } await sleep(40); } marks[name] = null; };
    await Promise.all([
      poll("canvasInDom", () => !!document.querySelector("canvas")),
      poll("firstGlDraw", () => window.__m && window.__m.bootDraw !== null),
      poll("lanesInDom", () => !!document.querySelector(".lane svg path")),
      poll("sitesListed", () => document.querySelectorAll(".site").length > 20),
    ]);
    await sleep(1500);
    const info = await h.page.evaluate(() => ({ cls: 0, scene: window.__m.scene(), ls: window.__m.ls.map((l) => l[1]), paints: performance.getEntriesByType("paint").map((p) => [p.name, Math.round(p.startTime)]), nav: (() => { const n = performance.getEntriesByType("navigation")[0]; return n ? { dcl: Math.round(n.domContentLoadedEventEnd), load: Math.round(n.loadEventEnd), ttfb: Math.round(n.responseStart) } : null; })() }));
    RESULTS.push({ scenario: "load", page: "/", rep, marks, ...info });
    console.log(`  load #${rep + 1}: ${JSON.stringify(marks)} paints ${JSON.stringify(info.paints)} CLS(raw) ${sum(info.ls).toFixed(3)}`);
    await h.ctx.close(); await sleep(1500);
  }
}

async function overviewSession(fn) {
  const h = await openPage();
  try { await settle(h, BASE + "/", { ms: 3500, wait: SEL.lane }); await fn(h); } finally { await h.ctx.close(); }
}

async function scDrag(throttle = 0) {
  for (let rep = 0; rep < OPT.repeat; rep++) await overviewSession(async (h) => {
    const b = await box(h.page, SEL.canvas); const cx = b.x + b.width / 2, cy = b.y + b.height / 2;
    const row = await windowRun(h, "drag", "/", rep, throttle, { cam: true, keepFrames: true, trace: OPT.trace && rep === 0 && !throttle }, async () => {
      await h.page.mouse.move(cx, cy); await h.page.mouse.down();
      await paceMoves(h.page, 3000, (t) => [cx + 150 * Math.sin(t * 6.0), cy + 60 * Math.sin(t * 3.0)]);
      await h.page.mouse.up();
      const coastStart = performance.now(); await sleep(Math.max(500, OPT.win * 1000 - 3000));
      return { releaseAtMs: coastStart };
    });
    console.log(`  drag${throttle ? " x" + throttle : ""} #${rep + 1}: app fps ${row.appFps}, rAF p95 ${fx(row.sampler?.p95)} ms, JS/frame p50 ${fx(row.jsMsPerFrame?.p50)} ms, cam samples ${row._cam?.length}`);
  });
}

async function scWheel() {
  for (let rep = 0; rep < Math.min(OPT.repeat, 2); rep++) await overviewSession(async (h) => {
    const b = await box(h.page, SEL.canvas); const cx = b.x + b.width / 2, cy = b.y + b.height / 2;
    await h.page.mouse.move(cx, cy);
    const row = await windowRun(h, "wheel", "/", rep, 0, { cam: true, label: "two wheel notches (deltaY -120) at 0.6 s and 1.8 s" }, async () => {
      await sleep(600); await h.page.mouse.wheel(0, -120); await sleep(1200); await h.page.mouse.wheel(0, -120); await sleep(1200);
    });
    console.log(`  wheel #${rep + 1}: cam samples ${row._cam?.length}`);
  });
}

async function scScrub(throttle = 0) {
  for (let rep = 0; rep < OPT.repeat; rep++) await overviewSession(async (h) => {
    const b = await box(h.page, SEL.track); const y = b.y + 40;
    const row = await windowRun(h, "scrub", "/", rep, throttle, { trace: OPT.trace && rep === 0 && !throttle }, async () => {
      await h.page.mouse.move(b.x + b.width * 0.1, y); await h.page.mouse.down();
      await paceMoves(h.page, OPT.win * 1000 / 2, (t) => [b.x + b.width * (0.1 + 0.8 * t), y]);
      await paceMoves(h.page, OPT.win * 1000 / 2, (t) => [b.x + b.width * (0.9 - 0.8 * t), y]);
      await h.page.mouse.up();
    });
    console.log(`  scrub${throttle ? " x" + throttle : ""} #${rep + 1}: app fps ${row.appFps}, JS/frame p50 ${fx(row.jsMsPerFrame?.p50)} ms, layouts/frame ${row.layoutPerFrame}, commit latency p50 ${fx(row.latCommit?.p50)} ms`);
  });
}

async function scPlay(throttle = 0) {
  for (const p of ["/", "/illumination", "/terrain"]) for (let rep = 0; rep < (throttle ? Math.min(OPT.repeat, 2) : OPT.repeat); rep++) {
    const h = await openPage();
    try {
      await settle(h, BASE + p, { ms: 3500, wait: p === "/" ? SEL.lane : SEL.canvas + ", svg" });
      const row = await windowRun(h, "play", p, rep, throttle, { trace: OPT.trace && rep === 0 && !throttle }, async () => {
        await h.page.locator(SEL.play).first().click(); await sleep(OPT.win * 1000); await h.page.locator(SEL.play).first().click();
      });
      console.log(`  play ${p}${throttle ? " x" + throttle : ""} #${rep + 1}: app fps ${row.appFps}, JS/frame p50 ${fx(row.jsMsPerFrame?.p50)} ms, layouts/frame ${row.layoutPerFrame}, recalc/frame ${row.recalcPerFrame}, mut/frame ${row.mutPerFrame}`);
    } finally { await h.ctx.close(); }
    await sleep(1500);
  }
}

async function scHover() {
  await overviewSession(async (h) => {
    const b = await box(h.page, SEL.track);
    const row = await windowRun(h, "hover", "/", 0, 0, { label: "pointer sweeps the lanes with no button" }, async () => {
      await paceMoves(h.page, 3000, (t) => [b.x + b.width * (0.1 + 0.8 * t), b.y + 30 + 100 * Math.sin(t * 8)]);
    });
    console.log(`  hover lanes: DOM mutations ${row.mutations}, layouts ${row.layoutCount}, recalcs ${row.recalcCount}`);
  });
  await overviewSession(async (h) => { // hover over markers/globe (cursor + pick feedback) and a list row
    const b = await box(h.page, SEL.canvas);
    const row = await windowRun(h, "hover", "/globe", 0, 0, { label: "pointer sweeps the globe with no button" }, async () => {
      await paceMoves(h.page, 3000, (t) => [b.x + b.width * (0.3 + 0.4 * t), b.y + b.height * 0.5]);
    });
    const cursor = await h.page.evaluate(() => { const c = document.querySelector("canvas"); return getComputedStyle(c).cursor; });
    console.log(`  hover globe: DOM mutations ${row.mutations}, canvas cursor "${cursor}"`);
    RESULTS[RESULTS.length - 1].extra = { cursor };
  });
}

async function scPanels() {
  await overviewSession(async (h) => {
    // 1) evidence drawer: sample computed style of the dialog on 14 consecutive frames after the click
    const out = await h.page.evaluate(async () => {
      const btn = document.querySelector("button.inspect"); const d = document.querySelector("dialog.drawer"); const rows = [];
      const t0 = performance.now(); btn.click();
      await new Promise((res) => { let n = 0; const f = () => { const cs = getComputedStyle(d); const r = d.getBoundingClientRect(); rows.push({ t: Math.round(performance.now() - t0), open: d.open, op: cs.opacity, tf: cs.transform, x: Math.round(r.left), w: Math.round(r.width), bd: d.open ? getComputedStyle(d, "::backdrop").backgroundColor : null }); if (++n < 14) requestAnimationFrame(f); else res(); }; requestAnimationFrame(f); });
      d.close();
      return rows;
    });
    RESULTS.push({ scenario: "panels", label: "drawer open: per-frame computed style", page: "/", rep: 0, drawer: out });
    const distinct = new Set(out.map((r) => `${r.op}|${r.tf}|${r.x}|${r.bd}`)).size;
    console.log(`  drawer: ${out.length} frames sampled, ${distinct} distinct visual state(s), first frame open=${out[0]?.open}`);
    // 2) <details> HUD note: height of the body over frames
    const det = await h.page.evaluate(async () => {
      const s = document.querySelector(".hud-note summary"); const root = document.querySelector(".hud"); const rows = [];
      rows.push({ t: -1, h: Math.round(root.getBoundingClientRect().height) }); const t0 = performance.now(); s.click();
      await new Promise((res) => { let n = 0; const f = () => { rows.push({ t: Math.round(performance.now() - t0), h: Math.round(root.getBoundingClientRect().height) }); if (++n < 14) requestAnimationFrame(f); else res(); }; requestAnimationFrame(f); });
      return rows;
    });
    RESULTS.push({ scenario: "panels", label: "HUD details open: per-frame height", page: "/", rep: 0, details: det });
    console.log(`  details: heights over frames ${det.map((r) => r.h).join(",")}`);
    // 3) button hover/press feedback timing: computed transition-duration of the interactive elements
    const tr = await h.page.evaluate(() => { const els = [...document.querySelectorAll("button, a, .btn, .segmented button, .site, .chip, .inspect, summary")]; const durs = {}; for (const e of els) { const cs = getComputedStyle(e); const k = cs.transitionDuration + " " + cs.transitionProperty + " " + cs.transitionTimingFunction; durs[k] = (durs[k] || 0) + 1; } return { total: els.length, durs, anims: document.getAnimations().length }; });
    RESULTS.push({ scenario: "panels", label: "computed transitions on interactive elements", page: "/", rep: 0, transitions: tr });
    console.log(`  computed transition-duration across ${tr.total} interactive elements: ${JSON.stringify(tr.durs)}; document.getAnimations() = ${tr.anims}`);
  });
}

async function scSite() {
  const names = ["Malapert massif", "Peak near Shackleton", "Connecting ridge"];
  for (let rep = 0; rep < Math.min(OPT.repeat, 2); rep++) await overviewSession(async (h) => {
    for (const name of names) {
      const row = await windowRun(h, "site", "/", rep, 0, { label: "select " + name, keepFrames: false }, async () => {
        const t0 = performance.now();
        await h.page.locator(SEL.site).filter({ hasText: name }).first().click();
        // blank time: how long the summary column / lanes are in their "Computing..." state; and heights before/after
        const probe = await h.page.evaluate(async () => {
          const side = document.querySelector(".side"); const rows = []; const t0 = performance.now(); let first = null, back = null;
          const h0 = side.getBoundingClientRect().height; const lane0 = document.querySelectorAll(".lane").length;
          await new Promise((res) => { const f = () => { const t = performance.now() - t0; const lanes = document.querySelectorAll(".lane").length; const hh = Math.round(side.getBoundingClientRect().height); if (rows.length === 0 || rows[rows.length - 1].h !== hh || rows[rows.length - 1].lanes !== lanes) rows.push({ t: Math.round(t), h: hh, lanes }); if (lanes === 0 && first === null) first = t; if (first !== null && lanes > 0 && back === null) back = t; if (t > 9000 || (back !== null && t > back + 800)) res(); else requestAnimationFrame(f); }; requestAnimationFrame(f); });
          return { h0, lane0, rows, placeholderStart: first, lanesBack: back };
        });
        return { name, clickToDoneMs: Math.round(performance.now() - t0), ...probe };
      });
      console.log(`  site -> ${name}: CLS ${row.cls} (raw ${row.clsAll}), summary height path ${JSON.stringify(row.extra.rows.map((r) => r.h))}, lanes gone ${fx(row.extra.placeholderStart, 0)} ms .. back ${fx(row.extra.lanesBack, 0)} ms`);
      await sleep(1500);
    }
  });
}

async function scRelief() {
  for (let rep = 0; rep < Math.min(OPT.repeat, 2); rep++) {
    const h = await openPage();
    try {
      await settle(h, BASE + "/terrain", { ms: 4000, wait: SEL.canvas });
      for (const v of ["4×", "1×"]) {
        const row = await windowRun(h, "relief", "/terrain", rep, 0, { label: "relief " + v }, async () => {
          await h.page.locator(SEL.relief).filter({ hasText: v }).first().click(); await sleep(3500);
        });
        console.log(`  relief ${v} #${rep + 1}: long tasks ${row.longTasks} (max ${fx(row.longTaskMax, 0)} ms), LoAF max ${fx(row.loafMax, 0)} ms, script ${row.scriptMs} ms`);
      }
    } finally { await h.ctx.close(); }
    await sleep(1500);
  }
}

async function scRoutes() {
  const h = await openPage();
  try {
    await settle(h, BASE + "/", { ms: 3500, wait: SEL.lane });
    const order = ["Illumination", "Terrain", "Compare", "Data", "Overview"];
    for (const label of order) {
      await h.page.evaluate(() => { const m = document.querySelector(".main"); if (m) m.scrollTop = 500; window.scrollTo(0, 500); });
      const before = await h.page.evaluate(() => ({ mainTop: document.querySelector(".main")?.scrollTop ?? null, winY: window.scrollY }));
      const row = await windowRun(h, "route", "->" + label, 0, 0, { label: "click nav " + label }, async () => {
        const t0 = performance.now();
        await h.page.locator(SEL.nav).filter({ hasText: label }).first().click();
        const probe = await h.page.evaluate(async (label) => {
          const rows = []; const t0 = performance.now(); let lastSig = ""; let stableSince = performance.now(); let blankFrames = 0, frames = 0; let currentAt = null;
          await new Promise((res) => { const f = () => { const main = document.querySelector(".main"); const txt = main ? main.innerText.length : 0; const cur = document.querySelector('.topbar nav a[aria-current="page"]')?.textContent || ""; if (currentAt === null && cur.startsWith(label)) currentAt = performance.now() - t0; const sig = txt + "|" + document.querySelectorAll("canvas").length + "|" + cur; frames++; if (txt < 40) blankFrames++; if (sig !== lastSig) { lastSig = sig; stableSince = performance.now(); rows.push([Math.round(performance.now() - t0), txt]); } if (performance.now() - stableSince > 900 || performance.now() - t0 > 12000) res(); else requestAnimationFrame(f); }; requestAnimationFrame(f); });
          return { rows: rows.slice(0, 40), blankFrames, frames, currentAtMs: currentAt === null ? null : Math.round(currentAt), settleMs: Math.round(performance.now() - t0 - 900) };
        }, label);
        return { clickToSettleMs: Math.round(performance.now() - t0), ...probe };
      });
      const after = await h.page.evaluate(() => ({ mainTop: document.querySelector(".main")?.scrollTop ?? null, winY: window.scrollY }));
      row.extra.scrollBefore = before; row.extra.scrollAfter = after;
      console.log(`  route -> ${label}: aria-current at ${row.extra.currentAtMs} ms, settle ${row.extra.settleMs} ms, blank frames ${row.extra.blankFrames}/${row.extra.frames}, CLS ${row.cls}, scroll .main ${before.mainTop} -> ${after.mainTop}`);
      await sleep(1500);
    }
  } finally { await h.ctx.close(); }
}

async function scReduced() {
  for (let rep = 0; rep < Math.min(OPT.repeat, 2); rep++) {
    const h = await openPage({ reduced: true });
    try {
      await settle(h, BASE + "/", { ms: 3500, wait: SEL.lane });
      const scene = await sceneInfo(h);
      const idle = await windowRun(h, "reduced-idle", "/", rep, 0, { sampler: false }, async () => { await sleep(OPT.idle * 1000); return { reducedMotionMatches: scene.reducedMotion }; });
      const b = await box(h.page, SEL.canvas); const cx = b.x + b.width / 2, cy = b.y + b.height / 2;
      const drag = await windowRun(h, "reduced-drag", "/", rep, 0, { cam: true, keepFrames: true }, async () => {
        await h.page.mouse.move(cx, cy); await h.page.mouse.down(); await paceMoves(h.page, 2000, (t) => [cx + 150 * t, cy]); await h.page.mouse.up(); await sleep(2500);
      });
      console.log(`  reduced-motion #${rep + 1}: matchMedia=${scene.reducedMotion}; idle draws ${idle.glDrawsPerS}/s (same loop), drag cam samples ${drag._cam?.length} (damping still active)`);
    } finally { await h.ctx.close(); }
    await sleep(1500);
  }
}

async function scOffscreen() {
  // phone profile: the page scrolls as one document, so the globe leaves the viewport while the loop keeps running
  const saved = { ...OPT }; OPT.mobile = true; OPT.viewport = [390, 844]; OPT.dpr = 3;
  try {
    for (let rep = 0; rep < Math.min(OPT.repeat, 2); rep++) {
      const h = await openPage({ dpr: 3 });
      try {
        await settle(h, BASE + "/", { ms: 3500, wait: SEL.lane });
        const scene = await sceneInfo(h);
        const vis = await windowRun(h, "offscreen", "phone globe visible", rep, 0, { sampler: false }, async () => { await sleep(OPT.idle * 500); });
        await h.page.evaluate(() => { const c = document.querySelector("canvas"); const r = c.getBoundingClientRect(); window.scrollTo(0, window.scrollY + r.bottom + 200); });
        await sleep(800);
        const inView = await h.page.evaluate(() => { const r = document.querySelector("canvas").getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight; });
        const off = await windowRun(h, "offscreen", "phone globe scrolled out of view", rep, 0, { sampler: false }, async () => { await sleep(OPT.idle * 500); return { canvasInViewport: inView }; });
        console.log(`  offscreen #${rep + 1}: draws/s visible ${vis.glDrawsPerS} vs scrolled-out ${off.glDrawsPerS} (canvas in viewport: ${inView}); canvas ${JSON.stringify(scene.gls.map((g) => [g.cssW + "x" + g.cssH, g.w + "x" + g.h, "x" + g.ratioX.toFixed(2)]))} dpr ${scene.devicePixelRatio}`);
      } finally { await h.ctx.close(); }
      await sleep(1500);
    }
  } finally { Object.assign(OPT, saved); }
}

async function scDpr() {
  for (const [dpr, vp] of [[2, [1440, 900]], [3, [1440, 900]]]) {
    const h = await openPage({ dpr });
    try {
      await h.page.setViewportSize({ width: vp[0], height: vp[1] });
      await settle(h, BASE + "/", { ms: 3000, wait: SEL.lane });
      const s = await sceneInfo(h);
      RESULTS.push({ scenario: "dpr", page: "/", dpr, scene: s });
      console.log(`  dpr ${dpr}: devicePixelRatio ${s.devicePixelRatio}; canvas ${s.gls.map((g) => `${g.cssW}x${g.cssH} css -> ${g.w}x${g.h} px (x${g.ratioX.toFixed(2)})`).join("; ")}`);
    } finally { await h.ctx.close(); }
    await sleep(1500);
  }
}

// ---------------------------------------------------------------------------------------------- table output
function table(rows, cols) {
  const widths = cols.map((c) => Math.max(c[0].length, ...rows.map((r) => String(c[1](r)).length)));
  const line = (cells) => cells.map((v, i) => String(v).padEnd(widths[i])).join(" | ");
  console.log(line(cols.map((c) => c[0]))); console.log(widths.map((w) => "-".repeat(w)).join("-+-"));
  for (const r of rows) console.log(line(cols.map((c) => c[1](r))));
}
const rng = (rs, f, d = 1) => { const v = rs.map(f).filter((x) => x !== null && x !== undefined && !Number.isNaN(x)); if (!v.length) return "-"; return `${fx(med(v), d)}${v.length > 1 ? ` (${fx(Math.min(...v), d)}..${fx(Math.max(...v), d)})` : ""}`; };

function report() {
  const groups = new Map();
  for (const r of RESULTS) { if (!r.appFps && r.appFps !== 0) continue; const k = [r.scenario, r.label || "", r.page, r.throttle || 1].join("¦"); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(r); }
  const rows = [...groups.values()].map((g) => ({ g, r: g[0] }));
  console.log("\n=== MEDIAN (min..max) over repeats; software GL on a shared VM: compare rows with each other, not with real hardware ===");
  table(rows, [
    ["scenario", (x) => x.r.scenario + (x.r.label ? " " + x.r.label.slice(0, 22) : "")], ["page", (x) => x.r.page], ["cpu", (x) => x.r.throttle + "x"], ["n", (x) => x.g.length],
    ["app rAF/s", (x) => rng(x.g, (r) => r.appFps)], ["rAF dt p95 ms", (x) => rng(x.g, (r) => r.sampler?.p95, 0)], [">33ms %", (x) => rng(x.g, (r) => (r.sampler ? (100 * r.sampler.over33) / r.sampler.n : null), 0)],
    ["JS ms/frame p50", (x) => rng(x.g, (r) => r.jsMsPerFrame?.p50)], ["longtasks", (x) => rng(x.g, (r) => r.longTasks, 0)], ["LoAF max ms", (x) => rng(x.g, (r) => r.loafMax, 0)],
    ["layout/frame", (x) => rng(x.g, (r) => r.layoutPerFrame, 2)], ["recalc/frame", (x) => rng(x.g, (r) => r.recalcPerFrame, 2)], ["main busy %", (x) => rng(x.g, (r) => r.mainBusyPct, 0)], ["main cpu %", (x) => rng(x.g, (r) => r.mainCpuPct, 0)],
    ["GPU cpu s/s", (x) => rng(x.g, (r) => r.cpuGpu, 2)], ["draws/frame", (x) => rng(x.g, (r) => r.drawsPerFrame, 0)], ["draws/s", (x) => rng(x.g, (r) => r.glDrawsPerS, 0)], ["tris/frame", (x) => rng(x.g, (r) => r.trisPerFrame / 1000, 0) + "k"], ["CLS", (x) => rng(x.g, (r) => r.cls, 3)],
  ]);
  const traced = RESULTS.filter((r) => r.traced);
  if (traced.length) { console.log("\n=== TRACED PASS (Chrome tracing event counts in the window) ==="); table(traced, [["scenario", (r) => r.scenario], ["page", (r) => r.page], ["wall s", (r) => r.wallS], ["Paint", (r) => r.traced.Paint], ["Layout", (r) => r.traced.Layout], ["UpdateLayoutTree", (r) => r.traced.UpdateLayoutTree], ["BeginFrame", (r) => r.traced.BeginFrame], ["DrawFrame", (r) => r.traced.DrawFrame], ["Commit", (r) => r.traced.Commit], ["FireAnimationFrame", (r) => r.traced.FireAnimationFrame]]); }
}

// ---------------------------------------------------------------------------------------------- main
console.log(`LUNARSEYE motion measurement  ${new Date().toISOString()}  target ${BASE}  viewport ${OPT.viewport.join("x")} dpr ${OPT.dpr} ${OPT.mobile ? "mobile" : "desktop"}  repeat ${OPT.repeat}  load ${os.loadavg().map((x) => x.toFixed(2)).join(" ")} (${os.cpus().length} cores)`);
browser = await chromium.launch({ args: OPT.gl === "soft" ? GL_ARGS : ["--no-sandbox"] });
console.log("chromium", browser.version());
const SCEN = [["idle", scIdle], ["load", scLoad], ["drag", () => scDrag(0)], ["wheel", scWheel], ["scrub", () => scScrub(0)], ["play", () => scPlay(0)], ["hover", scHover], ["panels", scPanels], ["site", scSite], ["relief", scRelief], ["routes", scRoutes], ["reduced", scReduced], ["offscreen", scOffscreen], ["dpr", scDpr]];
try {
  for (const [name, fn] of SCEN) { if (!want(name)) continue; console.log(`\n## ${name}`); try { await fn(); } catch (e) { console.log(`  ${name} FAILED: ${String(e).slice(0, 300)}`); } }
  if (OPT.throttle > 1) for (const [name, fn] of [["drag", scDrag], ["scrub", scScrub], ["play", scPlay]]) { if (!want(name)) continue; console.log(`\n## ${name} with CPU throttling ${OPT.throttle}x`); try { await fn(OPT.throttle); } catch (e) { console.log(`  ${name} x${OPT.throttle} FAILED: ${String(e).slice(0, 300)}`); } }
} finally { await browser.close(); }
report();
if (OPT.json) { fs.writeFileSync(String(OPT.json), JSON.stringify({ meta: { base: BASE, opt: OPT, when: new Date().toISOString(), load: os.loadavg(), cores: os.cpus().length }, windows: RESULTS }, null, 1)); console.log("\nraw windows ->", OPT.json); }
console.log("\nCAVEAT: software GL (SwiftShader) on a shared VM; absolute fps and frame times are not what users see. Use per-frame structure and relative cost.");
