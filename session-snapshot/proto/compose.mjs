#!/usr/bin/env node
// compose.mjs — builds the final plan boards from out/<unit>/{after-2d,after-3d}.png + notes.json and renders them with render.mjs.
//   node compose.mjs [--units globe,terrain,...] [--only poster,sheet2d,sheet3d,units] [--dsf 1]
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";

const here = path.dirname(fileURLToPath(import.meta.url));
const argv = process.argv.slice(2);
const flag = (n, d) => { const i = argv.indexOf("--" + n); return i >= 0 ? argv[i + 1] : d; };
const ORDER = ["globe", "terrain", "sky", "timeline", "summary", "compare", "data", "brand"];
const units = (flag("units", ORDER.join(",")).split(",")).filter(Boolean);
const only = flag("only", "poster,sheet2d,sheet3d,units").split(",");
const DSF = Number(flag("dsf", "1"));
const TITLES = { // fallback display names (notes.json "title" wins)
  globe: "Moon globe & site map", terrain: "Terrain view", sky: "Sun & Earth sky chart", timeline: "Sunlight & Earth timeline",
  summary: "Site summary panel", compare: "Compare sites", data: "Data & provenance", brand: "Logo & hero picture",
};

const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const exists = (p) => fs.existsSync(p);
function pngSize(file) {
  const b = fs.readFileSync(file);
  if (b.readUInt32BE(0) !== 0x89504e47) throw new Error("not a png: " + file);
  return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
}
function cssSize(file, dsf) { const s = pngSize(file); return { w: s.w / dsf, h: s.h / dsf }; }
const BEFORE_DIR = path.resolve(here, "..", "before");
const URLOF = (abs) => (abs.startsWith(BEFORE_DIR) ? "/before" + abs.slice(BEFORE_DIR.length) : abs.startsWith(here) ? abs.slice(here.length) : abs);
const fit = (iw, ih, bw, bh) => { const k = Math.min(bw / iw, bh / ih); return { w: Math.round(iw * k), h: Math.round(ih * k) }; };

function readUnit(id) {
  const dir = path.join(here, "out", id);
  let notes = {};
  try { notes = JSON.parse(fs.readFileSync(path.join(dir, "notes.json"), "utf8")); } catch {}
  const f2 = path.join(dir, "after-2d.png"), f3 = path.join(dir, "after-3d.png");
  const befores = (notes.before || []).map((b) => b.startsWith("/before/") ? path.join(BEFORE_DIR, b.slice(8)) : b).filter(exists);
  return {
    id, notes, title: notes.title || TITLES[id] || id, one: notes.one_line || "",
    f2: exists(f2) ? f2 : null, f3: exists(f3) ? f3 : null, befores,
    fp: exists(path.join(dir, "extra-phone.png")) ? path.join(dir, "extra-phone.png") : null,
    // image density: builders render at dsf 2 -> css size = px/2 ; before shots are also @2x
    d2: 2, d3: 2, db: 2,
    i2: notes.improvements_2d || [], i3: notes.improvements_3d || [], problems: notes.problems_in_current || [],
    impl: notes.implementation || {}, honesty: notes.honesty || [], data: notes.data_used || [],
  };
}

/** Image in a plate of boxW x boxH css px (letterboxed), pins as fractions of the image. */
function plate({ file, boxW, boxH, dsf = 2, pins = [], pin = 30, label = "", natural = false }) {
  if (!file) return `<div class="plate" style="width:${boxW}px;height:${boxH}px"><div class="empty">${esc(label || "picture pending")}</div></div>`;
  const s = cssSize(file, dsf);
  const d = natural ? { w: Math.min(boxW, Math.round(s.w)), h: Math.round(Math.min(boxW, s.w) / s.w * s.h) } : fit(s.w, s.h, boxW, boxH);
  const ph = natural ? d.h : boxH;
  return `<div class="plate" style="width:${boxW}px;height:${ph}px;--pin:${pin}px"><div class="imgbox" style="width:${d.w}px;height:${d.h}px"><img src="${URLOF(file)}" alt="">${pins.map((p) => p && p.pin ? `<i class="pin" style="left:${(p.pin.x * 100).toFixed(2)}%;top:${(p.pin.y * 100).toFixed(2)}%">${esc(p.n)}</i>` : "").join("")}</div></div>`;
}
/** The 'now' picture: one or several live-site crops stacked in a plate. */
function beforePlate(u, boxW, boxH, { natural = false } = {}) {
  const fs_ = u.befores;
  if (!fs_.length) return `<div class="plate" style="width:${boxW}px;height:${boxH}px"><div class="empty">live-site crop</div></div>`;
  if (fs_.length === 1) return plate({ file: fs_[0], boxW, boxH, dsf: u.db, natural });
  const gap = 10; const each = (boxH - gap * (fs_.length - 1)) / fs_.length;
  const parts = fs_.map((f) => { const s = cssSize(f, u.db); const d = fit(s.w, s.h, boxW, each); return `<div class="imgbox" style="width:${d.w}px;height:${d.h}px"><img src="${URLOF(f)}" alt=""></div>`; });
  return `<div class="plate stack" style="width:${boxW}px;${natural ? "" : `height:${boxH}px;`}align-items:center">${parts.join("")}</div>`;
}
const tag = (kind, text) => `<span class="tag ${kind}">${esc(text)}</span>`;
const fig = (kind, label, inner) => `<figure class="fig"><div class="cap">${tag(kind, label)}</div>${inner}</figure>`;
const stepsHtml = (list) => `<ol class="steps">${list.map((i) => `<li><span class="n">${esc(i.n)}</span><div><b>${esc(i.title)}</b><span>${esc(i.text)}</span></div></li>`).join("")}</ol>`;
const bullets = (list, cls = "") => `<ul class="plain ${cls}">${list.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>`;

const HEAD = (title, w) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${esc(title)}</title>
<link rel="stylesheet" href="/shared/fonts.css"><link rel="stylesheet" href="/shared/tokens.css"><link rel="stylesheet" href="/shared/board.css">
<style>:root{--board-w:${w}px}</style></head><body>`;
const TAIL = `<script>Promise.all([document.fonts.ready,...[...document.images].map(i=>i.decode().catch(()=>{}))]).then(()=>{window.__READY__=true})</script></body></html>`;

const FOOT = `<footer class="foot"><div>PLANNED DESIGN. Every planned picture on this page is rendered from the app's real data (LOLA terrain, computed Sun and Earth geometry, the saved API responses). Illustrative parts are labelled on the pictures. This is a plan, not the live app. Earth visibility = geometric line of sight only, not a radio link. Site coordinates are DEM tile centres, not landing points.</div><div class="mono">NASA / LRO / SVS imagery where shown</div></footer>`;


/* ---------------- shared pieces ---------------- */
function loadHeadlineFacts() {
  // numbers for the sample headline in rule 1 — computed from the saved API response, never typed in
  try {
    const raw = JSON.parse(fs.readFileSync(path.resolve(here, "..", "data", "timeline-shackleton-year.json"), "utf8"));
    const t = raw.sun.terrain;
    const dark = (t.longest_hidden_s || 0) / 86400;
    return { site: raw.site?.name || "Peak near Shackleton", lit: (t.visible_time_fraction * 100).toFixed(1), dark: dark.toFixed(1) };
  } catch { return null; }
}
function principles() {
  const f = loadHeadlineFacts();
  const head = f ? `<span class="s">Sunlit ${esc(f.lit)} %</span> of 2027 at ${esc(f.site)}; the longest dark spell lasts <b>${esc(f.dark)} days</b>.` : "Sunlit most of 2027; one dark spell.";
  return `<section class="rules">
    <div class="rule"><div class="rn">RULE 1</div><h4>Say it in words first</h4><div class="demo"><div class="hl">${head}</div></div><p>Every chart opens with a one-line takeaway, computed from the data.</p></div>
    <div class="rule"><div class="rn">RULE 2</div><h4>Label it on the picture</h4><div class="demo">
      <svg viewBox="0 0 300 100" width="100%" height="100" role="img" aria-label="direct labels instead of a legend"><path d="M6 72 C60 68 90 40 150 38 S250 52 294 30" fill="none" stroke="var(--sun)" stroke-width="3"/><path d="M6 86 C70 84 120 80 170 76 S250 70 294 60" fill="none" stroke="var(--earth)" stroke-width="3"/><text x="154" y="27" fill="var(--sun)" font-size="14" font-weight="600">Sun</text><path d="M152 30 L150 37" stroke="var(--sun)"/><text x="200" y="97" fill="var(--earth)" font-size="14" font-weight="600">Earth</text></svg></div><p>Names sit on the lines, so nobody hunts through a legend.</p></div>
    <div class="rule"><div class="rn">RULE 3</div><h4>“How to read this”</h4><div class="demo"><div class="how"><i>i</i><span><b style="color:var(--fg-press)">How to read this.</b> Each column is one day; brighter means more of the Sun is above the horizon.</span></div></div><p>A small key in the corner of every chart, in plain words.</p></div>
    <div class="rule"><div class="rn">RULE 4</div><h4>Every number carries its trust tag</h4><div class="demo"><div class="pill-row"><span class="ev ev-observation">OBS</span><span class="ev ev-derived_product">DERIVED</span><span class="ev ev-model">MODEL</span><span class="ev ev-calculation">CALC</span><span class="ev ev-assumption">ASSUMED</span><span class="ev ev-placeholder">PLACEHOLDER</span></div></div><p>Kept exactly as today; the Data page will explain the ladder.</p></div>
    <div class="rule"><div class="rn">RULE 5</div><h4>One colour, one meaning</h4><div class="demo"><div class="swatches">
      <span><i style="background:var(--sun)"></i>Sunlight</span><span><i style="background:var(--earth)"></i>Earth in view</span>
      <span><i style="background:var(--horizon)"></i>Terrain</span><span><i style="background:var(--ok)"></i>Clear / OK</span>
      <span><i style="background:var(--critical)"></i>Excluded</span><span><i style="background:var(--caution)"></i>Assumed</span></div></div><p>Shadow is never blue. Colour is never the only cue.</p></div>
    <div class="rule"><div class="rn">RULE 6</div><h4>2D to read · 3D to explore</h4><div class="demo"><svg viewBox="0 0 300 100" width="100%" height="100" role="img" aria-label="2D map and 3D scene pair"><rect x="6" y="14" width="110" height="74" rx="6" fill="none" stroke="var(--control-line)"/><circle cx="46" cy="50" r="5" fill="#f4f7fa"/><circle cx="82" cy="36" r="4" fill="#f4f7fa"/><path d="M14 74 L108 74" stroke="var(--muted)"/><text x="14" y="30" fill="var(--muted)" font-size="11">2D · numbers</text><path d="M140 70 L196 24 L292 38 L292 84 L140 84 Z" fill="none" stroke="var(--control-line)"/><path d="M148 80 C190 40 230 70 286 50" fill="none" stroke="var(--horizon)" stroke-width="3"/><circle cx="222" cy="46" r="4" fill="#f4f7fa"/><text x="150" y="98" fill="var(--muted)" font-size="11">3D · terrain, scale, Sun arrow</text></svg></div><p>Both views carry the same labels, numbers and pins.</p></div>
  </section>`;
}
function roadmap(us) {
  const rows = us.map((u, k) => {
    const im = u.impl || {};
    return `<tr><td class="mono dim">${String(k + 1).padStart(2, "0")}</td><td><b>${esc(u.title)}</b></td><td class="mono">${esc(im.effort || "–")}</td><td class="dim">${esc((im.files_to_change || []).slice(0, 2).join(" · ") || "–")}</td><td class="dim">${esc((im.new_data_needed || ["–"]).slice(0, 1).join(" "))}</td></tr>`;
  }).join("");
  return `<section class="roadmap"><h3>What it takes (effort S small · M medium · L large)</h3><table><thead><tr><th></th><th>Picture</th><th>Effort</th><th>Where in the code</th><th>New data needed</th></tr></thead><tbody>${rows}</tbody></table></section>`;
}

/* ---------------- poster ---------------- */
function poster(us) {
  const W = 2400, inner = W - 112, meta = 470, gap = 28, colW = Math.floor((inner - meta - gap * 3) / 3);
  const rows = us.map((u, k) => {
    const pick = (list, n) => list.slice(0, n);
    const b = beforePlate(u, colW, 440);
    const p2 = plate({ file: u.f2, boxW: colW, boxH: 440, pins: pick(u.i2, 6), pin: 28, label: "2D picture pending" });
    const p3 = plate({ file: u.f3, boxW: colW, boxH: 440, pins: pick(u.i3, 6), pin: 28, label: "3D picture pending" });
    return `<section class="urow">
      <div class="umeta"><div class="num">${String(k + 1).padStart(2, "0")}</div><h2>${esc(u.title)}</h2><p class="one">${esc(u.one)}</p>
        ${u.problems.length ? `<h3>Today</h3>${bullets(u.problems.slice(0, 2), "bad")}` : ""}
        ${u.i2.length ? `<h3 class="sub">Planned</h3><ol class="steps" style="gap:8px">${u.i2.slice(0, 3).map((i) => `<li style="grid-template-columns:30px 1fr"><span class="n" style="width:26px;height:26px;font-size:14px;line-height:26px">${esc(i.n)}</span><div><span style="color:var(--fg);font-size:17.5px">${esc(i.title)}</span></div></li>`).join("")}</ol>` : ""}
      </div>
      ${fig("now", "Now · live app", b)}${fig("p2d", "Planned · 2D", p2)}${fig("p3d", "Planned · 3D", p3)}
    </section>`;
  }).join("\n");
  return HEAD("LUNARSEYE improvement plan — overview", W) + `<div class="board" id="board">
    <header class="head"><div><div class="kicker">LUNARSEYE · improvement plan · pictures &amp; infographics</div>
      <h1>The pictures get detail you can see — and a headline you can read in ten seconds</h1>
      <p class="lede">Left: what the live app shows today. Middle: the planned 2D version (fast to read). Right: the planned 3D version (explore). Everything planned is drawn from the app's real data.</p></div>
      <div class="legend">${tag("now", "Now · live app")}${tag("p2d", "Planned · 2D")}${tag("p3d", "Planned · 3D")}<span class="chip">numbered pins = improvements</span></div></header>
    ${principles()}${rows}${roadmap(us)}${FOOT}</div>${TAIL}`;
}

/* ---------------- 2D / 3D sheets ---------------- */
function sheet(us, kind) {
  const W = 2400, inner = W - 112, gap = 40, colW = Math.floor((inner - gap) / 2);
  const is2 = kind === "2d";
  const cells = us.map((u, k) => {
    const file = is2 ? u.f2 : u.f3; const list = is2 ? u.i2 : u.i3;
    const s = file ? cssSize(file, 2) : { w: 1400, h: 860 };
    const boxH = Math.min(1000, Math.round(colW / s.w * s.h));
    return `<section class="card" style="margin:0"><div class="cap" style="display:flex;gap:14px;align-items:baseline;margin-bottom:14px"><span class="mono dim" style="font-size:20px">${String(k + 1).padStart(2, "0")}</span><h2 style="font-size:30px">${esc(u.title)}</h2></div>
      <p class="dim" style="margin-bottom:16px;font-size:19px">${esc(u.one)}</p>
      ${plate({ file, boxW: colW - 48, boxH: boxH - 48 > 200 ? boxH - 48 : boxH, pins: list, pin: 30 })}
      ${list.length ? `<div style="margin-top:18px">${stepsHtml(list.slice(0, 5))}</div>` : ""}</section>`;
  }).join("");
  return HEAD(`LUNARSEYE plan — planned ${kind.toUpperCase()}`, W) + `<div class="board"><header class="head"><div><div class="kicker">LUNARSEYE · improvement plan · planned ${kind.toUpperCase()} pictures</div>
    <h1>${is2 ? "2D — the fast-to-read versions" : "3D — the explore-it versions"}</h1>
    <p class="lede">${is2 ? "Flat, annotated, labelled directly on the chart: the version you read in ten seconds. Numbered pins match the notes under each picture." : "Real terrain, real Sun: the versions you orbit and look around in. Each one is paired with a 2D picture that carries the same numbers."}</p></div>
    <div class="legend">${tag(is2 ? "p2d" : "p3d", "Planned · " + kind.toUpperCase())}</div></header>
    <div class="rowx" style="grid-template-columns:repeat(2,minmax(0,1fr));gap:${gap}px">${cells}</div>${FOOT}</div>${TAIL}`;
}

/* ---------------- one board per unit ---------------- */
function unitBoard(u, k) {
  const W = 2400, inner = W - 112, gap = 36, left = 760, right = inner - left - gap;
  const s2 = u.f2 ? cssSize(u.f2, 2) : { w: 1152, h: 700 };
  const s3 = u.f3 ? cssSize(u.f3, 2) : { w: 1400, h: 860 };
  const h2 = Math.min(1250, Math.round(right / s2.w * s2.h));
  const h3 = Math.min(1250, Math.round(right / s3.w * s3.h));
  const im = u.impl || {};
  const implCard = `<div class="card"><h3>How to build it</h3>
    <div class="pill-row" style="margin-bottom:12px">${im.effort ? `<span class="chip">effort ${esc(im.effort)}</span>` : ""}${(im.new_data_needed || []).slice(0, 1).map((t) => `<span class="chip dash">new data: ${esc(t)}</span>`).join("")}</div>
    ${(im.files_to_change || []).length ? `<p class="dim" style="font-size:16px;margin-bottom:6px">Files to change</p>${bullets((im.files_to_change || []).slice(0, 5))}` : ""}
    ${(im.new_components || []).length ? `<p class="dim" style="font-size:16px;margin:12px 0 6px">New components</p>${bullets((im.new_components || []).slice(0, 5))}` : ""}
    ${(im.risks || []).length ? `<p class="dim" style="font-size:16px;margin:12px 0 6px">Risks</p>${bullets((im.risks || []).slice(0, 3))}` : ""}</div>`;
  return HEAD(`Plan — ${u.title}`, W) + `<div class="board">
    <header class="head"><div><div class="kicker">LUNARSEYE · improvement plan · ${String(k + 1).padStart(2, "0")} of ${units.length}</div><h1 style="font-size:50px">${esc(u.title)}</h1><p class="lede">${esc(u.one)}</p></div>
      <div class="legend">${tag("now", "Now")}${tag("p2d", "Planned 2D")}${tag("p3d", "Planned 3D")}</div></header>
    <div class="rowx" style="grid-template-columns:${left}px ${right}px;gap:${gap}px;align-items:start">
      <div>${fig("now", "Now · live app", beforePlate(u, left, 560, { natural: true }))}
        <div class="card" style="margin-top:22px"><h3>What is hard to read today</h3>${bullets(u.problems.slice(0, 6), "bad")}</div>
        ${u.fp ? `<div style="margin-top:22px">${fig("p2d", "Planned · on a phone", plate({ file: u.fp, boxW: left, boxH: 900, natural: true }))}</div>` : ""}</div>
      <div>${fig("p2d", "Planned · 2D", plate({ file: u.f2, boxW: right, boxH: h2, pins: u.i2, pin: 34, label: "2D picture pending" }))}
        ${u.i2.length ? `<div class="card" style="margin-top:22px"><h3>What changes (2D)</h3><div style="column-count:2;column-gap:44px">${u.i2.map((i) => `<div style="break-inside:avoid;margin-bottom:14px">${stepsHtml([i])}</div>`).join("")}</div></div>` : ""}</div>
      <div><div class="card"><h3>Honest labels</h3>${bullets((u.honesty || []).slice(0, 5))}</div>
        <div class="card"><h3>Real data behind it</h3>${bullets((u.data || []).slice(0, 6))}</div>${implCard}</div>
      <div>${fig("p3d", "Planned · 3D", plate({ file: u.f3, boxW: right, boxH: h3, pins: u.i3, pin: 34, label: "3D picture pending" }))}
        ${u.i3.length ? `<div class="card" style="margin-top:22px"><h3>What changes (3D)</h3><div style="column-count:2;column-gap:44px">${u.i3.map((i) => `<div style="break-inside:avoid;margin-bottom:14px">${stepsHtml([i])}</div>`).join("")}</div></div>` : ""}</div>
    </div>${FOOT}</div>${TAIL}`;
}

/* ---------------- run ---------------- */
function render(html, name, w, extra = []) {
  const page = path.join("boards", name + ".html");
  fs.writeFileSync(path.join(here, page), html);
  const out = path.join("out", "boards", name + ".png");
  console.log("rendering", name);
  const res = execFileSync("node", ["render.mjs", page, out, "--w", String(w), "--h", "1200", "--dsf", String(DSF), "--full", "--timeout", "240000", ...extra], { cwd: here, encoding: "utf8" });
  console.log(res.trim().split("\n").slice(-4).join("\n"));
}
const us = units.map(readUnit);
if (only.includes("poster")) render(poster(us), "00-overview", 2400);
if (only.includes("sheet2d")) render(sheet(us, "2d"), "01-planned-2D", 2400);
if (only.includes("sheet3d")) render(sheet(us, "3d"), "02-planned-3D", 2400);
if (only.includes("units")) us.forEach((u, k) => render(unitBoard(u, k), `unit-${String(k + 1).padStart(2, "0")}-${u.id}`, 2400));
