// S02: keyboard-only pass on the Overview (desktop). Tab order, focus ring, operability, Esc, traps.
import { launch, newCtx, attachLogs, save, waitReady, describeActiveFn, BASE, SHOTS, sleep, r1 } from "./lib.mjs";
import { execFileSync } from "node:child_process";

const browser = await launch();
const ctx = await newCtx(browser, "desktop");
const page = await ctx.newPage();
const log = attachLogs(page);
await page.goto(BASE + "/", { waitUntil: "domcontentloaded", timeout: 120000 });
await waitReady(page, "/");
await sleep(3000);
await page.evaluate(() => document.activeElement && document.activeElement.blur());

const out = { tabStops: [], notes: [] };

// 1. Tab through the whole page.
let repeats = 0, last = "";
for (let i = 1; i <= 140; i++) {
  await page.keyboard.press("Tab");
  await sleep(25);
  const d = await page.evaluate(describeActiveFn);
  out.tabStops.push({ i, ...d });
  const key = d.body ? "BODY" : `${d.tag}|${d.name}|${d.x}|${d.y}`;
  if (key === last) repeats++; else repeats = 0;
  last = key;
  if (repeats >= 2) { out.notes.push(`focus stuck at stop ${i}: ${key}`); break; }
  if (d.body) { out.notes.push(`focus left the document at Tab ${i}`); break; }
}
const stops = out.tabStops.filter((s) => !s.body);
const idx = (f) => { const k = stops.findIndex(f); return k < 0 ? null : k + 1; };
out.summary = {
  totalStops: stops.length,
  firstMainStop: idx((s) => s.region === "main"),
  firstSiteStop: idx((s) => /site/.test(s.cls) && s.region === "aside"),
  playStop: idx((s) => /^Play$/.test(s.name)),
  sliderStop: idx((s) => s.role === "slider"),
  regionCounts: stops.reduce((a, s) => ((a[s.region] = (a[s.region] || 0) + 1), a), {}),
  notVisible: stops.filter((s) => !s.visible).map((s) => `${s.i}:${s.name.slice(0, 30)}`),
  noOutline: stops.filter((s) => (s.outline.style === "none" || parseFloat(s.outline.width) === 0) && !s.boxShadow).map((s) => `${s.i}:${s.name.slice(0, 30)}`),
  notFocusVisible: stops.filter((s) => !s.focusVisible).length,
  ringContrastMin: Math.min(...stops.map((s) => s.ringContrast ?? 99)),
  ringContrastMax: Math.max(...stops.map((s) => s.ringContrast ?? 0)),
  ringWidths: [...new Set(stops.map((s) => s.outline.width + " " + s.outline.style + " off " + s.outline.offset))],
  minTargetPx: Math.min(...stops.map((s) => Math.min(s.w, s.h))),
  stopsUnder24: stops.filter((s) => s.w < 24 || s.h < 24).length,
  stopsUnder32: stops.filter((s) => Math.min(s.w, s.h) < 32).length,
  stopsUnder44: stops.filter((s) => Math.min(s.w, s.h) < 44).length,
};
console.log("TAB SUMMARY", JSON.stringify(out.summary));

// 2. Focus-ring pixel check on representative elements (DPR 1 clip, ring sampled at the geometric ring position).
const lum = (c) => { const f = c.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * f[0] + 0.7152 * f[1] + 0.0722 * f[2]; };
const cr = (a, b) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05);
const pix = (file, x, y) => { const s = execFileSync("convert", [file, "-format", `%[pixel:p{${x},${y}}]`, "info:"]).toString(); const m = s.match(/(\d+),(\d+),(\d+)/); return m ? [+m[1], +m[2], +m[3]] : null; };
const probes = [
  ["nav link Illumination", 'nav[aria-label="Pages"] a:nth-child(2)', 2, 2],
  ["site button (unselected)", ".site[aria-pressed=false] >> nth=2", 2, 2],
  ["evidence chip", "main .ev >> nth=0", 2, 2],
  ["inspect number", "main .inspect >> nth=0", 2, 2],
  ["primary button (Play)", ".btn.primary >> nth=-1", 2, 2],
  ["segmented button", ".segmented button[aria-pressed=false] >> nth=0", 2, 2],
  ["timeline slider", ".track", 4, 2],
];
out.ringPixels = [];
for (const [label, sel, off, w] of probes) {
  try {
    const loc = page.locator(sel).first();
    await loc.scrollIntoViewIfNeeded();
    await loc.focus();
    await page.keyboard.press("Shift+Tab"); await page.keyboard.press("Tab"); // keyboard modality => :focus-visible
    await sleep(120);
    const box = await loc.boundingBox();
    const pad = 12;
    const clip = { x: Math.max(0, box.x - pad), y: Math.max(0, box.y - pad), width: Math.min(box.width, 400) + 2 * pad, height: Math.min(box.height, 120) + 2 * pad };
    const file = `${SHOTS}/ring-${label.replace(/[^a-z0-9]+/gi, "_")}.png`;
    await page.screenshot({ path: file, clip });
    const ox = box.x - clip.x, oy = box.y - clip.y;
    const cy = Math.round(oy + Math.min(box.height, 120) / 2);
    const ringPx = pix(file, Math.round(ox - off - w / 2), cy);
    const bgPx = pix(file, Math.max(0, Math.round(ox - off - w - 4)), cy);
    out.ringPixels.push({ label, box: { w: r1(box.width), h: r1(box.height) }, ringPx, bgPx, contrast: ringPx && bgPx ? Math.round(cr(ringPx, bgPx) * 100) / 100 : null, file });
  } catch (e) { out.ringPixels.push({ label, error: String(e).slice(0, 100) }); }
}
console.log("RING PIXELS", JSON.stringify(out.ringPixels.map((r) => [r.label, r.ringPx, r.bgPx, r.contrast])));

// 3. Operability with Enter / Space / arrows / Esc.
await page.evaluate(() => { document.activeElement?.blur(); window.scrollTo(0, 0); });
const ops = {};
// 3a site list: Enter on a site selects it
{
  const loc = page.locator(".site", { hasText: "Malapert massif" }).first();
  await loc.focus();
  await page.keyboard.press("Tab"); await page.keyboard.press("Shift+Tab");
  const t0 = Date.now();
  await page.keyboard.press("Enter");
  let ok = false;
  try { await page.waitForFunction(() => document.querySelector(".summary-head h2, .summary h2")?.textContent?.includes("Malapert") && document.querySelectorAll(".lanes-grid .track svg").length > 0, null, { timeout: 90000 }); ok = true; } catch {}
  await sleep(400);
  ops.siteEnter = { ok, ms: Date.now() - t0, pressed: await loc.getAttribute("aria-pressed"), url: page.url(), activeAfter: await page.evaluate(() => document.activeElement?.className + "|" + document.activeElement?.textContent?.slice(0, 30)) };
}
// 3b evidence drawer: Space opens, focus inside, Esc closes, focus returns
{
  const chip = page.locator("main .inspect").first();
  await chip.focus();
  await page.keyboard.press("Tab"); await page.keyboard.press("Shift+Tab");
  const label = await chip.getAttribute("aria-label");
  await page.keyboard.press("Space");
  await sleep(500);
  const open1 = await page.evaluate(() => ({ open: !!document.querySelector("dialog[open]"), active: document.activeElement?.className, inDialog: !!document.activeElement?.closest("dialog") }));
  const tabs = [];
  for (let i = 0; i < 12; i++) { await page.keyboard.press("Tab"); tabs.push(await page.evaluate(() => { const a = document.activeElement; return a ? (a.closest("dialog") ? "dialog:" : "OUT:") + (a.getAttribute("aria-label") || a.textContent.trim().slice(0, 25)) : "none"; })); }
  await page.keyboard.press("Escape");
  await sleep(400);
  const after = await page.evaluate(() => ({ open: !!document.querySelector("dialog[open]"), activeLabel: document.activeElement?.getAttribute("aria-label") || document.activeElement?.textContent?.slice(0, 40) }));
  ops.evidence = { label, open1, tabCycle: tabs, afterEsc: after, focusReturned: after.activeLabel === label };
}
// 3c playback controls by keyboard
{
  const play = page.locator(".timeline .controls .btn.primary").first();
  await play.focus();
  await page.keyboard.press("Tab"); await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Space"); await sleep(1200);
  const label1 = await play.textContent();
  const t1 = await page.locator(".epoch").textContent();
  await page.keyboard.press("Enter"); await sleep(300);
  const label2 = await play.textContent();
  ops.play = { afterSpace: label1?.trim(), epochWhilePlaying: t1, afterEnter: label2?.trim() };
}
// 3d rate + window segmented buttons by keyboard
{
  const b = page.locator('.segmented[aria-label="Playback rate"] button', { hasText: "6 h/s" });
  await b.focus(); await page.keyboard.press("Tab"); await page.keyboard.press("Shift+Tab"); await page.keyboard.press("Enter");
  ops.rate = { pressed: await b.getAttribute("aria-pressed") };
}
// 3e HUD note summary (details) by keyboard
{
  const sm = page.locator(".hud-note summary").first();
  await sm.focus(); await page.keyboard.press("Tab"); await page.keyboard.press("Shift+Tab"); await page.keyboard.press("Enter"); await sleep(200);
  ops.hudNote = { open: await page.evaluate(() => document.querySelector(".hud-note")?.open) };
  await page.keyboard.press("Enter");
}
// 3f timeline slider: arrows, shift, PageUp, Home/End; then T8 keyboard path to 15 April
{
  const track = page.locator(".track");
  await track.focus(); await page.keyboard.press("Tab"); await page.keyboard.press("Shift+Tab");
  const vt = () => track.getAttribute("aria-valuetext");
  await page.keyboard.press("Home"); const home = await vt();
  await page.keyboard.press("ArrowRight"); const right1 = await vt();
  await page.keyboard.press("Shift+ArrowRight"); const shiftRight = await vt();
  await page.keyboard.press("PageUp"); const pageUp = await vt();
  await page.keyboard.press("End"); const end = await vt();
  await page.keyboard.press("Home");
  const t0 = Date.now();
  let presses = 0, cur = await vt();
  while (!cur.startsWith("2027-04-15") && presses < 130) { await page.keyboard.press("PageUp"); presses++; cur = await vt(); }
  const ms = Date.now() - t0;
  ops.slider = { home, right1, shiftRight, pageUp, end, toApr15: { presses, reached: cur, ms, msPerPress: r1(ms / Math.max(1, presses)) }, ariaNow: await track.getAttribute("aria-valuenow"), describedby: await track.getAttribute("aria-describedby"), tabindex: await track.getAttribute("tabindex") };
  // does the Overview readout follow in text?
  ops.slider.atCursorText = await page.locator(".at-cursor-head").innerText().catch(() => null);
  await page.screenshot({ path: `${SHOTS}/kb-slider-apr15.png` });
}
// 3g canvas: not focusable?
ops.canvas = await page.evaluate(() => { const c = document.querySelector("canvas"); c.focus(); return { tabIndex: c.tabIndex, focused: document.activeElement === c, ariaLabel: c.getAttribute("aria-label") }; });
// 3h skip link absent: first Tab stop from a fresh load
out.ops = ops;
await page.goto(BASE + "/illumination", { waitUntil: "domcontentloaded" });
await waitReady(page, "/illumination"); await sleep(1500);
await page.keyboard.press("Tab");
out.firstTabOnIllumination = await page.evaluate(describeActiveFn);
// 3i compare chip focus ring + Space toggle (no navigation away from selection: toggle twice)
await sleep(1600);
await page.goto(BASE + "/compare", { waitUntil: "domcontentloaded" });
await waitReady(page, "/compare"); await sleep(1500);
{
  const chip = page.locator(".chip input").first();
  await chip.focus(); await page.keyboard.press("Tab"); await page.keyboard.press("Shift+Tab");
  out.compareChipFocus = await page.evaluate(describeActiveFn);
}
out.logs = log;
save("s02-keyboard", out);
console.log("OPS", JSON.stringify(ops).slice(0, 2500));
await browser.close();
