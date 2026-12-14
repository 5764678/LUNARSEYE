// Captures the CURRENT live LUNARSEYE site (as deployed) so every redesign is judged against it.
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
const require = createRequire("/home/user/LUNARSEYE/video/");
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = createRequire(import.meta.url)("playwright")); }
const OUT = "/tmp/claude-0/s/394161030896/scratchpad/before";
const BASE = "https://lunarseye.onrender.com";
const GL = ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--no-sandbox"];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const PAGES = [
  { id: "overview", route: "/", wait: ".lanes-grid" },
  { id: "illumination", route: "/illumination", wait: ".sky-chart" },
  { id: "terrain", route: "/terrain", wait: "table.data" },
  { id: "compare", route: "/compare", wait: "table" },
  { id: "data", route: "/data", wait: "section.card, .card" },
];

const browser = await chromium.launch({ args: GL });
const boxes = {};
for (const device of [
  { name: "desktop", viewport: { width: 1440, height: 900 }, tall: { width: 1440, height: 2600 }, dsf: 2 },
  { name: "mobile", viewport: { width: 390, height: 844 }, tall: { width: 390, height: 3600 }, dsf: 2 },
]) {
  for (const p of PAGES) {
    const ctx = await browser.newContext({ viewport: device.tall, deviceScaleFactor: device.dsf });
    const page = await ctx.newPage();
    const errs = [];
    page.on("pageerror", (e) => errs.push(e.message.slice(0, 200)));
    try {
      await page.goto(BASE + p.route, { waitUntil: "domcontentloaded", timeout: 120000 });
      await page.waitForSelector(p.wait, { timeout: 240000 });
      await page.evaluate(() => document.fonts.ready);
      await page.waitForLoadState("networkidle", { timeout: 60000 }).catch(() => {});
      await sleep(p.id === "terrain" || p.id === "overview" ? 9000 : 3500);
      await page.screenshot({ path: path.join(OUT, `${p.id}-${device.name}-full.png`) });
      // first-screen view (what a visitor sees without scrolling)
      await page.setViewportSize(device.viewport);
      await sleep(1500);
      await page.screenshot({ path: path.join(OUT, `${p.id}-${device.name}-fold.png`) });
      if (device.name === "desktop") {
        await page.setViewportSize(device.tall);
        await sleep(1500);
        boxes[p.id] = await page.evaluate(() => {
          const out = {};
          const pick = (name, sel) => { const e = document.querySelector(sel); if (!e) return; const r = e.getBoundingClientRect(); out[name] = { x: Math.round(r.x + scrollX), y: Math.round(r.y + scrollY), width: Math.round(r.width), height: Math.round(r.height) }; };
          pick("globe", ".globe"); pick("side", ".side"); pick("timeline", ".timeline"); pick("lanes", ".lanes-grid"); pick("atCursor", ".at-cursor");
          pick("skyChart", ".sky-chart-wrap"); pick("terrainView", ".terrain-view"); pick("sidebar", ".sidebar");
          pick("recommendation", ".card.recommendation"); pick("main", ".main");
          return out;
        });
        // element crops
        for (const [name, b] of Object.entries(boxes[p.id])) {
          if (["main", "sidebar"].includes(name) || b.width < 40 || b.height < 40) continue;
          await page.screenshot({ path: path.join(OUT, `${p.id}-crop-${name}.png`), clip: b }).catch(() => {});
        }
      }
      console.log("ok", device.name, p.id, errs.length ? "errors: " + errs.join(" | ") : "");
    } catch (e) {
      console.log("FAIL", device.name, p.id, String(e).slice(0, 200));
    }
    await ctx.close();
  }
}
fs.writeFileSync(path.join(OUT, "boxes.json"), JSON.stringify(boxes, null, 2));
await browser.close();
console.log("done");
