// Geometry snapshot of every visible text-bearing element (parent of a non-empty text node), plus page height.
(() => {
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const seen = new Set();
  const items = [];
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const txt = n.nodeValue.replace(/\s+/g, " ").trim();
    if (!txt) continue;
    const el = n.parentElement;
    if (!el || ["SCRIPT", "STYLE", "NOSCRIPT", "OPTION"].includes(el.tagName)) continue;
    const rg = document.createRange(); rg.selectNodeContents(n);
    const r = rg.getBoundingClientRect();
    if (r.width <= 2 && r.height <= 2) continue;
    const rects = [...rg.getClientRects()].filter((q) => q.width > 0);
    // element box of the nearest block-level ancestor for line count
    const cs = getComputedStyle(el);
    items.push({ txt: txt.slice(0, 60), x: Math.round((r.x + scrollX) * 10) / 10, y: Math.round((r.y + scrollY) * 10) / 10, w: Math.round(r.width * 10) / 10, h: Math.round(r.height * 10) / 10, lines: rects.length, fam: cs.fontFamily.split(",")[0].replace(/["']/g, ""), size: parseFloat(cs.fontSize) });
  }
  return { docH: document.documentElement.scrollHeight, docW: document.documentElement.scrollWidth, items };
})()
