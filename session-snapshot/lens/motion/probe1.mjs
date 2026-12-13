import { createRequire } from "node:module";
const require = createRequire("/opt/node22/lib/node_modules/");
const { chromium } = require("playwright");
const GL = ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--no-sandbox", "--enable-webgl", "--use-gl=angle"];
const b = await chromium.launch({ args: GL });
const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
const page = await ctx.newPage();
await page.addInitScript(() => {
  const raf = window.requestAnimationFrame.bind(window);
  window.__rafCalls = 0;
  window.requestAnimationFrame = (cb) => raf((t) => { window.__rafCalls++; cb(t); });
  let draws = 0;
  for (const C of [WebGLRenderingContext, WebGL2RenderingContext]) {
    for (const fn of ["drawElements", "drawArrays", "drawElementsInstanced", "drawArraysInstanced"]) {
      const orig = C.prototype[fn];
      C.prototype[fn] = function (...a) { window.__draws = (window.__draws || 0) + 1; return orig.apply(this, a); };
    }
  }
});
await page.goto("https://lunarseye.onrender.com/", { waitUntil: "networkidle", timeout: 120000 });
await page.waitForTimeout(3000);
await b.startTracing(page, { categories: ["devtools.timeline", "disabled-by-default-devtools.timeline.frame", "loading"] });
const r0 = await page.evaluate(() => [window.__rafCalls, window.__draws]);
await page.waitForTimeout(3000);
const r1 = await page.evaluate(() => [window.__rafCalls, window.__draws]);
const buf = await b.stopTracing();
console.log("raf calls in 3s", r1[0] - r0[0], "draws", r1[1] - r0[1], "trace bytes", buf.length);
const tr = JSON.parse(buf.toString());
const ev = tr.traceEvents || tr;
const counts = {};
for (const e of ev) { counts[e.name] = (counts[e.name] || 0) + 1; }
console.log(Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 40).map(([k, v]) => k + ":" + v).join("  "));
await b.close();
