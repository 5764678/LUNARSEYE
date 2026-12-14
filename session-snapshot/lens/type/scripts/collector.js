// In-page typography collector. Evaluated via page.evaluate(src) -> returns plain JSON.
// Read-only: it never mutates the DOM or the layout except for transient Range measurements.
(() => {
  const round = (n, d = 2) => (Number.isFinite(n) ? Math.round(n * 10 ** d) / 10 ** d : n);
  const root = document.documentElement;
  const rs = getComputedStyle(root);
  const bs = getComputedStyle(document.body);
  const firstFam = (ff) => (ff || "").split(",")[0].replace(/["']/g, "").trim();
  const monoVar = firstFam(rs.getPropertyValue("--font-plex-mono"));
  const sansVar = firstFam(rs.getPropertyValue("--font-plex-sans"));
  const famLabel = (ff) => {
    const f = firstFam(ff);
    if (monoVar && f === monoVar) return "Plex Mono";
    if (sansVar && f === sansVar) return "Plex Sans";
    return f || "?";
  };

  // ---------- colour helpers (for contrast numbers only) ----------
  const parseColor = (s) => {
    if (!s) return null;
    let m = s.match(/^rgba?\(\s*([\d.]+)[ ,]+([\d.]+)[ ,]+([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/);
    if (m) {
      let a = m[4] === undefined ? 1 : m[4].endsWith("%") ? parseFloat(m[4]) / 100 : parseFloat(m[4]);
      return { r: +m[1], g: +m[2], b: +m[3], a };
    }
    m = s.match(/^color\(srgb\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)(?:\s*\/\s*([\d.]+%?))?\s*\)$/);
    if (m) {
      let a = m[4] === undefined ? 1 : m[4].endsWith("%") ? parseFloat(m[4]) / 100 : parseFloat(m[4]);
      return { r: +m[1] * 255, g: +m[2] * 255, b: +m[3] * 255, a };
    }
    return null;
  };
  const over = (fg, bg) => {
    const a = fg.a + bg.a * (1 - fg.a);
    if (a === 0) return { r: 0, g: 0, b: 0, a: 0 };
    return {
      r: (fg.r * fg.a + bg.r * bg.a * (1 - fg.a)) / a,
      g: (fg.g * fg.a + bg.g * bg.a * (1 - fg.a)) / a,
      b: (fg.b * fg.a + bg.b * bg.a * (1 - fg.a)) / a,
      a,
    };
  };
  const lum = (c) => {
    const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
    return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
  };
  const contrast = (a, b) => {
    const l1 = lum(a), l2 = lum(b);
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  };
  const pageBg = parseColor(getComputedStyle(document.body).backgroundColor) || { r: 5, g: 7, b: 10, a: 1 };
  const effBg = (el) => {
    let layers = [];
    let flag = null;
    for (let e = el; e && e.nodeType === 1; e = e.parentElement) {
      const cs = getComputedStyle(e);
      if (cs.backgroundImage && cs.backgroundImage !== "none" && !flag) flag = "bg-image/gradient";
      const c = parseColor(cs.backgroundColor);
      if (c && c.a > 0) { layers.push(c); if (c.a >= 0.999) break; }
    }
    let acc = layers.length && layers[layers.length - 1].a >= 0.999 ? layers[layers.length - 1] : pageBg;
    for (let i = layers.length - (layers[layers.length - 1] && layers[layers.length - 1].a >= 0.999 ? 2 : 1); i >= 0; i--) acc = over(layers[i], acc);
    return { c: acc, flag };
  };
  const effFg = (el, bg) => {
    const cs = getComputedStyle(el);
    let c = parseColor(cs.color) || { r: 230, g: 234, b: 239, a: 1 };
    let op = 1;
    for (let e = el; e && e.nodeType === 1; e = e.parentElement) op *= parseFloat(getComputedStyle(e).opacity);
    c = { ...c, a: c.a * op };
    return over(c, bg);
  };

  // ---------- selector helper ----------
  const cls = (e) => [...(e.classList || [])].slice(0, 2).map((c) => "." + c).join("");
  const sel = (e) => {
    const parts = [];
    let cur = e;
    for (let i = 0; i < 3 && cur && cur.nodeType === 1 && cur !== document.body; i++) {
      parts.unshift(cur.tagName.toLowerCase() + cls(cur));
      cur = cur.parentElement;
    }
    return parts.join(" > ");
  };

  // ---------- 1. census over text nodes ----------
  const skipTag = new Set(["SCRIPT", "STYLE", "NOSCRIPT", "TEMPLATE", "OPTION"]);
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const nodes = [];
  let srOnly = 0;
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const txt = n.nodeValue.replace(/\s+/g, " ").trim();
    if (!txt) continue;
    const el = n.parentElement;
    if (!el || skipTag.has(el.tagName)) continue;
    const range = document.createRange();
    range.selectNodeContents(n);
    const rects = [...range.getClientRects()].filter((r) => r.width > 0 && r.height > 0);
    if (!rects.length) continue;
    const r0 = range.getBoundingClientRect();
    const cs = getComputedStyle(el);
    if (cs.visibility === "hidden" || cs.display === "none") continue;
    if (r0.width <= 2 && r0.height <= 2) { srOnly++; continue; }
    const size = parseFloat(cs.fontSize);
    let lh = cs.lineHeight;
    lh = lh === "normal" ? "normal" : round(parseFloat(lh) / size, 3);
    const ls = cs.letterSpacing === "normal" ? 0 : round(parseFloat(cs.letterSpacing) / size, 4);
    nodes.push({
      txt, chars: txt.length, node: n, el, rect: { x: round(r0.x + scrollX, 1), y: round(r0.y + scrollY, 1), w: round(r0.width, 1), h: round(r0.height, 1) },
      fam: famLabel(cs.fontFamily), size: round(size, 2), weight: cs.fontWeight, style: cs.fontStyle, lh, ls,
      tt: cs.textTransform, fvn: cs.fontVariantNumeric, ffs: cs.fontFeatureSettings, color: cs.color,
      ws: cs.whiteSpace, tag: el.tagName.toLowerCase(), sel: sel(el),
    });
  }

  const keyOf = (o) => [o.fam, o.size, o.weight, o.style, o.lh, o.ls, o.tt, o.fvn].join("|");
  const census = new Map();
  for (const o of nodes) {
    const k = keyOf(o);
    let row = census.get(k);
    if (!row) {
      row = { fam: o.fam, size: o.size, weight: o.weight, style: o.style, lh: o.lh, ls_em: o.ls, tt: o.tt, fvn: o.fvn, ffs: o.ffs, nodes: 0, chars: 0, sample: o.txt.slice(0, 52), sel: o.sel, tags: {} };
      census.set(k, row);
    }
    row.nodes++; row.chars += o.chars;
    row.tags[o.tag] = (row.tags[o.tag] || 0) + 1;
    if (o.chars > row.sample.length && row.sample.length < 20) { row.sample = o.txt.slice(0, 52); row.sel = o.sel; }
  }
  const censusRows = [...census.values()].sort((a, b) => b.chars - a.chars);

  // ---------- 2. small text (< 12 px) with contrast ----------
  const small = [];
  const lowContrast = [];
  for (const o of nodes) {
    const { c: bg, flag } = effBg(o.el);
    const fg = effFg(o.el, bg);
    const cr = contrast(fg, bg);
    // what is physically under the text centre? canvas / image => text over imagery
    let under = null;
    try {
      const cx = o.rect.x - scrollX + o.rect.w / 2, cy = o.rect.y - scrollY + o.rect.h / 2;
      if (cx >= 0 && cy >= 0 && cx < innerWidth && cy < innerHeight) {
        const stack = document.elementsFromPoint(cx, cy);
        const idx = stack.indexOf(o.el);
        for (const s of stack.slice(idx + 1)) { if (s.tagName === "CANVAS") { under = "canvas"; break; } if (s.tagName === "IMG" || s.tagName === "VIDEO") { under = s.tagName.toLowerCase(); break; } }
      }
    } catch (e) { /* ignore */ }
    o.contrast = round(cr, 2); o.bgflag = flag; o.under = under;
    if (o.size < 13) small.push({ size: o.size, weight: o.weight, fam: o.fam, tt: o.tt, ls: o.ls, contrast: round(cr, 2), txt: o.txt.slice(0, 60), sel: o.sel, under, bgflag: flag });
    if (cr < 4.5 && o.size < 18) lowContrast.push({ size: o.size, weight: o.weight, contrast: round(cr, 2), txt: o.txt.slice(0, 40), sel: o.sel });
  }
  const overImagery = nodes.filter((o) => o.under || o.bgflag).map((o) => ({ size: o.size, contrast: o.contrast, under: o.under, bgflag: o.bgflag, txt: o.txt.slice(0, 50), sel: o.sel }));

  // ---------- 3. paragraph measure (chars per line) ----------
  const blockOf = (el) => {
    let e = el;
    while (e && e !== document.body) {
      const d = getComputedStyle(e).display;
      if (!/^inline/.test(d) && d !== "contents") return e;
      e = e.parentElement;
    }
    return document.body;
  };
  const byBlock = new Map();
  for (const o of nodes) {
    const b = blockOf(o.el);
    if (!byBlock.has(b)) byBlock.set(b, []);
    byBlock.get(b).push(o);
  }
  const paragraphs = [];
  for (const [b, list] of byBlock) {
    const total = list.reduce((s, o) => s + o.chars, 0);
    if (total < 38 || !/\s/.test(list.map((o) => o.txt).join(" "))) continue;
    const bcs = getComputedStyle(b);
    const size = parseFloat(bcs.fontSize);
    const lhPx = bcs.lineHeight === "normal" ? size * 1.3 : parseFloat(bcs.lineHeight);
    const lines = [];
    for (const o of list) {
      const t = o.node.nodeValue;
      const rg = document.createRange();
      for (let i = 0; i < t.length; i++) {
        if (/\s/.test(t[i]) && (i === 0 || /\s/.test(t[i - 1]))) continue;
        rg.setStart(o.node, i); rg.setEnd(o.node, i + 1);
        const rr = rg.getBoundingClientRect();
        if (rr.width === 0 && rr.height === 0) continue;
        const mid = (rr.top + rr.bottom) / 2;
        let ln = lines.find((l) => Math.abs(l.mid - mid) < 0.6 * lhPx);
        if (!ln) { ln = { mid, n: 0, nsp: 0 }; lines.push(ln); }
        ln.n++;
      }
    }
    lines.sort((a, b2) => a.mid - b2.mid);
    const counts = lines.map((l) => l.n);
    const full = counts.length > 1 ? counts.slice(0, -1) : counts;
    const w = b.getBoundingClientRect().width;
    paragraphs.push({
      sel: sel(b), txt: list.map((o) => o.txt).join(" ").slice(0, 70), chars: total, lines: counts.length,
      maxCPL: Math.max(...counts), avgCPL: round(full.reduce((s, v) => s + v, 0) / full.length, 1),
      widthPx: round(w, 0), size, lh: round(lhPx / size, 2), mt: bcs.marginTop, mb: bcs.marginBottom,
      textWrap: bcs.textWrap, hyphens: bcs.hyphens, fam: famLabel(bcs.fontFamily), weight: bcs.fontWeight,
    });
  }
  paragraphs.sort((a, b) => b.maxCPL - a.maxCPL);

  // ---------- 4. numbers + units: nbsp use, breakability, actual breaks ----------
  const unitRe = /([≥≤<>±~−+-]?\s?\d[\d.,]*)([\s   ]?)(%|°|d\b|h\b|m\b|km\b|ms\b|s\b|pts\b|deg\b)/g;
  const numUnits = [];
  for (const o of nodes) {
    const t = o.node.nodeValue;
    let m;
    unitRe.lastIndex = 0;
    while ((m = unitRe.exec(t))) {
      const gap = m[2];
      const kind = gap === "" ? "none" : gap === " " ? "space" : gap === " " ? "nbsp" : gap === " " ? "thin" : gap === " " ? "nnbsp" : "other";
      const wsNowrap = /nowrap|pre/.test(getComputedStyle(o.el).whiteSpace) || (o.el.closest && !!o.el.closest("td.num, .inspect, .ev, .epoch"));
      let broke = false;
      try {
        const rg = document.createRange();
        rg.setStart(o.node, m.index); rg.setEnd(o.node, m.index + m[0].length);
        const rects = [...rg.getClientRects()].filter((r) => r.width > 0);
        if (rects.length > 1) { const tops = new Set(rects.map((r) => Math.round((r.top + r.bottom) / 2 / 3))); broke = tops.size > 1; }
      } catch (e) { /* ignore */ }
      numUnits.push({ tok: m[0], unit: m[3], kind, protectedByNowrap: !!wsNowrap, broke, sel: o.sel, fam: o.fam });
    }
  }

  // ---------- 5. numeric-looking strings: family + tabular state ----------
  const valueRe = /^[−+≥≤~<>±]?\s?\d[\d.,:\s°%−+/dhmskUTC≥≤×–\-→·T…]*$/;
  const numeric = nodes.filter((o) => valueRe.test(o.txt) && /\d/.test(o.txt)).map((o) => ({ txt: o.txt.slice(0, 40), fam: o.fam, size: o.size, weight: o.weight, fvn: o.fvn, ffs: o.ffs, sel: o.sel }));

  // ---------- 6. truncation / overflow ----------
  const trunc = [];
  const all = document.querySelectorAll("body *");
  for (const e of all) {
    const cs = getComputedStyle(e);
    const clipped = /(hidden|auto|scroll|clip)/.test(cs.overflowX);
    if (cs.textOverflow === "ellipsis" || cs.webkitLineClamp !== "none" && cs.webkitLineClamp) {
      if (e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1) trunc.push({ kind: "ellipsis/clamp", sel: sel(e), txt: (e.textContent || "").trim().slice(0, 60), sw: e.scrollWidth, cw: e.clientWidth });
    } else if (clipped && e.scrollWidth > e.clientWidth + 1 && e.clientWidth > 0 && (e.textContent || "").trim()) {
      trunc.push({ kind: "overflow-x:" + cs.overflowX, sel: sel(e), txt: (e.textContent || "").trim().slice(0, 60), sw: e.scrollWidth, cw: e.clientWidth });
    }
  }

  // ---------- 7. form controls (iOS zoom) ----------
  const controls = [...document.querySelectorAll("input, select, textarea")].map((e) => {
    const cs = getComputedStyle(e); const r = e.getBoundingClientRect();
    return { tag: e.tagName.toLowerCase(), type: e.type, size: parseFloat(cs.fontSize), fam: famLabel(cs.fontFamily), w: round(r.width, 0), h: round(r.height, 0), vis: r.width > 0 && r.height > 0, sel: sel(e) };
  });

  // ---------- 8. tap targets that carry text ----------
  const tap = [...document.querySelectorAll("a, button, summary, [role=button], [role=tab], label.chip, input, select")].map((e) => {
    const r = e.getBoundingClientRect(); const cs = getComputedStyle(e);
    return { tag: e.tagName.toLowerCase(), w: round(r.width, 0), h: round(r.height, 0), size: parseFloat(cs.fontSize), vis: r.width > 0 && r.height > 0 && cs.visibility !== "hidden", txt: (e.innerText || e.getAttribute("aria-label") || "").trim().slice(0, 36), sel: sel(e) };
  }).filter((t) => t.vis);

  // ---------- 9. headings ----------
  const headings = [...document.querySelectorAll("h1, h2, h3, h4")].map((e) => {
    const cs = getComputedStyle(e); const r = e.getBoundingClientRect();
    return { tag: e.tagName.toLowerCase(), txt: (e.textContent || "").trim().slice(0, 50), size: parseFloat(cs.fontSize), weight: cs.fontWeight, lh: cs.lineHeight, color: cs.color, vis: r.width > 2 && r.height > 2, sr: r.width <= 2, sel: sel(e) };
  });

  const sizes = [...new Set(nodes.map((o) => o.size))].sort((a, b) => a - b);
  return {
    url: location.href, vw: innerWidth, vh: innerHeight, dpr: devicePixelRatio,
    docScrollW: document.documentElement.scrollWidth, docClientW: document.documentElement.clientWidth, docScrollH: document.documentElement.scrollHeight,
    rootFontSize: rs.fontSize, body: { fam: bs.fontFamily, size: bs.fontSize, lh: bs.lineHeight, weight: bs.fontWeight, kerning: bs.fontKerning, textRendering: bs.textRendering, synthesis: bs.fontSynthesis, optical: bs.fontOpticalSizing, textWrap: bs.textWrap, smoothing: bs.webkitFontSmoothing, textSizeAdjust: bs.webkitTextSizeAdjust },
    vars: { fontSans: rs.getPropertyValue("--font-sans"), fontMono: rs.getPropertyValue("--font-mono"), plexSans: rs.getPropertyValue("--font-plex-sans"), plexMono: rs.getPropertyValue("--font-plex-mono") },
    textNodes: nodes.length, srOnly, distinctSizes: sizes, censusRows, small, lowContrast: lowContrast.slice(0, 60), overImagery, paragraphs, numUnits, numeric, trunc, controls, tap, headings,
    nodesLite: nodes.map((o) => ({ txt: o.txt.slice(0, 80), fam: o.fam, size: o.size, weight: o.weight, lh: o.lh, ls: o.ls, tt: o.tt, fvn: o.fvn, contrast: o.contrast, sel: o.sel, x: o.rect.x, y: o.rect.y, w: o.rect.w, h: o.rect.h })),
  };
})()
