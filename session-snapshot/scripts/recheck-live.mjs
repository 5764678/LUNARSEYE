// Read-only health pass over the live site: console errors, failed requests, overflow, basic a11y signals.
import { createRequire } from "node:module";
const require = createRequire("/opt/node22/lib/node_modules/");
const { chromium } = require("playwright");
const BASE = "https://lunarseye.onrender.com";
const PAGES = ["/", "/illumination", "/terrain", "/compare", "/data"];
const GL = ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--no-sandbox", "--enable-webgl", "--use-gl=angle"];
const browser = await chromium.launch({ args: GL });
for (const [label, vp, mobile] of [["desktop", { width: 1440, height: 900 }, false], ["mobile", { width: 390, height: 844 }, true]]) {
  const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 1, isMobile: mobile, hasTouch: mobile });
  for (const p of PAGES) {
    const page = await ctx.newPage();
    const errs = [], fails = [], bad = [];
    page.on("console", (m) => { if (m.type() === "error" || m.type() === "warning") { const t = m.text(); if (!/GPU stall|swiftshader|software WebGL/i.test(t)) errs.push(`${m.type()}: ${t.slice(0, 160)}`); } });
    page.on("pageerror", (e) => errs.push("pageerror: " + String(e.message).slice(0, 160)));
    page.on("requestfailed", (r) => fails.push(r.url().slice(0, 120) + " " + r.failure()?.errorText));
    page.on("response", (r) => { if (r.status() >= 400) bad.push(r.status() + " " + r.url().slice(0, 120)); });
    const t0 = Date.now();
    try {
      await page.goto(BASE + p, { waitUntil: "networkidle", timeout: 90000 });
      await page.waitForTimeout(2500);
      const m = await page.evaluate(() => {
        const q = (s) => [...document.querySelectorAll(s)];
        const name = (el) => (el.getAttribute("aria-label") || el.getAttribute("aria-labelledby") || el.textContent || el.getAttribute("title") || "").trim();
        return {
          title: document.title, h1: q("h1").length, main: q("main,[role=main]").length, nav: q("nav,[role=navigation]").length,
          overflowX: document.documentElement.scrollWidth - window.innerWidth,
          imgNoAlt: q("img").filter((i) => !i.hasAttribute("alt")).length, imgs: q("img").length,
          canvases: q("canvas").length, canvasNoLabel: q("canvas").filter((c) => !c.getAttribute("aria-label") && !c.getAttribute("role")).length,
          buttons: q("button").length, buttonsNoName: q("button").filter((b) => !name(b)).length,
          svgNoTitle: q("svg").filter((s) => !s.getAttribute("aria-label") && !s.getAttribute("aria-hidden") && !s.querySelector("title") && !s.getAttribute("role")).length,
          smallText: q("body *").filter((e) => e.children.length === 0 && e.textContent.trim() && parseFloat(getComputedStyle(e).fontSize) < 11).length,
        };
      });
      console.log(`${label.padEnd(7)} ${p.padEnd(14)} ${((Date.now() - t0) / 1000).toFixed(1)}s ${JSON.stringify(m)}${errs.length ? "\n   ERR " + errs.slice(0, 4).join("\n   ERR ") : ""}${fails.length ? "\n   FAIL " + fails.slice(0, 3).join("\n   FAIL ") : ""}${bad.length ? "\n   HTTP " + bad.slice(0, 3).join("\n   HTTP ") : ""}`);
    } catch (e) { console.log(`${label} ${p} FAILED ${String(e).slice(0, 200)}`); }
    await page.close();
  }
  await ctx.close();
}
await browser.close();
