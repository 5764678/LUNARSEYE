// units/globe/moonview.js — software orthographic view of the Moon from the NASA SVS colour map, lit by a given Sun direction.
// Used for the small "where on the Moon" thumbnail of the 2D map (the 3D picture uses WebGL with the same camera and the same Sun).
import { latLonToVec, RAD } from "/shared/geo.js";
import { loadImage } from "/shared/terrain.js";
import { dot3, cross3, norm3 } from "/units/globe/common.js";

export async function loadMoonTexture(url = "/data/tex/moon-color.jpg", keepColour = 0.35) {
  const img = await loadImage(url);
  const W = img.naturalWidth, H = img.naturalHeight;
  const cv = document.createElement("canvas"); cv.width = W; cv.height = H;
  const c = cv.getContext("2d", { willReadFrequently: true }); c.drawImage(img, 0, 0);
  const id = c.getImageData(0, 0, W, H), d = id.data;
  for (let i = 0; i < d.length; i += 4) { const l = 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]; d[i] = l + (d[i] - l) * keepColour; d[i + 1] = l + (d[i + 1] - l) * keepColour; d[i + 2] = l + (d[i + 2] - l) * keepColour; }
  return { W, H, data: d };
}

/** Camera basis in MOON_ME: c = unit vector Moon centre -> camera, u = screen up (north), r = screen right (east). Camera over lat -(90-offAxis), lon. */
export function cameraBasis(offAxisDeg, lonDeg) {
  const c = latLonToVec(-(90 - offAxisDeg), lonDeg);
  const z = [0, 0, 1], k = dot3(z, c);
  const u = norm3([z[0] - k * c[0], z[1] - k * c[1], z[2] - k * c[2]]);
  const r = norm3(cross3([-c[0], -c[1], -c[2]], u));
  return { c, u, r };
}

/** Project a MOON_ME unit vector to the disc: {x,y in -1..1 (y up), front: facing the camera}. */
export function projectToDisc(basis, p) { return { x: dot3(p, basis.r), y: dot3(p, basis.u), front: dot3(p, basis.c) > 0 }; }

/** Paint the lit Moon disc into canvas cv (CSS size `size`, device pixel ratio dsf). Returns {px, Rpx, toXY(p)->[cssX, cssY, front]}. */
export function drawMoon(cv, { size, dsf = 2, basis, sunDir, tex, ambient = 0.1 }) {
  const px = Math.round(size * dsf);
  cv.width = cv.height = px; cv.style.width = cv.style.height = size + "px";
  const ctx = cv.getContext("2d"), img = ctx.createImageData(px, px), out = img.data;
  const Rpx = px / 2 - 1.5 * dsf, { W, H, data } = tex;
  for (let y = 0; y < px; y++) for (let x = 0; x < px; x++) {
    const X = (x + 0.5 - px / 2) / Rpx, Y = (px / 2 - (y + 0.5)) / Rpx, rr = X * X + Y * Y;
    if (rr >= 1.02) continue;
    const Z = Math.sqrt(Math.max(0, 1 - rr));
    const p = [X * basis.r[0] + Y * basis.u[0] + Z * basis.c[0], X * basis.r[1] + Y * basis.u[1] + Z * basis.c[1], X * basis.r[2] + Y * basis.u[2] + Z * basis.c[2]];
    const lat = Math.asin(Math.max(-1, Math.min(1, p[2]))) / RAD, lon = Math.atan2(p[1], p[0]) / RAD;
    const u = ((lon + 180) / 360) * W - 0.5, v = ((90 - lat) / 180) * H - 0.5;
    const u0 = Math.floor(u), v0 = Math.max(0, Math.min(H - 2, Math.floor(v))), fu = u - u0, fv = v - v0;
    const ua = ((u0 % W) + W) % W, ub = (ua + 1) % W;
    const lit = Math.max(0, dot3(p, sunDir));
    const k = ambient + (1 - ambient) * Math.pow(lit, 0.7);
    const o = (y * px + x) * 4;
    for (let ch = 0; ch < 3; ch++) {
      const a = data[(v0 * W + ua) * 4 + ch], b = data[(v0 * W + ub) * 4 + ch], c = data[((v0 + 1) * W + ua) * 4 + ch], d = data[((v0 + 1) * W + ub) * 4 + ch];
      out[o + ch] = (a * (1 - fu) * (1 - fv) + b * fu * (1 - fv) + c * (1 - fu) * fv + d * fu * fv) * k;
    }
    out[o + 3] = 255 * Math.max(0, Math.min(1, (1 - Math.sqrt(rr)) * Rpx + 0.5));
  }
  ctx.putImageData(img, 0, 0);
  const cssR = Rpx / dsf, mid = size / 2;
  return { px, Rpx, cssR, toXY: (p) => { const q = projectToDisc(basis, p); return [mid + q.x * cssR, mid - q.y * cssR, q.front]; } };
}

/** Same viewpoint as cameraBasis, but with SOUTH up on screen (the 3D picture's whole-Moon inset and the 2D thumbnail both use it, so they agree). */
export function cameraBasisSouthUp(offAxisDeg, lonDeg) {
  const c = latLonToVec(-(90 - offAxisDeg), lonDeg);
  const z = [0, 0, 1], k = dot3(z, c);
  const u = norm3([-(z[0] - k * c[0]), -(z[1] - k * c[1]), -(z[2] - k * c[2])]);
  const r = norm3(cross3([-c[0], -c[1], -c[2]], u));
  return { c, u, r };
}
