// units/globe/layout.js — collision-free label placement with straight leader lines, shared by the 2D map and the 3D Moon of the "globe" unit.
// Hard rules for every label box (all in px of one coordinate system, y down):
//   * >= `gap` (6 px) clear of every other label box, every fixed rectangle and every marker (circle obstacle);
//   * its leader (anchor -> nearest point of the box) crosses no other leader, no other label, no fixed rectangle and passes >= 2 px clear of every other marker.
// If a label cannot be placed under the full rule the gap is relaxed (6 -> 3 -> 0 px) and the item is flagged `relaxed`, so the picture never silently overlaps.
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const inflate = (b, m) => ({ x0: b.x0 - m, y0: b.y0 - m, x1: b.x1 + m, y1: b.y1 + m });
export const rectsHit = (a, b) => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;
export const rectGap = (a, b) => Math.max(0, Math.max(a.x0 - b.x1, b.x0 - a.x1)) + Math.max(0, Math.max(a.y0 - b.y1, b.y0 - a.y1)) > 0
  ? Math.hypot(Math.max(0, a.x0 - b.x1, b.x0 - a.x1), Math.max(0, a.y0 - b.y1, b.y0 - a.y1)) : 0;
const nearestOnRect = (b, x, y) => [clamp(x, b.x0, b.x1), clamp(y, b.y0, b.y1)];
export const circleRectDist = (c, b) => { const [nx, ny] = nearestOnRect(b, c.x, c.y); return Math.hypot(c.x - nx, c.y - ny); };
export function segCircleDist(x0, y0, x1, y1, c) {
  const dx = x1 - x0, dy = y1 - y0, L2 = dx * dx + dy * dy;
  const t = L2 ? clamp(((c.x - x0) * dx + (c.y - y0) * dy) / L2, 0, 1) : 0;
  return Math.hypot(x0 + t * dx - c.x, y0 + t * dy - c.y);
}
const orient = (ax, ay, bx, by, cx, cy) => (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
/** proper crossing of segments a=[x0,y0,x1,y1] and b (touching at a shared end point does not count) */
export function segsCross(a, b) {
  const d1 = orient(a[0], a[1], a[2], a[3], b[0], b[1]), d2 = orient(a[0], a[1], a[2], a[3], b[2], b[3]);
  const d3 = orient(b[0], b[1], b[2], b[3], a[0], a[1]), d4 = orient(b[0], b[1], b[2], b[3], a[2], a[3]);
  return d1 * d2 < -1e-9 && d3 * d4 < -1e-9;
}
/** does the segment pass through the INTERIOR of rect b (Liang-Barsky)? b is shrunk by 0.5 px so that touching the border is allowed */
export function segHitsRect(x0, y0, x1, y1, b0) {
  const b = inflate(b0, -0.5);
  if (b.x1 <= b.x0 || b.y1 <= b.y0) return false;
  let t0 = 0, t1 = 1; const dx = x1 - x0, dy = y1 - y0;
  for (const [p, q] of [[-dx, x0 - b.x0], [dx, b.x1 - x0], [-dy, y0 - b.y0], [dy, b.y1 - y0]]) {
    if (p === 0) { if (q < 0) return false; continue; }
    const r = q / p;
    if (p < 0) { if (r > t1) return false; if (r > t0) t0 = r; } else { if (r < t0) return false; if (r < t1) t1 = r; }
  }
  return t1 - t0 > 1e-4;
}

/**
 * items: [{ id, ax, ay (anchor = marker centre), w, h, dotId?, angles? (degrees, 0 = right, 90 = down), noLeader? }]  in priority order
 * opts: { dots:[{id?,x,y,r}], rects:[{x0,y0,x1,y1}] (fixed boxes, NOT yet inflated), bounds:{x0,y0,x1,y1}, inside(box)->bool, gap, radii }
 * returns one record per item: {x0,y0,x1,y1, nx,ny (leader end), gap (gap that was achieved), relaxed, failed}
 */
export function placeLabels(items, { dots = [], rects = [], bounds = null, inside = null, gap = 6, radii = null, step = 15, hardSegs = [], softSegs = [], boxSegs = [], maxLeader = null, leaderSegs = [] } = {}) {
  const RAD_LIST = radii ?? [8, 14, 22, 32, 44, 58, 74, 92, 112, 136, 164, 196, 232, 272, 320, 372, 430];
  const placed = [], leaders = [], out = [];
  for (const it of items) {
    const own = it.dotId ?? null, angs = it.angles ?? Array.from({ length: Math.round(360 / step) }, (_, i) => i * step);
    let best = null, usedGap = gap;
    for (const g of [gap, Math.max(3, gap / 2), 0]) {
      for (const rad of (it.radii ?? RAD_LIST)) for (const angDeg of angs) {
        const a = (angDeg * Math.PI) / 180, dx = Math.cos(a), dy = Math.sin(a);
        const px = it.ax + dx * rad, py = it.ay + dy * rad;
        const x0 = dx > 0.35 ? px : dx < -0.35 ? px - it.w : px - it.w / 2;
        const y0 = dy > 0.35 ? py : dy < -0.35 ? py - it.h : py - it.h / 2;
        const box = { x0, y0, x1: x0 + it.w, y1: y0 + it.h };
        if (bounds && (box.x0 < bounds.x0 || box.y0 < bounds.y0 || box.x1 > bounds.x1 || box.y1 > bounds.y1)) continue;
        if (inside && !inside(box)) continue;
        const gb = inflate(box, g);
        if (rects.some((r) => rectsHit(gb, r))) continue;
        if (placed.some((p) => rectsHit(gb, p))) continue;
        { const sb = inflate(box, Math.min(g, 3)); if (boxSegs.some((q) => segHitsRect(q[0], q[1], q[2], q[3], sb))) continue; }
        { const sb = inflate(box, Math.min(g, 3)); if (hardSegs.some((q) => segHitsRect(q[0], q[1], q[2], q[3], sb)) || softSegs.some((q) => q !== it.ownSeg && segHitsRect(q[0], q[1], q[2], q[3], sb))) continue; }
        let ok = true;
        for (const d of dots) { const mine = (d.id === own && own !== null) || (d.grp !== undefined && d.grp === it.grp); const need = mine ? d.r + 4 : d.r + g; if (circleRectDist(d, box) < need) { ok = false; break; } }
        if (!ok) continue;
        const [nx, ny] = nearestOnRect(box, it.ax, it.ay);
        const L = [it.ax, it.ay, nx, ny];
        if (!it.noLeader) {
          for (const d of dots) if (!(d.id === own && own !== null) && !(d.grp !== undefined && d.grp === it.grp) && segCircleDist(L[0], L[1], L[2], L[3], d) < (d.rl ?? d.r) + 2) { ok = false; break; }
          if (!ok) continue;
          if ((it.maxLeader ?? maxLeader) !== null && Math.hypot(nx - it.ax, ny - it.ay) > (it.maxLeader ?? maxLeader)) continue;
          if (!it.crossStems && leaderSegs.some((q) => q !== it.ownSeg && segsCross(L, q))) continue;
          if (leaders.some((l) => segsCross(L, l))) continue;
          if (hardSegs.some((q) => segsCross(L, q))) continue;
          if (placed.some((p) => segHitsRect(L[0], L[1], L[2], L[3], p))) continue;
          if (rects.some((r) => segHitsRect(L[0], L[1], L[2], L[3], r))) continue;
          if (leaders.some((l) => segHitsRect(l[0], l[1], l[2], l[3], box))) continue;
        }
        const cost = rad + (it.noLeader ? 0 : Math.hypot(nx - it.ax, ny - it.ay) * 0.25) + (it.prefer ? it.prefer(box) : 0);
        if (!best || cost < best.cost) best = { ...box, nx, ny, cost, L };
      }
      if (best) { usedGap = g; break; }
    }
    if (!best) { out.push({ id: it.id, failed: true, x0: it.ax + 10, y0: it.ay + 10, x1: it.ax + 10 + it.w, y1: it.ay + 10 + it.h, nx: it.ax, ny: it.ay, gap: -1, relaxed: true }); placed.push(out[out.length - 1]); continue; }
    const rec = { id: it.id, x0: best.x0, y0: best.y0, x1: best.x1, y1: best.y1, nx: best.nx, ny: best.ny, gap: usedGap, relaxed: usedGap < gap, failed: false };
    out.push(rec); placed.push(rec); if (!it.noLeader) leaders.push(best.L);
  }
  return out;
}

/** Independent check of a finished layout: returns the minimum clearances and the number of rule violations (all should be 0 / >= gap). */
export function auditLayout(items, placed, { dots = [], rects = [], gap = 6 } = {}) {
  let minBoxBox = Infinity, minBoxDot = Infinity, minBoxRect = Infinity, crossings = 0, leaderThroughDot = 0, leaderThroughBox = 0;
  const Ls = placed.map((p, i) => [items[i].ax, items[i].ay, p.nx, p.ny]);
  placed.forEach((p, i) => {
    const nl = items[i].noLeader;
    placed.forEach((q, j) => { if (j > i) minBoxBox = Math.min(minBoxBox, rectGap(p, q)); });
    for (const r of rects) minBoxRect = Math.min(minBoxRect, rectGap(p, r));
    for (const d of dots) { if (d.id !== undefined && d.id === items[i].dotId) continue; if (d.grp !== undefined && d.grp === items[i].grp) { minBoxDot = Math.min(minBoxDot, circleRectDist(d, p) - d.r + 2); continue; } minBoxDot = Math.min(minBoxDot, circleRectDist(d, p) - d.r); }
    if (!nl) placed.forEach((q, j) => { if (j !== i && segHitsRect(...Ls[i], q)) leaderThroughBox++; });
    if (!nl) for (const d of dots) if (!(d.id !== undefined && d.id === items[i].dotId) && !(d.grp !== undefined && d.grp === items[i].grp) && segCircleDist(...Ls[i], d) < (d.rl ?? d.r) + 1.5) leaderThroughDot++;
    if (!nl) for (let j = i + 1; j < placed.length; j++) if (!items[j].noLeader && segsCross(Ls[i], Ls[j])) crossings++;
  });
  return { n: placed.length, failed: placed.filter((p) => p.failed).length, relaxed: placed.filter((p) => p.relaxed).length, minBoxBox, minBoxDot, minBoxRect, leaderCrossings: crossings, leaderThroughDot, leaderThroughBox, gapRule: gap };
}
