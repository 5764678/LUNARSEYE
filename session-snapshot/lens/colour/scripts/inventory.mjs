// LUNARSEYE colour lens - step 1 INVENTORY (measured computed colours, effective backgrounds, borders,
// SVG marks, focus ring, hover/active/focus states, screenshots).
//   node inventory.mjs <desktop|mobile> [light] [only=overview,terrain]
// Read-only on the product: every non-GET request is aborted. One page at a time, >= 2 s between loads.
import { createRequire } from "node:module";
const require = createRequire("/opt/node22/lib/node_modules/");
const { chromium } = require("playwright");
import fs from "node:fs";

const ROOT = "/tmp/claude-0/s/394161030896/scratchpad/lens/colour";
const INV = `${ROOT}/inv`;
const SHOTS = `${ROOT}/shots`;
fs.mkdirSync(INV, { recursive: true });
fs.mkdirSync(SHOTS, { recursive: true });

const BASE = "https://lunarseye.onrender.com";
const args = process.argv.slice(2);
const VP = args[0] || "desktop";
const THEME = args.includes("light") ? "light" : args.includes("lightdark3d") ? "lightdark3d" : "dark";
const only = (args.find((a) => a.startsWith("only=")) || "").replace("only=", "").split(",").filter(Boolean);

const PAGES = [
  ["overview", "/", ".lane svg"],
  ["illumination", "/illumination", "svg.sky-chart"],
  ["terrain", "/terrain", "table.data"],
  ["compare", "/compare", ".recommendation"],
  ["data", "/data", ".page, .card"],
].filter(([n]) => !only.length || only.includes(n));

const CTX =
  VP === "desktop"
    ? { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 }
    : { viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true };
const ARGS = ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--no-sandbox", "--enable-webgl", "--use-gl=angle"];

const TOKENS = [
  "bg", "panel", "panel-raised", "hover", "plate", "hud", "scrim", "fg", "muted", "fg-hot", "fg-press", "on-fg", "line", "line-strong",
  "control-line", "control-line-hover", "focus", "sun", "earth", "horizon", "terrain-fill", "ok", "critical", "caution", "on-caution",
  "ev-observation", "ev-derived_product", "ev-model", "ev-calculation", "ev-assumption", "ev-placeholder", "scene-terrain",
  "site-marker", "site-marker-selected", "site-halo",
];

// ---- optional theme override (light proof). Applied BEFORE the app mounts so WebGL reads the new tokens.
let THEME_CSS = "";
if (THEME !== "dark") {
  const f = THEME === "lightdark3d" ? `${ROOT}/light/light-tokens-dark3d.css` : `${ROOT}/light/light-tokens.css`;
  THEME_CSS = fs.readFileSync(f, "utf8");
}

const HELPERS = `
window.__L = (() => {
  const parse = (s) => {
    if (!s) return null; s = s.trim();
    if (s === "transparent") return [0,0,0,0];
    let m = s.match(/^rgba?\\(\\s*([-\\d.e]+)[\\s,]+([-\\d.e]+)[\\s,]+([-\\d.e]+)(?:\\s*[,/]\\s*([-\\d.e]+)(%?))?\\s*\\)$/i);
    if (m) { let a = m[4] === undefined ? 1 : parseFloat(m[4]); if (m[5] === "%") a /= 100; return [parseFloat(m[1]), parseFloat(m[2]), parseFloat(m[3]), a]; }
    m = s.match(/^color\\(\\s*srgb\\s+([-\\d.e]+)\\s+([-\\d.e]+)\\s+([-\\d.e]+)(?:\\s*\\/\\s*([-\\d.e]+)(%?))?\\s*\\)$/i);
    if (m) { let a = m[4] === undefined ? 1 : parseFloat(m[4]); if (m[5] === "%") a /= 100; return [parseFloat(m[1])*255, parseFloat(m[2])*255, parseFloat(m[3])*255, a]; }
    return null;
  };
  const over = (fg, bg) => { const a = fg[3]; return [fg[0]*a + bg[0]*(1-a), fg[1]*a + bg[1]*(1-a), fg[2]*a + bg[2]*(1-a)]; };
  const lerp = (b, x, o) => [b[0]*(1-o)+x[0]*o, b[1]*(1-o)+x[1]*o, b[2]*(1-o)+x[2]*o];
  const hex = (c) => "#" + c.slice(0,3).map(v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, "0")).join("");
  const cn = (e) => { const c = (e.className && e.className.baseVal !== undefined) ? e.className.baseVal : e.className; return (typeof c === "string" ? c : "").trim().split(/\\s+/).filter(Boolean); };
  const sel = (e) => e.tagName.toLowerCase() + (e.id ? "#" + e.id : "") + cn(e).slice(0, 3).map(c => "." + c).join("");
  const chain = (el) => { const a = []; for (let e = el; e; e = e.parentElement) a.unshift(e); return a; };
  // Effective background (and optionally a foreground colour) of el, compositing ancestors like a browser:
  // each ancestor's background-color over the backdrop; an ancestor with opacity < 1 is a group that is
  // blended back over the backdrop it started on.
  const effective = (el, fgStr, fgAlphaMul) => {
    let cur = [255, 255, 255]; const groups = []; const flags = new Set(); let opProd = 1;
    for (const e of chain(el)) {
      const cs = getComputedStyle(e);
      const o = parseFloat(cs.opacity);
      if (o < 1) { groups.push({ backdrop: cur.slice(), o }); opProd *= o; }
      const bg = parse(cs.backgroundColor);
      if (bg && bg[3] > 0) cur = over(bg, cur);
      if (cs.backgroundImage && cs.backgroundImage !== "none") flags.add("bg-" + (cs.backgroundImage.includes("gradient") ? "gradient" : "image") + "@" + (cn(e)[0] || e.tagName.toLowerCase()));
      if (e.tagName === "CANVAS") flags.add("canvas");
    }
    let fg = null;
    if (fgStr) { const p = parse(fgStr); if (p) { p[3] = p[3] * (fgAlphaMul === undefined ? 1 : fgAlphaMul); fg = over(p, cur); } }
    for (let i = groups.length - 1; i >= 0; i--) { cur = lerp(groups[i].backdrop, cur, groups[i].o); if (fg) fg = lerp(groups[i].backdrop, fg, groups[i].o); }
    return { bg: cur, fg, flags: [...flags], opacity: opProd };
  };
  const region = (el) => el.closest("dialog") ? "drawer" : el.closest(".topbar") ? "topbar" : el.closest(".sidebar") ? "sidebar" : el.closest(".hud") ? "hud" : el.closest(".scene-tools") ? "scene-tools"
    : el.closest(".at-cursor") ? "at-cursor" : el.closest(".lanes-grid,.timeline,.track") ? "timeline" : el.closest(".side") ? "summary" : el.closest(".sky-chart-wrap") ? "sky-chart"
    : el.closest(".recommendation") ? "recommendation" : el.closest("table.compare") ? "compare-table" : el.closest(".card") ? "card" : el.closest(".intro") ? "intro" : "main";
  const behind = (el, r) => {
    const x = Math.min(Math.max(r.left + r.width / 2, 1), innerWidth - 1), y = r.top + r.height / 2;
    if (y < 0 || y > innerHeight) return null;
    const list = document.elementsFromPoint(x, y); const found = new Set(); let seen = false;
    for (const e of list) { if (e === el || el.contains(e)) { seen = true; continue; } if (!seen) continue; if (e.tagName === "CANVAS") found.add("canvas"); else if (e.tagName === "IMG" || e.tagName === "VIDEO") found.add(e.tagName.toLowerCase()); }
    return found.size ? [...found] : null;
  };
  return { parse, over, lerp, hex, cn, sel, chain, effective, region, behind };
})();
`;

const COLLECT = () => {
  const L = window.__L;
  const out = { texts: [], svg: [], borders: [], graphics: [], decos: [], shadows: [] };
  const skip = new Set(["script", "style", "noscript", "title", "head", "meta", "link", "path", "line", "circle", "rect", "g", "defs", "svg", "polygon", "polyline", "ellipse", "clippath", "use"]);
  for (const el of document.querySelectorAll("body *")) {
    const tag = el.tagName.toLowerCase();
    if (skip.has(tag)) continue;
    const cs = getComputedStyle(el);
    if (cs.display === "none" || cs.visibility === "hidden") continue;
    const r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) continue;
    if (cs.clipPath && cs.clipPath !== "none" && r.width <= 1.5) continue;
    const isSvg = el instanceof SVGElement;
    let txt = "";
    for (const n of el.childNodes) if (n.nodeType === 3) txt += n.nodeValue;
    txt = txt.replace(/\s+/g, " ").trim();
    let kind = "text", colorStr = isSvg ? cs.fill : cs.color, alphaMul = isSvg ? parseFloat(cs.fillOpacity) : 1;
    if (tag === "input" && ["text", "number", "search", ""].includes(el.type || "")) {
      if (!el.value && el.placeholder) { txt = el.placeholder; kind = "placeholder"; const ps = getComputedStyle(el, "::placeholder"); colorStr = ps.color; alphaMul = parseFloat(ps.opacity); }
      else if (el.value) { txt = el.value; kind = "input-value"; }
    }
    // text decoration (links, dotted underline of inspectable numbers)
    if (cs.textDecorationLine && cs.textDecorationLine !== "none" && txt) {
      const e = L.effective(el, cs.textDecorationColor);
      out.decos.push({ sel: L.sel(el), region: L.region(el), line: cs.textDecorationLine, style: cs.textDecorationStyle, thick: cs.textDecorationThickness, color: L.hex(e.fg), bg: L.hex(e.bg), text: txt.slice(0, 30) });
    }
    // borders
    const sides = ["Top", "Right", "Bottom", "Left"];
    const bw = sides.map(s => parseFloat(cs["border" + s + "Width"]) * (cs["border" + s + "Style"] === "none" ? 0 : 1));
    if (Math.max(...bw) >= 1 && !isSvg) {
      const colors = sides.map(s => cs["border" + s + "Color"]);
      const own = L.effective(el, colors[0]);
      const par = el.parentElement ? L.effective(el.parentElement) : { bg: [255,255,255] };
      // border is painted over the element's own background; compare against both inside and outside
      const bcol = L.effective(el, colors[bw.indexOf(Math.max(...bw))]);
      out.borders.push({ sel: L.sel(el), region: L.region(el), width: Math.max(...bw), style: cs.borderTopStyle !== "none" ? cs.borderTopStyle : cs.borderBottomStyle, color: L.hex(bcol.fg), inside: L.hex(own.bg), outside: L.hex(par.bg), radius: cs.borderTopLeftRadius, w: Math.round(r.width), h: Math.round(r.height) });
    }
    // inset ring shadows (selected state) and other shadows
    if (cs.boxShadow && cs.boxShadow !== "none") {
      const cols = cs.boxShadow.match(/(?:rgba?|color)\([^)]*\)/g) || [];
      const e = L.effective(el);
      out.shadows.push({ sel: L.sel(el), region: L.region(el), raw: cs.boxShadow.slice(0, 120), colors: cols.map(c => { const p = L.parse(c); return p ? L.hex(L.over(p, e.bg)) + (p[3] < 1 ? "@" + p[3].toFixed(2) : "") : c; }), bg: L.hex(e.bg) });
    }
    // small filled things = graphical marks (swatches, bars, dots, checkbox)
    const bgc = L.parse(cs.backgroundColor);
    if (bgc && bgc[3] > 0 && Math.min(r.width, r.height) <= 40 && !isSvg && !el.closest(".sr-only")) {
      const e = L.effective(el, cs.backgroundColor);
      const par = el.parentElement ? L.effective(el.parentElement) : { bg: [255,255,255] };
      out.graphics.push({ sel: L.sel(el), region: L.region(el), color: L.hex(e.fg), outside: L.hex(par.bg), w: Math.round(r.width), h: Math.round(r.height) });
    }
    for (const pseudo of ["::before", "::after"]) {
      const ps = getComputedStyle(el, pseudo);
      if (ps.content && ps.content !== "none" && ps.content !== "normal") {
        const pb = L.parse(ps.backgroundColor);
        const w = parseFloat(ps.width), h = parseFloat(ps.height);
        if (pb && pb[3] > 0 && w > 0 && h > 0) {
          const par = L.effective(el);
          out.graphics.push({ sel: L.sel(el) + pseudo, region: L.region(el), color: L.hex(L.over(pb, par.bg)), outside: L.hex(par.bg), w, h });
        }
      }
    }
    if (!txt) continue;
    const eff = L.effective(el, colorStr, alphaMul);
    const fs = parseFloat(cs.fontSize);
    const fw = parseInt(cs.fontWeight, 10) || 400;
    const dis = !!(el.disabled || el.getAttribute("aria-disabled") === "true" || el.closest(":disabled"));
    out.texts.push({
      sel: L.sel(el), region: L.region(el), kind, text: txt.slice(0, 44), tag,
      fg: L.hex(eff.fg), bg: L.hex(eff.bg), fs, fw, fam: (cs.fontFamily || "").split(",")[0].replace(/["']/g, "").slice(0, 24),
      flags: eff.flags, opacity: +eff.opacity.toFixed(3), disabled: dis,
      behind: L.behind(el, r), rect: [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)],
      upper: cs.textTransform, ls: cs.letterSpacing,
    });
  }
  // SVG marks (paths, lines, circles, rects, polygons)
  for (const el of document.querySelectorAll("svg path, svg line, svg circle, svg rect, svg polygon, svg polyline, svg ellipse")) {
    const cs = getComputedStyle(el);
    if (cs.display === "none" || cs.visibility === "hidden") continue;
    const owner = el.ownerSVGElement;
    if (owner && owner.closest("[aria-hidden='true']") && !el.closest(".lane,.sky-chart,.disk-view")) { /* icons: keep anyway below */ }
    const r = el.getBoundingClientRect();
    if (r.width === 0 && r.height === 0) continue;
    const e = L.effective(owner || el);
    const fillStr = cs.fill, strokeStr = cs.stroke;
    const op = parseFloat(cs.opacity);
    const rec = { sel: L.sel(el), svg: owner ? L.sel(owner) : "", region: L.region(el), bg: L.hex(e.bg), sw: parseFloat(cs.strokeWidth), dash: cs.strokeDasharray === "none" ? "" : cs.strokeDasharray, op };
    const f = L.parse(fillStr), s = L.parse(strokeStr);
    if (f && f[3] > 0 && fillStr !== "none") { f[3] *= parseFloat(cs.fillOpacity) * op; rec.fill = L.hex(L.over(f, e.bg)); rec.fillRaw = fillStr; rec.fillOp = +(parseFloat(cs.fillOpacity) * op).toFixed(3); }
    if (s && s[3] > 0 && strokeStr !== "none" && rec.sw > 0) { s[3] *= parseFloat(cs.strokeOpacity) * op; rec.stroke = L.hex(L.over(s, e.bg)); rec.strokeRaw = strokeStr; rec.strokeOp = +(parseFloat(cs.strokeOpacity) * op).toFixed(3); }
    if (rec.fill || rec.stroke) out.svg.push(rec);
  }
  return out;
};

const READ_STATE = (selector) => {
  const L = window.__L;
  const el = document.querySelector(selector);
  if (!el) return null;
  const cs = getComputedStyle(el);
  const e = L.effective(el, cs.color);
  const bd = L.effective(el, cs.borderTopColor);
  const dc = L.effective(el, cs.textDecorationColor);
  const par = el.parentElement ? L.effective(el.parentElement) : { bg: [255,255,255] };
  return {
    selector, text: (el.textContent || "").trim().replace(/\s+/g, " ").slice(0, 30), fg: L.hex(e.fg), bg: L.hex(e.bg), border: L.hex(bd.fg), borderW: cs.borderTopWidth,
    deco: cs.textDecorationLine === "none" ? "" : L.hex(dc.fg) + " " + cs.textDecorationStyle, outline: cs.outlineStyle === "none" ? "" : cs.outlineWidth + " " + cs.outlineStyle + " " + L.hex(L.effective(el, cs.outlineColor).fg) + " off " + cs.outlineOffset,
    shadow: cs.boxShadow === "none" ? "" : cs.boxShadow.slice(0, 80), filter: cs.filter, opacity: cs.opacity, outside: L.hex(par.bg), transform: cs.transform === "none" ? "" : cs.transform,
  };
};

const FOCUS_READ = () => {
  const L = window.__L;
  const el = document.activeElement;
  if (!el || el === document.body) return null;
  const cs = getComputedStyle(el);
  const par = el.parentElement ? L.effective(el.parentElement) : { bg: [255,255,255] };
  const oc = L.effective(el, cs.outlineColor);
  // :has() ring on chips: the wrapping .chip carries the outline
  const chip = el.closest(".chip");
  const ccs = chip ? getComputedStyle(chip) : null;
  const co = chip ? L.effective(chip, ccs.outlineColor) : null;
  return {
    sel: L.sel(el), text: (el.textContent || el.getAttribute("aria-label") || el.value || "").trim().replace(/\s+/g, " ").slice(0, 28),
    outline: cs.outlineStyle === "none" ? "" : `${cs.outlineWidth} ${cs.outlineStyle} ${L.hex(oc.fg)} off ${cs.outlineOffset}`, outlineAlpha: cs.outlineColor,
    chipOutline: ccs && ccs.outlineStyle !== "none" ? `${ccs.outlineWidth} ${ccs.outlineStyle} ${L.hex(co.fg)} off ${ccs.outlineOffset}` : "",
    shadow: cs.boxShadow === "none" ? "" : cs.boxShadow.slice(0, 80), outside: L.hex(par.bg), insideBg: L.hex(L.effective(el).bg),
  };
};

const HOVER_TARGETS = [
  ["nav-link", `.topbar nav a:not([aria-current="page"])`],
  ["nav-link-current", `.topbar nav a[aria-current="page"]`],
  ["btn", `.btn:not(.primary):not(.small)`],
  ["btn-primary", `.btn.primary`],
  ["segmented-off", `.segmented button[aria-pressed="false"]`],
  ["segmented-on", `.segmented button[aria-pressed="true"]`],
  ["site-row", `.site[aria-pressed="false"]`],
  ["site-row-selected", `.site[aria-pressed="true"]`],
  ["ev-calc", `button.ev-calculation`],
  ["ev-derived", `button.ev-derived_product`],
  ["ev-model", `button.ev-model`],
  ["ev-assumption", `button.ev-assumption`],
  ["ev-placeholder", `button.ev-placeholder`],
  ["ev-observation", `button.ev-observation`],
  ["inspect-number", `.inspect`],
  ["link", `main a, .main a, dialog a`],
  ["chip-off", `.chip:not(.on)`],
  ["chip-on", `.chip.on`],
  ["field-input", `.field input`],
  ["summary", `details.more > summary, .hud-note summary`],
];

async function main() {
  const browser = await chromium.launch({ args: ARGS });
  const ctx = await browser.newContext({ ...CTX, locale: "en-GB" });
  const page = await ctx.newPage();
  const blocked = [];
  await page.route("**/*", (route) => {
    const m = route.request().method();
    if (m !== "GET" && m !== "HEAD" && m !== "OPTIONS") { blocked.push(m + " " + route.request().url()); return route.abort(); }
    return route.continue();
  });
  if (THEME_CSS) {
    await page.addInitScript((css) => {
      const apply = () => {
        document.documentElement.setAttribute("data-theme", "light");
        const s = document.createElement("style"); s.id = "lens-theme"; s.textContent = css; (document.head || document.documentElement).appendChild(s);
      };
      apply();
      // Next.js may replace <head> during hydration: re-attach if removed
      new MutationObserver(() => { if (!document.getElementById("lens-theme")) apply(); }).observe(document.documentElement, { childList: true, subtree: true });
    }, THEME_CSS);
  }
  const cdp = await ctx.newCDPSession(page);
  await cdp.send("DOM.enable"); await cdp.send("CSS.enable");

  for (const [name, path, readySel] of PAGES) {
    const t0 = Date.now();
    console.log(`[${VP}/${THEME}] ${name} ...`);
    await page.goto(BASE + path, { waitUntil: "domcontentloaded", timeout: 90000 }).catch((e) => console.log("goto:", String(e).slice(0, 160)));
    await page.waitForSelector(readySel, { timeout: 90000 }).catch(() => console.log("ready selector timeout:", readySel));
    await page.waitForTimeout(name === "overview" || name === "terrain" ? 6000 : 2500); // WebGL textures, fonts
    await page.evaluate(HELPERS);
    const result = { page: name, vp: VP, theme: THEME, url: BASE + path, viewport: CTX.viewport };
    result.tokens = await page.evaluate((names) => {
      const L = window.__L; const probe = document.createElement("span"); document.body.appendChild(probe); const o = {};
      for (const n of names) { probe.style.color = ""; probe.style.color = `var(--${n})`; const c = getComputedStyle(probe).color; const p = L.parse(c); o[n] = p ? { hex: L.hex(p), alpha: +p[3].toFixed(3), raw: c } : { raw: c }; }
      probe.remove();
      const rs = getComputedStyle(document.documentElement);
      o.__colorScheme = rs.colorScheme; o.__themeColorMeta = (document.querySelector('meta[name="theme-color"]') || {}).content || null;
      return o;
    }, TOKENS);
    result.collected = await page.evaluate(COLLECT);
    result.docHeight = await page.evaluate(() => document.documentElement.scrollHeight);

    if (VP === "desktop") {
      // focus ring: Tab through the first 16 stops
      result.focus = [];
      await page.mouse.move(2, 2);
      for (let i = 0; i < 16; i++) { await page.keyboard.press("Tab"); const f = await page.evaluate(FOCUS_READ); if (f) result.focus.push(f); }
      // chips on compare: focus-visible ring is drawn on the wrapper
      if (name === "compare") { await page.evaluate(() => { const i = document.querySelector(".chip input"); if (i) i.focus(); }); const f = await page.evaluate(FOCUS_READ); if (f) result.focus.push({ ...f, note: "chip checkbox" }); }
      if (name === "terrain" || name === "illumination") { /* number inputs on terrain */ await page.evaluate(() => { const i = document.querySelector(".field input"); if (i) i.focus(); }); const f = await page.evaluate(FOCUS_READ); if (f) result.focus.push({ ...f, note: "text field" }); }
      await page.evaluate(() => document.activeElement && document.activeElement.blur && document.activeElement.blur());
      // hover / active / focus-visible states, forced through CDP (no clicks, no side effects)
      result.states = {};
      const { root } = await cdp.send("DOM.getDocument", { depth: 0 });
      for (const [label, selector] of HOVER_TARGETS) {
        const first = selector.split(",")[0].trim();
        const { nodeId } = await cdp.send("DOM.querySelector", { nodeId: root.nodeId, selector: selector });
        if (!nodeId) continue;
        const rec = {};
        rec.rest = await page.evaluate(READ_STATE, selector);
        for (const st of ["hover", "active", "focus-visible"]) {
          try {
            await cdp.send("CSS.forcePseudoState", { nodeId, forcedPseudoClasses: st === "focus-visible" ? ["focus", "focus-visible"] : [st] });
            rec[st] = await page.evaluate(READ_STATE, selector);
          } catch (e) { rec[st] = { error: String(e).slice(0, 80) }; }
          await cdp.send("CSS.forcePseudoState", { nodeId, forcedPseudoClasses: [] });
        }
        result.states[label] = rec;
      }
    }

    // ---- screenshots (dsf 2). Overlays hidden for the canvas-only version so the pixels BEHIND text can be sampled.
    const tag = `${THEME}-${VP}-${name}`;
    if (THEME === "dark" || name === "overview" || name === "illumination" || name === "compare" || name === "terrain") {
      await page.screenshot({ path: `${SHOTS}/${tag}-fold.png` });
    }
    if (THEME === "dark" || THEME === "light" || THEME === "lightdark3d") {
      const crop = async (selector, file, opts = {}) => {
        const loc = page.locator(selector).first();
        if (!(await loc.count())) return;
        try { await loc.scrollIntoViewIfNeeded({ timeout: 15000 }); await page.waitForTimeout(250); await loc.screenshot({ path: `${SHOTS}/${tag}-${file}.png`, timeout: 30000 }); }
        catch (e) { console.log("crop fail", file, String(e).slice(0, 100)); }
      };
      if (name === "overview") {
        await crop(".globe", "globe");
        await page.addStyleTag({ content: ".hud,.scene-tools,.scene-overlay{visibility:hidden!important}" });
        await page.waitForTimeout(400);
        await crop(".globe", "globe-nohud");
        result.globeBox = await page.evaluate(() => { const g = document.querySelector(".globe").getBoundingClientRect(); const h = document.querySelector(".hud"); const hb = h ? h.getBoundingClientRect() : null; return { globe: [g.left, g.top, g.width, g.height], hud: hb ? [hb.left, hb.top, hb.width, hb.height] : null }; });
        await page.evaluate(() => { for (const s of document.querySelectorAll("style")) if ((s.textContent || "").includes("visibility:hidden!important")) s.remove(); });
        await crop(".side", "summary");
        await crop(".lanes-grid", "lanes");
        await crop(".at-cursor", "atcursor");
        await crop(".intro", "intro");
      } else if (name === "illumination") {
        await crop("svg.sky-chart", "skychart");
        await crop(".card", "card1");
        await crop(".cols", "tables");
      } else if (name === "terrain") {
        await crop(".terrain-view", "terrainview");
        result.terrainBox = await page.evaluate(() => { const g = document.querySelector(".terrain-view").getBoundingClientRect(); const o = [...document.querySelectorAll(".scene-overlay > *")].map(e => { const b = e.getBoundingClientRect(); return [b.left, b.top, b.width, b.height]; }); return { view: [g.left, g.top, g.width, g.height], overlays: o }; });
        await page.addStyleTag({ content: ".hud,.scene-tools,.scene-overlay{visibility:hidden!important}" });
        await page.waitForTimeout(400);
        await crop(".terrain-view", "terrainview-nohud");
        await page.evaluate(() => { for (const s of document.querySelectorAll("style")) if ((s.textContent || "").includes("visibility:hidden!important")) s.remove(); });
        await crop(".cols", "tables");
      } else if (name === "compare") {
        await crop(".recommendation", "recommendation");
        await crop("table.compare", "comparetable");
        await crop("table.ranking", "ranking");
      } else if (name === "data") {
        await crop("main, .main", "main");
      }
      if (VP === "mobile") {
        await page.screenshot({ path: `${SHOTS}/${tag}-full.png`, fullPage: true }).catch(() => {});
      }
    }
    // evidence drawer once (overview, desktop, dark): client-only dialog
    if (VP === "desktop" && name === "overview" && THEME === "dark") {
      try {
        await page.locator("button.ev-calculation").first().click({ timeout: 15000 });
        await page.waitForTimeout(700);
        result.drawer = (await page.evaluate(COLLECT)).texts.filter((t) => t.region === "drawer");
        await page.screenshot({ path: `${SHOTS}/${tag}-drawer.png` });
        await page.keyboard.press("Escape");
      } catch (e) { console.log("drawer fail", String(e).slice(0, 100)); }
    }
    result.blocked = blocked.slice();
    fs.writeFileSync(`${INV}/${tag}.json`, JSON.stringify(result));
    console.log(`  saved ${tag}.json  texts=${result.collected.texts.length} svg=${result.collected.svg.length} borders=${result.collected.borders.length} (${((Date.now() - t0) / 1000).toFixed(1)}s)`);
    await page.waitForTimeout(2000);
  }
  await browser.close();
  console.log("blocked non-GET requests:", blocked.length ? blocked : "none");
}
main().catch((e) => { console.error("FATAL", e); process.exit(1); });
