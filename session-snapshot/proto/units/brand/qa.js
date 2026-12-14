// units/brand/qa.js — text QA for a mock-up: logs (a) text boxes that overlap other text boxes, (b) text clipped by its own box. Run from the page; read with --logs.
export function qaText(root, label = "qa", { ignore = ".pin, svg *", visIgnore = "" } = {}) {
  const items = [];
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const t = n.nodeValue.replace(/\s+/g, " ").trim(); if (!t) continue;
    const el = n.parentElement; if (!el || el.closest("script,style")) continue;
    if (ignore && el.closest(ignore)) continue;
    const cs = getComputedStyle(el); if (cs.visibility === "hidden" || cs.display === "none") continue;
    const r = document.createRange(); r.selectNodeContents(n);
    for (const b of r.getClientRects()) if (b.width > 1 && b.height > 1) items.push({ el, t: t.slice(0, 36), x0: b.left, x1: b.right, y0: b.top, y1: b.bottom });
  }
  const bad = [];
  for (let i = 0; i < items.length; i++) for (let j = i + 1; j < items.length; j++) {
    const a = items[i], b = items[j]; if (a.el === b.el) continue;
    const ox = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0), oy = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0);
    if (ox > 1.5 && oy > 3) bad.push(`OVERLAP "${a.t}" x "${b.t}" (${ox.toFixed(0)}x${oy.toFixed(0)} px)`);
  }
  const clip = [];
  for (const el of root.querySelectorAll("*")) {
    if (el.closest("svg") || el.closest(".pin")) continue;
    const cs = getComputedStyle(el); if (!el.textContent.trim()) continue;
    if ((cs.overflow === "hidden" || cs.overflowX === "hidden") && el.scrollWidth > el.clientWidth + 1 && el.clientWidth > 0) clip.push(`CLIPPED (box) <${el.tagName.toLowerCase()} class="${el.className}"> "${el.textContent.trim().slice(0, 30)}" ${el.scrollWidth}>${el.clientWidth}`);
    if (cs.textOverflow === "ellipsis" && el.scrollWidth > el.clientWidth + 1) clip.push(`ELLIPSIS <${el.tagName.toLowerCase()}> "${el.textContent.trim().slice(0, 30)}"`);
  }
  const rr = root.getBoundingClientRect();
  const out = [];
  for (const it of items) if (it.x1 > rr.right + 1 || it.x0 < rr.left - 1 || it.y1 > rr.bottom + 1) out.push(`OUTSIDE "${it.t}" (${it.x0.toFixed(0)}..${it.x1.toFixed(0)}, ${it.y0.toFixed(0)}..${it.y1.toFixed(0)}) vs ${rr.left.toFixed(0)}..${rr.right.toFixed(0)}`);
  // text boxes that run over an image / canvas / svg that is not their own container (e.g. a note running into a thumbnail)
  const vis = [...root.querySelectorAll("img, canvas, svg")].filter((v) => !v.closest("svg:not(:scope)") || v.tagName === "svg").map((v) => ({ v, r: v.getBoundingClientRect() })).filter((o) => o.r.width > 8 && o.r.height > 8);
  const over = [];
  for (const it of items) for (const o of vis) {
    if (o.v.contains(it.el) || it.el.contains(o.v) || o.v.parentElement?.contains(it.el) || it.el.closest(".pin")) continue;
    if (visIgnore && (o.v.closest(visIgnore) || it.el.closest(visIgnore))) continue;
    const ox = Math.min(it.x1, o.r.right) - Math.max(it.x0, o.r.left), oy = Math.min(it.y1, o.r.bottom) - Math.max(it.y0, o.r.top);
    if (ox > 3 && oy > 4) over.push(`TEXT-ON-VISUAL "${it.t}" runs into <${o.v.tagName.toLowerCase()} class="${o.v.getAttribute("class") || ""}"> (${ox.toFixed(0)}x${oy.toFixed(0)} px)`);
  }
  // type size audit: body text must be >= 13 px, ticks/labels >= 11 px
  const small = new Map();
  for (const it of items) { const fs = parseFloat(getComputedStyle(it.el).fontSize); if (fs < 13) { const k = fs.toFixed(1) + "px " + (it.el.className || it.el.tagName); const e = small.get(k) || { n: 0, s: it.t }; e.n++; small.set(k, e); } }
  console.log(`${label}: ${items.length} text boxes; overlaps ${bad.length}; clipped ${clip.length}; outside ${out.length}; text-on-visual ${over.length}`);
  for (const m of [...bad, ...clip, ...out, ...over]) console.log(`${label}!! ${m}`);
  for (const [k, e] of small) console.log(`${label} small ${k} x${e.n} e.g. "${e.s}"`);
}
