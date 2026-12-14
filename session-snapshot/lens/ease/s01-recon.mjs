// S01: structural recon of all 5 pages on desktop (1440x900): landmarks, headings, names, titles,
// focusable order, first-viewport density. One page at a time, 2 s between navigations.
import { launch, newCtx, attachLogs, save, waitReady, interactiveSnapshotFn, viewportTextFn, axStats, BASE, SHOTS, JSON_DIR, sleep } from "./lib.mjs";
import fs from "node:fs";

const PAGES = ["/", "/illumination", "/terrain", "/compare", "/data"];
const browser = await launch();
const ctx = await newCtx(browser, "desktop");
const page = await ctx.newPage();
const log = attachLogs(page);
const result = {};

for (const path of PAGES) {
  const t0 = Date.now();
  await page.goto(BASE + path, { waitUntil: "domcontentloaded", timeout: 120000 });
  try { await waitReady(page, path, 120000); } catch (e) { console.log("not ready", path, String(e).slice(0, 80)); }
  await sleep(2000);
  const readyMs = Date.now() - t0;
  const name = path === "/" ? "overview" : path.slice(1);
  const aria = await page.locator("body").ariaSnapshot();
  fs.writeFileSync(`${JSON_DIR}/aria-${name}-desktop.yml`, aria);
  const structure = await page.evaluate(() => {
    const q = (s) => [...document.querySelectorAll(s)];
    const text = (e) => e.textContent.trim().replace(/\s+/g, " ").slice(0, 70);
    const mainEl = document.querySelector("main");
    const focusables = q('a[href],button,input,select,textarea,summary,[tabindex]:not([tabindex="-1"])').filter((e) => { const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return cs.visibility !== "hidden" && cs.display !== "none" && (r.width > 0 || e.matches("input")); });
    const idxMain = focusables.findIndex((e) => mainEl && mainEl.contains(e));
    const idxSlider = focusables.findIndex((e) => e.getAttribute("role") === "slider");
    const idxPlay = focusables.findIndex((e) => /^(Play|Pause)$/.test(e.textContent.trim()));
    return {
      title: document.title,
      lang: document.documentElement.lang,
      viewportMeta: document.querySelector('meta[name="viewport"]')?.content ?? null,
      landmarks: q("header,nav,main,aside,footer,[role=banner],[role=navigation],[role=main],[role=complementary],[role=contentinfo],[role=region],section[aria-label],section[aria-labelledby],form,[role=search]").map((e) => `${e.tagName.toLowerCase()}${e.getAttribute("aria-label") ? `[${e.getAttribute("aria-label")}]` : ""}`),
      headings: q("h1,h2,h3,h4,h5,h6").map((h) => ({ level: h.tagName, text: text(h), srOnly: !!h.className.toString().match(/sr-only/) || (h.getBoundingClientRect().width <= 1) })),
      canvases: q("canvas").map((c) => ({ ariaLabel: c.getAttribute("aria-label"), role: c.getAttribute("role"), tabindex: c.getAttribute("tabindex"), w: c.width, h: c.height, touchAction: getComputedStyle(c).touchAction, wrapperTouchAction: getComputedStyle(c.parentElement).touchAction, fallbackText: c.textContent.trim().slice(0, 40) })),
      svgsNotInButtons: q("svg").filter((s) => !s.closest("button,a")).map((s) => ({ label: s.getAttribute("aria-label"), role: s.getAttribute("role"), hidden: s.getAttribute("aria-hidden"), cls: String(s.getAttribute("class") || "").slice(0, 30), hasTitle: !!s.querySelector("title"), w: Math.round(s.getBoundingClientRect().width), h: Math.round(s.getBoundingClientRect().height) })),
      liveRegions: q("[aria-live],[role=status],[role=alert],[role=log],next-route-announcer").map((e) => ({ tag: e.tagName.toLowerCase(), role: e.getAttribute("role"), live: e.getAttribute("aria-live"), text: text(e) })),
      skipLinks: q("a[href^='#']").map((a) => text(a)),
      tables: q("table").map((t) => ({ caption: t.querySelector("caption")?.textContent.trim().slice(0, 60) ?? null, rows: t.rows.length, hasTh: !!t.querySelector("th"), scopeTh: q("th[scope]").length })),
      inputs: q("input,select,textarea").map((i) => ({ type: i.type, labelled: !!(i.labels && i.labels.length) || !!i.getAttribute("aria-label") })),
      titleAttrs: q("[title]").length,
      titleAttrSamples: q("[title]").slice(0, 6).map((e) => `${e.tagName.toLowerCase()}:${(e.getAttribute("title") || "").slice(0, 50)}`),
      brandIsLink: !!document.querySelector(".brand a, a .brand"),
      brandTag: document.querySelector(".brand")?.tagName.toLowerCase() ?? null,
      scrollContainers: q("*").filter((e) => { const cs = getComputedStyle(e); return (cs.overflowY === "auto" || cs.overflowY === "scroll") && e.scrollHeight > e.clientHeight + 2; }).map((e) => ({ tag: e.tagName.toLowerCase(), cls: String(e.className).split(" ")[0], scrollH: e.scrollHeight, clientH: e.clientHeight })),
      docScroll: { sh: document.documentElement.scrollHeight, ch: document.documentElement.clientHeight },
      focusableCount: focusables.length,
      focusableBeforeMain: idxMain,
      focusableBeforeSlider: idxSlider,
      focusableBeforePlay: idxPlay,
      stickyFixed: q("*").filter((e) => /(sticky|fixed)/.test(getComputedStyle(e).position)).map((e) => `${e.tagName.toLowerCase()}.${String(e.className).split(" ")[0]}:${getComputedStyle(e).position}`).slice(0, 8),
      docTextChars: document.body.innerText.length,
      nextAnnouncer: (() => { const a = document.querySelector("next-route-announcer"); try { return a?.shadowRoot?.querySelector("[aria-live]")?.textContent ?? null; } catch { return null; } })(),
    };
  });
  const inter = await page.evaluate(interactiveSnapshotFn);
  const vis = inter.filter((i) => i.visible);
  const inVp = vis.filter((i) => i.inViewport);
  const byRegion = {};
  for (const i of inVp) byRegion[i.region] = (byRegion[i.region] || 0) + 1;
  const sizes = {
    total: vis.length,
    lt24: vis.filter((i) => i.tag !== "canvas" && (i.h < 24 || i.w < 24)).length,
    lt32: vis.filter((i) => i.tag !== "canvas" && (i.h < 32 || i.w < 32)).length,
    lt44: vis.filter((i) => i.tag !== "canvas" && (i.h < 44 || i.w < 44)).length,
  };
  const vt = await page.evaluate(viewportTextFn);
  const ax = await axStats(ctx, page);
  await page.screenshot({ path: `${SHOTS}/recon-${name}-desktop-fold.png` });
  result[name] = { path, readyMs, structure, interactiveInViewport: inVp.length, interactiveInViewportByRegion: byRegion, desktopSizes: sizes, viewportText: { ...vt, text: vt.text.slice(0, 1200) }, ax, interactiveSample: vis.slice(0, 400).map((i) => ({ t: i.tag, c: i.cls.split(" ")[0], n: i.name.slice(0, 40), w: i.w, h: i.h, r: i.region, vp: i.inViewport })) };
  console.log(name, "ready", readyMs, "ms; focusable", structure.focusableCount, "beforeMain", structure.focusableBeforeMain, "beforeSlider", structure.focusableBeforeSlider, "inViewport", inVp.length, JSON.stringify(byRegion), "title:", structure.title, "unnamed:", JSON.stringify(ax.unnamedByRole));
  await sleep(1600);
}
result._logs = log;
save("s01-recon", result);
await browser.close();
