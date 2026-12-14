import { createRequire } from "node:module";
import fs from "node:fs";
const require = createRequire("/opt/node22/lib/node_modules/");
const { chromium } = require("playwright");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const font = fs.readFileSync("/tmp/claude-0/s/394161030896/scratchpad/lens/type/fonts/dl/IBMPlexSans_Regular-s.p.2e_-c_m03txvi.woff2");
const html = `<!doctype html><meta charset=utf-8><style>
@font-face{font-family:P;src:url(/f.woff2) format("woff2");font-display:swap}
body{margin:0;padding:20px;font:16px/1.4 P,"Liberation Sans"}
p{width:300px;margin:0 0 20px}
</style>
<p>Which lunar south-pole sites get sunlight, and can see Earth? LUNARSEYE answers with SPICE geometry and the LOLA terrain, and shows the source, method and limits behind every number.</p>
<p id=after>After block: the block below the paragraph. Longest dark spell 19.7 d (15 Apr 05:00 - 4 May 21:00 UTC).</p>`;
const b = await chromium.launch({ args: ["--no-sandbox"] });
for (const headless of [true]) {
  const ctx = await b.newContext({ viewport: { width: 800, height: 600 } });
  await ctx.addInitScript(() => { window.__ls = []; new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__ls.push({ t: Math.round(e.startTime), v: e.value, n: (e.sources || []).map((s) => s.node && s.node.nodeName) }); }).observe({ type: "layout-shift", buffered: true }); });
  const page = await ctx.newPage();
  await page.route("https://t.test/f.woff2", async (r) => { await sleep(1500); await r.fulfill({ body: font, contentType: "font/woff2", headers: { "access-control-allow-origin": "*" } }); });
  await page.route("https://t.test/", (r) => r.fulfill({ body: html, contentType: "text/html" }));
  await page.goto("https://t.test/");
  await sleep(500);
  const y0 = await page.evaluate(() => document.getElementById("after").getBoundingClientRect().top);
  await sleep(3000);
  const y1 = await page.evaluate(() => document.getElementById("after").getBoundingClientRect().top);
  const ls = await page.evaluate(() => window.__ls);
  console.log("toy page: #after top before swap", y0, "after swap", y1, "| layout-shift entries:", JSON.stringify(ls));
  await ctx.close();
}
await b.close();
