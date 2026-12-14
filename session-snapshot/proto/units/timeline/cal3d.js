// units/timeline/cal3d.js — "Skyline landscape": the SAME hourly data and the SAME hero site (Connecting ridge) as 2d.html, as a 3D bar landscape.
//   x = day of 2027 (1 unit = 1 day) · z = UTC hour (back = 00 h, front = 24 h) · bar height = share of the body's disc above the terrain skyline (Sun) / in line of sight (Earth)
//   Sun = gold wall (front) · Earth = blue wall (behind) · grey ribbon in front = both available · an outage is a TRENCH (flat floor) in the wall; white glass = the longest outage.
import { THREE, makeRenderer, renderStill } from "/shared/three-kit.js";
import { prep, fmtD, fmtDT, days1, pctS, thin, median, fracWords, DAY, HOUR } from "./calc.js";
import { bodyAt } from "./disc.js";
import { makeRamp } from "./cal2d.js";
import { qa } from "./qa.js";

const W = 1400, H = 860;
const BAR = 30, HZ = 1.9, SLAB_D = 24 * HZ, XN = 365;
const zE0 = -62, zE1 = zE0 + SLAB_D;      // Earth slab (far)
const zS0 = zE1 + 30, zS1 = zS0 + SLAB_D; // Sun slab (near)
const zB0 = zS1 + 6, zB1 = zB0 + 7;       // BOTH ribbon (nearest the camera, so it is never hidden by a wall)

export async function build3d(o) {
  await Promise.all([400, 500, 600].flatMap((w) => [document.fonts.load(`${w} 14px "IBM Plex Sans"`), document.fonts.load(`${w} 14px "IBM Plex Mono"`)]));
  const P = await prep(o.site), { tl } = P, nm = tl.site.name;
  const cur = P.indexAt(Date.parse(o.cursor)), curMs = tl.t[cur], cd = Math.floor(cur / 24), ch = cur % 24, xCur = (curMs - tl.startMs) / DAY;
  const css = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  const sunRamp = makeRamp("--sun"), earRamp = makeRamp("--earth");
  const stage = document.getElementById("stage"); stage.setAttribute("data-clip", "");

  // ---------- numbers (all from the data; same definitions as the 2D picture) ----------
  const dk = P.sunDark.longest, br = P.sunBright.longest, eh = P.earHidden.longest, ev = P.earVisible.longest, bo = P.both.longest, ne = P.neither.longest, fr = P.sunFlatDark.longest;
  const rng = (a, b) => `${fmtD(a)} → ${fmtD(b)}`;
  const flatDarkD = (P.api.sunFlatLongestHiddenS / 86400).toFixed(1);
  const rep = P.sunDark.runs.filter((r) => r.hours >= 0.5 * dk.hours && !r.touchesStart && !r.touchesEnd);
  const repPeriod = median(rep.slice(1).map((r, k) => (r.startMs - rep[k].startMs) / DAY));
  const repMin = Math.min(...rep.map((r) => r.hours)), repMax = Math.max(...rep.map((r) => r.hours));
  const sunHrs = Math.round(P.api.sunFrac * P.totalHours), delta = (P.api.sunFrac - P.api.sunFlatFrac) * 100;
  const tags = P.sunDark.runs.filter((r) => r !== dk && r.hours >= 120 && !r.touchesStart && !r.touchesEnd);
  const fi0 = Math.round((fr.startMs - tl.startMs) / HOUR), fi1 = Math.round((fr.endMs - tl.startMs) / HOUR);
  let litIn = 0; for (let i = fi0; i < fi1; i++) if (P.sunV[i] > 0) litIn++;
  const flatLit = litIn / (fi1 - fi0);
  const sA = bodyAt(tl, "sun", cur), eA = bodyAt(tl, "earth", cur);
  const dx = (ms) => (ms - tl.startMs) / DAY;

  // ---------- scene ----------
  const scene = new THREE.Scene();
  const renderer = makeRenderer({ width: W, height: H, dsf: 2, shadows: true, background: css("--plate") });
  stage.prepend(renderer.domElement);
  const zeroCol = new THREE.Color(css("--hover")), terrCol = new THREE.Color(css("--terrain-fill"));
  function slab(arr, ramp, zBack, losArr) {
    const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ roughness: 0.8, metalness: 0 }), XN * 24);
    mesh.castShadow = mesh.receiveShadow = true;
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), pos = new THREE.Vector3(), sc = new THREE.Vector3(), col = new THREE.Color();
    for (let d = 0; d < XN; d++) for (let h = 0; h < 24; h++) {
      const i = d * 24 + h, v = arr[i];
      let hgt, c;
      if (v > 0) { hgt = Math.max(1.0, v * BAR); c = ramp(v); } // taller = more of the disc
      else if (losArr && losArr[i] === "terrain_obstructed") { hgt = 2.4; c = terrCol; } // brown tile = blocked by terrain
      else { hgt = 0.5; c = zeroCol; }                           // flat dark floor = nothing visible
      pos.set(d + 0.5, hgt / 2, zBack + (h + 0.5) * HZ); sc.set(0.92, hgt, HZ * 0.84);
      m.compose(pos, q, sc); mesh.setMatrixAt(i, m); mesh.setColorAt(i, col.set(c));
    }
    mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true;
    scene.add(mesh);
  }
  slab(P.sunV, sunRamp, zS0, null);
  slab(P.earV, earRamp, zE0, tl.earth.los);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(1200, 700), new THREE.ShadowMaterial({ opacity: 0.5 }));
  ground.rotation.x = -Math.PI / 2; ground.position.set(182, -0.02, 30); ground.receiveShadow = true; scene.add(ground);

  // ribbon: both available (neutral light grey, no new hue) + baseline so the gaps read as "not both"
  const ribMat = new THREE.MeshStandardMaterial({ color: css("--fg-press"), roughness: 0.6, emissive: css("--fg-press"), emissiveIntensity: 0.2 });
  for (const r of P.both.runs) {
    const x0 = dx(r.startMs), x1 = dx(r.endMs);
    const b = new THREE.Mesh(new THREE.BoxGeometry(Math.max(0.5, x1 - x0 - 0.15), 2.4, zB1 - zB0), ribMat);
    b.position.set((x0 + x1) / 2, 1.2, (zB0 + zB1) / 2); b.castShadow = b.receiveShadow = true; scene.add(b);
  }
  { const base = new THREE.Mesh(new THREE.BoxGeometry(XN, 0.3, zB1 - zB0), new THREE.MeshStandardMaterial({ color: css("--hover"), roughness: 1 })); base.position.set(XN / 2, 0.15, (zB0 + zB1) / 2); scene.add(base); }

  // lights (neutral, soft)
  scene.add(new THREE.HemisphereLight(0xe3e9f2, 0x161b22, 1.25));
  const key = new THREE.DirectionalLight(0xffffff, 2.3);
  key.position.set(-110, 280, 220); key.target.position.set(182, 0, 30); scene.add(key, key.target);
  key.castShadow = true; key.shadow.mapSize.set(4096, 4096);
  Object.assign(key.shadow.camera, { left: -280, right: 280, top: 170, bottom: -170, near: 20, far: 900 });
  key.shadow.bias = -0.0005; key.shadow.normalBias = 0.35; key.shadow.camera.updateProjectionMatrix();

  // furniture: month lines on the floor (both walls share them), month ticks at the front, hour ticks at the left end, slab frames, height rulers at the right end
  const lineMat = (c, a = 1) => new THREE.LineBasicMaterial({ color: c, transparent: a < 1, opacity: a });
  const addLines = (pts, mat) => { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3)); const l = new THREE.LineSegments(g, mat); scene.add(l); return l; };
  { const s = []; for (const m of P.months) s.push(m.d0, 0.05, zE0 - 2, m.d0, 0.05, zB1 + 4); s.push(XN, 0.05, zE0 - 2, XN, 0.05, zB1 + 4); addLines(s, lineMat(css("--line-strong"), 0.7)); }
  { const s = []; for (const zb of [zS0, zE0]) for (const h of [0, 6, 12, 18, 24]) s.push(0, 0.2, zb + h * HZ, -4, 0.2, zb + h * HZ); addLines(s, lineMat(css("--fg-press"), 0.95)); }
  { const s = []; for (const [zb, ze] of [[zS0, zS1], [zE0, zE1], [zB0, zB1]]) s.push(0, 0.2, zb, XN, 0.2, zb, XN, 0.2, zb, XN, 0.2, ze, XN, 0.2, ze, 0, 0.2, ze, 0, 0.2, ze, 0, 0.2, zb); addLines(s, lineMat(css("--control-line"), 0.95)); }
  { const s = []; for (const ze of [zS1, zE1]) { s.push(XN + 6, 0, ze, XN + 6, BAR, ze); for (const f of [0, 0.5, 1]) s.push(XN + 6, f * BAR, ze, XN + 9.5, f * BAR, ze); } addLines(s, lineMat(css("--fg-press"), 1)); }

  // glass blocks: the longest outages (the exact stair-step shape of the missing cells)
  function ghost(r, zBack, opacity) {
    const d0 = Math.floor(r.i0 / 24), h0 = r.i0 % 24, d1 = Math.floor(r.i1 / 24), h1 = r.i1 % 24, X = (d) => d, Z = (h) => zBack + h * HZ;
    let pts;
    if (d1 === d0) pts = [[X(d0), Z(h0)], [X(d0), Z(h1)], [X(d0 + 1), Z(h1)], [X(d0 + 1), Z(h0)]];
    else { pts = [[X(d0), Z(h0)], [X(d0), Z(24)], [X(d1), Z(24)]]; if (h1 > 0) pts.push([X(d1), Z(h1)], [X(d1 + 1), Z(h1)], [X(d1 + 1), Z(0)]); else pts.push([X(d1), Z(0)]); pts.push([X(d0 + 1), Z(0)], [X(d0 + 1), Z(h0)]); }
    const shape = new THREE.Shape(pts.map((p) => new THREE.Vector2(p[0], -p[1])));
    const geo = new THREE.ExtrudeGeometry(shape, { depth: BAR + 2, bevelEnabled: false }); geo.rotateX(-Math.PI / 2);
    const g = new THREE.Group();
    g.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide })));
    g.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo, 25), new THREE.LineBasicMaterial({ color: 0xffffff })));
    g.renderOrder = 5; scene.add(g);
  }
  ghost(dk, zS0, 0.2);
  ghost(eh, zE0, 0.16);
  // longest "both" run: white outline on the ribbon
  { const x0 = dx(bo.startMs), x1 = dx(bo.endMs), g = new THREE.BoxGeometry(x1 - x0, 3.6, zB1 - zB0 + 1.4); const e = new THREE.LineSegments(new THREE.EdgesGeometry(g), new THREE.LineBasicMaterial({ color: 0xffffff })); e.position.set((x0 + x1) / 2, 1.8, (zB0 + zB1) / 2); e.renderOrder = 7; scene.add(e); }
  // flat-Moon box and the cursor frame are drawn in the SVG overlay (WebGL lines are 1 px wide, too faint at 50 % zoom)

  // ---------- camera: fixed angle, scale and centre fitted so the whole landscape sits in a known rectangle ----------
  const camera = new THREE.PerspectiveCamera(28, W / H, 5, 4000);
  const az = ((o.az ?? -8) * Math.PI) / 180, el = ((o.el ?? 36) * Math.PI) / 180;
  let R = 700; const tgt = new THREE.Vector3(XN / 2, 6, 28);
  const setCam = () => { camera.position.set(tgt.x + R * Math.sin(az) * Math.cos(el), tgt.y + R * Math.sin(el), tgt.z + R * Math.cos(az) * Math.cos(el)); camera.lookAt(tgt); camera.updateMatrixWorld(); camera.updateProjectionMatrix(); };
  const pr = (x, y, z) => { const v = new THREE.Vector3(x, y, z).project(camera); return { x: (v.x * 0.5 + 0.5) * W, y: (-v.y * 0.5 + 0.5) * H }; };
  const corners = []; for (const x of [0, XN + 10]) for (const y of [0, BAR + 7]) for (const z of [zE0 - 5, zB1 + 5]) corners.push([x, y, z]);
  const want = o.want ?? { x0: 118, x1: 1288, y0: 268, y1: 606 };
  for (let k = 0; k < 12; k++) {
    setCam();
    const ps = corners.map((c) => pr(...c)), bb = { x0: Math.min(...ps.map((p) => p.x)), x1: Math.max(...ps.map((p) => p.x)), y0: Math.min(...ps.map((p) => p.y)), y1: Math.max(...ps.map((p) => p.y)) };
    const s = Math.min((want.x1 - want.x0) / (bb.x1 - bb.x0), (want.y1 - want.y0) / (bb.y1 - bb.y0));
    const ppu = (H / 2) / (R * Math.tan((28 * Math.PI) / 360)), ex = (want.x0 + want.x1) / 2 - (bb.x0 + bb.x1) / 2, ey = (want.y0 + want.y1) / 2 - (bb.y0 + bb.y1) / 2;
    const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0), up = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 1);
    tgt.addScaledVector(right, -ex / ppu).addScaledVector(up, ey / ppu); R /= s;
  }
  setCam();

  // ---------- overlay: static blocks ----------
  const ov = document.createElement("div"); ov.id = "overlay"; stage.appendChild(ov);
  ov.innerHTML = `<svg class="leaders" width="${W}" height="${H}"></svg>
    <span class="planned-chip">Planned design</span>
    <div class="t3head" data-pin="1" data-pin-at="tl">
      <div class="kicker">Sun &amp; Earth calendar · 3D view · same data, same numbers as the 2D calendar</div>
      <h1>Each hour is a bar: an outage is a trench</h1>
      <p class="headline3">At <span class="nw">${nm}</span> the Sun's wall has a notch every lunar day: <b>${rep.length} dark spells of ${days1(repMin)}–${days1(repMax)} days</b> (one every ${repPeriod.toFixed(1)} d), the longest <b class="nw">${rng(dk.startMs, dk.endMs)}</b>. Earth stands as <b class="earth-text">${P.earVisible.runs.length} separate blocks</b>, never longer than <b class="earth-text">${days1(ev.hours)} days</b>.<span class="ev ev-calculation">CALC</span></p>
    </div>
    <div class="tiles3" data-pin="2" data-pin-at="tl">
      <div class="tile3"><span class="k">Sun above skyline</span><b class="v sun-text">${pctS(P.api.sunFrac)}</b><span class="s">flat Moon: ${pctS(P.api.sunFlatFrac)}</span></div>
      <div class="tile3"><span class="k">Longest dark spell</span><b class="v">${days1(dk.hours)}<small>days</small></b><span class="s">${rng(dk.startMs, dk.endMs)}</span></div>
      <div class="tile3"><span class="k">Earth in line of sight</span><b class="v earth-text">${pctS(P.api.earFrac)}</b><span class="s">${P.earVisible.runs.length} passes · gap ${days1(eh.hours)} d</span></div>
      <div class="tile3"><span class="k">Sun + Earth together</span><b class="v">${pctS(P.bothFrac)}</b><span class="s">from the two series</span></div>
    </div>
    <div class="legend3">
      <span><i class="sw" style="background:var(--sun)"></i>Sun: taller bar = more disc above skyline</span>
      <span><i class="sw glass"></i>White glass = the longest outage (a trench)</span>
      <span><i class="sw" style="background:var(--earth)"></i>Earth: taller bar = more disc in line of sight</span>
      <span><i class="sw frame"></i>White outline frame = cursor (${fmtDT(curMs)})</span>
      <span><i class="sw" style="background:var(--fg-press)"></i>Grey ribbon = Sun and Earth both available</span>
      <span><i class="sw box"></i>Grey outline box = flat Moon, no terrain</span>
      <span class="wide"><i class="sw floor"></i>Flat floor = nothing visible (Earth: ${thin(P.los.below_geometric_horizon)} h below the horizon, ${thin(P.los.terrain_obstructed)} h blocked by terrain)</span>
    </div>
    <div class="howto3 howto" data-pin="10" data-pin-at="tl"><span><b>How to read this.</b> One bar = one hour of one day; its height = the visible share of the disc. A gap in the wall is a trench = an outage; its length along the front is the number of days. Depth = UTC hour; near the pole it hardly changes within a day, so each day stands as a slab. The white frame is the cursor, shared by both walls.</span></div>
    <div class="orbit" data-pin="12" data-pin-at="tl"><div class="row"><svg viewBox="0 0 30 30" width="30" height="30" aria-hidden="true"><ellipse cx="15" cy="16" rx="12" ry="5.5" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M23.5 8.5 27 12.5 22 13.6" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><circle cx="15" cy="16" r="3" fill="currentColor"/></svg>
      <span><b>Drag</b> to orbit<br><b>scroll</b> to zoom</span></div>
      <span><b>click</b> a bar to move the cursor <em class="planned-inline">Planned</em></span></div>
    <div class="foot3"><b>Earth visibility is geometric line of sight only, not a radio link</b> · hours are UTC · skyline = terrain horizon from the 240 m LOLA model (smaller features are not resolved)<br>${nm}: ${Math.abs(tl.site.latitude_deg).toFixed(3)}°S ${tl.site.longitude_deg.toFixed(3)}°E is a DEM tile centre, not a landing point · "together" and "neither" are arithmetic on the two series · the scene is a data landscape, not a picture of the Moon</div>`;

  const rectOf = (el) => { const r = el.getBoundingClientRect(), s = stage.getBoundingClientRect(); return { x0: r.left - s.left, y0: r.top - s.top, x1: r.right - s.left, y1: r.bottom - s.top }; };
  const boxes = [], keep = [];
  for (const sel of [".t3head", ".tiles3", ".legend3", ".howto3", ".orbit", ".foot3", ".planned-chip"]) boxes.push(rectOf(ov.querySelector(sel)));

  // ---------- overlay: labels ----------
  const lines = [], under = [], frameSvg = [];
  const anchors = {};
  const mk = (html, cls = "", pin = null) => { const d = document.createElement("div"); d.className = "lab " + cls; d.innerHTML = html; if (pin) { d.dataset.pin = pin; d.dataset.pinAt = "tl"; } ov.appendChild(d); return d; };
  const fixAt = (el, x, y, anchor = "c") => { const w = el.offsetWidth, h = el.offsetHeight; let x0 = x - w / 2; if (anchor === "l") x0 = x; if (anchor === "r") x0 = x - w; const y0 = y - h / 2; el.style.left = x0.toFixed(1) + "px"; el.style.top = y0.toFixed(1) + "px"; boxes.push({ x0, y0, x1: x0 + w, y1: y0 + h }); return el; };
  const inflate = (b, g) => ({ x0: b.x0 - g, y0: b.y0 - g, x1: b.x1 + g, y1: b.y1 + g });
  const hits = (a, b) => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;
  const near = (b, x, y) => ({ x: Math.max(b.x0, Math.min(b.x1, x)), y: Math.max(b.y0, Math.min(b.y1, y)) });
  const proj = (arr) => { const ps = arr.map((c) => pr(...c)); return { x0: Math.min(...ps.map((p) => p.x)), x1: Math.max(...ps.map((p) => p.x)), y0: Math.min(...ps.map((p) => p.y)), y1: Math.max(...ps.map((p) => p.y)) }; };
  const boxPts = (x0, x1, y0, y1, z0, z1) => { const a = []; for (const x of [x0, x1]) for (const y of [y0, y1]) for (const z of [z0, z1]) a.push([x, y, z]); return a; };
  const unplaced = [];
  // does the segment (x0,y0)-(x1,y1) cross rectangle q?  (Liang-Barsky)
  const segHitsRect = (x0, y0, x1, y1, q) => { let t0 = 0, t1 = 1; const dx = x1 - x0, dy = y1 - y0; for (const [pp, qq] of [[-dx, x0 - q.x0], [dx, q.x1 - x0], [-dy, y0 - q.y0], [dy, q.y1 - y0]]) { if (pp === 0) { if (qq < 0) return false; } else { const r = qq / pp; if (pp < 0) { if (r > t1) return false; if (r > t0) t0 = r; } else { if (r < t0) return false; if (r < t1) t1 = r; } } } return true; };
  function place(el, ax, ay, pdx, pdy, { leader = true, maxR = 420, color = "#f4f7fa", marker = "dot" } = {}) {
    const w = el.offsetWidth, h = el.offsetHeight;
    const test = (cx, cy, strict) => {
      const b = { x0: cx - w / 2, y0: cy - h / 2, x1: cx + w / 2, y1: cy + h / 2 };
      if (b.x0 < 8 || b.x1 > W - 8 || b.y0 < 8 || b.y1 > H - 8) return null;
      if (boxes.some((q) => hits(inflate(b, 4), q)) || keep.some((q) => hits(b, q))) return null;
      if (strict && leader) { const p = near(b, ax, ay); if (Math.hypot(p.x - ax, p.y - ay) > 6 && boxes.some((q) => !(ax > q.x0 && ax < q.x1 && ay > q.y0 && ay < q.y1) && segHitsRect(ax, ay, p.x, p.y, inflate(q, -1)))) return null; }
      return b;
    };
    let b = null;
    for (const strict of [true, false]) {
      b = test(ax + pdx, ay + pdy, strict);
      for (let r = 8; !b && r <= maxR; r += 8) for (let k = 0; k < 40 && !b; k++) { const a = (k / 40) * 2 * Math.PI; b = test(ax + pdx + r * Math.cos(a), ay + pdy + r * 0.75 * Math.sin(a), strict); }
      if (b) break;
    }
    if (!b) { unplaced.push(el.textContent.slice(0, 30)); b = { x0: ax + pdx - w / 2, y0: ay + pdy - h / 2, x1: ax + pdx + w / 2, y1: ay + pdy + h / 2 }; }
    el.style.left = b.x0.toFixed(1) + "px"; el.style.top = b.y0.toFixed(1) + "px"; boxes.push(b);
    if (leader) { const p = near(b, ax, ay); if (Math.hypot(p.x - ax, p.y - ay) > 6) lines.push(`<line x1="${ax.toFixed(1)}" y1="${ay.toFixed(1)}" x2="${p.x.toFixed(1)}" y2="${p.y.toFixed(1)}" style="stroke:#020305;stroke-width:4"/><line x1="${ax.toFixed(1)}" y1="${ay.toFixed(1)}" x2="${p.x.toFixed(1)}" y2="${p.y.toFixed(1)}" style="stroke:${color};stroke-width:1.6"/>`); lines.push(marker === "diamond" ? `<path d="M${(ax - 6.5).toFixed(1)},${ay.toFixed(1)}L${ax.toFixed(1)},${(ay - 6.5).toFixed(1)}L${(ax + 6.5).toFixed(1)},${ay.toFixed(1)}L${ax.toFixed(1)},${(ay + 6.5).toFixed(1)}Z" style="fill:${color};stroke:#020305;stroke-width:1.8;stroke-linejoin:round"/>` : `<circle cx="${ax.toFixed(1)}" cy="${ay.toFixed(1)}" r="3.6" style="fill:${color};stroke:#020305;stroke-width:1.5"/>`); }
    return b;
  }


  // dimension line along an edge, in screen space, with end ticks (white = outage, blue = Earth, gold = Sun) and a dark halo so it reads on any bar colour
  function dimLine(x0, x1, y, z, color, arrow = false) {
    const a = pr(x0, y, z), b = pr(x1, y, z), L = Math.hypot(b.x - a.x, b.y - a.y), ux = (b.x - a.x) / L, uy = (b.y - a.y) / L;
    const tick = (p) => `M${(p.x - 7 * uy).toFixed(1)},${(p.y + 7 * ux).toFixed(1)}L${(p.x + 7 * uy).toFixed(1)},${(p.y - 7 * ux).toFixed(1)}`;
    let d = `M${a.x.toFixed(1)},${a.y.toFixed(1)}L${b.x.toFixed(1)},${b.y.toFixed(1)}${tick(a)}`;
    d += arrow ? `M${(b.x - 11 * ux + 6 * uy).toFixed(1)},${(b.y - 11 * uy - 6 * ux).toFixed(1)}L${b.x.toFixed(1)},${b.y.toFixed(1)}L${(b.x - 11 * ux - 6 * uy).toFixed(1)},${(b.y - 11 * uy + 6 * ux).toFixed(1)}` : tick(b);
    lines.push(`<path d="${d}" style="fill:none;stroke:#020305;stroke-width:5;stroke-linecap:round;stroke-linejoin:round"/><path d="${d}" style="fill:none;stroke:${color};stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round"/>`);
    return { a, b, mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } };
  }

  // convex hull of projected points (the silhouette of a box) and small SVG helpers
  const hull = (pts) => { const p = [...pts].sort((u, v) => u.x - v.x || u.y - v.y), cr = (o, a, b) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x); const lo = [], up = []; for (const q of p) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); } for (const q of [...p].reverse()) { while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); } lo.pop(); up.pop(); return lo.concat(up); };
  const pstr = (ps) => ps.map((q) => `${q.x.toFixed(1)},${q.y.toFixed(1)}`).join(" ");
  const boxHull = (x0, x1, y0, y1, z0, z1) => hull(boxPts(x0, x1, y0, y1, z0, z1).map((c) => pr(...c)));
  const outlined = (ps, color, w, fill = "none") => `<polygon points="${pstr(ps)}" style="fill:none;stroke:#020305;stroke-width:${w + 3};stroke-linejoin:round"/><polygon points="${pstr(ps)}" style="fill:${fill};stroke:${color};stroke-width:${w};stroke-linejoin:round"/>`;
  const seg = (a, b, color, w) => `<line x1="${a.x.toFixed(1)}" y1="${a.y.toFixed(1)}" x2="${b.x.toFixed(1)}" y2="${b.y.toFixed(1)}" style="stroke:#020305;stroke-width:${w + 3};stroke-linecap:round"/><line x1="${a.x.toFixed(1)}" y1="${a.y.toFixed(1)}" x2="${b.x.toFixed(1)}" y2="${b.y.toFixed(1)}" style="stroke:${color};stroke-width:${w};stroke-linecap:round"/>`;
  const pad2 = (n) => String(n).padStart(2, "0");
  const GREY = css("--fg-press"), WH = "#f4f7fa";

  // 1) axis furniture (fixed): months at the front, hours at the left, height rulers at the right
  const monthBoxes = []; for (const m of P.months) { const start = o.monthAlign === "start", p = pr(start ? m.d0 + 1 : (m.d0 + m.d1) / 2, 0, zB1 + 10); fixAt(mk(m.label, "tick"), p.x, p.y, start ? "l" : "c"); monthBoxes.push(boxes[boxes.length - 1]); }
  const z11 = (zb) => zb + (ch + 0.5) * HZ;
  for (const zb of [zS0, zE0]) {
    const yc = pr(-9, 0, z11(zb)).y;
    for (const h of (o.hourTicks ?? [0, 24])) { const p = pr(-9, 0, zb + h * HZ); if (Math.abs(p.y - yc) < 17) continue; fixAt(mk(pad2(h), "tick"), p.x, p.y, "r"); }
    // the cursor hour: a longer white tick with its own pill, so the hour of the cursor can be read on the axis
    const t0 = pr(-14, 0.2, z11(zb)), t1 = pr(0, 0.2, z11(zb));
    frameSvg.push(seg(t0, t1, WH, 2.2));
    const pill = fixAt(mk(pad2(ch), "tick cur"), t0.x - 4, t0.y, "r");
    fixAt(mk("UTC hour", "tick dim2"), parseFloat(pill.style.left) - 8, t0.y, "r");
  }
  for (const ze of [zS1, zE1]) for (const f of [0, 0.5, 1]) { if (f === 0 && ze === zE1) continue; /* the Earth "0 %" would sit on the Sun wall corner; its tick stays */ const p = pr(XN + 13, f * BAR, ze); fixAt(mk(f === 1 ? "100 %" : f === 0 ? "0 %" : "50 %", "tick"), p.x, p.y, "l"); }

  // ---- cursor frame (white OUTLINE with a faint vertical hatch, no grey fill, so it differs from the grey-glass trench) + the two 11:00 cells ----
  const FW = 0.8, FH = BAR + 9, fz0 = zE0 - 5, fz1 = zB1 + 5;
  const frameHull = boxHull(xCur - FW, xCur + FW, 0, FH, fz0, fz1);
  frameSvg.push(`<polygon points="${pstr(frameHull)}" style="fill:url(#curHatch);stroke:#020305;stroke-width:5.4;stroke-linejoin:round"/><polygon points="${pstr(frameHull)}" style="fill:none;stroke:${WH};stroke-width:2.2;stroke-linejoin:round"/>`);
  const cellBoxes = [];
  for (const [arr, zb] of [[P.sunV, zS0], [P.earV, zE0]]) {
    const v = arr[cur], hgt = (v > 0 ? Math.max(1.0, v * BAR) : 0.5) + 1.5;
    const hh = boxHull(cd - 0.5, cd + 1.5, 0, hgt, zb + ch * HZ - 0.55 * HZ, zb + (ch + 1) * HZ + 0.55 * HZ);
    frameSvg.push(outlined(hh, WH, 2.2)); cellBoxes.push(hh);
  }
  // keep-outs: the two glass blocks, the cursor frame and the cursor cells must never be covered by a callout
  keep.push(proj(boxPts(dx(dk.startMs), dx(dk.endMs), 0, BAR + 2, zS0, zS1)), proj(boxPts(dx(eh.startMs), dx(eh.endMs), 0, BAR + 2, zE0, zE1)));
  for (const hh of cellBoxes) keep.push({ x0: Math.min(...hh.map((q) => q.x)) - 3, x1: Math.max(...hh.map((q) => q.x)) + 3, y0: Math.min(...hh.map((q) => q.y)) - 3, y1: Math.max(...hh.map((q) => q.y)) + 3 });

  // ---- flat-Moon box: solid 2.5 px grey outline, faint grey fill, hatched strip on the floor along the front edge (the span a flat Moon would leave dark) ----
  const fx0 = dx(fr.startMs), fx1 = dx(fr.endMs), FBH = BAR + 7;
  {
    const boxH = boxHull(fx0, fx1, 0, FBH, zS0 - 1.2, zS1 + 1.2);
    const front = [[fx0, 0], [fx1, 0], [fx1, FBH], [fx0, FBH]].map(([x, y]) => pr(x, y, zS1 + 1.2));
    const strip = [[fx0, zS1 + 0.8], [fx1, zS1 + 0.8], [fx1, zS1 + 5.2], [fx0, zS1 + 5.2]].map(([x, z]) => pr(x, 0.1, z));
    under.push(`<polygon points="${pstr(boxH)}" style="fill:color-mix(in srgb, ${GREY} 7%, transparent);stroke:none"/>`,
      `<polygon points="${pstr(strip)}" style="fill:url(#flatHatch3);stroke:${GREY};stroke-width:1.2"/>`,
      `<polygon points="${pstr(front)}" style="fill:none;stroke:#020305;stroke-width:4.6;stroke-linejoin:round"/><polygon points="${pstr(front)}" style="fill:none;stroke:${GREY};stroke-width:1.6;stroke-linejoin:round"/>`,
      outlined(boxH, GREY, 2.5));
  }

  // trench tags: the other long dark spells (same numbers as the 2D strip). Each has its own dot on its own gap, a short leader, and the pill above it; alternate depths keep neighbours apart.
  const tagRows = [0.38, 0.84];
  tags.forEach((r, k) => {
    const xm = (dx(r.startMs) + dx(r.endMs)) / 2, a = pr(xm, 0.6, zS0 + SLAB_D * tagRows[k % 2]), el = mk(`${days1(r.hours)} d`, "tag"), h = el.offsetHeight;
    fixAt(el, a.x, a.y - 17 - h / 2);
    lines.push(seg(a, { x: a.x, y: a.y - 17 }, WH, 1.6), `<circle cx="${a.x.toFixed(1)}" cy="${a.y.toFixed(1)}" r="3.6" style="fill:${WH};stroke:#020305;stroke-width:1.5"/>`);
  });

  // 3) callouts (priority order; each finds the nearest free spot and gets a leader)
  keep.push(proj(boxPts(-2, XN + 14, 0, BAR + 7, zE0 - 4, zB1 + 14)));                 // the landscape itself: callouts live around it, never on it
  keep.push(proj(boxPts(xCur - 0.7, xCur + 0.7, 0, FH, fz0, fz1)));                    // the cursor frame
  const sunV = sA.vis > 0 ? `${pctS(sA.vis, 0)} in view` : `hidden, ${Math.abs(sA.gap).toFixed(1)}° below the skyline`, earV = eA.vis > 0 ? `${pctS(eA.vis, 0)} in view` : `hidden, ${Math.abs(eA.gap).toFixed(1)}° below the skyline`;
  const sc = css("--sun"), ec = css("--earth");
  const pinsExtra = {};

  // slab titles: at the left end of each slab (beside the hour ticks), so the right column stays free for the bright-spell card
  const titleAt = (zb, html) => { const p = pr(-6, 0, zb + 12 * HZ), el = mk(html, "slabtitle"), w = el.offsetWidth; return place(el, p.x, p.y, 14 + w / 2 - p.x, -58, { leader: false, maxR: 60 }); };
  titleAt(zS0, `<b class="sun-text">SUN</b><span>share of the Sun's disc above the terrain skyline</span>`);
  titleAt(zE0, `<b class="earth-text">EARTH</b><span>share of the Earth's disc in line of sight</span>`);

  // ---- top row of cards (chained left to right at one baseline, so no two cards can overlap): gap | dark spell | cursor | longest in view ----
  let rowX = 40; const ROW_TOP = 144;
  const topRow = (el, ax, ay, opt = {}) => { const w = el.offsetWidth, h = el.offsetHeight; const b = place(el, ax, ay, rowX + w / 2 - ax, ROW_TOP + h / 2 - ay, opt); rowX = b.x1 + 8; return b; };
  const card_gap = () => {
  // 6 - Earth: longest gap (white glass)
  { const x0 = dx(eh.startMs), x1 = dx(eh.endMs), xm = (x0 + x1) / 2, p = pr(xm, BAR + 2, zE0 + SLAB_D * 0.5);
    topRow(mk(`<div class="hd"><span class="k">Longest gap</span><b>${days1(eh.hours)} d</b></div><span class="s">${fmtDT(eh.startMs)} → ${fmtDT(eh.endMs)} UTC</span>`, "call", "6"), p.x, p.y);
    dimLine(x0, x1, BAR + 2, zE1 + 1.5, WH); }
  };
  const card_dark = () => {
  // 4 - longest dark spell: anchor on the LEFT part of the white glass block (never on the cursor), dimension line along the front-top edge = the number of days
  { const x0 = dx(dk.startMs), x1 = dx(dk.endMs), p = pr(x0 + 0.16 * (x1 - x0), BAR + 2, zS0 + SLAB_D * 0.3);
    anchors.dark = p;
    topRow(mk(`<div class="hd"><span class="k">Longest dark spell</span><b>${days1(dk.hours)} days</b></div><span class="s">${fmtDT(dk.startMs)} → ${fmtDT(dk.endMs)} UTC</span>`, "call big", "4"), p.x, p.y);
    dimLine(x0, x1, BAR + 2, zS1 + 1.5, WH); }
  };
  const card_cursor = () => {
  // 9 - cursor card: its own anchor dot on the TOP edge of the cursor frame, far from the dark-spell anchor
  { const p = pr(xCur, FH, fz0 + 0.06 * (fz1 - fz0));
    anchors.cursor = p;
    topRow(mk(`<div class="hd"><span class="k">Cursor</span><b class="m">${fmtDT(curMs)} UTC</b></div><span class="s"><i class="sun-text">Sun</i> ${sunV}</span><span class="s"><i class="earth-text">Earth</i> ${earV}</span>`, "call cur", "9"), p.x, p.y);
    const pf = pr(xCur, FH, fz1 - 0.02 * (fz1 - fz0));
    pinsExtra["8"] = { x: +((pf.x + 14) / W).toFixed(4), y: +((pf.y - 14) / H).toFixed(4) }; }
  };
  const card_view = () => {
  // longest in view (blue bracket)
  { const x0 = dx(ev.startMs), x1 = dx(ev.endMs), xm = (x0 + x1) / 2, p = pr(xm, BAR + 2, zE1 + 1.5);
    topRow(mk(`<div class="hd"><span class="k earth-text">Longest in view</span><b class="earth-text">${days1(ev.hours)} d</b></div><span class="s">${rng(ev.startMs, ev.endMs)}</span>`, "call", null), p.x, p.y, { color: ec });
    dimLine(x0, x1, BAR + 2, zE1 + 1.5, ec); }
  };
  for (const k of (o.rowOrder ?? ["gap", "dark", "cursor", "view"])) ({ gap: card_gap, dark: card_dark, cursor: card_cursor, view: card_view })[k]();
  // 3 - longest bright spell: open arrow along the Sun wall; the card sits in the right column under the SUN title
  { const x0 = dx(br.startMs), d = dimLine(x0, XN, BAR + 9, zS1 + 1.5, sc, true);
    const el = mk(`<div class="hd"><span class="k sun-text">Longest bright spell</span></div><b class="sun-text">${days1(br.hours)} days ▸</b><span class="s">from ${fmtDT(br.startMs)} · still lit at year end (open arrow)</span>`, "call narrow", "3");
    const w = el.offsetWidth, h = el.offsetHeight, cx = o.brightCx ?? (W - 12 - w / 2), cy = d.b.y - 44 - h / 2;
    place(el, d.b.x, d.b.y, cx - d.b.x, cy - d.b.y, { color: sc, maxR: 220 }); }
  // 5 - flat Moon: the leader ends on the FRONT-LEFT CORNER of the grey box (7 Mar) with a diamond marker that no trench tag shares
  { const p = pr(fx0, 0.1, zS1 + 3);
    anchors.flat = p;
    place(mk(`<div class="hd"><span class="k">Flat Moon, no terrain</span><b class="inl">dark ${flatDarkD} d</b></div><span class="s">${rng(fr.startMs, fr.endMs)} · with terrain, <b class="inl">${pctS(flatLit, 0)}</b> of those hours are lit</span>`, "call flat", "5"), p.x, p.y, -250, 100, { marker: "diamond", color: GREY }); }
  // 7 - both available (ribbon): anchor on the longest run at an x where a straight drop clears every month label; if none exists (orbited view) anchor at the run's right end and put the card to the lower right, so the leader slips between two month labels
  { let xb = (dx(bo.startMs) + dx(bo.endMs)) / 2, p = pr(xb, 2.4, zB1), clear = false;
    for (let f = 0.5; f <= 0.99; f += 0.02) { const xx = dx(bo.startMs) + f * (dx(bo.endMs) - dx(bo.startMs)), pp = pr(xx, 2.4, zB1); if (!monthBoxes.some((q) => pp.x > q.x0 - 5 && pp.x < q.x1 + 5)) { xb = xx; p = pp; clear = true; break; } }
    if (!clear) { xb = dx(bo.endMs) - 0.2; p = pr(xb, 2.4, zB1); }
    const el = mk(`<b>BOTH AVAILABLE</b> ${pctS(P.bothFrac)} of hours · longest ${days1(bo.hours)} d (${rng(bo.startMs, bo.endMs)})<br><span class="s">from the two series · neither ${pctS(P.neitherFrac)}, up to ${days1(ne.hours)} d (${rng(ne.startMs, ne.endMs)})</span>`, "ribtitle", "7");
    place(el, p.x, p.y, clear ? 120 : 30 + el.offsetWidth / 2, clear ? 62 : 34 + el.offsetHeight / 2); }
  const DEFS = `<defs><pattern id="curHatch" width="4" height="4" patternUnits="userSpaceOnUse"><line x1="2" y1="0" x2="2" y2="4" style="stroke:#f4f7fa;stroke-opacity:.5;stroke-width:1"/></pattern>
    <pattern id="flatHatch3" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" style="fill:#020305;fill-opacity:.55"/><line x1="0" y1="0" x2="0" y2="6" style="stroke:${GREY};stroke-width:1.8"/></pattern></defs>`;
  ov.querySelector(".leaders").innerHTML = DEFS + under.join("") + frameSvg.join("") + lines.join("");
  console.log("ANCHORS " + JSON.stringify(Object.fromEntries(Object.entries(anchors).map(([k, v]) => [k, [Math.round(v.x), Math.round(v.y)]]))) + " darkVsCursorPx=" + Math.round(Math.hypot(anchors.dark.x - anchors.cursor.x, anchors.dark.y - anchors.cursor.y)));
  // ---------- numbers, pins, QA ----------
  console.log("NUM " + JSON.stringify({ site: nm, cursor: fmtDT(curMs), cam: { az: o.az ?? -8, el: o.el ?? 36, R: Math.round(R) }, sun: pctS(P.api.sunFrac), flat: pctS(P.api.sunFlatFrac), earth: pctS(P.api.earFrac), both: pctS(P.bothFrac), neither: pctS(P.neitherFrac),
    dark: [days1(dk.hours), fmtDT(dk.startMs), fmtDT(dk.endMs)], tags: tags.map((r) => [days1(r.hours), fmtD(r.startMs)]), rep: rep.map((r) => days1(r.hours)), repPeriod: repPeriod.toFixed(1), bright: [days1(br.hours), fmtDT(br.startMs), br.touchesEnd],
    gap: [days1(eh.hours), fmtDT(eh.startMs), fmtDT(eh.endMs)], inview: [days1(ev.hours), fmtD(ev.startMs), fmtD(ev.endMs)], both_longest: [days1(bo.hours), fmtD(bo.startMs), fmtD(bo.endMs)], neither_longest: [days1(ne.hours), fmtD(ne.startMs), fmtD(ne.endMs)],
    flat_dark: [flatDarkD, fmtDT(fr.startMs), fmtDT(fr.endMs)], flatLit: pctS(flatLit), passes: P.earVisible.runs.length, los: P.los, sunHrs, delta: delta.toFixed(1), unplaced }));
  console.log("UNPLACED " + JSON.stringify(unplaced));
  const pins = {}; for (const e of ov.querySelectorAll("[data-pin]")) { const r = rectOf(e); pins[e.dataset.pin] = { x: +((r.x0 + 6) / W).toFixed(4), y: +((r.y0 + 6) / H).toFixed(4) }; }
  Object.assign(pins, pinsExtra); console.log("PINS " + JSON.stringify(pins));
  qa(stage, { pad: 1.2, label: "3d" });
  renderStill(renderer, scene, camera);
}
