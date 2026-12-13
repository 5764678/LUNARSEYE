// FUN-lens playtest, part 2 (continues the session after playtest.mjs crashed on a stray modal):
// Terrain pins + threshold typing, Compare "what would you land on" toy, Data page. Read-only; GET + UI clicks only.
import { BASE, OUT, sleep, Session, launch } from "./lib.mjs";
import { execFileSync } from "node:child_process";
import fs from "node:fs";

fs.mkdirSync(`${OUT}/shots`, { recursive: true });
const py = (script, args) => JSON.parse(execFileSync("python3", ["-I", `${OUT}/${script}`, ...args.map(String)], { encoding: "utf8" }));
const diff = (a, b) => { try { return py("imgdiff.py", [a, b]); } catch (e) { return { diff_error: String(e).slice(0, 80) }; } };
const detect = (png, w, h) => py("detect_markers.py", [png, 0, 0, w, h]);

const { browser, ctx } = await launch({ dsf: 1 });
const page = await ctx.newPage();
await page.addInitScript(() => {
  window.__lt = [];
  try { new PerformanceObserver((l) => l.getEntries().forEach((e) => window.__lt.push([e.startTime, e.duration]))).observe({ type: "longtask", buffered: true }); } catch (e) {}
});
const S = new Session("playtest2", page);
const note = (kind, text, extra) => S.add(kind, text, extra);
const box = (sel) => page.evaluate((s) => { const r = document.querySelector(s)?.getBoundingClientRect(); return r ? { x: r.x, y: r.y, width: r.width, height: r.height } : null; }, sel);
const cursorAt = (x, y) => page.evaluate(([px, py2]) => { const e = document.elementFromPoint(px, py2); return e ? { tag: e.tagName, cls: String(e.className?.baseVal ?? e.className).slice(0, 40), cursor: getComputedStyle(e).cursor } : null; }, [x, y]);
const inventory = () => page.evaluate(() => {
  const vh = innerHeight; const vis = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.top < vh && r.bottom > 0; };
  const q = (s) => [...document.querySelectorAll(s)];
  return { in_fold: { buttons: q("button").filter(vis).length, links: q("a[href]").filter(vis).length, inputs: q("input,select,textarea").filter(vis).length, canvases: q("canvas").filter(vis).length }, whole_page: { buttons: q("button").length, links: q("a[href]").length, inputs: q("input,select,textarea").length, tables: q("table").length, words: document.querySelector("main")?.innerText.split(/\s+/).length }, nonzero_transition: [...document.querySelectorAll("body *")].filter((e) => getComputedStyle(e).transitionDuration.split(",").some((d) => parseFloat(d) > 0)).length };
});
const closeDialogs = async () => { for (let i = 0; i < 3; i++) { if (await page.locator("dialog[open]").count()) { await page.keyboard.press("Escape"); await sleep(300); } } };

// ───────── Terrain (fresh load; this time the pin search excludes the HUD and the relief toggle) ─────────
note("do", "Open /terrain directly (cold cache).");
const n0 = Date.now();
await page.goto(BASE + "/terrain", { waitUntil: "commit", timeout: 90000 });
await page.waitForSelector("canvas", { timeout: 90000 }).catch(() => note("error", "no canvas"));
const tCanvas = (Date.now() - n0) / 1000;
await page.waitForFunction(() => document.body.innerText.length > 200 && !document.body.innerText.includes("Reading a window of the PGDA"), null, { timeout: 60000, polling: 100 }).catch(() => note("friction", "terrain analysis placeholder still showing after 60 s"));
note("measure", "Terrain: seconds until canvas exists / until the 'Reading a window of the PGDA...' placeholder text is gone", { canvas_s: +tCanvas.toFixed(2), analysis_s: +((Date.now() - n0) / 1000).toFixed(2) });
await sleep(6000);
await S.step("Terrain after load (first look)", async () => {}, { label: "T0-terrain-fold", wait: 0 });
const Tb = await box("canvas");
const tclip = { x: Tb.x, y: Tb.y, width: Tb.width, height: Tb.height };
const f0 = await S.shot("T1-find-pins", { clip: tclip });
const found = detect(f0, Math.round(Tb.width), Math.round(Tb.height)).map((m) => ({ ...m, x: +(m.x + Tb.x).toFixed(1), y: +(m.y + Tb.y).toFixed(1) }));
const pins = found.filter((m) => !(m.x < Tb.x + 420 && m.y < Tb.y + 230) && !(m.x > Tb.x + Tb.width - 330 && m.y < Tb.y + 90)); // drop HUD + toggle areas
note("measure", "Pins detected outside HUD/toggle", { n_all: found.length, n_pins: pins.length, sample: pins.slice(0, 4) });
const isolation = (m) => Math.min(...pins.filter((o) => o !== m).map((o) => Math.hypot(o.x - m.x, o.y - m.y)));
const cand = pins.filter((m) => !m.selected).sort((a, b) => isolation(b) - isolation(a))[0];
if (cand) {
  await page.mouse.move(cand.x, cand.y, { steps: 10 }); await sleep(400);
  const cur = await cursorAt(cand.x, cand.y);
  const hudBefore = await page.evaluate(() => document.querySelector(".hud")?.innerText.replace(/\s+/g, " ").slice(0, 140));
  const a = await S.shot("T2-pin-before-click", { clip: tclip });
  const tc = Date.now();
  await page.mouse.click(cand.x, cand.y);
  await page.waitForFunction((h) => (document.querySelector(".hud")?.innerText.replace(/\s+/g, " ").slice(0, 140) ?? "") !== h, hudBefore, { timeout: 20000, polling: 40 }).catch(() => note("friction", "HUD text did not change after the pin click"));
  const dt = Date.now() - tc; await sleep(1500);
  const b = await S.shot("T2-pin-after-click", { clip: tclip });
  note("measure", "Terrain: hover then click a pin (not a chip this time)", { cursor_on_pin: cur, ms_until_hud_changed: dt, hud_before: hudBefore, hud_after: await page.evaluate(() => document.querySelector(".hud")?.innerText.replace(/\s+/g, " ").slice(0, 140)), dialog_opened: (await page.locator("dialog[open]").count()) > 0, ...diff(a, b) });
}
await closeDialogs();
// thresholds: type into the max slope field
const inputs = page.locator('input[inputmode="decimal"]');
note("measure", "Number of text inputs on Terrain", { n: await inputs.count() });
if (await page.locator("#max-slope").count()) {
  const slope = page.locator("#max-slope");
  await slope.scrollIntoViewIfNeeded();
  await S.step("Before typing a slope limit", async () => {}, { label: "T3-threshold-before", wait: 200 });
  const t1 = Date.now();
  await slope.fill("5"); await slope.press("Enter");
  await page.waitForFunction(() => /\b(exceeds|within)\b/.test(document.querySelector(".page")?.innerText ?? ""), null, { timeout: 15000, polling: 30 }).catch(() => note("friction", "no exceeds/within wording after typing 5"));
  note("measure", "Type 5 into 'Max slope': ms until a verdict is on screen", { ms: Date.now() - t1 });
  await S.step("After typing a slope limit of 5 degrees", async () => {}, { label: "T3-threshold-after", wait: 300 });
}
note("measure", "Inventory (Terrain, scrolled)", { inv: await inventory() });

// ───────── Compare ─────────
const c0 = Date.now();
await page.click('.topbar nav a:has-text("Compare")');
await page.waitForSelector(".recommendation", { timeout: 90000 }).catch(() => note("error", "recommendation never appeared"));
note("measure", "Click 'Compare': ms until recommendation card exists (client nav)", { ms: Date.now() - c0 });
await sleep(800);
await S.step("Compare first look", async () => {}, { label: "D0-compare", wait: 0 });
note("measure", "The answer to 'where would you land?' on Compare", await page.evaluate(() => ({ name: document.querySelector(".rec-name")?.textContent, score: document.querySelector(".rec-score")?.textContent, conf: document.querySelector(".conf-chip")?.textContent, card_top_px: Math.round(document.querySelector(".recommendation")?.getBoundingClientRect().top), name_top_px: Math.round(document.querySelector(".rec-name")?.getBoundingClientRect().top), viewport_h: innerHeight })));
note("measure", "Inventory (Compare)", { inv: await inventory() });
const recKey = () => page.evaluate(() => (document.querySelector(".rec-name")?.textContent ?? "") + "|" + (document.querySelector(".rec-score")?.textContent ?? "") + "|" + (document.querySelector(".rec-headline")?.textContent ?? "").slice(0, 60));
const qText = await page.evaluate(() => [...document.querySelectorAll(".question .question-text")].map((e) => e.textContent));
note("measure", "Mission questions as written on the page", { n: qText.length, texts: qText });
const k0 = await recKey();
const q = Date.now();
await page.locator(".question").nth(2).locator('button:has-text("Critical")').click();   // ground: critical (landing safety)
await page.waitForFunction((h) => ((document.querySelector(".rec-name")?.textContent ?? "") + "|" + (document.querySelector(".rec-score")?.textContent ?? "") + "|" + (document.querySelector(".rec-headline")?.textContent ?? "").slice(0, 60)) !== h, k0, { timeout: 25000, polling: 30 }).catch(() => note("friction", "recommendation did not change within 25 s"));
const k1 = await recKey();
note("measure", "Set question #3 to Critical: ms until the recommendation block changed", { ms: Date.now() - q, before: k0, after: k1 });
await sleep(600);
await S.step("Recommendation after 'ground = critical'", async () => {}, { label: "D1-after-ground-critical", wait: 0 });
const k2s = Date.now();
await page.locator(".question").nth(0).locator('button:has-text("Not needed")').click();   // sunlight: not needed
await page.waitForFunction((h) => ((document.querySelector(".rec-name")?.textContent ?? "") + "|" + (document.querySelector(".rec-score")?.textContent ?? "") + "|" + (document.querySelector(".rec-headline")?.textContent ?? "").slice(0, 60)) !== h, k1, { timeout: 25000, polling: 30 }).catch(() => note("friction", "recommendation did not change within 25 s (2nd flip)"));
const k2 = await recKey();
note("measure", "Also set question #1 to Not needed: ms and new pick", { ms: Date.now() - k2s, after: k2 });
await sleep(600);
await S.step("Recommendation after 'sunlight not needed'", async () => {}, { label: "D2-after-sun-not-needed", wait: 0 });
const rst = page.locator('button:has-text("Reset answers")'); if (await rst.count()) { await rst.click(); await sleep(1200); }
// toggle a demo site off and on again (gentle: both are cached on the server)
const chip = page.locator("label.chip", { hasText: "Malapert massif" });
const t2 = Date.now();
await chip.click();
await page.waitForFunction(() => document.querySelectorAll("table.compare th.site-col").length === 2, null, { timeout: 40000, polling: 40 }).catch(() => note("friction", "table did not drop to 2 sites"));
note("measure", "Untick one of three compared sites: ms until the table has 2 columns", { ms: Date.now() - t2 });
await chip.click(); await sleep(2500);
note("measure", "Inventory (Compare, after play)", { inv: await inventory() });

// ───────── Data ─────────
await page.click('.topbar nav a:has-text("Data")'); await sleep(1800);
await S.step("Data page", async () => {}, { label: "E0-data", wait: 0 });
note("measure", "Inventory (Data)", { inv: await inventory() });
S.save();
note("done", "playtest2 finished");
S.save();
await browser.close();
