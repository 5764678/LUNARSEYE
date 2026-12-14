/**
 * The page behind public/brand/share-1200x630.png (see build-brand.mjs). Everything on it is
 * computed from the data passed in; the Moon is the NASA SVS colour map in polar projection,
 * lit by the terrain shading of brand-moon.mjs.
 */
import { BRAND, TAGLINE } from "../src/shared/brand.ts";
import { mapRadiusKm, markSvg } from "../src/shared/lib/brand/mark.ts";

const W = 1200;
const H = 630;
const DISC = { cx: 872, cy: 318, r: 262 };
const fmt = (v, d = 0) => v.toFixed(d);

/** A named site on the picture: where its label sits, relative to its dot. */
const LABELS = {
  "Malapert massif": { dx: 36, dy: -30 },
  "Peak near Shackleton": { dx: 56, dy: 112 },
};

export function shareHtml(d) {
  const mapR = mapRadiusKm(-80);
  const px = (km) => (km / mapR) * DISC.r;
  const at = (lat, lon) => {
    const rho = px(mapRadiusKm(lat));
    const a = (lon * Math.PI) / 180;
    return { x: DISC.cx + rho * Math.sin(a), y: DISC.cy - rho * Math.cos(a) };
  };
  const sunA = (d.subsolarLon * Math.PI) / 180;
  const sunU = { x: Math.sin(sunA), y: -Math.cos(sunA) };
  const arrowFrom = { x: DISC.cx + sunU.x * (DISC.r + 6), y: DISC.cy + sunU.y * (DISC.r + 6) };
  const arrowTo = { x: DISC.cx + sunU.x * (DISC.r + 62), y: DISC.cy + sunU.y * (DISC.r + 62) };

  const vars = Object.entries(d.colours)
    .map(([k, v]) => `--${k}:${v}`)
    .join(";");
  const faces = [
    ["IBM Plex Mono", 400, "IBMPlexMono-Regular"],
    ["IBM Plex Mono", 600, "IBMPlexMono-SemiBold"],
    ["IBM Plex Sans", 400, "IBMPlexSans-Regular"],
    ["IBM Plex Sans", 500, "IBMPlexSans-Medium"],
  ]
    .map(([fam, w, f]) => `@font-face{font-family:"${fam}";font-weight:${w};src:url(data:font/woff2;base64,${d.fonts[f]}) format("woff2")}`)
    .join("");

  const rings = [-85, -88].map((lat) => ({ lat, r: px(mapRadiusKm(lat)) }));
  const dots = d.sites.map((s) => ({ ...s, ...at(s.latitude_deg, s.longitude_deg) }));
  const named = dots.filter((s) => LABELS[s.name]);
  const labels = named
    .map((s) => {
      const o = LABELS[s.name];
      const x = s.x + o.dx;
      const y = s.y + o.dy;
      return `<line x1="${fmt(s.x, 1)}" y1="${fmt(s.y, 1)}" x2="${fmt(x, 1)}" y2="${fmt(y, 1)}" class="lead"/>` +
        `<foreignObject x="${fmt(x, 1)}" y="${fmt(y - 13, 1)}" width="230" height="26"><div class="tag">${s.name}</div></foreignObject>`;
    })
    .join("");

  const compass = (txt, x, y, anchor) => `<text x="${x}" y="${y}" text-anchor="${anchor}" class="cmp">${txt}</text>`;
  const mark = markSvg({ tokens: d.tokens, horizon: d.bins, sites: d.sites, detail: "full", box: "tight", size: 132, id: "share", label: `${BRAND} mark` });

  const script = `
  const D = ${JSON.stringify({
    R: DISC.r, size: d.shade.size, shade: d.shade.b64, colourGain: d.shade.colourGain, mapKm: mapR, tex: d.texture, moonKm: 1737.4,
    dots: dots.map((s) => ({ x: s.x, y: s.y, v: s.sunlit })), lo: d.sunlitMin, hi: d.sunlitMax,
    ramp: Array.from({ length: 9 }, (_, i) => d.colours["ramp-sun-" + i]),
  })};
  const hex = (t) => [1, 3, 5].map((i) => parseInt(t.slice(i, i + 2), 16));
  // The same blend as rampColour in shared/lib/globe/polar.ts: evenly spaced stops, mixed in sRGB.
  function ramp(t) {
    const s = D.ramp.map(hex), x = Math.min(1, Math.max(0, t)) * (s.length - 1), i = Math.min(s.length - 2, Math.floor(x)), f = x - i;
    return "rgb(" + [0, 1, 2].map((k) => Math.round(s[i][k] + (s[i + 1][k] - s[i][k]) * f)).join(",") + ")";
  }
  const img = new Image();
  img.onload = () => {
    const tc = document.createElement("canvas"); tc.width = img.width; tc.height = img.height;
    const tx = tc.getContext("2d"); tx.drawImage(img, 0, 0);
    const T = tx.getImageData(0, 0, tc.width, tc.height).data, TW = tc.width, TH = tc.height;
    const size = D.size, c = document.getElementById("moon"); c.width = size; c.height = size;
    const cx = c.getContext("2d"), out = cx.createImageData(size, size), half = size / 2;
    const texel = (u, v) => { // u in [0,1) wraps, v in [0,1] clamps
      const fx = u * TW - 0.5, fy = Math.min(TH - 1, Math.max(0, v * TH - 0.5));
      const x0 = Math.floor(fx), y0 = Math.floor(fy), ax = fx - x0, ay = fy - y0, r = [0, 0, 0];
      for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) {
        const xx = ((x0 + i) % TW + TW) % TW, yy = Math.min(TH - 1, y0 + j), w = (i ? ax : 1 - ax) * (j ? ay : 1 - ay), o = (yy * TW + xx) * 4;
        r[0] += T[o] * w; r[1] += T[o + 1] * w; r[2] += T[o + 2] * w;
      }
      return r;
    };
    const S = Uint8Array.from(atob(D.shade), (ch) => ch.charCodeAt(0));
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const X = (x + 0.5 - half) / half * D.mapKm, Y = -(y + 0.5 - half) / half * D.mapKm, rho = Math.hypot(X, Y), o = (y * size + x) * 4;
      if (rho > D.mapKm) continue;
      const colat = 2 * Math.atan(rho / (2 * D.moonKm)), lat = -Math.PI / 2 + colat;
      const lon = Math.atan2(X, Y);
      const t = texel(lon / (2 * Math.PI) + 0.5, 0.5 - lat / Math.PI), k = S[y * size + x] / 255 * D.colourGain;
      out.data[o] = t[0] * k; out.data[o + 1] = t[1] * k; out.data[o + 2] = t[2] * k;
      out.data[o + 3] = rho > D.mapKm - 0.6 ? 255 * (D.mapKm - rho) / 0.6 : 255;
    }
    cx.putImageData(out, 0, 0);
    const dl = document.getElementById("dots");
    for (const p of D.dots) {
      const e = document.createElementNS("http://www.w3.org/2000/svg", "circle");
      e.setAttribute("cx", p.x); e.setAttribute("cy", p.y); e.setAttribute("r", 6.5); e.setAttribute("class", "dot");
      e.setAttribute("fill", ramp((p.v - D.lo) / (D.hi - D.lo)));
      dl.appendChild(e);
    }
    window.__ready = true;
  };
  img.src = D.tex;`;

  return `<!doctype html><html><head><meta charset="utf-8"><style>
${faces}
:root{${vars}}
*{box-sizing:border-box;margin:0}
body{width:${W}px;height:${H}px;background:var(--bg);color:var(--fg);font:400 16px/1.4 "IBM Plex Sans",sans-serif;position:relative;overflow:hidden}
.abs{position:absolute}
.word{left:210px;top:58px;font:600 44px/1 "IBM Plex Mono",monospace;letter-spacing:.18em}
.tagline{left:56px;top:168px;width:470px;font:400 38px/1.18 "IBM Plex Sans",sans-serif}
.num{font:600 56px/1 "IBM Plex Mono",monospace;letter-spacing:-.02em}
.num small{font-size:30px;color:var(--muted);margin-left:6px}
.sun{color:var(--sun)}
.cap{margin-top:10px;font:400 17px/1.3 "IBM Plex Sans",sans-serif;color:var(--muted)}
.chip{display:block;width:max-content;margin-top:8px;padding:2px 6px;border:1px solid var(--control-line);border-radius:4px;font:400 12px/1.2 "IBM Plex Mono",monospace;letter-spacing:.04em;color:var(--fg);}
.chip.calc{color:var(--muted)}
.legend{left:56px;top:526px;font:400 13px/1.2 "IBM Plex Mono",monospace;color:var(--muted)}
.bar{width:150px;height:10px;border-radius:2px;background:linear-gradient(90deg,${Array.from({ length: 9 }, (_, i) => `var(--ramp-sun-${i})`).join(",")});border:1px solid var(--line-strong)}
.fine{left:56px;top:574px;width:520px;font:400 12px/1.4 "IBM Plex Mono",monospace;color:var(--muted)}
.badge{right:20px;bottom:16px;padding:4px 8px;border:1px dashed var(--caution);border-radius:4px;font:400 12px/1.2 "IBM Plex Mono",monospace;letter-spacing:.04em;color:var(--caution)}
svg.over{position:absolute;left:0;top:0}
.ring{fill:none;stroke:var(--fg);stroke-opacity:.45;stroke-dasharray:3 5;stroke-width:1.2}
.edge{fill:none;stroke:var(--control-line);stroke-width:1.5}
.dot{stroke:var(--fg-hot);stroke-width:1.6}
.lead{stroke:var(--fg-press);stroke-width:1.2}
.cmp,.rl,.suntxt{paint-order:stroke;stroke:var(--bg);stroke-width:4px;stroke-linejoin:round}
.cmp{font:400 14px "IBM Plex Mono",monospace;fill:var(--muted)}
.rl{font:400 13px "IBM Plex Mono",monospace;fill:var(--fg)}
.tag{display:inline-block;padding:3px 9px;border:1px solid var(--control-line);border-radius:4px;background:color-mix(in srgb,var(--panel) 90%,transparent);font:500 16px/1.3 "IBM Plex Sans",sans-serif;color:var(--fg);white-space:nowrap}
.suntxt{font:400 14px "IBM Plex Mono",monospace;fill:var(--sun)}
</style></head><body>
<div class="abs" style="left:56px;top:44px">${mark}</div>
<div class="abs word">${BRAND}</div>
<div class="abs tagline">${TAGLINE}</div>
<div class="abs" style="left:56px;top:372px">
  <div class="num">${d.sites.length}</div>
  <div class="cap">cited candidate sites,<br>${fmt(d.latMin, 1)}°S to ${fmt(d.latMax, 1)}°S<span class="chip">DERIVED</span></div>
</div>
<div class="abs" style="left:250px;top:372px">
  <div class="num sun">${fmt(d.sunlitMin * 100)} to ${fmt(d.sunlitMax * 100)}<small>%</small></div>
  <div class="cap">of 2027 in direct sunlight,<br>depending on the site<span class="chip calc">CALC</span></div>
</div>
<div class="abs legend"><div class="bar"></div><div style="display:flex;justify-content:space-between;width:150px;margin-top:4px"><span>${fmt(d.sunlitMin * 100)} %</span><span>${fmt(d.sunlitMax * 100)} %</span></div></div>
<div class="abs legend" style="left:226px;top:523px;font-size:14px;line-height:1.3;color:var(--fg)">dot colour = share of 2027<br>in direct sunlight</div>
<div class="abs fine">Moon colour: NASA SVS. Light and shadow: LOLA 240 m terrain, real Sun of 1 Jan 2027 00:00 UTC (SPICE), exposure ×${d.shade.gain}. Dots are DEM tile centres, not landing points.</div>
<canvas id="moon" class="abs" style="left:${DISC.cx - DISC.r}px;top:${DISC.cy - DISC.r}px;width:${DISC.r * 2}px;height:${DISC.r * 2}px"></canvas>
<svg class="over" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <circle class="edge" cx="${DISC.cx}" cy="${DISC.cy}" r="${DISC.r}"/>
  ${[...rings, { lat: -80, r: DISC.r + 8 }].map((g) => `<text class="rl" x="${fmt(DISC.cx - 0.7071 * g.r - 6, 1)}" y="${fmt(DISC.cy + (g.lat === -80 ? -1 : 1) * 0.7071 * g.r + 4, 1)}" text-anchor="end">${-g.lat}°S</text>`).join("")}
  ${rings.map((g) => `<circle class="ring" cx="${DISC.cx}" cy="${DISC.cy}" r="${fmt(g.r, 1)}"/>`).join("")}
  ${compass("0°E", DISC.cx, DISC.cy - DISC.r - 12, "middle")}${compass("180°E", DISC.cx, DISC.cy + DISC.r + 22, "middle")}
  ${compass("90°E", DISC.cx + DISC.r + 10, DISC.cy + 5, "start")}${compass("270°E", DISC.cx - DISC.r - 10, DISC.cy + 5, "end")}
  <g id="dots"></g>
  ${labels}
  <defs><marker id="ah" markerWidth="9" markerHeight="9" refX="7" refY="4.5" orient="auto"><path d="M0,0L9,4.5L0,9Z" fill="var(--sun)"/></marker></defs>
  <line x1="${fmt(arrowFrom.x, 1)}" y1="${fmt(arrowFrom.y, 1)}" x2="${fmt(arrowTo.x, 1)}" y2="${fmt(arrowTo.y, 1)}" stroke="var(--sun)" stroke-width="2" marker-end="url(#ah)"/>
  <text class="suntxt" x="${fmt(arrowTo.x - 6, 1)}" y="${fmt(arrowTo.y - 12, 1)}" text-anchor="end">toward the Sun</text>
</svg>
<div class="abs badge">ILLUSTRATION · EXPOSURE BOOSTED</div>
<script>${script}</script>
</body></html>`;
}
