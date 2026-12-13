// units/timeline/sites.js — "Same calendar, three skylines": the redesigned Sun & Earth calendar (compact) at the app's three demo sites on ONE shared time axis.
// Same data and definitions as cal2d.js (prep() from calc.js); every number is computed from the real timeline JSON.
import { prep, fmtD, fmtDT, days1, pctS, measure, DAY, HOUR } from "./calc.js";
import { makeRamp } from "./cal2d.js";
import { qa } from "./qa.js";

const css = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
const X0 = 308, PW = 812, DW = PW / 365, SRH = 4, ERH = 2, SGH = 24 * SRH, EGH = 24 * ERH;

export async function buildSites(o) {
  const Ps = [];
  for (const k of o.sites) Ps.push(await prep(k));
  const sunRamp = makeRamp("--sun"), earRamp = makeRamp("--earth");
  const root = document.getElementById("stage"); root.setAttribute("data-clip", "");
  const dsf = window.devicePixelRatio || 1;
  const rng = (a, b) => `${fmtD(a)} → ${fmtD(b)}`;
  const byDark = [...Ps].sort((a, b) => b.sunDark.longest.hours - a.sunDark.longest.hours);
  const lead = byDark[0], lowest = byDark[byDark.length - 1], hero = Ps[0];
  const sentence = `The skyline decides how long the Sun stays away: the longest dark spell is <b class="nw">${days1(byDark[0].sunDark.longest.hours)} days</b> at ${byDark[0].tl.site.name}, <b class="nw">${days1(byDark[1].sunDark.longest.hours)} days</b> at ${byDark[1].tl.site.name} and <b class="nw">${days1(byDark[2].sunDark.longest.hours)} days</b> at ${byDark[2].tl.site.name}.`;

  const BH = 20 + SGH + 5 + EGH + 18; // block height
  const BLK = [];
  const months = hero.months;
  Ps.forEach((P, bi) => {
    const { tl } = P, dk = P.sunDark.longest, eh = P.earHidden.longest, nm = tl.site.name;
    const isHero = bi === 0;
    const top = 12 + bi * (BH + 14);
    const xt = (ms) => X0 + ((ms - tl.startMs) / DAY) * DW;
    const cv = (arr, ramp, y, rh) => {
      const c = document.createElement("canvas"); c.width = Math.round(PW * dsf); c.height = 24 * rh * dsf; c.style.cssText = `left:${X0}px;top:${y}px;width:${PW}px;height:${24 * rh}px`;
      const g = c.getContext("2d"); g.fillStyle = ramp.zero; g.fillRect(0, 0, c.width, c.height);
      const cw = DW * dsf, rhd = rh * dsf;
      for (let d = 0; d < 365; d++) { const x0 = Math.round(d * cw), x1 = Math.round((d + 1) * cw); for (let h = 0; h < 24; h++) { const v = arr[d * 24 + h]; if (v > 0) { g.fillStyle = ramp(v); g.fillRect(x0, Math.round(h * rhd), x1 - x0, Math.round((h + 1) * rhd) - Math.round(h * rhd)); } } }
      return c;
    };
    const ySun = top + 20, yEar = ySun + SGH + 5;
    const sunPct = pctS(P.api.sunFrac), earPct = pctS(P.api.earFrac);
    const el = document.createElement("div"); el.className = "sblk"; el.style.cssText = `top:${top}px;height:${BH}px`;
    el.innerHTML = `<div class="sinfo">
        <div class="sname"><b>${nm}</b>${isHero ? `<span class="same">site of the calendar on the previous picture</span>` : ""}</div>
        <div class="scoord">${Math.abs(tl.site.latitude_deg).toFixed(3)}°S ${tl.site.longitude_deg.toFixed(3)}°E · DEM tile centre</div>
        <div class="srow"><span class="sk">Sun above skyline</span><b class="sun-text">${sunPct}</b></div>
        <div class="srow"><span class="sk">Longest dark spell</span><b>${days1(dk.hours)}<small> d</small></b></div>
        <div class="srow"><span class="sk">Earth in line of sight</span><b class="earth-text">${earPct}</b></div>
      </div>`;
    root.querySelector("#sbody").appendChild(el);
    const cvs = document.createElement("div"); cvs.className = "scv"; cvs.style.cssText = `top:${top}px;height:${BH}px`;
    cvs.append(cv(P.sunV, sunRamp, 20, SRH), cv(P.earV, earRamp, 20 + SGH + 5, ERH));
    root.querySelector("#sbody").appendChild(cvs);
    // svg overlay for this block (coordinates relative to the block top)
    const S = [];
    const gl = months.map((m) => `<line x1="${X0 + m.d0 * DW}" x2="${X0 + m.d0 * DW}" y1="20" y2="${20 + SGH + 5 + EGH}" style="stroke:#fff;stroke-opacity:.16;stroke-width:1"/>`).join("");
    S.push(gl);
    // row tags at the left of the grids
    S.push(`<text x="${X0 - 8}" y="${20 + SGH / 2 + 4}" text-anchor="end" class="mono" style="font-size:12px;font-weight:600;fill:var(--sun)">SUN</text><text x="${X0 - 8}" y="${yEar - top + EGH / 2 + 4}" text-anchor="end" class="mono" style="font-size:12px;font-weight:600;fill:var(--earth)">EARTH</text>`);
    // longest dark spell: white outline + label pill above (clamped into the plate)
    const xa = xt(dk.startMs), xb = xt(dk.endMs);
    S.push(`<rect x="${xa}" y="20" width="${xb - xa}" height="${SGH}" style="fill:none;stroke:#020305;stroke-width:4"/><rect x="${xa}" y="20" width="${xb - xa}" height="${SGH}" style="fill:none;stroke:#fff;stroke-width:2"/>`);
    const lab = `Longest dark spell: ${days1(dk.hours)} days · ${fmtDT(dk.startMs)} → ${fmtDT(dk.endMs)} UTC`;
    const lw = measure(lab, '600 12.5px "IBM Plex Mono"') + 16, lx = Math.max(X0, Math.min(X0 + PW - lw, (xa + xb) / 2 - lw / 2));
    S.push(`<rect x="${lx}" y="0" width="${lw}" height="19" rx="3" style="fill:var(--fg-hot)"/><text x="${lx + 8}" y="14" class="mono" style="font-size:12.5px;font-weight:600;fill:#05070a">${lab}</text>`);
    S.push(`<path d="M${(xa + xb) / 2} 19L${(xa + xb) / 2 - 4} 19L${(xa + xb) / 2} 24L${(xa + xb) / 2 + 4} 19Z" style="fill:var(--fg-hot)"/>`);
    // Earth: longest gap outline + small tag under the grid
    const ea = xt(eh.startMs), eb = xt(eh.endMs);
    S.push(`<rect x="${ea}" y="${yEar - top}" width="${eb - ea}" height="${EGH}" style="fill:none;stroke:#020305;stroke-width:3.5"/><rect x="${ea}" y="${yEar - top}" width="${eb - ea}" height="${EGH}" style="fill:none;stroke:#fff;stroke-width:1.6"/>`);
    const el2 = `Earth's longest gap: ${days1(eh.hours)} d (${rng(eh.startMs, eh.endMs)})`;
    S.push(`<text x="${X0 + PW}" y="${yEar - top + EGH + 14}" text-anchor="end" style="font-size:13px;fill:var(--fg-press)">${el2}</text>`);
    S.push(`<text x="${X0}" y="${yEar - top + EGH + 14}" style="font-size:13px;fill:var(--fg-press)">${P.sunBright.runs.length} sunlit windows · ${P.earVisible.runs.length} Earth passes · flat-Moon dark spell would be ${(P.api.sunFlatLongestHiddenS / 86400).toFixed(1)} d</text>`);
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg"); svg.setAttribute("class", "sov"); svg.setAttribute("width", 1120); svg.setAttribute("height", BH); svg.style.top = top + "px"; svg.innerHTML = S.join("");
    root.querySelector("#sbody").appendChild(svg);
    BLK.push({ nm, dark: [days1(dk.hours), fmtDT(dk.startMs), fmtDT(dk.endMs)], sun: sunPct, earth: earPct, gap: [days1(eh.hours), rng(eh.startMs, eh.endMs)], flat: (P.api.sunFlatLongestHiddenS / 86400).toFixed(1), bright: P.sunBright.runs.length, passes: P.earVisible.runs.length });
  });
  // shared month axis under the last block
  const axTop = 12 + Ps.length * (BH + 14) - 6;
  const ax = document.createElementNS("http://www.w3.org/2000/svg", "svg"); ax.setAttribute("class", "sov"); ax.setAttribute("width", 1120); ax.setAttribute("height", 20); ax.style.top = axTop + "px";
  ax.innerHTML = months.map((m) => `<line x1="${X0 + m.d0 * DW}" x2="${X0 + m.d0 * DW}" y1="0" y2="5" style="stroke:var(--control-line)"/><text x="${X0 + m.d0 * DW + 3}" y="16" style="font-size:12px;fill:var(--fg-press)" class="mono">${m.label}</text>`).join("");
  root.querySelector("#sbody").appendChild(ax);
  root.querySelector("#sbody").style.height = axTop + 22 + "px";
  root.querySelector("#sentence").innerHTML = sentence;
  console.log("NUM " + JSON.stringify({ sites: BLK, order: byDark.map((p) => p.tl.site.name) }));
  await document.fonts.ready;
  qa(root, { label: "sites" });
  window.__READY__ = true;
}
