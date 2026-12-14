// shared/three-kit.js — small helpers for three.js STILL renders of the real south-pole terrain (headless Chromium + SwiftShader).
// Import map required in your page:
//   <script type="importmap">{"imports":{"three":"/vendor/three/build/three.module.js","three/addons/":"/vendor/three/examples/jsm/"}}</script>
import * as THREE from "three";
import { mapToLocalKm, dirToLocal } from "./geo.js";
export { THREE };

/** A WebGL renderer for a single still. Call renderer.render(scene, camera) then set window.__READY__ = true (see renderStill). */
export function makeRenderer({ width, height, dsf = 2, background = "#020305", shadows = false }) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(dsf);
  renderer.setSize(width, height, false);
  renderer.setClearColor(new THREE.Color(background), 1);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  if (shadows) { renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; }
  renderer.domElement.style.cssText = `width:${width}px;height:${height}px;display:block`;
  return renderer;
}
/** Render once and flag the page as ready (two frames, so textures and shadow maps are settled). */
export function renderStill(renderer, scene, camera) {
  renderer.render(scene, camera);
  requestAnimationFrame(() => { renderer.render(scene, camera); requestAnimationFrame(() => { window.__READY__ = true; }); });
}

/**
 * The terrain mesh in the app's three.js LOCAL frame (km, +Y up, pole at the origin, +X toward 0°E, +Z toward 90°E; curvature included).
 * colorFn(i, r, c) -> [r,g,b] 0..255 gives per-vertex colours (use with a MeshStandardMaterial({vertexColors:true}) or MeshBasicMaterial for baked shading).
 * Triangles touching a nodata vertex are skipped (there is none in scene-384.json).
 */
export function terrainGeometry(grid, { exag = 1, colorFn = null, step = 1 } = {}) {
  const n = grid.n, m = Math.floor((n - 1) / step) + 1;
  const pos = new Float32Array(m * m * 3), col = colorFn ? new Float32Array(m * m * 3) : null;
  for (let rr = 0; rr < m; rr++) for (let cc = 0; cc < m; cc++) {
    const r = Math.min(n - 1, rr * step), c = Math.min(n - 1, cc * step), i = r * n + c;
    const [x, y] = grid.xy(r, c);
    const p = mapToLocalKm(x, y, grid.h[i] * exag);
    pos.set(p, (rr * m + cc) * 3);
    if (col) { const k = colorFn(i, r, c); col[(rr * m + cc) * 3] = k[0] / 255; col[(rr * m + cc) * 3 + 1] = k[1] / 255; col[(rr * m + cc) * 3 + 2] = k[2] / 255; }
  }
  const idx = [];
  for (let r = 0; r < m - 1; r++) for (let c = 0; c < m - 1; c++) { const a = r * m + c, b = a + 1, d = a + m, e = d + 1; idx.push(a, d, b, b, d, e); } // CCW seen from +Y
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  if (col) g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Local-frame km position of a catalogue site standing on the grid (null if outside the grid). */
export function sitePosition(grid, site, exag = 1, lift = 0) {
  const h = grid.heightAtMap(site.x, site.y);
  if (h === null) return null;
  const p = mapToLocalKm(site.x, site.y, h * exag);
  return [p[0], p[1] + lift, p[2]];
}

/** A sun-aligned directional light. sunME = MOON_ME unit vector toward the Sun (e.g. loadSun().at(ms).dir). reachKm = half extent of the shadow frustum. */
export function addSun(scene, sunME, { reachKm = 190, intensity = 3.2, shadow = true, shadowSize = 4096, color = 0xffffff } = {}) {
  const d = dirToLocal(sunME);
  const light = new THREE.DirectionalLight(color, intensity);
  light.position.set(d[0] * reachKm * 2, d[1] * reachKm * 2, d[2] * reachKm * 2);
  const target = new THREE.Object3D(); scene.add(target); light.target = target;
  if (shadow) {
    light.castShadow = true;
    light.shadow.mapSize.set(shadowSize, shadowSize);
    Object.assign(light.shadow.camera, { left: -reachKm, right: reachKm, top: reachKm, bottom: -reachKm, near: reachKm * 0.2, far: reachKm * 4 });
    light.shadow.bias = -0.0006; light.shadow.normalBias = 0.6;
    light.shadow.camera.updateProjectionMatrix();
  }
  scene.add(light);
  return light;
}

/**
 * A text label as a sprite (always faces the camera). Await document.fonts.load('600 28px "IBM Plex Sans"') first.
 * sizePx = font size in CSS px of the source canvas; worldHeight = sprite height in scene units (km for terrain scenes; use sizeAttenuation:false for constant screen size).
 */
export function labelSprite(text, { sizePx = 28, color = "#f4f7fa", bg = "rgba(2,3,5,0.82)", border = "rgba(230,234,239,0.55)", font = '600 {s}px "IBM Plex Sans"', padX = 12, padY = 7, worldHeight = 5, sizeAttenuation = true, depthTest = false, dsf = 2 } = {}) {
  const f = font.replace("{s}", sizePx);
  const probe = document.createElement("canvas").getContext("2d"); probe.font = f;
  const w = Math.ceil(probe.measureText(text).width) + padX * 2, h = Math.ceil(sizePx * 1.25) + padY * 2;
  const cv = document.createElement("canvas"); cv.width = w * dsf; cv.height = h * dsf;
  const ctx = cv.getContext("2d"); ctx.scale(dsf, dsf);
  const rr = 6;
  ctx.beginPath(); ctx.roundRect(1, 1, w - 2, h - 2, rr); if (bg) { ctx.fillStyle = bg; ctx.fill(); } if (border) { ctx.strokeStyle = border; ctx.lineWidth = 1.5; ctx.stroke(); }
  ctx.font = f; ctx.fillStyle = color; ctx.textBaseline = "middle"; ctx.textAlign = "center"; ctx.fillText(text, w / 2, h / 2 + 1);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest, depthWrite: false, sizeAttenuation });
  const sp = new THREE.Sprite(mat);
  sp.scale.set((worldHeight * w) / h, worldHeight, 1);
  sp.renderOrder = 10;
  return sp;
}

/** A pin: thin pole + head sphere + dark halo, like the app's markers (colours are yours to choose within the hue rules). */
export function pin({ pole = 6, head = 1.1, color = "#c3cbd6", halo = "#020305" } = {}) {
  const g = new THREE.Group();
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, pole, 6), new THREE.MeshBasicMaterial({ color }));
  stem.position.y = pole / 2;
  const ball = new THREE.Mesh(new THREE.SphereGeometry(head, 16, 12), new THREE.MeshBasicMaterial({ color }));
  ball.position.y = pole + head * 0.6;
  const hl = new THREE.Mesh(new THREE.SphereGeometry(head * 1.45, 16, 12), new THREE.MeshBasicMaterial({ color: halo, side: THREE.BackSide }));
  hl.position.copy(ball.position);
  g.add(stem, ball, hl);
  return g;
}

/** A polyline in the scene from local-km points (THREE.Line2-free: plain LineBasicMaterial, 1 px wide; use tubes/ribbons for thick lines). */
export function polyline(points, { color = "#ffffff", opacity = 1, depthTest = true } = {}) {
  const geo = new THREE.BufferGeometry().setFromPoints(points.map((p) => new THREE.Vector3(...p)));
  return new THREE.Line(geo, new THREE.LineBasicMaterial({ color, transparent: opacity < 1, opacity, depthTest }));
}
