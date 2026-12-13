#!/usr/bin/env node
// Renders one prototype page to a PNG with headless Chromium (software WebGL via SwiftShader).
//
//   node render.mjs <page.html> <out.png> [--w 1600] [--h 1000] [--dsf 2] [--timeout 180000]
//                   [--selector "#stage"]   (screenshot only that element)
//                   [--full]                (full-page screenshot instead of the viewport)
//                   [--logs]                (also print console.log output of the page)
//
// <page.html> is a path relative to the proto/ folder (e.g. units/globe/index.html) or absolute.
// The page MUST set `window.__READY__ = true` when it has finished drawing (after the last
// renderer.render() call for WebGL pages). Console errors, page errors and failed requests are printed.
//
// The static server mounts:
//   /                 -> this proto/ folder
//   /data/...         -> real LUNARSEYE API responses (timelines, scene-384.json, compare-*.json, tex/moon-color.jpg)
//   /before/...       -> screenshots of the current live site
//   /vendor/three/... -> three.js 0.187 (import map: "three" -> /vendor/three/build/three.module.js, "three/addons/" -> /vendor/three/examples/jsm/)
//   /vendor/d3/...    -> d3 v7 (UMD global: <script src="/vendor/d3/dist/d3.min.js">)
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const SCRATCH = path.resolve(here, "..");
const require = createRequire("/opt/node22/lib/node_modules/");
const { chromium } = require("playwright");

const args = process.argv.slice(2);
const positional = [];
const opt = { w: 1600, h: 1000, dsf: 2, timeout: 180000, selector: null, full: false, logs: false };
for (let i = 0; i < args.length; i++) {
  const a = args[i];
  if (a === "--w") opt.w = Number(args[++i]);
  else if (a === "--h") opt.h = Number(args[++i]);
  else if (a === "--dsf") opt.dsf = Number(args[++i]);
  else if (a === "--timeout") opt.timeout = Number(args[++i]);
  else if (a === "--selector") opt.selector = args[++i];
  else if (a === "--full") opt.full = true;
  else if (a === "--logs") opt.logs = true;
  else positional.push(a);
}
if (positional.length < 2) {
  console.error("usage: node render.mjs <page.html> <out.png> [--w N] [--h N] [--dsf N] [--timeout ms] [--selector css] [--full]");
  process.exit(2);
}
const [pageArg, outArg] = positional;
const pagePath = path.isAbsolute(pageArg) ? pageArg : path.join(here, pageArg);
const outPath = path.isAbsolute(outArg) ? outArg : path.join(here, outArg);
fs.mkdirSync(path.dirname(outPath), { recursive: true });

const MOUNTS = [
  ["/data/", path.join(SCRATCH, "data")],
  ["/before/", path.join(SCRATCH, "before")],
  ["/vendor/three/", "/home/user/LUNARSEYE/node_modules/three"],
  ["/vendor/d3/", path.join(here, "node_modules/d3")],
  ["/", here],
];
const MIME = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8", ".json": "application/json", ".png": "image/png", ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".bin": "application/octet-stream",
  ".tif": "image/tiff", ".webp": "image/webp", ".txt": "text/plain",
};
const server = http.createServer((req, res) => {
  const url = decodeURIComponent(req.url.split("?")[0]);
  for (const [prefix, dir] of MOUNTS) {
    if (!url.startsWith(prefix)) continue;
    const rel = url.slice(prefix.length);
    const file = path.normalize(path.join(dir, rel));
    if (!file.startsWith(dir)) break;
    if (fs.existsSync(file) && fs.statSync(file).isFile()) {
      res.writeHead(200, { "Content-Type": MIME[path.extname(file).toLowerCase()] ?? "application/octet-stream", "Cache-Control": "no-store" });
      fs.createReadStream(file).pipe(res);
      return;
    }
  }
  res.writeHead(404);
  res.end("not found: " + url);
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const port = server.address().port;

const relToHere = path.relative(here, pagePath);
const url = `http://127.0.0.1:${port}/${relToHere.split(path.sep).join("/")}`;
const GL = ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--no-sandbox", "--enable-webgl", "--use-gl=angle"];
const browser = await chromium.launch({ args: GL });
const context = await browser.newContext({ viewport: { width: opt.w, height: opt.h }, deviceScaleFactor: opt.dsf });
const page = await context.newPage();
let problems = 0;
page.on("console", (m) => {
  if (opt.logs && m.type() === "log") console.log(`[log] ${m.text().slice(0, 600)}`);
  if (["error", "warning"].includes(m.type())) {
    const text = m.text();
    if (/GPU stall|swiftshader|Automatic fallback to software WebGL/i.test(text)) return; // harmless driver chatter
    console.log(`[console.${m.type()}] ${text.slice(0, 400)}`);
    if (m.type() === "error") problems++;
  }
});
page.on("pageerror", (e) => { console.log(`[pageerror] ${String(e.message).slice(0, 600)}`); problems++; });
page.on("requestfailed", (r) => { console.log(`[requestfailed] ${r.url()} ${r.failure()?.errorText}`); problems++; });
page.on("response", (r) => { if (r.status() >= 400) { console.log(`[http ${r.status()}] ${r.url()}`); problems++; } });

const t0 = Date.now();
try {
  await page.goto(url, { waitUntil: "load", timeout: 60000 });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForFunction(() => window.__READY__ === true, null, { timeout: opt.timeout });
  await page.waitForTimeout(250);
  const target = opt.selector ? page.locator(opt.selector).first() : page;
  if (opt.selector) await target.screenshot({ path: outPath });
  else await page.screenshot({ path: outPath, fullPage: opt.full });
  console.log(`rendered ${path.relative(here, outPath)} in ${((Date.now() - t0) / 1000).toFixed(1)} s${problems ? `  (${problems} problem(s) above)` : ""}`);
} catch (e) {
  console.log(`RENDER FAILED: ${String(e).slice(0, 500)}`);
  try { await page.screenshot({ path: outPath.replace(/\.png$/, ".failed.png") }); } catch {}
  process.exitCode = 1;
} finally {
  await browser.close();
  server.close();
}
