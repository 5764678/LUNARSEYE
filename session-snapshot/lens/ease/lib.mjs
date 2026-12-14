// Shared helpers for the EASE lens walkthroughs. One page at a time, gentle on the free-tier server.
import { createRequire } from "node:module";
import fs from "node:fs";
const require = createRequire("/opt/node22/lib/node_modules/");
export const { chromium } = require("playwright");

export const BASE = "https://lunarseye.onrender.com";
export const OUT = "/tmp/claude-0/s/394161030896/scratchpad/lens/ease";
export const SHOTS = OUT + "/shots";
export const JSON_DIR = OUT + "/json";
export const GL = [
  "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist",
  "--no-sandbox", "--enable-webgl", "--use-gl=angle",
];
export const DESKTOP = { width: 1440, height: 900 };
export const PHONE = { width: 390, height: 844 };

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const now = () => performance.now();
export const r1 = (x) => Math.round(x * 10) / 10;
export const med = (a) => { const s = [...a].sort((x, y) => x - y); return s.length ? (s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2) : null; };

export async function launch() {
  return chromium.launch({ args: GL });
}

/** New context. kind: "desktop" | "phone" | "laptop". `extra` overrides context options. */
export async function newCtx(browser, kind = "desktop", extra = {}) {
  const base =
    kind === "phone"
      ? { viewport: PHONE, deviceScaleFactor: 2, isMobile: true, hasTouch: true }
      : kind === "laptop"
        ? { viewport: { width: 1366, height: 768 }, deviceScaleFactor: 1 }
        : { viewport: DESKTOP, deviceScaleFactor: 1 };
  return browser.newContext({ ...base, ...extra });
}

/** Attach console/network recorders to a page. Returns a log object. */
export function attachLogs(page) {
  const log = { console: [], failed: [], http: [], requests: 0 };
  page.on("console", (m) => {
    if (m.type() === "error") log.console.push(`${m.type()}: ${m.text().slice(0, 200)}`);
  });
  page.on("pageerror", (e) => log.console.push("pageerror: " + String(e.message).slice(0, 200)));
  page.on("requestfailed", (r) => log.failed.push(r.url().slice(0, 140) + " " + (r.failure()?.errorText ?? "")));
  page.on("response", (r) => {
    if (r.status() >= 400) log.http.push(r.status() + " " + r.url().slice(0, 140));
  });
  page.on("request", () => { log.requests += 1; });
  return log;
}

export function save(name, obj) {
  fs.writeFileSync(`${JSON_DIR}/${name}.json`, JSON.stringify(obj, null, 2));
  console.log("saved", `${JSON_DIR}/${name}.json`);
}

/** Wait until the page's data has rendered. */
export async function waitReady(page, path, timeout = 120000) {
  if (path === "/" || path.startsWith("/?")) {
    await page.waitForSelector(".summary", { timeout });
    await page.waitForSelector(".lanes-grid .track svg", { timeout });
  } else if (path.startsWith("/illumination")) {
    await page.waitForSelector("svg.sky-chart, .sky-chart-wrap svg", { timeout });
  } else if (path.startsWith("/terrain")) {
    await page.waitForSelector(".terrain-view canvas", { timeout });
    await page.waitForSelector("main table", { timeout });
  } else if (path.startsWith("/compare")) {
    await page.waitForSelector(".recommendation", { timeout });
  } else if (path.startsWith("/data")) {
    await page.waitForSelector("section.card", { timeout });
  }
}

/** Runs inside the page: all interactive elements with name, role, size, viewport flags. */
export const interactiveSnapshotFn = () => {
  const sel =
    'a[href], button, input, select, textarea, summary, [role="slider"], [role="button"], [tabindex]:not([tabindex="-1"]), canvas';
  const vw = window.innerWidth, vh = window.innerHeight;
  const name = (el) =>
    (el.getAttribute("aria-label") || el.getAttribute("title") || el.innerText || el.textContent || "")
      .trim().replace(/\s+/g, " ").slice(0, 60);
  return [...document.querySelectorAll(sel)].map((el) => {
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    const visible = r.width > 0 && r.height > 0 && cs.visibility !== "hidden" && cs.display !== "none";
    const region = el.closest("dialog") ? "dialog" : el.closest("header") ? "header" : el.closest("aside") ? "aside" : el.closest("main") ? "main" : "other";
    return {
      tag: el.tagName.toLowerCase(),
      role: el.getAttribute("role") || "",
      type: el.getAttribute("type") || "",
      cls: (typeof el.className === "string" ? el.className : "").slice(0, 40),
      name: name(el),
      region,
      x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width * 10) / 10, h: Math.round(r.height * 10) / 10,
      visible,
      inViewport: visible && r.bottom > 0 && r.top < vh && r.right > 0 && r.left < vw,
    };
  });
};

/** Runs inside the page: describes document.activeElement incl. focus ring, visibility in all scroll ports. */
export const describeActiveFn = () => {
  const el = document.activeElement;
  if (!el || el === document.body || el === document.documentElement) return { body: true };
  const ring = el.closest("label.chip") && el.matches("input") ? el.closest("label.chip") : el;
  const r = el.getBoundingClientRect();
  const cs = getComputedStyle(ring);
  const vw = window.innerWidth, vh = window.innerHeight;
  const region = el.closest("dialog") ? "dialog" : el.closest("header") ? "header" : el.closest("aside") ? "aside" : el.closest("main") ? "main" : "other";
  const name = (el.getAttribute("aria-label") || el.innerText || el.getAttribute("title") || el.tagName).trim().replace(/\s+/g, " ").slice(0, 70);
  // visible in every scrollport?
  let visible = r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < vh && r.right > 0 && r.left < vw;
  for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
    const pcs = getComputedStyle(p);
    if (/(auto|scroll|hidden|clip)/.test(pcs.overflowY + pcs.overflowX)) {
      const pr = p.getBoundingClientRect();
      if (r.bottom <= pr.top || r.top >= pr.bottom || r.right <= pr.left || r.left >= pr.right) visible = false;
    }
  }
  // composite background colour behind the ring
  const chain = [];
  for (let p = ring; p; p = p.parentElement) chain.unshift(p);
  let bg = [5, 7, 10];
  for (const p of chain) {
    const m = getComputedStyle(p).backgroundColor.match(/rgba?\(([^)]+)\)/);
    if (!m) continue;
    const parts = m[1].split(/[ ,\/]+/).filter(Boolean).map(Number);
    const a = parts.length > 3 ? parts[3] : 1;
    if (a > 0) bg = [0, 1, 2].map((i) => parts[i] * a + bg[i] * (1 - a));
  }
  const rc = cs.outlineColor.match(/rgba?\(([^)]+)\)/);
  const ringRgb = rc ? rc[1].split(/[ ,\/]+/).filter(Boolean).slice(0, 3).map(Number) : null;
  const lum = (c) => { const f = c.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * f[0] + 0.7152 * f[1] + 0.0722 * f[2]; };
  const contrast = ringRgb ? (Math.max(lum(ringRgb), lum(bg)) + 0.05) / (Math.min(lum(ringRgb), lum(bg)) + 0.05) : null;
  return {
    tag: el.tagName.toLowerCase(),
    role: el.getAttribute("role") || "",
    cls: (typeof el.className === "string" ? el.className : "").slice(0, 40),
    name, region,
    x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width * 10) / 10, h: Math.round(r.height * 10) / 10,
    visible,
    focusVisible: el.matches(":focus-visible"),
    outline: { style: cs.outlineStyle, width: cs.outlineWidth, color: cs.outlineColor, offset: cs.outlineOffset },
    boxShadow: cs.boxShadow === "none" ? "" : cs.boxShadow.slice(0, 60),
    ringContrast: contrast ? Math.round(contrast * 100) / 100 : null,
    ringEl: ring === el ? "self" : "label",
  };
};

/** Runs inside the page: legibility and density of what is in the first viewport. */
export const viewportTextFn = () => {
  const vw = window.innerWidth, vh = window.innerHeight;
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let chars = 0, words = 0;
  const hist = {};
  const lines = [];
  while (walker.nextNode()) {
    const node = walker.currentNode;
    const text = node.textContent.replace(/\s+/g, " ").trim();
    if (!text) continue;
    const p = node.parentElement;
    if (!p || /^(SCRIPT|STYLE|NOSCRIPT)$/.test(p.tagName)) continue;
    const cs = getComputedStyle(p);
    if (cs.visibility === "hidden" || cs.display === "none" || parseFloat(cs.opacity) === 0) continue;
    const range = document.createRange();
    range.selectNodeContents(node);
    const rects = [...range.getClientRects()].filter((q) => q.width > 1 && q.height > 1);
    if (!rects.length) continue;
    if (!rects.some((q) => q.bottom > 0 && q.top < vh && q.right > 0 && q.left < vw)) continue;
    if (p.closest("dialog:not([open])")) continue;
    const fs = Math.round(parseFloat(cs.fontSize) * 10) / 10;
    chars += text.length;
    words += text.split(" ").length;
    hist[fs] = (hist[fs] || 0) + text.length;
    if (lines.length < 400) lines.push(text);
  }
  const share = (lt) => Object.entries(hist).filter(([k]) => parseFloat(k) < lt).reduce((s, [, v]) => s + v, 0) / (chars || 1);
  return { chars, words, hist, shareLt12: Math.round(share(12) * 1000) / 10, shareLt13: Math.round(share(13) * 1000) / 10, shareLt14: Math.round(share(14) * 1000) / 10, text: lines.join(" | ").slice(0, 3000) };
};

/** CDP accessibility tree statistics. */
export async function axStats(ctx, page) {
  const cdp = await ctx.newCDPSession(page);
  await cdp.send("Accessibility.enable");
  const { nodes } = await cdp.send("Accessibility.getFullAXTree");
  const roles = {};
  const INTERACTIVE = new Set(["button", "link", "textbox", "checkbox", "radio", "combobox", "slider", "switch", "tab", "menuitem", "spinbutton", "searchbox", "listbox", "option", "img", "table", "dialog", "figure"]);
  const unnamed = [];
  for (const n of nodes) {
    if (n.ignored) continue;
    const role = n.role?.value;
    if (!role) continue;
    roles[role] = (roles[role] || 0) + 1;
    const name = (n.name?.value ?? "").trim();
    if (INTERACTIVE.has(role) && !name) unnamed.push({ role, nodeId: n.nodeId, backendDOMNodeId: n.backendDOMNodeId });
  }
  await cdp.detach();
  const unnamedByRole = {};
  for (const u of unnamed) unnamedByRole[u.role] = (unnamedByRole[u.role] || 0) + 1;
  return { roles, unnamedByRole, nodeCount: nodes.length };
}

/** Keystroke-level model operators (Card, Moran, Newell 1980; Kieras 2001 values). Seconds. */
export const KLM = { K: 0.28, P: 1.1, B: 0.1, H: 0.4, M: 1.35 };
