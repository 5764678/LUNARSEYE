// S03: task-based walkthroughs T1..T10 on desktop (1440x900). One page open at a time.
import { launch, newCtx, attachLogs, save, waitReady, viewportTextFn, interactiveSnapshotFn, BASE, SHOTS, sleep, r1 } from "./lib.mjs";
import fs from "node:fs";

const sitesJson = JSON.parse(fs.readFileSync("/tmp/claude-0/s/394161030896/scratchpad/data/sites.json", "utf8"));
const SITES = sitesJson.sites ?? sitesJson;
const idOf = (name) => SITES.find((s) => s.name === name)?.id;
const tasks = {};
const INIT = () => {
  window.__perf = { lcp: null, fcp: null, cls: 0, clsEntries: [], longTasks: 0, longTaskMs: 0 };
  const obs = (type, cb) => { try { new PerformanceObserver((l) => l.getEntries().forEach(cb)).observe({ type, buffered: true }); } catch {} };
  obs("largest-contentful-paint", (e) => { window.__perf.lcp = { t: Math.round(e.startTime), el: (e.element?.tagName ?? "?") + "." + String(e.element?.className ?? "").slice(0, 30) }; });
  obs("paint", (e) => { if (e.name === "first-contentful-paint") window.__perf.fcp = Math.round(e.startTime); });
  obs("layout-shift", (e) => { if (!e.hadRecentInput) { window.__perf.cls += e.value; window.__perf.clsEntries.push({ t: Math.round(e.startTime), v: Math.round(e.value * 1000) / 1000, src: (e.sources || []).slice(0, 2).map((s) => (s.node?.nodeName || "?") + "." + String(s.node?.className || "").slice(0, 25)) }); } });
  obs("longtask", (e) => { window.__perf.longTasks++; window.__perf.longTaskMs += e.duration; });
};

const browser = await launch();
let ctx = await newCtx(browser, "desktop");
await ctx.addInitScript(INIT);
let page = await ctx.newPage();
const log = attachLogs(page);

async function runTask(id, title, fn) {
  const rec = { id, title, steps: [], notes: [], ok: null, shots: [], msResponse: 0 };
  tasks[id] = rec;
  console.log(`--- ${id} ${title}`);
  try { await fn(rec); } catch (e) { rec.error = String(e).slice(0, 400); rec.notes.push("SCRIPT ERROR: " + rec.error); console.log("ERR", id, rec.error); }
  console.log(id, "ok=", rec.ok, "steps=", rec.steps.length, "responseMs=", Math.round(rec.msResponse));
}
const act = (rec, a, d, ms = 0, extra = {}) => { rec.steps.push({ a, d, ms: Math.round(ms), ...extra }); rec.msResponse += ms; };
const shot = async (rec, name) => { const f = `${SHOTS}/${rec.id}-${name}.png`; await page.screenshot({ path: f }); rec.shots.push(f); return f; };
const siteBtn = (name) => page.getByRole("button", { name: new RegExp("^" + name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "( demo)? \\d") }).first();
const waitSummary = (name, timeout = 120000) => page.waitForFunction((n) => [...document.querySelectorAll(".summary h2")].some((h) => h.textContent.trim().startsWith(n)) && !!document.querySelector(".lanes-grid .track svg"), name, { timeout });
const mainOffset = (sel) => page.evaluate((s) => { const el = document.querySelector(s); if (!el) return null; const m = document.querySelector("main"); const r = el.getBoundingClientRect(); return { top: Math.round(r.top - m.getBoundingClientRect().top + m.scrollTop), viewportTop: Math.round(r.top), inViewport: r.top < window.innerHeight && r.bottom > 0, h: Math.round(r.height) }; }, sel);
const readTables = () => page.evaluate(() => [...document.querySelectorAll(".summary table")].map((t) => ({ caption: t.querySelector("caption")?.textContent ?? "", rows: [...t.querySelectorAll("tbody tr")].map((tr) => [...tr.children].map((c) => c.textContent.trim().replace(/\s+/g, " ")).join(" | ")) })));
const gotoFresh = async (path) => { await sleep(1600); await page.goto(BASE + path, { waitUntil: "domcontentloaded", timeout: 120000 }); await waitReady(page, path); await sleep(1500); };
const isoOf = (s) => { const m = s.match(/(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2})/); return m ? Date.parse(`${m[1]}T${m[2]}:00Z`) : null; };
const dFmt = (ms) => new Date(ms).toISOString().slice(0, 16).replace("T", " ");

// ---------------------------------------------------------------- T1
await runTask("T1", "What is this and what does it show? (30 s budget)", async (rec) => {
  const html = await page.request.get(BASE + "/");
  const body = await html.text();
  rec.ssrHasIntro = body.includes("Which lunar south-pole sites get sunlight");
  rec.htmlBytes = body.length;
  const t0 = Date.now();
  await page.goto(BASE + "/", { waitUntil: "domcontentloaded", timeout: 120000 });
  await waitReady(page, "/");
  rec.readyMs = Date.now() - t0;
  await sleep(2500);
  rec.perf = await page.evaluate(() => window.__perf);
  rec.vt = await page.evaluate(viewportTextFn);
  rec.introVisibleInText = /Which lunar south-pole sites get sunlight/.test(rec.vt.text);
  rec.vt.text = rec.vt.text.slice(0, 600);
  const inter = (await page.evaluate(interactiveSnapshotFn)).filter((i) => i.visible && i.inViewport && i.tag !== "canvas");
  rec.interactiveInViewport = inter.length;
  rec.primaryButtons = inter.filter((i) => /primary/.test(i.cls)).map((i) => i.name);
  rec.visibleH1 = await page.evaluate(() => { const h = document.querySelector("h1"); if (!h) return null; const r = h.getBoundingClientRect(); return { text: h.textContent, w: r.width, h: r.height, visible: r.width > 2 }; });
  rec.biggestText = await page.evaluate(() => { let best = { fs: 0, t: "" }; const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); while (w.nextNode()) { const n = w.currentNode; const t = n.textContent.trim(); if (!t) continue; const p = n.parentElement; const r = p.getBoundingClientRect(); if (r.top > innerHeight || r.width < 2) continue; const fs = parseFloat(getComputedStyle(p).fontSize); if (fs > best.fs) best = { fs, t: t.slice(0, 50) }; } return best; });
  rec.introWords = await page.evaluate(() => (document.querySelector(".intro")?.innerText.split(/\s+/).length) ?? 0);
  rec.words = rec.vt.words;
  act(rec, "read", `first viewport: ${rec.vt.words} words, ${rec.interactiveInViewport} interactive controls, intro ${rec.introWords} words`, 0);
  rec.readingSecAt238wpm = r1((rec.vt.words / 238) * 60);
  rec.readingSecIntroOnly = r1((rec.introWords / 238) * 60);
  rec.ok = rec.ssrHasIntro && rec.introVisibleInText;
  await shot(rec, "first-viewport");
});

// ---------------------------------------------------------------- T3 (default site Connecting ridge)
await runTask("T3", "Longest dark spell at Connecting ridge, and when", async (rec) => {
  const tables = await readTables();
  rec.tables = tables;
  const row = tables.flatMap((t) => t.rows).find((r) => /Longest darkness/.test(r));
  rec.rowText = row;
  rec.rowPos = await page.evaluate(() => { const th = [...document.querySelectorAll(".summary th")].find((t) => /Longest darkness/.test(t.textContent)); const r = th.getBoundingClientRect(); return { y: Math.round(r.top), inViewport: r.top < innerHeight }; });
  act(rec, "read", "Longest darkness row in first viewport = " + rec.rowPos.inViewport + " (y=" + rec.rowPos.y + "): " + row, 0);
  // click the number for evidence
  const t0 = Date.now();
  await page.locator('.summary button.inspect[aria-label*="Longest darkness (terrain horizon)"]').click();
  await page.waitForSelector("dialog[open]");
  act(rec, "click", "19.7 d number -> evidence drawer", Date.now() - t0);
  rec.drawerText = (await page.locator("dialog[open]").innerText()).replace(/\s+/g, " ").slice(0, 1400);
  rec.drawerHasDate = /\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\b|\b2027-\d\d-\d\d\b/.test(rec.drawerText.replace(/2027-01-01|2028-01-01/g, ""));
  await shot(rec, "evidence-drawer");
  await page.keyboard.press("Escape");
  act(rec, "key", "Esc closes drawer", 0);
  // go to Illumination to find the dates
  const t1 = Date.now();
  await page.getByRole("link", { name: /^Illumination/ }).click();
  await waitReady(page, "/illumination");
  act(rec, "click", "nav: Illumination & Earth", Date.now() - t1);
  await sleep(800);
  const table = await page.evaluate(() => { const h = [...document.querySelectorAll("h2")].find((x) => /^Sunlit windows/.test(x.textContent)); const card = h.closest(".card, section"); const t = card.querySelector("table"); return [...t.querySelectorAll("tbody tr")].map((tr) => [...tr.children].map((c) => c.textContent.trim().replace(/\s+/g, " "))); });
  rec.windowRows = table.length;
  rec.windowSample = table.slice(0, 3);
  const win = table.map((r) => ({ s: isoOf(r[0] ?? ""), e: isoOf(r[1] ?? "") })).filter((w) => w.s && w.e);
  const gaps = [];
  for (let i = 1; i < win.length; i++) gaps.push({ from: win[i - 1].e, to: win[i].s, d: (win[i].s - win[i - 1].e) / 86400000 });
  const longest = gaps.sort((a, b) => b.d - a.d)[0];
  rec.derivedLongestDark = longest ? { from: dFmt(longest.from), to: dFmt(longest.to), days: r1(longest.d) } : null;
  const off = await mainOffset("h2:has(+ *), h2");
  rec.sunlitWindowsOffset = await page.evaluate(() => { const h = [...document.querySelectorAll("h2")].find((x) => /^Sunlit windows/.test(x.textContent)); const m = document.querySelector("main"); const r = h.getBoundingClientRect(); return { top: Math.round(r.top - m.getBoundingClientRect().top + m.scrollTop), inViewport: r.top < innerHeight }; });
  const s0 = await page.evaluate(() => document.querySelector("main").scrollTop);
  await page.evaluate(() => { const h = [...document.querySelectorAll("h2")].find((x) => /^Sunlit windows/.test(x.textContent)); h.scrollIntoView({ block: "start" }); });
  await sleep(400);
  const s1 = await page.evaluate(() => document.querySelector("main").scrollTop);
  act(rec, "scroll", `scroll ${Math.round(s1 - s0)} px to the 'Sunlit windows' list (${table.length} rows)`, 0, { px: Math.round(s1 - s0) });
  rec.pageHasDarkList = await page.evaluate(() => /dark spell|dark window|Dark windows|Dark before|eclipse/i.test(document.body.innerText));
  rec.pageShowsLongestDarkDates = await page.evaluate(() => /Longest darkness[^\n]*\n?[^\n]*(Apr|2027-04)/i.test(document.body.innerText));
  await shot(rec, "illumination-windows");
  rec.ok = "partial"; // number: yes in 0 clicks; dates: only by subtracting two rows of a 13-row table
});

// ---------------------------------------------------------------- T5 (Earth NOT visible) on Illumination, default site
await runTask("T5", "When is Earth NOT visible from a site", async (rec) => {
  await gotoFresh("/illumination");
  const rows = await page.evaluate(() => { const h = [...document.querySelectorAll("h2")].find((x) => /^Earth-visible windows/.test(x.textContent)); const t = h.closest(".card, section").querySelector("table"); return { header: [...t.querySelectorAll("thead th")].map((c) => c.textContent.trim()), rows: [...t.querySelectorAll("tbody tr")].map((tr) => [...tr.children].map((c) => c.textContent.trim().replace(/\s+/g, " "))) }; });
  rec.header = rows.header;
  rec.windowRows = rows.rows.length;
  const win = rows.rows.map((r) => ({ s: isoOf(r[0] ?? ""), e: isoOf(r[1] ?? "") })).filter((w) => w.s && w.e);
  const gaps = [];
  for (let i = 1; i < win.length; i++) gaps.push({ from: dFmt(win[i - 1].e), to: dFmt(win[i].s), d: r1((win[i].s - win[i - 1].e) / 86400000) });
  rec.derivedGaps = gaps.length; rec.derivedGapSample = gaps.slice(0, 4); rec.longestGap = gaps.slice().sort((a, b) => b.d - a.d)[0];
  rec.pageStatesOutageDates = await page.evaluate(() => /Longest Earth outage[^\n]*\n?[^\n]*\d{4}-\d\d-\d\d/i.test(document.body.innerText));
  await page.evaluate(() => { const h = [...document.querySelectorAll("h2")].find((x) => /^Earth-visible windows/.test(x.textContent)); h.scrollIntoView({ block: "start" }); });
  await sleep(500);
  act(rec, "click", "nav: Illumination & Earth", 0);
  act(rec, "scroll", "scroll to 'Earth-visible windows'", 0);
  act(rec, "read+subtract", `${rows.rows.length} rows of 'visible' windows; ${gaps.length} gaps must be derived by hand`, 0);
  await shot(rec, "earth-windows");
  // Overview lane (visual route)
  await gotoFresh("/");
  await page.locator(".lanes-grid").scrollIntoViewIfNeeded();
  await sleep(500);
  const lanePos = await page.evaluate(() => { const t = document.querySelector(".lanes-grid .track"); const r = t.getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom), vh: innerHeight }; });
  rec.lanePosAfterScroll = lanePos;
  await shot(rec, "overview-lanes");
  rec.ok = "partial";
});

tasks._logs = log;
save("s03b-tasks", tasks);
await browser.close();
