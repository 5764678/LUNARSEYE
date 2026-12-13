// Read-only probe #3: loading sequence, focus ring on segmented control and chips, 'no sites' empty state, 90d window, tag legend search.
import { createRequire } from "node:module";
const require = createRequire("/opt/node22/lib/node_modules/");
const { chromium } = require("playwright");
const BASE = "https://lunarseye.onrender.com";
const OUT = "/tmp/claude-0/s/394161030896/scratchpad/work-compare-data-brand";
const browser = await chromium.launch({ args: ["--no-sandbox"] });

// a. loading sequence (fresh context, slowed network for the API only)
{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  await page.route("**/api/v1/compare**", async (route) => { await new Promise((r) => setTimeout(r, 2500)); await route.continue(); });
  await page.route("**/api/v1/sites", async (route) => { await new Promise((r) => setTimeout(r, 900)); await route.continue(); });
  const t0 = Date.now();
  page.goto(BASE + "/compare", { waitUntil: "commit" });
  for (const ms of [250, 1200, 2200]) {
    await page.waitForTimeout(Math.max(0, ms - (Date.now() - t0)));
    await page.screenshot({ path: `${OUT}/load-${ms}.png` });
  }
  await page.waitForSelector(".recommendation", { timeout: 60000 });
  await ctx.close();
}

// b. empty state: all sites unchecked -> ?sites=  (blank param) is treated as none? use a known single id then toggle off.
{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  await page.goto(BASE + "/compare?sites=6f10133c-c805-5f9a-bca5-2bbd2058efff", { waitUntil: "networkidle", timeout: 90000 });
  await page.waitForSelector(".recommendation", { timeout: 60000 });
  await page.waitForTimeout(800);
  const el = await page.$(".recommendation");
  await el.screenshot({ path: OUT + "/live-one-site.png" });
  console.log("ONE SITE TEXT:", (await el.innerText()).slice(0, 900));
  await ctx.close();
}

// c. focus ring on a segmented control + a chip, desktop
{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  await page.goto(BASE + "/compare", { waitUntil: "networkidle", timeout: 90000 });
  await page.waitForSelector(".recommendation", { timeout: 60000 });
  for (let i = 0; i < 11; i++) await page.keyboard.press("Tab"); // lands on 'Important' (first need)
  await page.waitForTimeout(300);
  await page.screenshot({ path: OUT + "/focus-segmented.png", clip: { x: 0, y: 130, width: 1440, height: 170 } });
  for (let i = 0; i < 14; i++) await page.keyboard.press("Tab");
  await page.waitForTimeout(300);
  await page.screenshot({ path: OUT + "/focus-chip.png", clip: { x: 0, y: 440, width: 1440, height: 220 } });
  await ctx.close();
}

// d. window 30 days: does the recommendation or labels change; capture text and flags
{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  await page.goto(BASE + "/compare?window=30d", { waitUntil: "networkidle", timeout: 90000 });
  await page.waitForSelector(".recommendation", { timeout: 60000 });
  await page.waitForTimeout(800);
  const el = await page.$(".recommendation");
  console.log("30D HEADLINE:", await page.evaluate(() => document.querySelector(".rec-headline")?.textContent), "|", await page.evaluate(() => document.querySelector(".rec-robust")?.textContent));
  const rows = await page.evaluate(() => [...document.querySelectorAll("table.ranking tbody tr")].map((r) => r.innerText.replace(/\s+/g, " ")));
  console.log("30D RANKING:", rows);
  await ctx.close();
}
await browser.close();
console.log("done");
