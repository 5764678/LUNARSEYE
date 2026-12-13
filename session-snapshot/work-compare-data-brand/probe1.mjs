// Read-only probe of the live Compare / Data pages: mobile table overflow, head tags, titles, focus order.
import { createRequire } from "node:module";
const require = createRequire("/opt/node22/lib/node_modules/");
const { chromium } = require("playwright");
const BASE = "https://lunarseye.onrender.com";
const OUT = "/tmp/claude-0/s/394161030896/scratchpad/work-compare-data-brand";
const browser = await chromium.launch({ args: ["--no-sandbox"] });

// ---- head tags and titles on every route
{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  for (const p of ["/", "/illumination", "/terrain", "/compare", "/data"]) {
    const page = await ctx.newPage();
    await page.goto(BASE + p, { waitUntil: "networkidle", timeout: 90000 }).catch((e) => console.log("goto", p, String(e).slice(0, 100)));
    await page.waitForTimeout(1500);
    const info = await page.evaluate(() => ({
      title: document.title,
      lang: document.documentElement.lang,
      links: [...document.querySelectorAll("head link")].map((l) => `${l.rel} ${l.getAttribute("href")} ${l.getAttribute("sizes") || ""} ${l.getAttribute("type") || ""}`),
      metas: [...document.querySelectorAll("head meta")].map((m) => `${m.getAttribute("name") || m.getAttribute("property")}=${(m.getAttribute("content") || "").slice(0, 90)}`),
      h1: [...document.querySelectorAll("h1")].map((h) => h.textContent),
      h2: [...document.querySelectorAll("h2")].map((h) => h.textContent),
      landmarks: ["header", "nav", "main", "aside", "footer"].map((t) => `${t}:${document.querySelectorAll(t).length}`),
      brandText: document.querySelector(".brand")?.textContent,
      brandTag: document.querySelector(".brand")?.tagName,
      imgs: [...document.querySelectorAll("img")].map((i) => i.src),
      bodyFont: getComputedStyle(document.body).fontSize,
    }));
    console.log("ROUTE", p, JSON.stringify(info, null, 1));
    await page.close();
  }
  await ctx.close();
}

// ---- mobile compare: overflow of tables
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  await page.goto(BASE + "/compare", { waitUntil: "networkidle", timeout: 90000 });
  await page.waitForSelector("table.compare", { timeout: 60000 });
  await page.waitForTimeout(1500);
  const m = await page.evaluate(() => {
    const out = {};
    out.docOverflow = document.documentElement.scrollWidth - window.innerWidth;
    out.scrollBoxes = [...document.querySelectorAll(".table-scroll")].map((el) => ({
      cls: el.className, scrollW: el.scrollWidth, clientW: el.clientWidth,
      firstTable: el.querySelector("table")?.className,
    }));
    const t = document.querySelector("table.compare");
    const box = t.closest(".table-scroll");
    const bx = box.getBoundingClientRect();
    out.cols = [...t.querySelectorAll("thead th")].map((th) => {
      const r = th.getBoundingClientRect();
      return { text: th.textContent.slice(0, 40), left: Math.round(r.left - bx.left), right: Math.round(r.right - bx.left), visible: r.right <= bx.right + 1 && r.left >= bx.left - 1 };
    });
    out.rowCount = t.querySelectorAll("tbody tr").length;
    out.tableHeight = Math.round(t.getBoundingClientRect().height);
    return out;
  });
  console.log("MOBILE COMPARE", JSON.stringify(m, null, 1));
  const card = await page.$("table.compare");
  const cardBox = await (await card.evaluateHandle((el) => el.closest(".card"))).asElement();
  await cardBox.scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
  await cardBox.screenshot({ path: OUT + "/mobile-measures-scroll0.png" });
  await page.evaluate(() => { const b = document.querySelector("table.compare").closest(".table-scroll"); b.scrollLeft = b.scrollWidth; });
  await page.waitForTimeout(300);
  await cardBox.screenshot({ path: OUT + "/mobile-measures-scrollmax.png" });
  await ctx.close();
}
await browser.close();
console.log("done");
