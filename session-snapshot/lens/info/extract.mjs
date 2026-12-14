// INFO lens: extract every visible string + typographic/table facts from each live page, desktop and phone.
// One page open at a time, >= 2 s between navigations (free-tier server, shared box). Read-only GETs.
import { createRequire } from "node:module";
import fs from "node:fs";
const require = createRequire("/opt/node22/lib/node_modules/");
const { chromium } = require("playwright");

const BASE = "https://lunarseye.onrender.com";
const OUT = "/tmp/claude-0/s/394161030896/scratchpad/lens/info/json";
fs.mkdirSync(OUT, { recursive: true });
const GL = ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--no-sandbox", "--enable-webgl", "--use-gl=angle"];

const PAGES = [
  { key: "overview", path: "/", ready: () => document.querySelector(".summary") && document.querySelector(".lanes-grid .track svg") },
  { key: "illumination", path: "/illumination", ready: () => document.body.innerText.includes("Time with direct sunlight") && document.querySelector("svg") },
  { key: "terrain", path: "/terrain", ready: () => /Slope at site/.test(document.body.innerText) },
  { key: "compare", path: "/compare", ready: () => /Recommended site for this mission/.test(document.body.innerText) },
  { key: "data", path: "/data", ready: () => document.querySelectorAll("section.card").length >= 4 },
];
const VPS = [
  { key: "desktop", opts: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 } },
  { key: "phone", opts: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } },
];
const only = process.argv.slice(2); // e.g. "overview:desktop"

const extract = () => {
  const vw = innerWidth, vh = innerHeight;
  const lum = (s) => {
    const m = (s || "").match(/[\d.]+/g);
    if (!m || m.length < 3) return null;
    const [r, g, b] = m.slice(0, 3).map(Number).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
    return +(0.2126 * r + 0.7152 * g + 0.0722 * b).toFixed(4);
  };
  const visCache = new WeakMap();
  const visible = (el) => {
    if (!el || el === document.documentElement) return true;
    if (visCache.has(el)) return visCache.get(el);
    const cs = getComputedStyle(el);
    let v = !(cs.display === "none" || cs.visibility === "hidden" || parseFloat(cs.opacity) === 0);
    if (v) v = visible(el.parentElement);
    visCache.set(el, v);
    return v;
  };
  const nodes = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let n;
  while ((n = walker.nextNode())) {
    const t = n.nodeValue.replace(/\s+/g, " ").trim();
    if (!t) continue;
    const el = n.parentElement;
    if (!el || ["SCRIPT", "STYLE", "NOSCRIPT", "TEMPLATE"].includes(el.tagName)) continue;
    if (!visible(el)) continue;
    const range = document.createRange();
    range.selectNodeContents(n);
    const rects = range.getClientRects();
    if (!rects.length) continue;
    const r = rects[0];
    if (r.width === 0 || r.height === 0) continue;
    const cs = getComputedStyle(el);
    const heading = (() => {
      for (let a = el; a; a = a.parentElement) {
        const h = a.querySelector && a.querySelector(":scope > h1, :scope > h2, :scope > h3, :scope > .panel-head h2, :scope > .panel-head h3");
        if (h) return h.innerText.replace(/\s+/g, " ").trim().slice(0, 60);
      }
      return "";
    })();
    nodes.push({
      t,
      tag: el.tagName.toLowerCase(),
      cls: (typeof el.className === "string" ? el.className : el.className?.baseVal || "").split(/\s+/).slice(0, 3).join(" "),
      fs: parseFloat(cs.fontSize),
      fw: cs.fontWeight,
      mono: /mono/i.test(cs.fontFamily),
      lum: lum(cs.color),
      x: Math.round(r.left + scrollX), y: Math.round(r.top + scrollY), w: Math.round(r.width), h: Math.round(r.height),
      fold: r.top < vh && r.bottom > 0 && r.left < vw,
      heading,
    });
  }
  const attrs = [];
  for (const el of document.querySelectorAll("[title],[aria-label],[alt],[placeholder]")) {
    for (const a of ["title", "aria-label", "alt", "placeholder"]) {
      const val = el.getAttribute(a);
      if (!val) continue;
      const r = el.getBoundingClientRect();
      attrs.push({ attr: a, val: val.replace(/\s+/g, " ").trim(), tag: el.tagName.toLowerCase(), text: (el.innerText || "").replace(/\s+/g, " ").trim().slice(0, 60), cls: (typeof el.className === "string" ? el.className : "").split(/\s+/).slice(0, 2).join(" "), vis: visible(el) && r.width > 0, y: Math.round(r.top + scrollY) });
    }
  }
  const options = [...document.querySelectorAll("option")].map((o) => o.textContent.replace(/\s+/g, " ").trim());
  const tables = [...document.querySelectorAll("table")].map((t) => {
    const cs = getComputedStyle(t);
    const sc = (() => { for (let a = t.parentElement; a; a = a.parentElement) { const o = getComputedStyle(a).overflowX; if (o === "auto" || o === "scroll") return a; } return null; })();
    const rows = [...t.querySelectorAll("tr")];
    const head = [...t.querySelectorAll("thead th")].map((th) => th.innerText.replace(/\s+/g, " ").trim());
    const sample = rows.slice(0, 8).map((tr) => [...tr.children].map((c) => {
      const ccs = getComputedStyle(c);
      const r = c.getBoundingClientRect();
      return { t: c.innerText.replace(/\s+/g, " ").trim().slice(0, 50), align: ccs.textAlign, fvn: ccs.fontVariantNumeric, mono: /mono/i.test(ccs.fontFamily), w: Math.round(r.width), h: Math.round(r.height), clip: c.scrollWidth > c.clientWidth + 1 };
    }));
    const hs = t.querySelector("thead") ? getComputedStyle(t.querySelector("thead")).position : "none";
    const ths = t.querySelector("th") ? getComputedStyle(t.querySelector("th")).position : "none";
    const r = t.getBoundingClientRect();
    return {
      cls: (t.className || "").toString(), rows: rows.length, cols: Math.max(0, ...rows.map((tr) => tr.children.length)), head, sample,
      theadPos: hs, thPos: ths, sortable: !!t.querySelector("th button, th[aria-sort]"),
      scrollCont: sc ? { cls: (sc.className || "").toString(), sw: sc.scrollWidth, cw: sc.clientWidth, overflowX: sc.scrollWidth > sc.clientWidth + 1 } : null,
      x: Math.round(r.left), y: Math.round(r.top + scrollY), w: Math.round(r.width), h: Math.round(r.height),
      caption: t.querySelector("caption")?.innerText || "", ariaLabel: t.getAttribute("aria-label") || "",
      avgRowH: rows.length ? Math.round(rows.reduce((s, tr) => s + tr.getBoundingClientRect().height, 0) / rows.length) : 0,
    };
  });
  const controls = [...document.querySelectorAll("a[href],button,input,select,textarea,summary,[role=slider],[role=button],canvas")].filter((e) => visible(e) && e.getBoundingClientRect().width > 0).map((e) => {
    const r = e.getBoundingClientRect();
    return { tag: e.tagName.toLowerCase(), name: (e.getAttribute("aria-label") || e.innerText || e.getAttribute("title") || "").replace(/\s+/g, " ").trim().slice(0, 50), x: Math.round(r.left), y: Math.round(r.top + scrollY), w: Math.round(r.width), h: Math.round(r.height), fold: r.top < vh && r.bottom > 0 };
  });
  const headings = [...document.querySelectorAll("h1,h2,h3,h4")].filter(visible).map((h) => {
    const cs = getComputedStyle(h); const r = h.getBoundingClientRect();
    return { tag: h.tagName.toLowerCase(), t: h.innerText.replace(/\s+/g, " ").trim().slice(0, 80), fs: parseFloat(cs.fontSize), fw: cs.fontWeight, y: Math.round(r.top + scrollY), srOnly: r.width <= 2 || r.height <= 2 };
  });
  const svgs = [...document.querySelectorAll("svg")].filter(visible).map((s) => { const r = s.getBoundingClientRect(); return { cls: (s.getAttribute("class") || ""), aria: s.getAttribute("aria-label") || "", hidden: s.getAttribute("aria-hidden") || "", w: Math.round(r.width), h: Math.round(r.height), y: Math.round(r.top + scrollY), nText: s.querySelectorAll("text").length, title: s.querySelector("title")?.textContent || "" }; }).filter((s) => s.w > 40 && s.h > 20);
  const canvases = [...document.querySelectorAll("canvas")].map((c) => { const r = c.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height), x: Math.round(r.left), y: Math.round(r.top + scrollY), aria: c.getAttribute("aria-label") || "" }; });
  return {
    url: location.href, title: document.title, vw, vh, scrollH: document.documentElement.scrollHeight,
    lang: document.documentElement.lang, innerText: document.body.innerText, nodes, attrs, options, tables, controls, headings, svgs, canvases,
  };
};

const browser = await chromium.launch({ args: GL });
for (const vp of VPS) {
  for (const pg of PAGES) {
    const id = `${pg.key}:${vp.key}`;
    if (only.length && !only.includes(id)) continue;
    const ctx = await browser.newContext(vp.opts);
    const page = await ctx.newPage();
    const t0 = Date.now();
    try {
      await page.goto(BASE + pg.path, { waitUntil: "load", timeout: 120000 });
      await page.waitForFunction(pg.ready, null, { timeout: 120000 });
      await page.waitForTimeout(1500);
      const data = await page.evaluate(extract);
      data.loadMs = Date.now() - t0;
      fs.writeFileSync(`${OUT}/${pg.key}-${vp.key}.json`, JSON.stringify(data, null, 1));
      console.log("ok", id, "nodes", data.nodes.length, "tables", data.tables.length, "words", data.innerText.split(/\s+/).length, "ms", data.loadMs);
    } catch (e) {
      console.log("FAIL", id, String(e).slice(0, 200));
    }
    await ctx.close();
    await new Promise((r) => setTimeout(r, 2500));
  }
}
await browser.close();
console.log("done");
