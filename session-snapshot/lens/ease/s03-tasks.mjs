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
  rec.vt.text = rec.vt.text.slice(0, 1800);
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
  rec.ok = rec.ssrHasIntro && /Which lunar south-pole sites/.test(rec.vt.text);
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
  const table = await page.evaluate(() => { const h = [...document.querySelectorAll("h2")].find((x) => /^Sunlit windows/.test(x.textContent)); const card = h.closest(".card, section, div"); const t = card.querySelector("table"); return [...t.querySelectorAll("tbody tr")].map((tr) => [...tr.children].map((c) => c.textContent.trim().replace(/\s+/g, " "))); });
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
  const rows = await page.evaluate(() => { const h = [...document.querySelectorAll("h2")].find((x) => /^Earth-visible windows/.test(x.textContent)); const t = h.closest(".card, section, div").querySelector("table"); return { header: [...t.querySelectorAll("thead th")].map((c) => c.textContent.trim()), rows: [...t.querySelectorAll("tbody tr")].map((tr) => [...tr.children].map((c) => c.textContent.trim().replace(/\s+/g, " "))) }; });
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

// ---------------------------------------------------------------- T2 + T4 (site switching, 4 clicks) then pages follow?
const T2sites = ["Malapert massif", "Peak near Shackleton", "Amundsen 1", "Haworth"];
await runTask("T2", "Find the sunniest candidate site", async (rec) => {
  await gotoFresh("/");
  rec.listShowsAnyMetric = await page.evaluate(() => /%|\bd\b/.test(document.querySelector(".sites-list")?.innerText ?? ""));
  rec.listRows = await page.locator(".site").count();
  rec.hasSortOrSearch = await page.evaluate(() => !!document.querySelector("aside input, aside select, aside [role=combobox], aside button[aria-label*=Sort i]"));
  rec.perSite = [];
  for (const name of T2sites) {
    const t0 = Date.now();
    await siteBtn(name).click();
    let ok = true;
    try { await waitSummary(name, 120000); } catch { ok = false; }
    const ms = Date.now() - t0;
    await sleep(500);
    const tables = await readTables();
    const row = tables.flatMap((t) => t.rows).find((r) => /Time with direct sunlight/.test(r)) ?? "";
    rec.perSite.push({ name, ms, ok, sunlight: row });
    act(rec, "click", `site '${name}' -> read 'Time with direct sunlight'`, ms);
    await sleep(900);
  }
  await shot(rec, "last-site-overview");
  // Compare route: one batch of 10
  const order = SITES.map((s) => s.name);
  const ten = order.slice(0, 10).map(idOf).filter(Boolean);
  const t1 = Date.now();
  await page.goto(BASE + "/compare?sites=" + ten.join(","), { waitUntil: "domcontentloaded", timeout: 120000 });
  let compOk = true;
  try { await page.waitForSelector(".recommendation", { timeout: 240000 }); } catch { compOk = false; }
  rec.compareBatch10 = { ms: Date.now() - t1, ok: compOk };
  if (compOk) {
    await sleep(800);
    rec.compareBatch10.sunBest = await page.evaluate(() => { const tr = [...document.querySelectorAll("table.compare tbody tr")].find((r) => /Time with direct sunlight|illuminated|Sunlit/i.test(r.children[0].textContent)); if (!tr) return null; const heads = [...document.querySelectorAll("table.compare thead th.site-col")].map((h) => h.childNodes[0].textContent.trim()); const best = [...tr.children].map((c, i) => ({ c, i })).filter((x) => x.c.classList.contains("best")).map((x) => heads[x.i - 2]); return { label: tr.children[0].textContent.trim(), best }; });
    rec.compareBatch10.measureLabels = await page.evaluate(() => [...document.querySelectorAll("table.compare tbody tr th")].map((t) => t.textContent.trim()));
    await shot(rec, "compare-10");
  }
  act(rec, "click", "Compare nav + 3 demo unchecks + 10 checks per batch; 3 batches + 1 final (extrapolated, 1 batch measured)", rec.compareBatch10.ms);
  rec.clicksOverviewRoute = 27; rec.clicksCompareRoute = 3 + 27 + 3 + 3; // uncheck demo trio, check 27 over 3 batches (re-check leaders ~3 more)
  rec.ok = "partial";
});

await runTask("T4", "Select a different site and read its numbers; does every page follow?", async (rec) => {
  // Start: Overview with last site = Haworth (non-demo), set by T2
  await gotoFresh("/");
  const t0 = Date.now();
  await siteBtn("Haworth").click();
  await waitSummary("Haworth");
  act(rec, "click", "Haworth in list", Date.now() - t0);
  rec.urlOverview = page.url();
  const per = {};
  const pages = [["Illumination", "/illumination"], ["Terrain", "/terrain"], ["Compare", "/compare"], ["Data", "/data"]];
  for (const [label, path] of pages) {
    const t1 = Date.now();
    await page.getByRole("navigation", { name: "Pages" }).getByRole("link", { name: new RegExp("^" + label) }).click();
    try { await waitReady(page, path, 120000); } catch {}
    const ms = Date.now() - t1;
    await sleep(900);
    const info = await page.evaluate(() => ({ url: location.pathname + location.search, h1: document.querySelector("h1")?.textContent ?? null, sitePressed: [...document.querySelectorAll(".site[aria-pressed=true]")].map((b) => b.querySelector(".site-name")?.textContent ?? ""), checkedChips: [...document.querySelectorAll(".chip.on")].map((c) => c.textContent.trim().slice(0, 40)), anyHaworth: /Haworth/.test(document.body.innerText) }));
    per[label] = { ms, ...info };
    act(rec, "click", `nav: ${label}`, ms);
    if (label === "Terrain") await shot(rec, "terrain-follows");
    if (label === "Compare") await shot(rec, "compare-does-not-follow");
  }
  rec.pages = per;
  rec.follows = { Overview: true, Illumination: per.Illumination.anyHaworth, Terrain: per.Terrain.anyHaworth, Compare: per.Compare.anyHaworth, Data: "n/a" };
  rec.ok = true;
});

// ---------------------------------------------------------------- T6 compare two named sites
await runTask("T6", "Compare two named sites and decide which is better for a lander", async (rec) => {
  await gotoFresh("/");
  const t0 = Date.now();
  await page.getByRole("link", { name: "Compare the demo trio" }).click();
  await page.waitForSelector(".recommendation", { timeout: 240000 });
  act(rec, "click", "CTA 'Compare the demo trio' (primary button)", Date.now() - t0);
  rec.defaultChecked = await page.evaluate(() => [...document.querySelectorAll(".chip.on")].map((c) => c.textContent.trim().slice(0, 30)));
  rec.recPosDefault = await page.evaluate(() => { const el = document.querySelector(".recommendation"); const m = document.querySelector("main"); const r = el.getBoundingClientRect(); return { top: Math.round(r.top - m.getBoundingClientRect().top + m.scrollTop), viewportTop: Math.round(r.top), vh: innerHeight, inViewport: r.top < innerHeight }; });
  // Pair A: Peak near Shackleton vs Malapert massif => uncheck Connecting ridge
  const chip = (n) => page.locator("label.chip", { hasText: n }).first();
  const t1 = Date.now();
  await chip("Connecting ridge").click();
  act(rec, "click", "uncheck Connecting ridge", 0);
  await sleep(1200);
  try { await page.waitForFunction(() => !document.body.innerText.includes("Computing the comparison") && !/Computing… the first read/.test(document.body.innerText), null, { timeout: 120000 }); } catch {}
  await page.waitForSelector(".recommendation");
  rec.pairA = { names: ["Peak near Shackleton", "Malapert massif"], ms: Date.now() - t1, urlAfter: page.url() };
  rec.pairA.rec = await page.evaluate(() => ({ name: document.querySelector(".rec-name")?.textContent, score: document.querySelector(".rec-score")?.textContent, conf: document.querySelector(".conf-chip")?.textContent, headline: document.querySelector(".rec-headline")?.textContent?.slice(0, 260), why: [...document.querySelectorAll(".rec-why li")].map((l) => l.textContent.slice(0, 110)).slice(0, 6), robust: document.querySelector(".rec-robust")?.textContent?.slice(0, 200) }));
  rec.pairA.pos = await page.evaluate(() => { const el = document.querySelector(".recommendation"); const m = document.querySelector("main"); const r = el.getBoundingClientRect(); return { top: Math.round(r.top - m.getBoundingClientRect().top + m.scrollTop), viewportTop: Math.round(r.top), inViewport: r.top < innerHeight && r.bottom > 0 }; });
  await page.evaluate(() => document.querySelector(".recommendation").scrollIntoView({ block: "start" }));
  await sleep(500);
  await shot(rec, "pairA-recommendation");
  act(rec, "scroll", `scroll to recommendation (${rec.pairA.pos.top} px down the page)`, 0, { px: rec.pairA.pos.top });
  // Pair B: two non-demo sites => 3 unchecks + 2 checks
  await page.evaluate(() => document.querySelector("main").scrollTo(0, 0));
  const t2 = Date.now();
  for (const n of ["Peak near Shackleton", "Malapert massif"]) { await chip(n).click(); await sleep(500); }
  act(rec, "click", "uncheck the other two demo sites", 0);
  for (const n of ["Haworth", "Shoemaker"]) { await page.locator("label.chip", { hasText: new RegExp("^\\s*" + n + "\\s*$") }).first().click(); await sleep(500); act(rec, "click", `check ${n}`, 0); }
  try { await page.waitForFunction(() => document.querySelectorAll(".chip.on").length === 2 && !!document.querySelector(".recommendation") && /Haworth/.test(document.querySelector(".recommendation").innerText) && /Shoemaker/.test(document.querySelector(".recommendation").innerText), null, { timeout: 240000 }); } catch {}
  rec.pairB = { names: ["Haworth", "Shoemaker"], ms: Date.now() - t2, urlAfter: page.url() };
  rec.pairB.rec = await page.evaluate(() => ({ name: document.querySelector(".rec-name")?.textContent, score: document.querySelector(".rec-score")?.textContent, conf: document.querySelector(".conf-chip")?.textContent, headline: document.querySelector(".rec-headline")?.textContent?.slice(0, 260) }));
  rec.pairB.checked = await page.evaluate(() => [...document.querySelectorAll(".chip.on")].map((c) => c.textContent.trim().slice(0, 30)));
  await shot(rec, "pairB");
  rec.jargon = await page.evaluate(() => { const t = document.body.innerText; return ["Pareto", "Mission-fit", "robustness", "dominance", "need", "ASSUMED", "weights"].filter((w) => new RegExp(w, "i").test(t)); });
  rec.ok = true;
});

// ---------------------------------------------------------------- T8 cursor to 15 April
await runTask("T8", "Move the time cursor to 15 April 2027", async (rec) => {
  await gotoFresh("/");
  const track = page.locator(".track");
  await track.scrollIntoViewIfNeeded();
  const box = await track.boundingBox();
  const startMs = Date.UTC(2027, 0, 1), endMs = Date.UTC(2028, 0, 1), target = Date.UTC(2027, 3, 15);
  const frac = (target - startMs) / (endMs - startMs);
  rec.trackPx = Math.round(box.width);
  rec.hoursPerPx = r1((endMs - startMs) / 3600000 / box.width);
  const t0 = Date.now();
  await page.mouse.click(box.x + frac * box.width, box.y + 30);
  await sleep(300);
  let vt = await track.getAttribute("aria-valuetext");
  act(rec, "click", `click lane at x for Apr 15 (computed from the axis)`, Date.now() - t0);
  rec.afterClick = vt;
  rec.atText = await page.locator(".at-cursor-head").innerText();
  // fine tune with arrows to 2027-04-15 00:00
  let presses = 0;
  const parse = (s) => Date.parse(s.replace(" UTC", "").replace(" ", "T") + ":00Z");
  while (!vt.startsWith("2027-04-15") && presses < 60) { const cur = parse(vt); await page.keyboard.press(cur < target ? "ArrowRight" : "ArrowLeft"); presses++; vt = await track.getAttribute("aria-valuetext"); }
  act(rec, "key", `${presses} arrow presses to land anywhere on 2027-04-15`, 0, { presses });
  rec.finalText = vt;
  await shot(rec, "cursor-apr15");
  rec.mouseOnlyErrorHours = r1(Math.abs(parse(rec.afterClick) - target) / 3600000);
  // other windows can't reach it
  await page.getByRole("button", { name: "90 days" }).click();
  await sleep(2500);
  rec.window90 = { epoch: await track.getAttribute("aria-valuetext"), max: new Date(Number(await track.getAttribute("aria-valuemax"))).toISOString().slice(0, 10) };
  await page.getByRole("button", { name: "Year 2027" }).click();
  await sleep(1500);
  rec.hasDateInput = await page.evaluate(() => !!document.querySelector('input[type=date], input[type=datetime-local], input[aria-label*=date i]'));
  rec.ok = true;
});

// ---------------------------------------------------------------- T7 export / raw numbers
await runTask("T7", "Get the raw numbers / export", async (rec) => {
  const ctxC = await browser.newContext({ viewport: { width: 1440, height: 900 }, permissions: ["clipboard-read", "clipboard-write"] });
  const p2 = await ctxC.newPage();
  const keepPage = page; page = p2;
  await page.goto(BASE + "/", { waitUntil: "domcontentloaded", timeout: 120000 });
  await waitReady(page, "/"); await sleep(1500);
  rec.exportControls = await page.evaluate(() => [...document.querySelectorAll("a,button")].map((e) => (e.getAttribute("aria-label") || e.textContent || "").trim()).filter((t) => /download|export|csv|json|copy|share|permalink|print|api|raw/i.test(t)).slice(0, 10));
  // select the sunlight table with a real mouse drag
  const t = page.locator(".summary table").first();
  const b = await t.boundingBox();
  await page.mouse.move(b.x + 2, b.y + 2); await page.mouse.down(); await page.mouse.move(b.x + b.width - 2, b.y + b.height - 2, { steps: 8 }); await page.mouse.up();
  rec.dragSelection = (await page.evaluate(() => getSelection().toString())).replace(/\s+/g, " ").slice(0, 300);
  await page.keyboard.press("Control+C");
  rec.clipboard = (await page.evaluate(async () => { try { return await navigator.clipboard.readText(); } catch (e) { return "ERR " + e; } })).replace(/\s+/g, " ").slice(0, 300);
  act(rec, "drag", "mouse-drag over the Sunlight table + Ctrl+C", 0);
  rec.dragIncludesNumbers = /73\.5/.test(rec.dragSelection) && /19\.7/.test(rec.dragSelection);
  rec.userSelectLanes = await page.evaluate(() => getComputedStyle(document.querySelector(".track")).userSelect);
  const api = await page.request.get(BASE + "/api/v1/sites");
  const docs = await page.request.get(BASE + "/api/docs");
  const oa = await page.request.get(BASE + "/api/openapi.json");
  rec.apiStatus = { v1Sites: api.status(), docs: docs.status(), openapi: oa.status() };
  rec.apiLinkedFromUi = await page.evaluate(() => !!document.querySelector('a[href*="/api"]'));
  await page.goto(BASE + "/data", { waitUntil: "domcontentloaded" });
  await waitReady(page, "/data"); await sleep(800);
  rec.dataPageLinks = await page.evaluate(() => [...document.querySelectorAll("main a")].map((a) => ({ t: a.textContent.trim().slice(0, 30), h: a.getAttribute("href").slice(0, 60) })).slice(0, 12));
  rec.dataPageHasComputedResults = await page.evaluate(() => /download|csv/i.test(document.body.innerText));
  await shot(rec, "data-page");
  rec.ok = false;
  await ctxC.close(); page = keepPage;
});

// ---------------------------------------------------------------- T9 share link / deep link, T10 back-forward
await runTask("T9", "Share a link to exactly this view", async (rec) => {
  await gotoFresh("/");
  await siteBtn("Peak near Shackleton").click(); await waitSummary("Peak near Shackleton");
  await page.getByRole("button", { name: "90 days" }).click(); await sleep(2500);
  const track = page.locator(".track"); await track.scrollIntoViewIfNeeded();
  const box = await track.boundingBox();
  await page.mouse.click(box.x + 0.5 * box.width, box.y + 30); await sleep(400);
  rec.sourceState = { url: page.url(), cursor: await track.getAttribute("aria-valuetext"), windowPressed: await page.locator('.segmented[aria-label="Analysis window"] button[aria-pressed=true]').first().textContent() };
  await page.getByRole("navigation", { name: "Pages" }).getByRole("link", { name: /^Illumination/ }).click();
  await waitReady(page, "/illumination"); await sleep(1000);
  rec.sourceState.urlIllumination = page.url();
  rec.sourceState.cursorOnIllumination = await page.locator(".epoch").first().textContent().catch(() => null);
  rec.hasShareButton = await page.evaluate(() => [...document.querySelectorAll("button,a")].some((e) => /share|copy link|permalink/i.test(e.textContent + (e.getAttribute("aria-label") || ""))));
  const url = page.url();
  // reload (same tab)
  await sleep(1500);
  await page.reload({ waitUntil: "domcontentloaded" }); await waitReady(page, "/illumination"); await sleep(1500);
  rec.afterReload = { url: page.url(), cursor: await page.locator(".epoch").first().textContent().catch(() => null), site: await page.locator(".site[aria-pressed=true] .site-name").first().textContent(), windowPressed: await page.locator('.segmented[aria-label="Analysis window"] button[aria-pressed=true]').first().textContent() };
  await shot(rec, "after-reload");
  // brand-new context = the person you sent the link to
  const ctxB = await newCtx(browser, "desktop"); const pB = await ctxB.newPage(); const keep = page; page = pB;
  await sleep(1500);
  await page.goto(url, { waitUntil: "domcontentloaded", timeout: 120000 }); await waitReady(page, "/illumination"); await sleep(1500);
  rec.recipient = { url: page.url(), cursor: await page.locator(".epoch").first().textContent().catch(() => null), site: await page.locator(".site[aria-pressed=true] .site-name").first().textContent(), windowPressed: await page.locator('.segmented[aria-label="Analysis window"] button[aria-pressed=true]').first().textContent() };
  await shot(rec, "recipient");
  // bogus site
  await sleep(1500);
  await page.goto(BASE + "/?site=not-a-real-site", { waitUntil: "domcontentloaded" }); await sleep(3500);
  rec.bogusSite = { alert: await page.evaluate(() => [...document.querySelectorAll('[role=alert]')].map((a) => a.textContent.trim().slice(0, 200)).filter(Boolean)) };
  await shot(rec, "bogus-site");
  await ctxB.close(); page = keep;
  rec.parts = { site: true, window: true, page: true, cursor: false, evidenceDrawer: false, sidebarScroll: false, compareChoices: "in URL (?sites=, mission answers)" };
  rec.ok = "partial";
});

await runTask("T10", "Browser Back / Forward after changing site, cursor and page", async (rec) => {
  const ctxD = await newCtx(browser, "desktop"); await ctxD.addInitScript(INIT); const pD = await ctxD.newPage(); const keep = page; page = pD;
  const state = async (label) => { const s = await page.evaluate(() => ({ url: location.pathname + location.search.replace(/site=([0-9a-f]{8})[0-9a-f-]+/, "site=$1…"), hist: history.length, h1: document.querySelector("h1")?.textContent ?? null, site: document.querySelector(".site[aria-pressed=true] .site-name")?.textContent ?? null, track: document.querySelector(".track")?.getAttribute("aria-valuetext") ?? null, epoch: document.querySelector(".epoch")?.textContent ?? null })); rec.steps.push({ a: "state", d: label, ...s }); return s; };
  await page.goto(BASE + "/", { waitUntil: "domcontentloaded", timeout: 120000 }); await waitReady(page, "/"); await sleep(1500);
  await state("loaded /");
  await siteBtn("Malapert massif").click(); await waitSummary("Malapert massif"); await sleep(600);
  await state("selected Malapert massif");
  const track = page.locator(".track"); await track.scrollIntoViewIfNeeded(); const box = await track.boundingBox();
  await page.mouse.click(box.x + 0.285 * box.width, box.y + 30); await sleep(500);
  await state("cursor moved to ~Apr 15");
  await sleep(1500);
  await page.getByRole("navigation", { name: "Pages" }).getByRole("link", { name: /^Illumination/ }).click(); await waitReady(page, "/illumination"); await sleep(1200);
  await state("clicked nav Illumination");
  await sleep(1500);
  await page.getByRole("navigation", { name: "Pages" }).getByRole("link", { name: /^Terrain/ }).click(); await waitReady(page, "/terrain", 120000); await sleep(1200);
  await state("clicked nav Terrain");
  await sleep(1500);
  const b1 = await page.goBack({ waitUntil: "domcontentloaded" }); await sleep(2500); await state("BACK 1 (expect Illumination)");
  const b2 = await page.goBack({ waitUntil: "domcontentloaded" }); await sleep(2500); await state("BACK 2 (expect Overview + Malapert)");
  const b3 = await page.goBack({ waitUntil: "domcontentloaded" }).catch(() => null); await sleep(1500);
  rec.steps.push({ a: "state", d: "BACK 3 (past the first entry)", url: page.url(), resp: b3 ? "navigated" : "no entry" });
  await page.goForward({ waitUntil: "domcontentloaded" }).catch(() => {}); await sleep(2500); await state("FORWARD 1");
  await page.goForward({ waitUntil: "domcontentloaded" }).catch(() => {}); await sleep(2500); await state("FORWARD 2");
  await page.goForward({ waitUntil: "domcontentloaded" }).catch(() => {}); await sleep(2500); await state("FORWARD 3");
  await shot(rec, "after-forward");
  // Scenario B: only change the site, then Back
  await sleep(1500);
  const ctxE = await newCtx(browser, "desktop"); const pE = await ctxE.newPage(); page = pE;
  await page.goto("about:blank"); await page.goto(BASE + "/", { waitUntil: "domcontentloaded", timeout: 120000 }); await waitReady(page, "/"); await sleep(1500);
  const h0 = await page.evaluate(() => history.length);
  await siteBtn("Malapert massif").click(); await waitSummary("Malapert massif"); await sleep(800);
  await siteBtn("Peak near Shackleton").click(); await waitSummary("Peak near Shackleton"); await sleep(800);
  const h1 = await page.evaluate(() => history.length);
  const back = await page.goBack({ waitUntil: "domcontentloaded" }).catch(() => null); await sleep(1200);
  rec.siteOnlyBack = { historyBefore: h0, historyAfterTwoSelections: h1, urlAfterBack: page.url(), leftTheApp: !page.url().startsWith(BASE) };
  await ctxE.close(); await ctxD.close(); page = keep;
  rec.ok = "partial";
});

tasks._logs = log;
save("s03-tasks", tasks);
await browser.close();
