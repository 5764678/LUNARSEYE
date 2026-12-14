// Read-only probe #4: measure type sizes, line lengths, hit-target sizes and title-only help on the live Compare page.
import { createRequire } from "node:module";
const require = createRequire("/opt/node22/lib/node_modules/");
const { chromium } = require("playwright");
const BASE = "https://lunarseye.onrender.com";
const browser = await chromium.launch({ args: ["--no-sandbox"] });
for (const [label, vp, mobile] of [["desktop", { width: 1440, height: 900 }, false], ["phone", { width: 390, height: 844 }, true]]) {
  const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 1, isMobile: mobile, hasTouch: mobile });
  const page = await ctx.newPage();
  await page.goto(BASE + "/compare", { waitUntil: "networkidle", timeout: 90000 });
  await page.waitForSelector(".recommendation", { timeout: 60000 });
  await page.waitForTimeout(800);
  const m = await page.evaluate(() => {
    const px = (el) => parseFloat(getComputedStyle(el).fontSize);
    const lines = (el) => { const cs = getComputedStyle(el); const lh = parseFloat(cs.lineHeight) || px(el) * 1.45; return Math.round(el.getBoundingClientRect().height / lh); };
    const one = (sel) => document.querySelector(sel);
    const info = (sel) => { const el = one(sel); if (!el) return null; const r = el.getBoundingClientRect(); const n = lines(el); const chars = el.textContent.trim().length; return { sel, font: px(el), w: Math.round(r.width), h: Math.round(r.height), lines: n, charsPerLine: n ? Math.round(chars / n) : null, totalChars: chars }; };
    const out = {};
    out.rows = [".page-head .dim", ".question-text", ".question .dim", ".rec-headline", ".rec-why li", ".rec-robust", ".recommendation > p.dim.small", ".verdict-text", ".verdict .dim.small", ".standings li", "table.compare tbody th", "table.compare td .dim.small", "table.compare .inspect", ".conf-chip", ".ev", ".tag", ".chip", ".assumption", ".card h3"].map(info);
    out.titleOnly = {
      thWithTitle: document.querySelectorAll("table.compare tbody th[title]").length,
      tdBetterWithTitle: document.querySelectorAll("table.compare tbody td[title]").length,
      totalRows: document.querySelectorAll("table.compare tbody tr").length,
      bestMarksTitle: document.querySelectorAll(".mark[title]").length,
    };
    const hits = (sel) => [...document.querySelectorAll(sel)].slice(0, 400).map((e) => { const r = e.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; });
    const stat = (arr) => { if (!arr.length) return null; const hs = arr.map((a) => a[1]); const ws = arr.map((a) => a[0]); return { n: arr.length, minH: Math.min(...hs), maxH: Math.max(...hs), minW: Math.min(...ws) }; };
    out.targets = { segmentedBtn: stat(hits(".segmented button")), chips: stat(hits(".chip")), inspect: stat(hits(".inspect")), ev: stat(hits("button.ev")), navLinks: stat(hits(".topbar nav a")), inputs: stat(hits(".field input")), detailsSummary: stat(hits("details.more > summary")) };
    out.sticky = (() => { const th = document.querySelector("table.compare tbody th"); return th ? getComputedStyle(th).position : null; })();
    out.pageHeight = document.documentElement.scrollHeight;
    out.recTop = Math.round(document.querySelector(".recommendation").getBoundingClientRect().top + window.scrollY);
    out.measuresTop = Math.round(document.querySelector("table.compare").closest(".card").getBoundingClientRect().top + window.scrollY);
    out.chipsTop = Math.round(document.querySelector(".chips").getBoundingClientRect().top + window.scrollY);
    out.chipsHeight = Math.round(document.querySelector(".chips").getBoundingClientRect().height);
    out.questionsHeight = Math.round(document.querySelector(".card.mission").getBoundingClientRect().height);
    return out;
  });
  console.log("==", label, JSON.stringify(m, null, 1));
  await ctx.close();
}
await browser.close();
