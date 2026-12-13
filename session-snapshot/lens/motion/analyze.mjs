// analyze.mjs - post-process run-*.json windows: camera damping fit, wheel step response, latency, structure per scenario.
// usage: node analyze.mjs run-A2.json [run-A1.json ...]
import fs from "node:fs";
const med = (a) => { const s = a.filter(Number.isFinite).sort((x, y) => x - y); return s.length ? s[Math.floor((s.length - 1) / 2)] : NaN; };
const fx = (v, n = 3) => (Number.isFinite(v) ? v.toFixed(n) : "-");
function dirs(cam) { // cam rows: [t, m2, m6, m10, d]  -> camera direction = (m2,m6,m10) (unit), distance d
  return cam.map((r) => ({ t: r[0], v: [r[1], r[2], r[3]], d: r[4] }));
}
function stepRad(a, b) { const dot = Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2])); return Math.acos(dot); }
function fitDecay(steps) { // least squares of ln(step) vs index
  const pts = steps.map((s, i) => [i, Math.log(s)]).filter((p) => Number.isFinite(p[1]));
  const n = pts.length; if (n < 4) return null;
  const mx = pts.reduce((s, p) => s + p[0], 0) / n, my = pts.reduce((s, p) => s + p[1], 0) / n;
  let sxy = 0, sxx = 0, syy = 0; for (const [x, y] of pts) { sxy += (x - mx) * (y - my); sxx += (x - mx) ** 2; syy += (y - my) ** 2; }
  const slope = sxy / sxx; const r2 = syy ? (sxy * sxy) / (sxx * syy) : 0; return { slope, r2, n };
}
for (const file of process.argv.slice(2)) {
  const j = JSON.parse(fs.readFileSync(file, "utf8"));
  console.log("\n#### " + file + "  " + j.meta.when + "  load " + JSON.stringify(j.meta.load));
  for (const w of j.windows) {
    if (!w._cam || !w._cam.length) continue;
    const c = dirs(w._cam);
    if (w.scenario.endsWith("drag")) {
      const steps = []; const dts = [];
      for (let i = 1; i < c.length; i++) { steps.push(stepRad(c[i - 1].v, c[i].v)); dts.push((c[i].t - c[i - 1].t) / 1000); }
      let k = 0; for (let i = 1; i < steps.length; i++) if (steps[i] >= steps[k]) k = i; // release ~ the largest step
      const tail = steps.slice(k + 1).filter((s) => s > 1e-6);
      const f = fitDecay(tail);
      const dt = med(dts.slice(k + 1)); const ratio = f ? Math.exp(f.slope) : NaN;
      const tau = f ? -dt / f.slope : NaN;
      console.log(`${w.scenario} x${w.throttle} rep${w.rep}: frames ${c.length}, median frame ${fx(dt * 1000, 0)} ms (${fx(1 / dt, 1)} fps); peak step ${fx(steps[k] * 1000, 2)} mrad at frame ${k}; coast frames ${tail.length}; per-frame decay ratio ${fx(ratio, 4)} (three-stdlib theory 0.9500), r2 ${f ? fx(f.r2, 2) : "-"}; implied tau ${fx(tau, 2)} s (theory 0.325 s at 60 Hz; here dt ${fx(dt, 3)} s => ${fx(dt / 0.05129, 2)} s)`);
      console.log("   steps (mrad): " + steps.map((s) => (s * 1000).toFixed(1)).join(" "));
    } else if (w.scenario === "wheel") {
      const d = c.map((r) => r.d);
      console.log(`wheel rep${w.rep}: distances ${d.map((x) => x.toFixed(3)).join(" -> ")}; ratios ${d.slice(1).map((x, i) => (x / d[i]).toFixed(4)).join(" ")}  (one notch = 0.95^zoomSpeed in a single frame, no easing); t(ms) ${c.map((r) => Math.round(r.t)).join(" ")}`);
    }
  }
  // generic table of structural numbers per scenario
  const by = {};
  for (const w of j.windows) { if (!w.appFps && w.appFps !== 0) continue; const k = `${w.scenario} | ${w.page} | x${w.throttle}`; (by[k] ||= []).push(w); }
  console.log("\nscenario | page | cpu | n | appFps | JS ms/frame | layout/frame | recalc/frame | mut/frame | latCommit p50/p95 ms | latDraw p50 | longTasks | LoAF max | mainCpu% | GPU s/s | draws/frame | tris/frame");
  for (const [k, ws] of Object.entries(by)) {
    const g = (f) => med(ws.map(f));
    console.log(`${k} | n${ws.length} | ${fx(g((w) => w.appFps), 1)} | ${fx(g((w) => w.jsMsPerFrame?.p50), 2)} | ${fx(g((w) => w.layoutPerFrame), 2)} | ${fx(g((w) => w.recalcPerFrame), 2)} | ${fx(g((w) => w.mutPerFrame), 1)} | ${fx(g((w) => w.latCommit?.p50), 0)}/${fx(g((w) => w.latCommit?.p95), 0)} | ${fx(g((w) => w.latDraw?.p50), 0)} | ${fx(g((w) => w.longTasks), 0)} | ${fx(g((w) => w.loafMax), 0)} | ${fx(g((w) => w.mainCpuPct), 0)} | ${fx(g((w) => w.cpuGpu), 2)} | ${fx(g((w) => w.drawsPerFrame), 0)} | ${fx(g((w) => w.trisPerFrame / 1000), 0)}k`);
  }
}
