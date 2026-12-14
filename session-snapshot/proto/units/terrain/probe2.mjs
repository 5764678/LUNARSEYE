import fs from "node:fs";
const D = "/tmp/claude-0/s/394161030896/scratchpad/data/";
const raw = fs.readFileSync(D + "raw/ldem_75s_240m.img");
const i16 = new Int16Array(raw.buffer, raw.byteOffset, raw.byteLength / 2);
console.log("raw int16 count", i16.length, "sqrt", Math.sqrt(i16.length));
const wb = fs.readFileSync(D + "ldem-wide-480m.i16");
const wide = new Int16Array(wb.buffer, wb.byteOffset, wb.byteLength / 2);
const N = 1906, M = 3812;
// compare wide[i,j] with mean of raw 2x2 * 0.5
let se = 0, cnt = 0, maxe = 0, se2 = 0;
for (let i = 100; i < N - 100; i += 7) for (let j = 100; j < N - 100; j += 7) {
  const a = i16[(2 * i) * M + 2 * j], b = i16[(2 * i) * M + 2 * j + 1], c = i16[(2 * i + 1) * M + 2 * j], d = i16[(2 * i + 1) * M + 2 * j + 1];
  const m = 0.5 * (a + b + c + d) / 4;
  const e = m - wide[i * N + j];
  se += e * e; cnt++; maxe = Math.max(maxe, Math.abs(e));
  // alt: flipped rows
  const a2 = i16[(M - 1 - 2 * i) * M + 2 * j], b2 = i16[(M - 1 - 2 * i) * M + 2 * j + 1], c2 = i16[(M - 2 - 2 * i) * M + 2 * j], d2 = i16[(M - 2 - 2 * i) * M + 2 * j + 1];
  const e2 = 0.5 * (a2 + b2 + c2 + d2) / 4 - wide[i * N + j]; se2 += e2 * e2;
}
console.log("rms (direct 2x2 mean *0.5) vs wide:", Math.sqrt(se / cnt).toFixed(3), "max", maxe.toFixed(2), " rms if rows flipped:", Math.sqrt(se2 / cnt).toFixed(2));
let lo = 1e9, hi = -1e9; for (let k = 0; k < i16.length; k += 11) { lo = Math.min(lo, i16[k]); hi = Math.max(hi, i16[k]); }
console.log("raw DN range (sampled)", lo, hi, "-> m", lo * 0.5, hi * 0.5);
// centre pixel region
console.log("centre values", i16[1905 * M + 1905] * .5, i16[1905 * M + 1906] * .5, i16[1906 * M + 1905] * .5, i16[1906 * M + 1906] * .5);
