// units/timeline/cal2d.js — the 2D "365-day Sun & Earth calendar" mock-up. Every number is computed from the real timeline JSON.
import { prep, HOUR, DAY, fmtD, fmtHM, fmtDT, days1, degU, pctS, thin, median, fracWords, compass16, measure, nextStart, runAt } from "./calc.js";
import { discFigure, discScale, readoutHTML, bodyAt } from "./disc.js";
import { qa } from "./qa.js";

const css = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
const hex = (h) => { h = h.replace("#", ""); return [0, 2, 4].map((k) => parseInt(h.slice(k, k + 2), 16)); };
const mix = (a, b, t) => a.map((v, k) => v + (b[k] - v) * t);
const rgb = (c) => `rgb(${c.map((v) => Math.round(v)).join(",")})`;
export function makeRamp(token) {
  const plate = hex(css("--plate")), hue = hex(css(token)), lo = mix(plate, hue, 0.24), hi = mix(plate, hue, 0.88);
  const lut = Array.from({ length: 101 }, (_, k) => (k === 0 ? rgb(plate) : rgb(mix(lo, hi, Math.pow(k / 100, 0.9)))));
  return Object.assign((v) => (v > 0 ? lut[Math.max(1, Math.min(100, Math.round(v * 100)))] : lut[0]), { lo: rgb(lo), hi: rgb(hi), zero: lut[0] });
}

// ---- layout (CSS px, inside the 1120 px wide calendar card) ----
const CW = 1120, X0 = 58, PW = 1048, DW = PW / 365, RH = 4, GH = 24 * RH, SH = 28;
const MONO = (s = 11, w = 600) => `${w} ${s}px "IBM Plex Mono"`, SANS = (s = 12, w = 400) => `${w} ${s}px "IBM Plex Sans"`;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export async function build(o) {
  const P = await prep(o.site);
  const { tl } = P;
  const nm = tl.site.name;
  const cur = P.indexAt(Date.parse(o.cursor)), curMs = tl.t[cur];
  const sunRamp = makeRamp("--sun"), earRamp = makeRamp("--earth");
  const xt = (ms) => X0 + ((ms - tl.startMs) / DAY) * DW;           // continuous time -> x
  const xd = (d) => X0 + d * DW;                                    // day-column edge
  const F = (v) => (Math.round(v * 10) / 10).toString();
  const rng = (a, b) => `${fmtD(a)} → ${fmtD(b)}`;

  // ---------- headline numbers (all from the data) ----------
  const dk = P.sunDark.longest, br = P.sunBright.longest, eh = P.earHidden.longest, ev = P.earVisible.longest, bo = P.both.longest, ne = P.neither.longest;
  const sunPct = pctS(P.api.sunFrac), earPct = pctS(P.api.earFrac), bothPct = pctS(P.bothFrac), neiPct = pctS(P.neitherFrac);
  const dkD = days1(dk.hours), evD = days1(ev.hours), ehD = days1(eh.hours), neD = days1(ne.hours), boD = days1(bo.hours);
  const sunHrs = Math.round(P.api.sunFrac * P.totalHours);
  const flatDarkH = P.api.sunFlatLongestHiddenS / 3600, flatDarkD = (flatDarkH / 24).toFixed(1), mxD = Math.max(dk.hours, flatDarkH);
  const flatRun = P.sunFlatDark.longest;
  const delta = (P.api.sunFrac - P.api.sunFlatFrac) * 100;
  const rep = P.sunDark.runs.filter((r) => r.hours >= 0.5 * dk.hours && !r.touchesStart && !r.touchesEnd);
  const repPeriod = median(rep.slice(1).map((r, k) => (r.startMs - rep[k].startMs) / DAY));
  const repMin = Math.min(...rep.map((r) => r.hours)), repMax = Math.max(...rep.map((r) => r.hours));
  const nextSun = nextStart(P.sunBright.runs, curMs), nextDark = nextStart(P.sunDark.runs, curMs), nextEarth = nextStart(P.earVisible.runs, curMs);
  const month = (ms) => `${["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][new Date(ms).getUTCMonth()]} 2027`;

  const root = document.getElementById("stage");
  root.setAttribute("data-clip", "");
  root.innerHTML = `
    <span class="planned-chip">Planned design</span>
    <header class="hdr">
      <h1>Sun &amp; Earth calendar</h1>
      <span class="sitebar"><b>${nm}</b> · ${Math.abs(tl.site.latitude_deg).toFixed(3)}°S ${tl.site.longitude_deg.toFixed(3)}°E · hours in UTC</span>
      <span class="grow"></span>
      <span class="seglabel">Window</span>
      <span class="segmented" role="group" aria-label="Window" data-pin="11" data-pin-at="tl"><button aria-pressed="true">Year 2027</button><button aria-pressed="false">90 days</button><button aria-pressed="false">30 days</button></span>
      <span class="seglabel">Starts</span>
      <span class="btn small monthpick" title="Planned: 90-day and 30-day windows can start in any month, not only on 1 Jan">${month(tl.startMs)} <i>▾</i></span>
    </header>
    <h2 class="headline" id="headline" data-pin="1" data-pin-at="tr">At <span class="nowrap">${nm}</span> the Sun is above the skyline <span class="sun-text">${fracWords(P.api.sunFrac)}</span> of 2027 (<span class="sun-text nowrap">${sunPct}</span>), with dark spells of up to <span class="nowrap">${dkD} days</span> <span class="nowrap">(${rng(dk.startMs, dk.endMs)})</span>. Earth is in line of sight <span class="earth-text nowrap">${earPct}</span> of the time, never for more than <span class="earth-text nowrap">${evD} days</span> in a row.<span class="ev ev-calculation">CALC</span></h2>
    <div class="tiles" id="tiles">
      <div class="tile" data-clip data-pin="2" data-pin-at="l"><div class="k"><span>Sun above skyline</span><span class="ev ev-calculation">CALC</span></div>
        <div class="v sun-text">${sunPct}</div><div class="bar"><i style="width:${P.api.sunFrac * 100}%;background:var(--sun)"></i></div>
        <div class="s"><b>${thin(sunHrs)}</b> of ${thin(P.totalHours)} h · flat horizon: <b>${pctS(P.api.sunFlatFrac)}</b> (terrain ${delta >= 0 ? "adds" : "removes"} <b>${Math.abs(delta).toFixed(1)} points</b>)</div></div>
      <div class="tile" data-clip><div class="k"><span>Longest dark spell</span><span class="ev ev-calculation">CALC</span></div>
        <div class="v">${dkD}<small>days</small></div><div class="bar2"><i style="width:${(dk.hours / mxD) * 100}%;background:var(--fg-hot)"></i><i style="width:${(flatDarkH / mxD) * 100}%;background:var(--control-line)"></i></div>
        <div class="s"><b>${fmtDT(dk.startMs)} → ${fmtDT(dk.endMs)}</b> UTC · grey bar: flat Moon, no terrain, <b>${flatDarkD} d</b></div></div>
      <div class="tile" data-clip><div class="k"><span>Earth in line of sight</span><span class="ev ev-calculation">CALC</span></div>
        <div class="v earth-text">${earPct}</div><div class="bar"><i style="width:${P.api.earFrac * 100}%;background:var(--earth)"></i></div>
        <div class="s">longest in view <b>${evD} d</b> · longest gap <b>${ehD} d</b> · <b>${P.earVisible.runs.length}</b> passes in the year</div></div>
      <div class="tile" data-clip><div class="k"><span>Sun and Earth together</span><span class="ev ev-calculation">CALC</span></div>
        <div class="v">${bothPct}</div><div class="bar"><i style="width:${P.bothFrac * 100}%;background:var(--fg-press)"></i></div>
        <div class="s"><b>from the two series</b> · neither: ${neiPct} of hours, up to <b>${neD} d</b> in a row</div></div>
    </div>
    <section id="cal" data-clip aria-label="Sun and Earth calendar"><div class="plot" id="plot"></div><div class="jumps" id="jumps" data-pin="8" data-pin-at="tl"></div></section>
    <section class="atc" id="atc" data-clip></section>
    <div class="foot" id="foot"></div>`;

  // ---------- calendar geometry ----------
  let y = 6;
  const yMonth = y; y += 16;
  const ySunCap = y; y += 20;
  const ySunCall = y; y += 24;
  const ySunStrip = y; y += SH + 5;
  const ySunFlat = y; y += 15 + 4;
  const ySunGrid = y; y += GH + 10;
  const yEarCap = y; y += 20;
  const yEarCall = y; y += 24;
  const yEarStrip = y; y += SH + 5;
  const yEarGrid = y; y += GH + 10;
  const yTogCap = y; y += 20;
  const yBoth = y; y += 18 + 3;
  const yNei = y; y += 18 + 6;
  const yAxis = y; y += 17;
  const yScrub = y; y += 28;
  const CAL_H = y + 2;
  const plot = document.getElementById("plot");
  plot.style.height = CAL_H + "px";

  const dsf = Math.max(2, Math.round(window.devicePixelRatio || 2));
  function gridCanvas(arr, ramp, top, losArr) {
    const cv = document.createElement("canvas");
    cv.width = Math.round(PW * dsf); cv.height = GH * dsf; cv.style.cssText = `left:${X0}px;top:${top}px;width:${PW}px;height:${GH}px`;
    const g = cv.getContext("2d");
    g.fillStyle = ramp.zero; g.fillRect(0, 0, cv.width, cv.height);
    const cwD = DW * dsf, rhD = RH * dsf;
    for (let d = 0; d < 365; d++) {
      const x0 = Math.round(d * cwD), x1 = Math.round((d + 1) * cwD);
      for (let h = 0; h < 24; h++) { const v = arr[d * 24 + h]; if (v > 0) { g.fillStyle = ramp(v); g.fillRect(x0, Math.round(h * rhD), x1 - x0, Math.round((h + 1) * rhD) - Math.round(h * rhD)); } }
    }
    if (losArr) { // brown hatch = Earth hidden BY TERRAIN (as opposed to below the horizon, which stays black)
      const pc = document.createElement("canvas"); pc.width = pc.height = 8 * dsf; const pg = pc.getContext("2d");
      pg.strokeStyle = css("--horizon"); pg.globalAlpha = 0.85; pg.lineWidth = 1.6 * dsf;
      pg.beginPath(); pg.moveTo(0, 8 * dsf); pg.lineTo(8 * dsf, 0); pg.moveTo(-2 * dsf, 2 * dsf); pg.lineTo(2 * dsf, -2 * dsf); pg.moveTo(6 * dsf, 10 * dsf); pg.lineTo(10 * dsf, 6 * dsf); pg.stroke();
      g.fillStyle = g.createPattern(pc, "repeat");
      for (let d = 0; d < 365; d++) for (let h = 0; h < 24; h++) { const i = d * 24 + h; if (!(arr[i] > 0) && losArr[i] === "terrain_obstructed") g.fillRect(Math.round(d * cwD), Math.round(h * rhD), Math.round((d + 1) * cwD) - Math.round(d * cwD), Math.round(rhD)); }
    }
    return cv;
  }
  plot.appendChild(gridCanvas(P.sunV, sunRamp, ySunGrid));
  plot.appendChild(gridCanvas(P.earV, earRamp, yEarGrid, tl.earth.los));

  // ---------- SVG overlay: BK = fills and lines (under the cursor), FR = text, outlines, callouts (over the cursor) ----------
  const BK = [], FR = [];
  const T = (x, yy, txt, cls = "t-mut", sz = 11, extra = "") => {   // font-size must be inline style: a global CSS rule overrides the attribute
    let st = `font-size:${sz}px`;
    extra = extra.replace(/style="([^"]*)"/, (_, q) => { st += ";" + q; return ""; });
    return `<text x="${F(x)}" y="${F(yy)}" class="${cls}" ${extra} style="${st}">${txt}</text>`;
  };
  const Ln = (x1, y1, x2, y2, st) => `<line x1="${F(x1)}" y1="${F(y1)}" x2="${F(x2)}" y2="${F(y2)}" style="${st}"/>`;
  const stair = (r, gy) => {
    const d0 = Math.floor(r.i0 / 24), h0 = r.i0 % 24, d1 = Math.floor(r.i1 / 24), h1 = r.i1 % 24, x = xd, yy = (h) => gy + h * RH;
    let pts;
    if (d1 === d0) pts = [[x(d0), yy(h0)], [x(d0), yy(h1)], [x(d0 + 1), yy(h1)], [x(d0 + 1), yy(h0)]];
    else { pts = [[x(d0), yy(h0)], [x(d0), yy(24)], [x(d1), yy(24)]]; if (h1 > 0) pts.push([x(d1), yy(h1)], [x(d1 + 1), yy(h1)], [x(d1 + 1), yy(0)]); else pts.push([x(d1), yy(0)]); pts.push([x(d0 + 1), yy(0)], [x(d0 + 1), yy(h0)]); }
    return "M" + pts.map((p) => `${F(p[0])},${F(p[1])}`).join("L") + "Z";
  };
  const outline = (r, gy) => `<path d="${stair(r, gy)}" fill="none" style="stroke:var(--plate);stroke-width:4.2;stroke-linejoin:miter"/><path d="${stair(r, gy)}" fill="none" style="stroke:var(--fg-hot);stroke-width:1.7;stroke-linejoin:miter"/>`;
  const pill = (x, yy, txt, sz = 11.5) => { const w = Math.ceil(measure(txt, MONO(sz))) + 18; return { x, w, svg: `<rect x="${F(x)}" y="${F(yy)}" width="${w}" height="18" rx="3" style="fill:var(--fg-hot)"/>` + T(x + 9, yy + 12.8, txt, "mono", sz, 'style="fill:var(--on-fg);font-weight:600"') }; };
  const arrowDown = (x, yy) => `<path d="M${F(x - 3.5)},${F(yy - 5)}L${F(x)},${F(yy)}L${F(x + 3.5)},${F(yy - 5)}" style="stroke:var(--fg-hot);stroke-width:1.5;fill:none"/>`;
  const chevron = (x, yy, dir, tok) => `<path d="M${F(x - dir * 3)},${F(yy - 5)}L${F(x + dir * 3)},${F(yy)}L${F(x - dir * 3)},${F(yy + 5)}" style="stroke:var(${tok});stroke-width:1.8;fill:none;stroke-linecap:round;stroke-linejoin:round"/>`;
  // open arrowheads on windows that run into the edge of the period (instead of a bare ">=")
  const edgeArrows = (runs, yMid, tok) => {
    if (runs[0].touchesStart) FR.push(chevron(X0 - 4, yMid, -1, tok));
    if (runs[runs.length - 1].touchesEnd) FR.push(chevron(X0 + PW + 5, yMid, 1, tok));
  };
  // a number inside a bar / gap: horizontal if it fits, turned 90° if the span is narrow, omitted if even that does not fit
  const spanNum = (x0, x1, yTop, h, txt, style) => {
    const w = x1 - x0, tw = measure(txt, MONO(11)), cx0 = (x0 + x1) / 2, cy0 = yTop + h / 2;
    if (w - 4 >= tw) return T(cx0, cy0 + 4, txt, "mono", 11, `text-anchor="middle" style="${style};font-weight:600"`);
    if (w >= 13 && h - 2 >= tw) return `<text transform="translate(${F(cx0 + 4)} ${F(cy0)}) rotate(-90)" text-anchor="middle" class="mono" style="font-size:11px;${style};font-weight:600">${txt}</text>`;
    return "";
  };

  const DEFS = `<defs>
    <linearGradient id="gSun"><stop offset="0" stop-color="${sunRamp.lo}"/><stop offset="1" stop-color="${sunRamp.hi}"/></linearGradient>
    <linearGradient id="gEar"><stop offset="0" stop-color="${earRamp.lo}"/><stop offset="1" stop-color="${earRamp.hi}"/></linearGradient>
    <pattern id="hatchBrown" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" style="fill:var(--plate)"/><line x1="0" y1="0" x2="0" y2="6" style="stroke:var(--horizon);stroke-width:2.2"/></pattern>
  </defs>`;

  // month header + gridlines through every lane + bottom axis
  P.months.forEach((m) => {
    const x = xd(m.d0);
    FR.push(T(x + 4, yMonth + 12, m.label, "t-mut", 11), T(x + 4, yAxis + 12, m.label, "t-mut", 11));
    BK.push(Ln(x, yMonth + 3, x, yMonth + 15, "stroke:var(--control-line);stroke-width:1"), Ln(x, yAxis, x, yAxis + 4, "stroke:var(--control-line);stroke-width:1"));
    for (const [a, b] of [[ySunStrip, ySunGrid + GH], [yEarStrip, yEarGrid + GH], [yBoth, yNei + 18]]) BK.push(Ln(x, a, x, b, "stroke:var(--panel);stroke-opacity:.35;stroke-width:1"));
  });
  for (const gy of [ySunGrid, yEarGrid]) {
    for (const h of [0, 6, 12, 18, 24]) {
      FR.push(T(X0 - 5, gy + h * RH + 4, String(h).padStart(2, "0"), "t-mut mono", 11, 'text-anchor="end"'));
      if (h > 0 && h < 24) BK.push(Ln(X0, gy + h * RH, X0 + PW, gy + h * RH, "stroke:var(--panel);stroke-opacity:.22;stroke-width:1"));
    }
    FR.push(`<text transform="translate(14 ${gy + GH / 2}) rotate(-90)" text-anchor="middle" class="t-mut" style="font-size:11px">UTC hour</text>`);
  }
  const fit = (alts, maxW, font) => alts.find((t) => measure(t, font) <= maxW) ?? alts[alts.length - 1];
  const LEG_X = X0 + PW - 176;
  const legendRamp = (yy, gid) => `${T(LEG_X, yy + 12.5, "hidden", "t-mut", 11, 'text-anchor="end"')}<rect x="${LEG_X + 6}" y="${yy + 4}" width="12" height="9" rx="1" style="fill:var(--plate);stroke:var(--control-line)"/><rect x="${LEG_X + 22}" y="${yy + 4}" width="58" height="9" rx="1" fill="url(#${gid})"/>${T(LEG_X + 86, yy + 12.5, "fully visible", "t-mut", 11)}`;
  const strip = (hoursArr, yTop, tok) => {
    let d = "";
    for (let k = 0; k < 365; k++) { const hgt = (hoursArr[k] / 24) * SH; if (hgt > 0) d += `M${F(xd(k))},${F(yTop + SH)}h${F(DW + 0.15)}v${F(-hgt)}h${F(-(DW + 0.15))}z`; }
    BK.push(`<path d="${d}" style="fill:var(${tok});fill-opacity:.92"/>`, Ln(X0, yTop + SH + 0.5, X0 + PW, yTop + SH + 0.5, "stroke:var(--control-line);stroke-width:1"), Ln(X0, yTop + 0.5, X0 + PW, yTop + 0.5, "stroke:var(--line-strong);stroke-width:1;stroke-dasharray:2 3"));
    FR.push(T(X0 - 5, yTop + 9, "24", "t-mut mono", 11, 'text-anchor="end"'), `<text transform="translate(14 ${yTop + SH / 2 + 2}) rotate(-90)" text-anchor="middle" class="t-mut" style="font-size:11px">h/day</text>`);
  };

  // ============ SUN ============
  BK.push(`<rect x="${X0}" y="${ySunCap + 3}" width="10" height="10" rx="2" style="fill:var(--sun)"/>`);
  FR.push(T(X0 + 16, ySunCap + 12.5, "SUN", "t-sun", 13, 'style="font-weight:600;letter-spacing:1px"'));
  const sunCapMax = LEG_X - 44 - (X0 + 58) - 8;
  FR.push(T(X0 + 58, ySunCap + 12.5, fit([
    `share of the Sun's disc above the terrain skyline, by hour · ${rep.length} dark spells of ${days1(repMin)}–${days1(repMax)} d, one per lunar day (every ${repPeriod.toFixed(1)} d)`,
    `Sun's disc above the terrain skyline, by hour · ${rep.length} dark spells of ${days1(repMin)}–${days1(repMax)} d, about every ${repPeriod.toFixed(0)} d`,
    `share of the Sun's disc above the terrain skyline, by hour`], sunCapMax, SANS(12)), "t-mut", 12), legendRamp(ySunCap, "gSun"));
  // strip = daily hours lit = the windows ribbon row. Gold bars = windows; numbers = length in days; open arrow = continues past the edge of the year
  strip(P.sunHours, ySunStrip, "--sun");
  BK.push(`<rect data-pin="3" data-pin-at="tr" x="${X0}" y="${ySunStrip}" width="${PW}" height="${SH}" fill="none"/>`);
  for (const r of P.sunBright.runs) if (r.hours >= 120) FR.push(spanNum(xt(r.startMs), xt(r.endMs), ySunStrip, SH, days1(r.hours), "fill:var(--on-fg)"));
  for (const r of P.sunDark.runs) {
    if (r.hours < 120) continue;
    const a = xt(r.startMs), b = xt(r.endMs), cxm = (a + b) / 2, cy0 = ySunStrip + SH / 2;
    if (r.hours >= 0.5 * dk.hours && b - a >= 44) FR.push(T(cxm, cy0 - 1.5, `${days1(r.hours)} d`, "mono t-hot halo-plate", 12, 'text-anchor="middle" style="font-weight:600"'), T(cxm, cy0 + 12.5, "dark", "t-mut halo-plate", 11, 'text-anchor="middle"'));
    else FR.push(spanNum(a, b, ySunStrip, SH, days1(r.hours), "fill:var(--muted)"));
  }
  edgeArrows(P.sunBright.runs, ySunStrip + SH / 2, "--sun"); edgeArrows(P.sunDark.runs, ySunStrip + SH / 2, "--control-line");
  // longest dark spell: outline in strip + grid, pill with dates
  const dkx0 = xd(Math.floor(dk.i0 / 24)), dkx1 = xd(Math.floor(dk.i1 / 24) + (dk.i1 % 24 > 0 ? 1 : 0)), dkMid = (dkx0 + dkx1) / 2;
  FR.push(outline(dk, ySunGrid), `<rect x="${F(dkx0)}" y="${ySunStrip - 2}" width="${F(dkx1 - dkx0)}" height="${SH + 4}" fill="none" style="stroke:var(--fg-hot);stroke-width:1.6"/>`);
  {   // callout row: dark-spell pill (over its gap) + bright-spell label (right), kept apart by measurement
    const dkLab = `Longest dark spell: ${dkD} days · ${fmtDT(dk.startMs)} → ${fmtDT(dk.endMs)} UTC`, dkW = Math.ceil(measure(dkLab, MONO(11.5))) + 18;
    const px = clamp(dkMid - dkW / 2, X0, X0 + PW - dkW);
    const cens = br.touchesEnd, bd = days1(br.hours);
    const brLab = [`Longest bright spell: ${bd} d from ${fmtDT(br.startMs)}${cens ? ", still lit at year end" : ""}`, `Longest bright spell: ${bd} d${cens ? ", still lit at year end" : ""}`, `Longest bright: ${bd} d${cens ? "+" : ""}`]
      .find((t) => X0 + PW - measure(t, MONO(11.5)) >= px + dkW + 14) ?? `Longest bright: ${bd} d`;
    const dkP = pill(px, ySunCall, dkLab);
    FR.push(Ln(dkMid, ySunCall + 18, dkMid, ySunStrip - 3, "stroke:var(--fg-hot);stroke-width:1.5"), arrowDown(dkMid, ySunStrip - 2), dkP.svg.replace("<rect", '<rect data-pin="4"'));
    const bx0 = xt(br.startMs), bx1 = xt(br.endMs), by = ySunCall + 21;
    FR.push(`<path d="M${F(bx0)},${by + 3}V${by}H${F(bx1 - 0.5)}${cens ? "" : `V${by + 3}`}" style="stroke:var(--sun);stroke-width:1.6;fill:none"/>`);
    if (cens) FR.push(`<path d="M${F(bx1 - 6)},${by - 4}L${F(bx1 - 0.5)},${by}L${F(bx1 - 6)},${by + 4}" style="stroke:var(--sun);stroke-width:1.6;fill:none"/>`);
    FR.push(T(X0 + PW, ySunCall + 12.5, brLab, "t-sun mono halo", 11.5, 'text-anchor="end" style="font-weight:600"'));
  }
  // flat-Moon comparison row: what the same year would look like with a flat 0° horizon
  {
    const a = xt(flatRun.startMs), b = xt(flatRun.endMs), lab = `flat Moon, no terrain: dark ${flatDarkD} d (${rng(flatRun.startMs, flatRun.endMs)})`, tw = measure(lab, SANS(12, 600));
    BK.push(`<rect data-pin="5" data-pin-at="tl" x="${F(a)}" y="${ySunFlat}" width="${F(b - a)}" height="15" rx="2" style="fill:color-mix(in srgb, var(--control-line) 14%, transparent);stroke:var(--fg-press);stroke-width:1.5;stroke-dasharray:1.5 3.5;stroke-linecap:round"/>`);
    if (tw + 14 <= b - a) FR.push(T((a + b) / 2, ySunFlat + 11.5, lab, "t-hot halo-plate", 12, 'text-anchor="middle" style="font-weight:600"'));
    else FR.push(T(b + 8, ySunFlat + 11.5, lab, "t-fg", 12, 'style="font-weight:600"'));
  }

  // ============ EARTH ============
  BK.push(`<rect x="${X0}" y="${yEarCap + 3}" width="10" height="10" rx="2" style="fill:var(--earth)"/>`);
  FR.push(T(X0 + 16, yEarCap + 12.5, "EARTH", "t-earth", 13, 'style="font-weight:600;letter-spacing:1px"'));
  const earKeyW = 408, earCapMax = X0 + PW - earKeyW - (X0 + 74) - 8;
  FR.push(T(X0 + 74, yEarCap + 12.5, fit([
    `share of the Earth's disc in line of sight · always at azimuth ${P.earSky.azMin.toFixed(0)}–${P.earSky.azMax.toFixed(0)}° (${compass16((P.earSky.azMin + P.earSky.azMax) / 2)}) · ${P.earVisible.runs.length} passes, one every ${P.earPeriodD.toFixed(1)} d`,
    `Earth's disc in line of sight · always at azimuth ${P.earSky.azMin.toFixed(0)}–${P.earSky.azMax.toFixed(0)}° · ${P.earVisible.runs.length} passes, one every ${P.earPeriodD.toFixed(1)} d`,
    `share of the Earth's disc in line of sight`], earCapMax, SANS(12)), "t-mut", 12));
  {  // three-state key (no new hue): solid blue = in line of sight · grey outline = below the geometric horizon · brown hatch = blocked by terrain
    let kx = X0 + PW - earKeyW;
    BK.push(`<rect data-pin="6" data-pin-at="tl" x="${kx - 4}" y="${yEarCap}" width="${earKeyW + 4}" height="18" fill="none"/>`);
    const item = (sw, txt) => { const w = measure(txt, SANS(11)); const s = `${sw(kx)}${T(kx + 19, yEarCap + 12.5, txt, "t-mut", 11)}`; kx += 19 + w + 12; return s; };
    FR.push(item((x) => `<rect x="${x}" y="${yEarCap + 4}" width="14" height="9" rx="1" style="fill:var(--earth)"/>`, "in line of sight"),
      item((x) => `<rect x="${x + 0.5}" y="${yEarCap + 4.5}" width="13" height="8" rx="1" style="fill:none;stroke:var(--control-line)"/>`, `below the horizon ${thin(P.los.below_geometric_horizon)} h`),
      item((x) => `<rect x="${x}" y="${yEarCap + 4}" width="14" height="9" fill="url(#hatchBrown)" style="stroke:var(--horizon)"/>`, `blocked by terrain ${thin(P.los.terrain_obstructed)} h`));
  }
  strip(P.earHours, yEarStrip, "--earth");
  { // terrain-blocked hours (brown hatch) — none at this site, drawn when present
    let d = "";
    for (let k = 0; k < 365; k++) { const hgt = (P.obsHours[k] / 24) * SH; if (hgt > 0) d += `M${F(xd(k))},${F(yEarStrip + SH)}h${F(DW + 0.15)}v${F(-hgt)}h${F(-(DW + 0.15))}z`; }
    if (d) BK.push(`<path d="${d}" fill="url(#hatchBrown)" style="stroke:none"/>`);
  }
  for (const r of P.earVisible.runs) if (r.hours >= 120) FR.push(spanNum(xt(r.startMs), xt(r.endMs), yEarStrip, SH, days1(r.hours), "fill:var(--on-fg)"));
  for (const r of P.earHidden.runs) {
    if (r.hours < 24) continue;
    const a = xt(r.startMs), b = xt(r.endMs);
    BK.push(`<rect x="${F(a + 0.5)}" y="${yEarStrip + 0.5}" width="${F(Math.max(1, b - a - 1))}" height="${SH - 1}" fill="none" style="stroke:var(--control-line);stroke-width:1;stroke-opacity:.9"/>`);
    if (r.hours >= 120 && r !== eh) FR.push(spanNum(a, b, yEarStrip, SH, days1(r.hours), "fill:var(--muted)"));
  }
  edgeArrows(P.earVisible.runs, yEarStrip + SH / 2, "--earth"); edgeArrows(P.earHidden.runs, yEarStrip + SH / 2, "--control-line");
  {
    const ex0 = xd(Math.floor(eh.i0 / 24)), ex1 = xd(Math.floor(eh.i1 / 24) + (eh.i1 % 24 > 0 ? 1 : 0)), emid = (ex0 + ex1) / 2;
    FR.push(outline(eh, yEarGrid), `<rect x="${F(ex0)}" y="${yEarStrip - 2}" width="${F(ex1 - ex0)}" height="${SH + 4}" fill="none" style="stroke:var(--fg-hot);stroke-width:1.6"/>`);
    FR.push(T(emid, yEarStrip + SH / 2 + 4, days1(eh.hours), "mono t-hot", 11, 'text-anchor="middle" style="font-weight:600"'));
    const gl = `Longest gap: ${ehD} days · ${fmtDT(eh.startMs)} → ${fmtDT(eh.endMs)} UTC`, gW = Math.ceil(measure(gl, MONO(11.5))) + 18, gp = pill(clamp(emid - 120, X0, X0 + PW - gW), yEarCall, gl);
    FR.push(Ln(emid, yEarCall + 18, emid, yEarStrip - 3, "stroke:var(--fg-hot);stroke-width:1.5"), arrowDown(emid, yEarStrip - 2), gp.svg);
    const vx0 = xt(ev.startMs), vx1 = xt(ev.endMs), vy = yEarCall + 15;
    const vls = [`Longest in view: ${evD} days (${rng(ev.startMs, ev.endMs)})`, `Longest in view: ${evD} d (${rng(ev.startMs, ev.endMs)})`, `Longest in view: ${evD} d`];
    let place = null;
    for (const t of vls) { const w = measure(t, MONO(11.5)); if (vx1 + 8 + w <= X0 + PW) { place = [t, "right"]; break; } if (vx0 - 8 - w >= gp.x + gp.w + 12) { place = [t, "left"]; break; } }
    place ??= [vls[2], "left"];
    FR.push(`<path d="M${F(vx0)},${vy + 6}V${vy}H${F(vx1)}V${vy + 6}" style="stroke:var(--earth);stroke-width:1.6;fill:none"/>`,
      place[1] === "right" ? T(vx1 + 8, vy + 4, place[0], "t-earth mono halo", 11.5, 'style="font-weight:600"') : T(vx0 - 8, vy + 4, place[0], "t-earth mono halo", 11.5, 'text-anchor="end" style="font-weight:600"'));
  }

  // ============ BOTH / NEITHER (from the two series) ============
  FR.push(T(X0, yTogCap + 13, "BOTH AVAILABLE", "t-hot", 13, 'style="font-weight:600;letter-spacing:1px"'),
    T(X0 + 128, yTogCap + 13, `Sun and Earth together ${bothPct} of hours · longest ${boD} d (${rng(bo.startMs, bo.endMs)})`, "t-fg mono", 11.5, 'style="font-weight:600"'),
    T(X0 + PW, yTogCap + 13, `NEITHER ${neiPct} · longest ${neD} d (${rng(ne.startMs, ne.endMs)})`, "t-mut mono", 11.5, 'text-anchor="end" style="font-weight:600"'),
    T(X0 - 5, yBoth + 13, "both", "t-mut", 11, 'text-anchor="end"'), T(X0 - 5, yNei + 13, "neither", "t-mut", 11, 'text-anchor="end"'));
  BK.push(`<rect data-pin="7" data-pin-at="tl" x="${X0}" y="${yBoth}" width="${PW}" height="18" style="fill:var(--plate)"/><rect x="${X0}" y="${yNei}" width="${PW}" height="18" style="fill:var(--plate)"/>`);
  for (const r of P.both.runs) {
    const a = xt(r.startMs), b = xt(r.endMs);
    BK.push(`<rect x="${F(a)}" y="${yBoth}" width="${F(Math.max(0.8, b - a))}" height="18" style="fill:var(--fg-press);fill-opacity:.72"/>`);
    if (r.hours >= 120) FR.push(spanNum(a, b, yBoth, 18, days1(r.hours), "fill:var(--on-fg)"));
  }
  for (const r of P.neither.runs) {
    const a = xt(r.startMs), b = xt(r.endMs), big = r === ne;
    BK.push(`<rect x="${F(a + 0.5)}" y="${yNei + 0.5}" width="${F(Math.max(1.2, b - a - 1))}" height="17" fill="none" style="stroke:${big ? "var(--fg-hot)" : "var(--control-line)"};stroke-width:${big ? 1.7 : 1}"/>`);
    if (r.hours >= 120) FR.push(spanNum(a, b, yNei, 18, days1(r.hours), big ? "fill:var(--fg-hot)" : "fill:var(--muted)"));
  }
  edgeArrows(P.both.runs, yBoth + 9, "--fg-press");

  // ============ cursor (broken around the caption rows so it never cuts through text) + scrub bar ============
  const cx = xt(curMs + HOUR / 2), cd = Math.floor(cur / 24), ch = cur % 24;
  const CUR = [];
  for (const [a, b] of [[ySunGrid - 3, ySunGrid + GH], [yEarGrid - 3, yEarGrid + GH], [yBoth - 2, yNei + 20], [yAxis, yScrub + 6]]) CUR.push(Ln(cx, a, cx, b, "stroke:var(--plate);stroke-width:4.4;stroke-opacity:.85"), Ln(cx, a, cx, b, "stroke:var(--fg-hot);stroke-width:1.6"));
  for (const gy of [ySunGrid, yEarGrid]) CUR.push(`<rect x="${F(xd(cd) - 1.5)}" y="${F(gy + ch * RH - 1.5)}" width="${F(DW + 3)}" height="${RH + 3}" fill="none" style="stroke:var(--plate);stroke-width:3"/><rect x="${F(xd(cd) - 1.5)}" y="${F(gy + ch * RH - 1.5)}" width="${F(DW + 3)}" height="${RH + 3}" fill="none" style="stroke:var(--fg-hot);stroke-width:1.4"/>`);
  {
    const ty = yScrub + 14, cl = `${fmtDT(curMs)} UTC`, cw2 = Math.ceil(measure(cl, MONO(12))) + 22;
    BK.push(`<rect x="${X0}" y="${ty - 2}" width="${PW}" height="4" rx="2" style="fill:var(--line-strong)"/><rect x="${X0}" y="${ty - 2}" width="${F(cx - X0)}" height="4" rx="2" style="fill:var(--control-line)"/>`);
    FR.push(`<rect x="${F(cx - cw2 / 2)}" y="${ty - 11}" width="${cw2}" height="22" rx="11" style="fill:var(--fg-hot);stroke:var(--plate);stroke-width:2"/>`,
      T(cx, ty + 4.2, cl, "mono", 12, 'text-anchor="middle" style="fill:var(--on-fg);font-weight:600"'), T(X0 - 5, ty + 4, "cursor", "t-mut", 11, 'text-anchor="end"'), (() => { const ht = "drag the thumb or click any bar", hw = Math.ceil(measure(ht, SANS(12))) + 14; return `<rect x="${F(X0 + PW - hw - 4)}" y="${ty - 9}" width="${hw + 8}" height="18" rx="3" style="fill:var(--panel)"/>` + T(X0 + PW - 11, ty + 4.5, ht, "t-mut", 12, 'text-anchor="end"'); })());
  }
  plot.insertAdjacentHTML("beforeend", `<svg width="${CW}" height="${CAL_H}" viewBox="0 0 ${CW} ${CAL_H}" role="img" aria-label="Sun and Earth availability by day and UTC hour">${DEFS}${BK.join("")}${CUR.join("")}${FR.join("")}</svg>`);

  // ---------- jump chips (HTML, product button style) ----------
  const jb = (label, ms, cls = "") => `<span class="btn small ${cls}">${label}${ms ? `<i>${fmtDT(ms)}</i>` : ""}</span>`;
  document.getElementById("jumps").innerHTML = `<span class="jl">Jump to</span>
    ${jb("−1 d", 0, "step")}${jb("+1 d", 0, "step")}<span class="sep"></span>
    ${jb("Next Sun window ▸", nextSun?.startMs)}${jb("Next dark spell ▸", nextDark?.startMs)}${jb("Next Earth rise ▸", nextEarth?.startMs)}
    <span class="grow"></span><span class="btn small play"><svg width="10" height="11" viewBox="0 0 10 11" aria-hidden="true"><path d="M1 1 9 5.5 1 10Z" fill="currentColor"/></svg>Play</span>
    <span class="segmented speed" role="group" aria-label="Speed (simulated time per real second)" title="Planned: Play and speed, as in the live app"><button aria-pressed="false">1h/s</button><button aria-pressed="true">6h/s</button><button aria-pressed="false">1d/s</button><button aria-pressed="false">5d/s</button></span>`;

  // ---------- at-cursor card ----------
  const dS = discScale(tl, cur), sf = discFigure(tl, "sun", cur, { size: 148, uid: "sun", S: dS }), ef = discFigure(tl, "earth", cur, { size: 148, uid: "earth", S: dS });
  const inDark = runAt(P.sunDark.runs, curMs);
  document.getElementById("atc").innerHTML = `
    <div class="atc-head"><b>At ${fmtDT(curMs)} UTC</b><span class="dim">${inDark ? `inside the longest dark spell · ` : ""}hourly sample, not interpolated · day ${cd + 1} of 365 · discs drawn against the real skyline, same scale for both (1° bars)</span></div>
    <div class="atc-body">
      <div class="body2" data-pin="9" data-pin-at="tl">${sf.html}${readoutHTML(tl, "sun", cur)}</div>
      <div class="body2">${ef.html}${readoutHTML(tl, "earth", cur)}</div>
    </div>`;
  document.getElementById("foot").innerHTML = `
    <div class="howto" data-clip data-pin="10" data-pin-at="tl"><span><b>How to read this.</b> One column = one day of 2027, one row = one UTC hour; bright = above the terrain skyline, black = hidden. A number is a length in days, an open arrow ▸ means "continues past the edge of the year", a white outline marks the longest outage. Bands are vertical because a lunar day lasts about a month.</span></div>
    <div class="honest" data-clip><b>Honest by design.</b> Earth visibility is geometric line of sight only, not a radio link. Skyline = terrain horizon from the 240 m LOLA model (smaller features are not resolved). Coordinates are DEM tile centres, not landing points. "Together" and "neither" are arithmetic on the two series.</div>`;

  // ---------- numbers for the critic / board composer ----------
  const rect = root.getBoundingClientRect();
  const pins = {};
  for (const el of root.querySelectorAll("[data-pin]")) {
    const r = el.getBoundingClientRect(), at = el.getAttribute("data-pin-at") || "c";
    const px = at === "tr" ? r.right - 12 : at === "tl" ? r.left + 12 : at === "l" ? r.left : r.left + r.width / 2, py = at === "c" ? r.top + r.height / 2 : r.top + 14;
    pins[el.getAttribute("data-pin")] = { x: +((px - rect.left) / rect.width).toFixed(4), y: +((py - rect.top) / rect.height).toFixed(4) };
  }
  console.log("NUM " + JSON.stringify({ site: nm, sunPct, earPct, bothPct, neiPct, sunHrs, delta: delta.toFixed(2), flatPct: pctS(P.api.sunFlatFrac), dark: [dkD, fmtDT(dk.startMs), fmtDT(dk.endMs)], bright: [days1(br.hours), fmtDT(br.startMs), br.touchesEnd],
    earVis: [evD, fmtDT(ev.startMs), fmtDT(ev.endMs)], earGap: [ehD, fmtDT(eh.startMs), fmtDT(eh.endMs)], neither: [neD, fmtDT(ne.startMs), fmtDT(ne.endMs)], both: [boD, fmtDT(bo.startMs), fmtDT(bo.endMs)],
    flatDarkD, flatRun: [fmtDT(flatRun.startMs), fmtDT(flatRun.endMs), days1(flatRun.hours)], rep: rep.map((r) => days1(r.hours)), repPeriod: repPeriod.toFixed(2), earPeriod: P.earPeriodD.toFixed(2), earPasses: P.earVisible.runs.length, los: P.los,
    sunWindows: P.sunBright.runs.length, skyBelowZero: P.skyBelowZero, earSky: P.earSky, nextSun: nextSun && fmtDT(nextSun.startMs), nextDark: nextDark && fmtDT(nextDark.startMs), nextEarth: nextEarth && fmtDT(nextEarth.startMs),
    cursor: { when: fmtDT(curMs), sun: bodyAt(tl, "sun", cur), earth: bodyAt(tl, "earth", cur) }, calH: CAL_H, stage: [rect.width, rect.height] }));
  console.log("PINS " + JSON.stringify(pins));
  await document.fonts.ready;
  qa(root, { label: "2d" });
  window.__READY__ = true;
  return P;
}
