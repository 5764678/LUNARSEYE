// Shared helpers for the FUN-lens playtests. Read-only GETs against the live site, one page at a time.
import { createRequire } from "node:module";
import fs from "node:fs";
const require = createRequire("/opt/node22/lib/node_modules/");
export const { chromium } = require("playwright");
export const BASE = "https://lunarseye.onrender.com";
export const OUT = "/tmp/claude-0/s/394161030896/scratchpad/lens/fun";
export const GL = [
  "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist",
  "--no-sandbox", "--enable-webgl", "--use-gl=angle",
];
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** A think-aloud session: every step is timestamped relative to session start. */
export class Session {
  constructor(name, page) {
    this.name = name; this.page = page; this.t0 = Date.now(); this.log = []; this.n = 0;
  }
  now() { return (Date.now() - this.t0) / 1000; }
  async think(ms, note) { if (note) this.add("think", note, {}); await sleep(ms); }
  add(kind, text, extra = {}) {
    const row = { t: +this.now().toFixed(2), kind, text, ...extra };
    this.log.push(row);
    console.log(`[${this.name} +${row.t.toFixed(1)}s] ${kind}: ${text}${extra.shot ? " -> " + extra.shot : ""}`);
    return row;
  }
  async shot(label, opts = {}) {
    this.n += 1;
    const file = `${OUT}/shots/${this.name}-${String(this.n).padStart(2, "0")}-${label}.png`;
    await this.page.screenshot({ path: file, fullPage: !!opts.full, clip: opts.clip });
    return file;
  }
  /** Run an action, then screenshot; returns the log row. */
  async step(text, fn, { label, wait = 400, shot = true, extra = {} } = {}) {
    const t1 = this.now();
    let result;
    try { result = await fn(); } catch (e) { this.add("error", `${text}: ${String(e).slice(0, 160)}`); }
    await sleep(wait);
    const anims = await this.page.evaluate(() => document.getAnimations().length).catch(() => -1);
    const file = shot ? await this.shot(label ?? "step") : undefined;
    return this.add("step", text, { acted_at: +t1.toFixed(2), css_animations_running: anims, shot: file, result, ...extra });
  }
  save() { fs.writeFileSync(`${OUT}/${this.name}.json`, JSON.stringify(this.log, null, 2)); }
}

export async function launch({ mobile = false, width = 1440, height = 900, dsf = 1, extraArgs = [] } = {}) {
  const browser = await chromium.launch({ args: [...GL, ...extraArgs] });
  const ctx = await browser.newContext({
    viewport: mobile ? { width: 390, height: 844 } : { width, height },
    deviceScaleFactor: dsf, isMobile: mobile, hasTouch: mobile, serviceWorkers: "block",
    userAgent: undefined,
  });
  return { browser, ctx };
}
