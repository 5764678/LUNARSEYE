// Scrub the Overview timeline cursor and measure how much the numeric read-outs change width / push neighbours.
import { createRequire } from "node:module";
import fs from "node:fs";
const require = createRequire("/opt/node22/lib/node_modules/");
const { chromium } = require("playwright");
const OUT = "/tmp/claude-0/s/394161030896/scratchpad/lens/type";
const BASE = "https://lunarseye.onrender.com";
const GL = ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--no-sandbox", "--enable-webgl", "--use-gl=angle"];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const snapFn = () => {
  const r = (e) => { if (!e) return null; const q = e.getBoundingClientRect(); return { x: +q.x.toFixed(2), y: +q.y.toFixed(2), w: +q.width.toFixed(2), h: +q.height.toFixed(2) }; };
  const out = { epoch: document.querySelector(".epoch")?.textContent, head: document.querySelector(".at-cursor-head b")?.textContent, headBox: r(document.querySelector(".at-cursor-head b")), cells: [] };
  document.querySelectorAll(".at-cursor dl.readout").forEach((dl, bi) => {
    const dts = dl.querySelectorAll("dt"), dds = dl.querySelectorAll("dd");
    dds.forEach((dd, k) => {
      const kids = [...dd.children];
      out.cells.push({ block: bi, row: dts[k]?.textContent, dd: r(dd), first: kids[0] ? { txt: kids[0].textContent, ...r(kids[0]) } : null, second: kids[1] ? { txt: kids[1].textContent, ...r(kids[1]) } : null, dtBox: r(dts[k]) });
    });
  });
  const hud = document.querySelector(".globe .hud");
  if (hud) { const rows = [...hud.children].map((c) => ({ txt: c.textContent.slice(0, 50), ...r(c) })); out.hud = { box: r(hud), rows, chips: [...hud.querySelectorAll(".ev")].map((c) => ({ txt: c.textContent, ...r(c) })) }; }
  const dls = document.querySelectorAll(".at-cursor dl.readout"); out.readoutBox = [...dls].map((d) => r(d));
  const mono = document.querySelector(".epoch"); out.epochBox = r(mono);
  out.docH = document.documentElement.scrollHeight;
  return out;
};
const browser = await chromium.launch({ args: GL });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
const page = await ctx.newPage();
await page.goto(BASE + "/", { waitUntil: "domcontentloaded", timeout: 180000 });
await page.waitForSelector(".at-cursor dl.readout", { timeout: 240000 });
await page.evaluate(() => document.fonts.ready);
await sleep(5000);
await page.locator(".at-cursor").scrollIntoViewIfNeeded();
await page.evaluate(() => document.querySelector(".main").scrollTo(0, 0));
await sleep(500);
const track = page.locator(".track");
const box = await track.boundingBox();
console.log("track box", JSON.stringify(box));
// the track may be below the fold: scroll it into view inside .main
await page.evaluate(() => document.querySelector(".track").scrollIntoView({ block: "center" }));
await sleep(400);
const box2 = await track.boundingBox();
const N = 130; const snaps = [];
await page.mouse.move(box2.x + 3, box2.y + 20);
await page.mouse.down();
for (let i = 0; i < N; i++) {
  const x = box2.x + 3 + (i / (N - 1)) * (box2.width - 6);
  await page.mouse.move(x, box2.y + 20, { steps: 1 });
  await sleep(120);
  snaps.push(await page.evaluate(snapFn));
}
await page.mouse.up();
fs.writeFileSync(`${OUT}/json/jitter-overview.json`, JSON.stringify({ N, snaps }));
console.log("snaps", snaps.length, "first epoch", snaps[0].epoch, "last", snaps.at(-1).epoch);
await browser.close();
