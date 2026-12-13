// units/timeline/cal3d.js — "Skyline landscape": the SAME hourly data and the SAME hero site (Connecting ridge) as 2d.html, as a 3D bar landscape.
//   x = day of 2027 (1 unit = 1 day) · z = UTC hour (back = 00 h, front = 24 h) · bar height = share of the body's disc above the terrain skyline (Sun) / in line of sight (Earth)
//   Sun = gold wall (front) · Earth = blue wall (behind) · grey ribbon in front = both available · an outage is a TRENCH (flat floor) in the wall; white glass = the longest outage.
import { THREE, makeRenderer, renderStill } from "/shared/three-kit.js";
import { prep, fmtD, fmtDT, days1, pctS, thin, median, fracWords, DAY, HOUR } from "./calc.js";
import { bodyAt } from "./disc.js";
import { makeRamp } from "./cal2d.js";
import { qa } from "./qa.js";

const W = 1400, H = 860;
const BAR = 30, HZ = 2.6, SLAB_D = 24 * HZ, XN = 365;
const zE0 = -62, zE1 = zE0 + SLAB_D;      // Earth slab (far)
const zS0 = zE1 + 40, zS1 = zS0 + SLAB_D; // Sun slab (near)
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
  // flat-Moon comparison: dashed box over the Sun slab for the longest dark period WITHOUT terrain
  { const x0 = dx(fr.startMs), x1 = dx(fr.endMs), g = new THREE.BoxGeometry(x1 - x0, BAR + 7, SLAB_D + 2.4), e = new THREE.LineSegments(new THREE.EdgesGeometry(g), new THREE.LineDashedMaterial({ color: css("--fg-press"), dashSize: 3.2, gapSize: 2.6 }));
    e.computeLineDistances(); e.position.set((x0 + x1) / 2, (BAR + 7) / 2, (zS0 + zS1) / 2); e.renderOrder = 4; scene.add(e); }

  // cursor: a glass panel through both walls and the ribbon + highlighted cells
  {
    const pw = zB1 - zE0 + 10, ph = BAR + 9;
    const plane = new THREE.PlaneGeometry(pw, ph); plane.rotateY(Math.PI / 2);
    const mesh = new THREE.Mesh(plane, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.07, depthWrite: false, side: THREE.DoubleSide }));
    mesh.position.set(xCur, ph / 2, (zE0 - 5 + zB1 + 5) / 2); mesh.renderOrder = 6; scene.add(mesh);
    const e = new THREE.LineSegments(new THREE.EdgesGeometry(plane), new THREE.LineBasicMaterial({ color: 0xffffff })); e.position.copy(mesh.position); e.renderOrder = 6; scene.add(e);
    for (const [arr, zb] of [[P.sunV, zS0], [P.earV, zE0]]) {
      const v = arr[cur], hgt = (v > 0 ? Math.max(1.0, v * BAR) : 0.5) + 1.2;
      const b = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(2.2, hgt, HZ * 1.15)), new THREE.LineBasicMaterial({ color: 0xffffff }));
      b.position.set(cd + 0.5, hgt / 2, zb + (ch + 0.5) * HZ); b.renderOrder = 7; scene.add(b);
    }
  }

  // ---------- camera: fixed angle, scale and centre fitted so the whole landscape sits in a known rectangle ----------
  const camera = new THREE.PerspectiveCamera(28, W / H, 5, 4000);
  const az = ((o.az ?? -6) * Math.PI) / 180, el = ((o.el ?? 36) * Math.PI) / 180;
  let R = 700; const tgt = new THREE.Vector3(XN / 2, 6, 28);
  const setCam = () => { camera.position.set(tgt.x + R * Math.sin(az) * Math.cos(el), tgt.y + R * Math.sin(el), tgt.z + R * Math.cos(az) * Math.cos(el)); camera.lookAt(tgt); camera.updateMatrixWorld(); camera.updateProjectionMatrix(); };
  const pr = (x, y, z) => { const v = new THREE.Vector3(x, y, z).project(camera); return { x: (v.x * 0.5 + 0.5) * W, y: (-v.y * 0.5 + 0.5) * H }; };
  const corners = []; for (const x of [0, XN + 10]) for (const y of [0, BAR + 7]) for (const z of [zE0 - 5, zB1 + 5]) corners.push([x, y, z]);
  const want = o.want ?? { x0: 118, x1: 1288, y0: 282, y1: 640 };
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
    <div class="legend3" data-pin="6" data-pin-at="tl">
      <span><i class="sw" style="background:var(--sun)"></i>Sun: taller bar = more disc above skyline</span>
      <span><i class="sw glass"></i>White glass = the longest outage (a trench)</span>
      <span><i class="sw" style="background:var(--earth)"></i>Earth: taller bar = more disc in line of sight</span>
      <span><i class="sw dash"></i>Dashed box = flat Moon, no terrain</span>
      <span><i class="sw" style="background:var(--fg-press)"></i>Grey ribbon = Sun and Earth both available</span>
      <span><i class="sw floor"></i>Earth floor: below horizon ${thin(P.los.below_geometric_horizon)} h, blocked ${thin(P.los.terrain_obstructed)} h</span>
    </div>
    <div class="howto3 howto" data-pin="10" data-pin-at="tl"><span><b>How to read this.</b> One bar = one hour of one day; its height = the visible share of the disc. A gap in the wall is a trench = an outage; its length along the front is the number of days. The white panel is the cursor, shared by both walls.</span></div>
    <div class="orbit" data-pin="11" data-pin-at="tl"><svg viewBox="0 0 30 30" width="30" height="30" aria-hidden="true"><ellipse cx="15" cy="16" rx="12" ry="5.5" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M23.5 8.5 27 12.5 22 13.6" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><circle cx="15" cy="16" r="3" fill="currentColor"/></svg>
      <span><b>Drag</b> to orbit · <b>scroll</b> to zoom · <b>click</b> a bar to move the cursor <em class="planned-inline">Planned</em></span></div>
    <div class="foot3">Hours are UTC · skyline = terrain horizon from the 240 m LOLA model · ${nm}: ${Math.abs(tl.site.latitude_deg).toFixed(3)}°S ${tl.site.longitude_deg.toFixed(3)}°E is a DEM tile centre, not a landing point · "together" and "neither" are arithmetic on the two series</div>`;

  const rectOf = (el) => { const r = el.getBoundingClientRect(), s = stage.getBoundingClientRect(); return { x0: r.left - s.left, y0: r.top - s.top, x1: r.right - s.left, y1: r.bottom - s.top }; };
  const boxes = [], keep = [];
  for (const sel of [".t3head", ".tiles3", ".legend3", ".howto3", ".orbit", ".foot3", ".planned-chip"]) boxes.push(rectOf(ov.querySelector(sel)));

  // ---------- overlay: labels ----------
  const lines = [];
  const mk = (html, cls = "", pin = null) => { const d = document.createElement("div"); d.className = "lab " + cls; d.innerHTML = html; if (pin) { d.dataset.pin = pin; d.dataset.pinAt = "tl"; } ov.appendChild(d); return d; };
  const fixAt = (el, x, y, anchor = "c") => { const w = el.offsetWidth, h = el.offsetHeight; let x0 = x - w / 2; if (anchor === "l") x0 = x; if (anchor === "r") x0 = x - w; const y0 = y - h / 2; el.style.left = x0.toFixed(1) + "px"; el.style.top = y0.toFixed(1) + "px"; boxes.push({ x0, y0, x1: x0 + w, y1: y0 + h }); return el; };
  const inflate = (b, g) => ({ x0: b.x0 - g, y0: b.y0 - g, x1: b.x1 + g, y1: b.y1 + g });
  const hits = (a, b) => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;
  const near = (b, x, y) => ({ x: Math.max(b.x0, Math.min(b.x1, x)), y: Math.max(b.y0, Math.min(b.y1, y)) });
  const proj = (arr) => { const ps = arr.map((c) => pr(...c)); return { x0: Math.min(...ps.map((p) => p.x)), x1: Math.max(...ps.map((p) => p.x)), y0: Math.min(...ps.map((p) => p.y)), y1: Math.max(...ps.map((p) => p.y)) }; };
  const boxPts = (x0, x1, y0, y1, z0, z1) => { const a = []; for (const x of [x0, x1]) for (const y of [y0, y1]) for (const z of [z0, z1]) a.push([x, y, z]); return a; };
  const unplaced = [];
  function place(el, ax, ay, pdx, pdy, { leader = true, maxR = 420, color = "#f4f7fa" } = {}) {
    const w = el.offsetWidth, h = el.offsetHeight;
    const test = (cx, cy) => {
      const b = { x0: cx - w / 2, y0: cy - h / 2, x1: cx + w / 2, y1: cy + h / 2 };
      if (b.x0 < 8 || b.x1 > W - 8 || b.y0 < 8 || b.y1 > H - 8) return null;
      if (boxes.some((q) => hits(inflate(b, 4), q)) || keep.some((q) => hits(b, q))) return null;
      return b;
    };
    let b = test(ax + pdx, ay + pdy);
    for (let r = 8; !b && r <= maxR; r += 8) for (let k = 0; k < 40 && !b; k++) { const a = (k / 40) * 2 * Math.PI; b = test(ax + pdx + r * Math.cos(a), ay + pdy + r * 0.75 * Math.sin(a)); }
    if (!b) { unplaced.push(el.textContent.slice(0, 30)); b = { x0: ax + pdx - w / 2, y0: ay + pdy - h / 2, x1: ax + pdx + w / 2, y1: ay + pdy + h / 2 }; }
    el.style.left = b.x0.toFixed(1) + "px"; el.style.top = b.y0.toFixed(1) + "px"; boxes.push(b);
    if (leader) { const p = near(b, ax, ay); if (Math.hypot(p.x - ax, p.y - ay) > 6) lines.push(`<line x1="${ax.toFixed(1)}" y1="${ay.toFixed(1)}" x2="${p.x.toFixed(1)}" y2="${p.y.toFixed(1)}" style="stroke:#020305;stroke-width:4"/><line x1="${ax.toFixed(1)}" y1="${ay.toFixed(1)}" x2="${p.x.toFixed(1)}" y2="${p.y.toFixed(1)}" style="stroke:${color};stroke-width:1.6"/>`); lines.push(`<circle cx="${ax.toFixed(1)}" cy="${ay.toFixed(1)}" r="3.6" style="fill:${color};stroke:#020305;stroke-width:1.5"/>`); }
    return b;
  }

  // 1) axis furniture (fixed): months at the front, hours at the left, height rulers at the right
  for (const m of P.months) { const p = pr(m.d0 + 1, 0, zB1 + 10); fixAt(mk(m.label, "tick"), p.x, p.y, "l"); }
  for (const zb of [zS0, zE0]) {
    for (const h of [0, 6, 12, 18, 24]) { const p = pr(-6, 0, zb + h * HZ); fixAt(mk(String(h).padStart(2, "0"), "tick"), p.x, p.y, "r"); }
    const p = pr(-6, 0, zb + 12 * HZ); fixAt(mk("UTC hour", "tick dim2"), p.x - 26, p.y, "r");
  }
  for (const ze of [zS1, zE1]) for (const f of [0, 0.5, 1]) { const p = pr(XN + 13, f * BAR, ze); fixAt(mk(f === 1 ? "100 %" : f === 0 ? "0 %" : "50 %", "tick"), p.x, p.y, "l"); }
  // keep-outs: the two glass blocks and the cursor cells must never be covered by a callout
  keep.push(proj(boxPts(dx(dk.startMs), dx(dk.endMs), 0, BAR + 2, zS0, zS1)), proj(boxPts(dx(eh.startMs), dx(eh.endMs), 0, BAR + 2, zE0, zE1)));
  keep.push(proj(boxPts(cd - 1, cd + 2, 0, BAR + 3, zS0 + ch * HZ - 2, zS0 + (ch + 1) * HZ + 2)), proj(boxPts(cd - 1, cd + 2, 0, BAR + 3, zE0 + ch * HZ - 2, zE0 + (ch + 1) * HZ + 2)));

  // 3) callouts (priority order; each finds the nearest free spot and gets a leader)
  // trench tags (other long dark spells, same numbers as the 2D strip)
  tags.forEach((r) => { const p = pr((dx(r.startMs) + dx(r.endMs)) / 2, 0.6, zS0 + SLAB_D * 0.8); place(mk(`${days1(r.hours)} d`, "tag"), p.x, p.y, 0, 0, { leader: false, maxR: 40 }); });

  keep.push(proj(boxPts(-2, XN + 14, 0, BAR + 7, zE0 - 4, zB1 + 14)));                 // the landscape itself: callouts live around it, never on it
  keep.push(proj(boxPts(xCur - 0.7, xCur + 0.7, 0, BAR + 9, zE0 - 5, zB1 + 5)));       // the cursor panel
  const sunV = sA.vis > 0 ? `${pctS(sA.vis, 0)} in view` : `hidden, ${Math.abs(sA.gap).toFixed(1)}° below the skyline`, earV = eA.vis > 0 ? `${pctS(eA.vis, 0)} in view` : `hidden, ${Math.abs(eA.gap).toFixed(1)}° below the skyline`;
  const sc = css("--sun"), ec = css("--earth");
  { const xm = (dx(dk.startMs) + dx(dk.endMs)) / 2, p = pr(xm, BAR + 2, zS0 + SLAB_D * 0.35);
    place(mk(`<div class="hd"><span class="k">Longest dark spell</span><b>${days1(dk.hours)} days</b></div><span class="s">${fmtDT(dk.startMs)} → ${fmtDT(dk.endMs)} UTC</span><span class="s2">the Sun's wall is missing: a trench</span>`, "call big", "4"), p.x, p.y, -20, -140); }
  { const p = pr(xCur, BAR + 9, zE0 - 5);
    place(mk(`<div class="hd"><span class="k">Cursor</span><b class="m">${fmtDT(curMs)} UTC</b></div><span class="s"><i class="sun-text">Sun</i> ${sunV}</span><span class="s"><i class="earth-text">Earth</i> ${earV}</span>`, "call cur", "8"), p.x, p.y, 200, -85); }
  { const xm = (dx(eh.startMs) + dx(eh.endMs)) / 2, p = pr(xm, BAR + 2, zE0 + SLAB_D * 0.5);
    place(mk(`<div class="hd"><span class="k">Longest gap</span><b>${days1(eh.hours)} d</b></div><span class="s">${fmtDT(eh.startMs)} → ${fmtDT(eh.endMs)} UTC</span>`, "call", "6"), p.x, p.y, 0, -110); }
  { const x0 = dx(ev.startMs), x1 = dx(ev.endMs), xm = (x0 + x1) / 2, p = pr(xm, BAR + 4, zE0 + SLAB_D * 0.5);
    place(mk(`<div class="hd"><span class="k earth-text">Longest in view</span><b class="earth-text">${days1(ev.hours)} d</b></div><span class="s">${rng(ev.startMs, ev.endMs)}</span>`, "call", null), p.x, p.y, 0, -105, { color: ec });
    const a = pr(x0, BAR + 4, zE0 + SLAB_D * 0.5), b = pr(x1, BAR + 4, zE0 + SLAB_D * 0.5);
    lines.push(`<path d="M${a.x.toFixed(1)},${(a.y + 6).toFixed(1)}V${(a.y - 2).toFixed(1)}H${b.x.toFixed(1)}V${(b.y + 6).toFixed(1)}" style="fill:none;stroke:${ec};stroke-width:2"/>`); }
  { const x0 = dx(br.startMs), x1 = XN, xm = (x0 + x1) / 2, p = pr(xm, BAR + 4, zS0 + SLAB_D * 0.5);
    place(mk(`<div class="hd"><span class="k sun-text">Longest bright spell</span><b class="sun-text">${days1(br.hours)} days ▸</b></div><span class="s">from ${fmtDT(br.startMs)} · still lit at year end</span>`, "call", "3"), p.x, p.y, 0, -150, { color: sc });
    const a = pr(x0, BAR + 4, zS0 + SLAB_D * 0.5), b = pr(x1, BAR + 4, zS0 + SLAB_D * 0.5), ux = (b.x - a.x) / Math.hypot(b.x - a.x, b.y - a.y), uy = (b.y - a.y) / Math.hypot(b.x - a.x, b.y - a.y);
    lines.push(`<path d="M${a.x.toFixed(1)},${(a.y - 6).toFixed(1)}V${(a.y + 6).toFixed(1)}M${a.x.toFixed(1)},${a.y.toFixed(1)}L${b.x.toFixed(1)},${b.y.toFixed(1)}M${(b.x - 9 * ux + 5 * uy).toFixed(1)},${(b.y - 9 * uy - 5 * ux).toFixed(1)}L${b.x.toFixed(1)},${b.y.toFixed(1)}L${(b.x - 9 * ux - 5 * uy).toFixed(1)},${(b.y - 9 * uy + 5 * ux).toFixed(1)}" style="fill:none;stroke:${sc};stroke-width:2"/>`); }
  { const x0 = dx(fr.startMs), x1 = dx(fr.endMs), p = pr(P.months[5].d0, 0, zS1 + 1.2);
    // dashed-box outline guide: front-top edge of the box, so the label can sit under the ribbon
    const a = pr(x0, BAR + 7, zS1 + 1.2), b = pr(x1, BAR + 7, zS1 + 1.2);
    place(mk(`<div class="hd"><span class="k">Flat Moon, no terrain</span><b class="inl">dark ${flatDarkD} d</b></div><span class="s">${rng(fr.startMs, fr.endMs)} · with terrain, <b class="inl">${pctS(flatLit, 0)}</b> of those hours are lit</span>`, "call flat", "5"), p.x, p.y, -250, 100); }
  { const xb = (dx(bo.startMs) + dx(bo.endMs)) / 2, p = pr(xb, 2.4, zB1);
    place(mk(`<b>BOTH AVAILABLE</b> ${pctS(P.bothFrac)} of hours · longest ${days1(bo.hours)} d (${rng(bo.startMs, bo.endMs)})<br><span class="s">from the two series · neither ${pctS(P.neitherFrac)}, up to ${days1(ne.hours)} d (${rng(ne.startMs, ne.endMs)})</span>`, "ribtitle", "7"), p.x, p.y, 120, 62); }
  { const p = pr(XN + 12, 0, zS0 + SLAB_D * 0.5);
    place(mk(`<b class="sun-text">SUN</b><span>share of the Sun's disc above the terrain skyline</span>`, "slabtitle"), p.x, p.y, 62, -18, { leader: false, maxR: 120 }); }
  { const p = pr(XN + 12, 0, zE0 + SLAB_D * 0.5);
    place(mk(`<b class="earth-text">EARTH</b><span>share of the Earth's disc in line of sight</span>`, "slabtitle"), p.x, p.y, 62, -18, { leader: false, maxR: 120 }); }
  ov.querySelector(".leaders").innerHTML = lines.join("");
  // ---------- numbers, pins, QA ----------
  console.log("NUM " + JSON.stringify({ site: nm, cursor: fmtDT(curMs), cam: { az: o.az ?? -6, el: o.el ?? 36, R: Math.round(R) }, sun: pctS(P.api.sunFrac), flat: pctS(P.api.sunFlatFrac), earth: pctS(P.api.earFrac), both: pctS(P.bothFrac), neither: pctS(P.neitherFrac),
    dark: [days1(dk.hours), fmtDT(dk.startMs), fmtDT(dk.endMs)], tags: tags.map((r) => [days1(r.hours), fmtD(r.startMs)]), rep: rep.map((r) => days1(r.hours)), repPeriod: repPeriod.toFixed(1), bright: [days1(br.hours), fmtDT(br.startMs), br.touchesEnd],
    gap: [days1(eh.hours), fmtDT(eh.startMs), fmtDT(eh.endMs)], inview: [days1(ev.hours), fmtD(ev.startMs), fmtD(ev.endMs)], both_longest: [days1(bo.hours), fmtD(bo.startMs), fmtD(bo.endMs)], neither_longest: [days1(ne.hours), fmtD(ne.startMs), fmtD(ne.endMs)],
    flat_dark: [flatDarkD, fmtDT(fr.startMs), fmtDT(fr.endMs)], flatLit: pctS(flatLit), passes: P.earVisible.runs.length, los: P.los, sunHrs, delta: delta.toFixed(1), unplaced }));
  console.log("UNPLACED " + JSON.stringify(unplaced));
  const pins = {}; for (const e of ov.querySelectorAll("[data-pin]")) { const r = rectOf(e); pins[e.dataset.pin] = { x: +((r.x0 + 6) / W).toFixed(4), y: +((r.y0 + 6) / H).toFixed(4) }; }
  console.log("PINS " + JSON.stringify(pins));
  qa(stage, { pad: 1.2, label: "3d" });
  renderStill(renderer, scene, camera);
}
