import { createRequire } from "node:module";
const require = createRequire("/opt/node22/lib/node_modules/");
const { chromium } = require("playwright");
const GL = ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--no-sandbox", "--enable-webgl", "--use-gl=angle"];
const b = await chromium.launch({ args: GL });
console.log("chromium", b.version());
const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
const page = await ctx.newPage();
const t0 = Date.now();
await page.goto("https://lunarseye.onrender.com/", { waitUntil: "networkidle", timeout: 120000 });
console.log("loaded in", Date.now() - t0, "ms");
await page.waitForTimeout(2500);
const info = await page.evaluate(() => ({
  canvases: [...document.querySelectorAll("canvas")].map((c) => ({ w: c.width, h: c.height, cw: c.clientWidth, ch: c.clientHeight })),
  dpr: devicePixelRatio,
  hasLoAF: PerformanceObserver.supportedEntryTypes,
  main: !!document.querySelector(".main"),
  mainScroll: document.querySelector(".main")?.scrollHeight,
  slider: !!document.querySelector("[role=slider]"),
  sites: document.querySelectorAll(".site").length,
}));
console.log(JSON.stringify(info));
const bs = await b.newBrowserCDPSession();
try { const pi = await bs.send("SystemInfo.getProcessInfo"); console.log("processInfo", JSON.stringify(pi)); } catch (e) { console.log("no processInfo", String(e).slice(0,120)); }
const cdp = await ctx.newCDPSession(page);
await cdp.send("Performance.enable");
const m = await cdp.send("Performance.getMetrics");
console.log(m.metrics.map((x) => x.name + "=" + x.value).join(" ").slice(0, 700));
await b.close();
