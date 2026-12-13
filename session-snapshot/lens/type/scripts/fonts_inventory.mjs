// Font inventory on the live site: what loads, how big, headers, preload hints, @font-face rules, per-page face use.
import { createRequire } from "node:module";
import fs from "node:fs";
const require = createRequire("/opt/node22/lib/node_modules/");
const { chromium } = require("playwright");
const OUT = "/tmp/claude-0/s/394161030896/scratchpad/lens/type";
const BASE = "https://lunarseye.onrender.com";
const GL = ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--no-sandbox", "--enable-webgl", "--use-gl=angle"];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await chromium.launch({ args: GL });
const result = { pages: {} };
const PAGES = [
  { id: "overview", route: "/", wait: ".lanes-grid" },
  { id: "compare", route: "/compare", wait: "table" },
];
for (const p of PAGES) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });
  const fontResponses = [];
  const allResponses = [];
  page.on("response", async (res) => {
    const url = res.url();
    const h = res.headers();
    allResponses.push({ url: url.replace(BASE, ""), status: res.status(), type: h["content-type"], len: h["content-length"], enc: h["content-encoding"], cc: h["cache-control"] });
    if (/\.(woff2?|ttf|otf)(\?|$)/i.test(url) || /font/.test(h["content-type"] || "")) {
      fontResponses.push({ url: url.replace(BASE, ""), status: res.status(), headers: { "content-type": h["content-type"], "cache-control": h["cache-control"], "content-length": h["content-length"], "content-encoding": h["content-encoding"], etag: h["etag"], "access-control-allow-origin": h["access-control-allow-origin"], vary: h["vary"] } });
    }
  });
  await page.goto(BASE + p.route, { waitUntil: "domcontentloaded", timeout: 180000 });
  await page.waitForSelector(p.wait, { timeout: 240000 });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForLoadState("networkidle", { timeout: 60000 }).catch(() => {});
  await sleep(3000);
  const info = await page.evaluate(() => {
    const faces = [...document.fonts].map((f) => ({ family: f.family, weight: f.weight, style: f.style, stretch: f.stretch, status: f.status, display: f.display, unicodeRange: f.unicodeRange, variant: f.variant, featureSettings: f.featureSettings }));
    const rules = [];
    for (const ss of document.styleSheets) {
      let cr; try { cr = ss.cssRules; } catch (e) { continue; }
      for (const r of cr) if (r.constructor.name === "CSSFontFaceRule" || r.type === 5) rules.push(r.cssText);
    }
    const preload = [...document.querySelectorAll("link[rel=preload], link[rel=preconnect], link[rel=dns-prefetch]")].map((l) => ({ rel: l.rel, as: l.as, href: l.getAttribute("href"), type: l.type, crossorigin: l.getAttribute("crossorigin") }));
    const res = performance.getEntriesByType("resource").filter((e) => /\.(woff2?|ttf|otf)(\?|$)/i.test(e.name) || /font/.test(e.initiatorType)).map((e) => ({ name: e.name.replace(location.origin, ""), initiator: e.initiatorType, transferSize: e.transferSize, encodedBodySize: e.encodedBodySize, decodedBodySize: e.decodedBodySize, start: Math.round(e.startTime), end: Math.round(e.responseEnd), dur: Math.round(e.duration), priority: e.renderBlockingStatus }));
    const nav = performance.getEntriesByType("navigation")[0];
    const paints = performance.getEntriesByType("paint").map((x) => [x.name, Math.round(x.startTime)]);
    const rootStyle = getComputedStyle(document.documentElement);
    return { faces, rules, preload, res, paints, nav: { dcl: Math.round(nav.domContentLoadedEventEnd), load: Math.round(nav.loadEventEnd), ttfb: Math.round(nav.responseStart) }, htmlClass: document.documentElement.className, fontSans: rootStyle.getPropertyValue("--font-plex-sans"), fontMono: rootStyle.getPropertyValue("--font-plex-mono") };
  });
  // JS/CSS payload for context
  const sizes = allResponses.filter((r) => /css|javascript/.test(r.type || "")).map((r) => ({ url: r.url.slice(0, 80), type: r.type, len: r.len }));
  result.pages[p.id] = { info, fontResponses, assetCount: allResponses.length, cssJs: sizes.slice(0, 40) };
  console.log(p.id, "faces", info.faces.map((f) => `${f.family} ${f.weight} ${f.status}`).join(" | "));
  console.log(p.id, "font res", info.res.map((r) => `${r.name.split("/").pop()} tx=${r.transferSize} enc=${r.encodedBodySize} start=${r.start} end=${r.end}`).join(" | "));
  console.log(p.id, "preload", JSON.stringify(info.preload));
  await ctx.close();
  await sleep(2000);
}
fs.writeFileSync(`${OUT}/json/fonts-inventory.json`, JSON.stringify(result, null, 1));
await browser.close();
