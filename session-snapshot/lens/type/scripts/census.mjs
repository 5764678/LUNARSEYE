// Type census + readability collector for every page at 1440 and 390.
// Usage: node census.mjs [rootFontPercent]   (rootFontPercent e.g. 200 sets html{font-size:200%} after load)
import { createRequire } from "node:module";
import fs from "node:fs";
const require = createRequire("/opt/node22/lib/node_modules/");
const { chromium } = require("playwright");
const OUT = "/tmp/claude-0/s/394161030896/scratchpad/lens/type";
const BASE = "https://lunarseye.onrender.com";
const GL = ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--no-sandbox", "--enable-webgl", "--use-gl=angle"];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const collector = fs.readFileSync(`${OUT}/scripts/collector.js`, "utf8");
const rootPct = process.argv[2] ? Number(process.argv[2]) : null;
const tag = rootPct ? `-root${rootPct}` : "";
const only = process.argv[3] ? process.argv[3].split(",") : null;

const PAGES = [
  { id: "overview", route: "/", wait: ".lanes-grid", extra: 7000 },
  { id: "illumination", route: "/illumination", wait: ".sky-chart", extra: 3000 },
  { id: "terrain", route: "/terrain", wait: "table.data", extra: 6000 },
  { id: "compare", route: "/compare", wait: "table", extra: 3000 },
  { id: "data", route: "/data", wait: ".card", extra: 2500 },
];
const DEVICES = [
  { name: "d1440", opts: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 } },
  { name: "m390", opts: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true } },
];

const browser = await chromium.launch({ args: GL });
for (const dev of DEVICES) {
  for (const p of PAGES) {
    if (only && !only.includes(p.id)) continue;
    const ctx = await browser.newContext(dev.opts);
    const page = await ctx.newPage();
    const errs = [];
    page.on("pageerror", (e) => errs.push(e.message.slice(0, 160)));
    try {
      await page.goto(BASE + p.route, { waitUntil: "domcontentloaded", timeout: 180000 });
      await page.waitForSelector(p.wait, { timeout: 240000 });
      await page.evaluate(() => document.fonts.ready);
      await page.waitForLoadState("networkidle", { timeout: 60000 }).catch(() => {});
      await sleep(p.extra);
      if (rootPct) {
        await page.addStyleTag({ content: `html{font-size:${rootPct}% !important}` });
        await sleep(1200);
      }
      const data = await page.evaluate(collector);
      if (rootPct) await page.screenshot({ path: `${OUT}/shots/root${rootPct}-${p.id}-${dev.name}.png` });
      fs.writeFileSync(`${OUT}/json/census-${p.id}-${dev.name}${tag}.json`, JSON.stringify(data));
      console.log("ok", p.id, dev.name, tag, "textNodes", data.textNodes, "sizes", data.distinctSizes.join(","), "docW", data.docScrollW, "/", data.docClientW, errs.length ? "errs:" + errs.join("|") : "");
    } catch (e) {
      console.log("FAIL", p.id, dev.name, String(e).slice(0, 200));
    }
    await ctx.close();
    await sleep(1800);
  }
}
await browser.close();
