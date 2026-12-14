// Computes the numbers quoted in the motion spec: spring step responses (mass 1) and cubic-bezier overshoot.
// node spring-table.mjs
const springs = [
  ["scroll-linked (owner)", 100, 30], ["Apple web JS (airpods-pro main.built.js)", 100, 20], ["ui (proposed)", 400, 32], ["ui-soft (proposed)", 220, 26],
  ["marker pop (proposed)", 520, 28], ["camera hop (proposed)", 60, 15.5], ["number tween (proposed)", 300, 34],
];
function step(k, c, m = 1) {
  const w0 = Math.sqrt(k / m), z = c / (2 * Math.sqrt(k * m));
  const x = (t) => {
    if (z < 1) { const wd = w0 * Math.sqrt(1 - z * z); return 1 - Math.exp(-z * w0 * t) * (Math.cos(wd * t) + (z * w0 / wd) * Math.sin(wd * t)); }
    if (z === 1) return 1 - (1 + w0 * t) * Math.exp(-w0 * t);
    const wd = w0 * Math.sqrt(z * z - 1); return 1 - Math.exp(-z * w0 * t) * (Math.cosh(wd * t) + (z * w0 / wd) * Math.sinh(wd * t));
  };
  let peak = 0, t10 = null, t90 = null, settle = 0; const dt = 0.001;
  for (let t = 0; t < 8; t += dt) { const v = x(t); if (v > peak) peak = v; if (t10 === null && v >= 0.1) t10 = t; if (t90 === null && v >= 0.9) t90 = t; if (Math.abs(v - 1) > 0.02) settle = t; }
  return { w0, z, overshootPct: Math.max(0, (peak - 1) * 100), t90, settle2: settle + dt, period: z < 1 ? (2 * Math.PI) / (w0 * Math.sqrt(1 - z * z)) : null };
}
console.log("spring (mass 1)".padEnd(44), "k".padStart(4), "c".padStart(5), "zeta".padStart(6), "w0 rad/s".padStart(9), "overshoot%".padStart(11), "t90 ms".padStart(7), "settle(2%) ms".padStart(14), "duration-bounce eq");
for (const [n, k, c] of springs) {
  const r = step(k, c); const dur = (2 * Math.PI) / r.w0; const bounce = 1 - r.z; // SwiftUI: stiffness=(2pi/duration)^2, damping ratio = 1 - bounce
  console.log(n.padEnd(44), String(k).padStart(4), String(c).padStart(5), r.z.toFixed(3).padStart(6), r.w0.toFixed(2).padStart(9), r.overshootPct.toFixed(2).padStart(11), (r.t90 * 1000).toFixed(0).padStart(7), (r.settle2 * 1000).toFixed(0).padStart(14), `duration ${dur.toFixed(2)} s, bounce ${bounce.toFixed(2)}`);
}
// cubic-bezier evaluation
function bez(x1, y1, x2, y2) { const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx, cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
  const X = (t) => ((ax * t + bx) * t + cx) * t, Y = (t) => ((ay * t + by) * t + cy) * t;
  return (x) => { let lo = 0, hi = 1, t = x; for (let i = 0; i < 40; i++) { const e = X(t) - x; if (Math.abs(e) < 1e-7) break; if (e > 0) hi = t; else lo = t; t = (lo + hi) / 2; } return Y(t); }; }
const curves = [["Apple decelerate (0,0,.5,1)", 0, 0, 0.5, 1], ["Apple easeBoth (.42,0,.58,1)", 0.42, 0, 0.58, 1], ["Apple easeIn (.42,0,1,1)", 0.42, 0, 1, 1], ["Apple outCubic (.33,1,.68,1)", 0.33, 1, 0.68, 1], ["Apple compass (.25,.1,0,1)", 0.25, 0.1, 0, 1], ["Apple pop (.3,2,.5,1)", 0.3, 2, 0.5, 1], ["Apple pop (.34,2.16,.64,1)", 0.34, 2.16, 0.64, 1], ["easeInOutSine (.45,0,.55,1)", 0.45, 0, 0.55, 1], ["expo-out (.16,1,.3,1)", 0.16, 1, 0.3, 1], ["emphasised-subtle (.34,1.4,.64,1)", 0.34, 1.4, 0.64, 1], ["easeOutBack (.34,1.56,.64,1)", 0.34, 1.56, 0.64, 1]];
console.log("\ncubic-bezier".padEnd(40), "y@25%".padStart(7), "y@50%".padStart(7), "y@75%".padStart(7), "peak".padStart(7), "t to 90% of travel");
for (const [n, a, b, c, d] of curves) { const f = bez(a, b, c, d); let peak = 0, t90 = null; for (let x = 0; x <= 1; x += 0.001) { const y = f(x); if (y > peak) peak = y; if (t90 === null && y >= 0.9) t90 = x; } console.log(n.padEnd(40), f(0.25).toFixed(3).padStart(7), f(0.5).toFixed(3).padStart(7), f(0.75).toFixed(3).padStart(7), peak.toFixed(3).padStart(7), (t90 * 100).toFixed(0) + "% of duration"); }
// frame-rate-independent damping vs three-stdlib OrbitControls dampingFactor
console.log("\nOrbitControls dampingFactor 0.05 per update() (three-stdlib) -> equivalent tau by frame rate: tau = dt / -ln(1-0.05)");
for (const hz of [24, 30, 60, 90, 120, 144]) { const dt = 1 / hz; console.log(`  ${String(hz).padStart(3)} Hz: tau = ${(dt / -Math.log(0.95)).toFixed(3)} s; 95% of the coast travelled after ${(3 * dt / -Math.log(0.95)).toFixed(2)} s`); }
console.log("\nframe-rate independent form: alpha = 1 - exp(-dt/tau). With tau 0.325: 60Hz alpha", (1 - Math.exp(-(1 / 60) / 0.325)).toFixed(4), " 120Hz alpha", (1 - Math.exp(-(1 / 120) / 0.325)).toFixed(4), " 30Hz alpha", (1 - Math.exp(-(1 / 30) / 0.325)).toFixed(4));
