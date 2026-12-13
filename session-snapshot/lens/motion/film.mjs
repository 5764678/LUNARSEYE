#!/usr/bin/env node
// Filmstrip evidence: records Chrome screencast frames (with timestamps) around three moments and writes JPEGs.
//   node film.mjs [baseUrl]       -> ./film/<moment>-NN-<ms>.jpg  (then: montage in the shell)
// Moments: boot (navigation -> +9 s), site (click on a site row -> +5 s), drawer (click an inspectable number -> +1.2 s)
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const HERE = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire("/opt/node22/lib/node_modules/");
const { chromium } = require("playwright");
const BASE = (process.argv[2] || "https://lunarseye.onrender.com").replace(/\/$/, "");
const OUT = path.join(HERE, "film"); fs.mkdirSync(OUT, { recursive: true });
const GL = ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--no-sandbox", "--enable-webgl", "--use-gl=angle"];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await chromium.launch({ args: GL });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
const page = await ctx.newPage();
const cdp = await ctx.newCDPSession(page);
let frames = [];
cdp.on("Page.screencastFrame", (f) => { frames.push({ t: f.metadata.timestamp * 1000, data: f.data }); cdp.send("Page.screencastFrameAck", { sessionId: f.sessionId }).catch(() => {}); });
const start = () => { frames = []; return cdp.send("Page.startScreencast", { format: "jpeg", quality: 60, maxWidth: 1000, maxHeight: 640, everyNthFrame: 1 }); };
const stop = () => cdp.send("Page.stopScreencast");
function save(name, t0) {
  const written = [];
  frames.forEach((f, i) => { const ms = Math.max(0, Math.round(f.t - t0)); const file = path.join(OUT, `${name}-${String(i).padStart(2, "0")}-${String(ms).padStart(5, "0")}.jpg`); fs.writeFileSync(file, Buffer.from(f.data, "base64")); written.push([ms, file]); });
  console.log(name, "frames:", written.length, "times(ms):", written.map((w) => w[0]).join(","));
}

// 1) boot: one cold navigation
await start();
const tNav = Date.now(); // screencast timestamps are epoch seconds
await page.goto(BASE + "/", { waitUntil: "load", timeout: 120000 });
await sleep(8500);
await stop(); save("boot", tNav);
try { await page.waitForLoadState("networkidle", { timeout: 30000 }); } catch {}
await page.waitForSelector(".lane svg", { timeout: 60000 }).catch(() => {});
await sleep(1500);

// 2) site switch
await start();
const t2 = Date.now();
await page.locator(".sites-list .site, aside .site").filter({ hasText: "Malapert massif" }).first().click();
await sleep(5200);
await stop(); save("site", t2);
await sleep(1500);

// 3) evidence drawer
await start();
const t3 = Date.now();
await page.locator("button.inspect").first().click();
await sleep(1400);
await stop(); save("drawer", t3);
await browser.close();
