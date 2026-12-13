// units/timeline/qa.js — in-page layout QA. Finds (a) text boxes that overlap other text, (b) text that is clipped by its container.
// Works on HTML and SVG text alike (it measures every text node with a Range). The report is printed with console.log("QA ...") so `render.mjs --logs` shows it.
// Containers that must contain their text are marked with the attribute data-clip (stage, cards, tiles ...).
export function textBoxes(root) {
  const out = [];
  const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let n;
  while ((n = tw.nextNode())) {
    const s = n.nodeValue;
    if (!s || !s.trim()) continue;
    const el = n.parentElement;
    if (!el || /^(SCRIPT|STYLE|TITLE)$/i.test(el.tagName)) continue;
    const cs = getComputedStyle(el);
    if (cs.visibility === "hidden" || cs.display === "none" || parseFloat(cs.opacity) === 0) continue;
    const r = document.createRange();
    r.selectNodeContents(n);
    for (const q of r.getClientRects()) {
      if (q.width < 1 || q.height < 1) continue;
      out.push({ t: s.trim().slice(0, 44), x0: q.left, y0: q.top, x1: q.right, y1: q.bottom, el });
    }
  }
  return out;
}

export function qa(root, { pad = 1.2, label = "" } = {}) {
  const R = root.getBoundingClientRect();
  const B = textBoxes(root);
  const overlaps = [], clips = [];
  for (let a = 0; a < B.length; a++) {
    for (let b = a + 1; b < B.length; b++) {
      const p = B[a], q = B[b];
      const w = Math.min(p.x1, q.x1) - Math.max(p.x0, q.x0), h = Math.min(p.y1, q.y1) - Math.max(p.y0, q.y0);
      if (w > pad && h > pad) overlaps.push(`"${p.t}" x "${q.t}" (${w.toFixed(0)}x${h.toFixed(0)} px at ${(p.x0 - R.left).toFixed(0)},${(p.y0 - R.top).toFixed(0)})`);
    }
  }
  for (const p of B) {
    // clipped by the picture itself
    if (p.x0 < R.left - 0.5 || p.x1 > R.right + 0.5 || p.y0 < R.top - 0.5 || p.y1 > R.bottom + 0.5) clips.push(`"${p.t}" leaves the picture`);
    // clipped by a marked container
    let el = p.el;
    while (el && el !== root.parentElement) {
      if (el.hasAttribute && el.hasAttribute("data-clip")) {
        const c = el.getBoundingClientRect();
        if (p.x0 < c.left - 0.5 || p.x1 > c.right + 0.5 || p.y0 < c.top - 0.5 || p.y1 > c.bottom + 0.5) { clips.push(`"${p.t}" sticks out of ${el.id || el.className || el.tagName} by ${Math.max(c.left - p.x0, p.x1 - c.right, c.top - p.y0, p.y1 - c.bottom).toFixed(1)} px`); break; }
      }
      el = el.parentElement;
    }
  }
  console.log(`QA ${label} ${JSON.stringify({ textBoxes: B.length, overlaps, clips })}`);
  return { overlaps, clips, n: B.length };
}
