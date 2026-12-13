import { createRequire } from "node:module";
import fs from "node:fs";
const require = createRequire("/opt/node22/lib/node_modules/");
const { chromium } = require("playwright");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const font = fs.readFileSync("/tmp/claude-0/s/394161030896/scratchpad/lens/type/fonts/dl/IBMPlexSans_Regular-s.p.2e_-c_m03txvi.woff2");
const html = `<!doctype html><meta charset=utf-8><style>
@font-face{font-family:P;src:url(/f.woff2) format("woff2");font-display:swap}
body{margin:0;padding:20px;font:16px/1.4 P,"Liberation Sans"}
p{width:240px;margin:0 0 20px}
</style>
<p id=a>Which lunar south-pole sites get sunlight, and can see Earth? LUNARSEYE answers with SPICE geometry and the LOLA terrain.</p>
<p id=after>After block</p><span id=s style="white-space:nowrap;position:absolute;left:-999px">Time with direct sunlight 73.5 %</span>`;
const b = await chromium.launch({ args: ["--no-sandbox"] });
const ctx = await b.newContext({ viewport: { width: 800, height: 600 } });
await ctx.addInitScript(() => { window.__ls = []; new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__ls.push({ t: Math.round(e.startTime), v: +e.value.toFixed(5), n: (e.sources || []).map((s) => s.node && s.node.nodeName) }); }).observe({ type: "layout-shift", buffered: true }); });
const page = await ctx.newPage();
page.on("console", (m) => console.log("console:", m.text()));
await page.route("https://t.test/f.woff2", async (r) => { await sleep(1200); await r.fulfill({ body: font, contentType: "font/woff2", headers: { "access-control-allow-origin": "*" } }); });
await page.route("https://t.test/", (r) => r.fulfill({ body: html, contentType: "text/html" }));
await page.goto("https://t.test/");
await sleep(300);
const snap = () => page.evaluate(() => ({ top: document.getElementById("after").getBoundingClientRect().top, w: document.getElementById("s").getBoundingClientRect().width, faces: [...document.fonts].map((f) => f.family + " " + f.status).join(","), h: document.getElementById("a").getBoundingClientRect().height }));
console.log("before", JSON.stringify(await snap()));
await sleep(3000);
console.log("after ", JSON.stringify(await snap()));
console.log("entries", JSON.stringify(await page.evaluate(() => window.__ls)));
await ctx.close(); await b.close();
