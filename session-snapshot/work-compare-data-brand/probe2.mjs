// Read-only probe #2: evidence drawer, mission with limits, shaky robustness, 10-site table, data page expanded, tab order.
import { createRequire } from "node:module";
const require = createRequire("/opt/node22/lib/node_modules/");
const { chromium } = require("playwright");
const BASE = "https://lunarseye.onrender.com";
const OUT = "/tmp/claude-0/s/394161030896/scratchpad/work-compare-data-brand";
const B2 = "e356d54e-a8bc-59bd-85a0-54e120eb60f8,4613d677-d2c0-542b-90a8-db13a8b71cb0,daf7a9e5-48e6-5f7e-83f5-863768ae7e6a,fc949a07-f6cb-5927-aaba-83d47d875b36";
const TOP10 = "6f10133c-c805-5f9a-bca5-2bbd2058efff,4613d677-d2c0-542b-90a8-db13a8b71cb0,daf7a9e5-48e6-5f7e-83f5-863768ae7e6a,fbd3906c-aa8e-5ee6-a620-02615ee0e522,91d5b1cd-a013-5587-a197-97254c02e844,fc949a07-f6cb-5927-aaba-83d47d875b36,077362d8-ff32-5440-b9e4-8358e4f411f0,ded68ad0-77bd-5ed1-9fba-6d3a23431600,76b88395-c17e-53c0-9818-232cd70323cf,6e647e14-21d8-5b70-b58e-758d0b9ac053";
const browser = await chromium.launch({ args: ["--no-sandbox"] });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });

async function open(path) {
  const page = await ctx.newPage();
  await page.goto(BASE + path, { waitUntil: "networkidle", timeout: 120000 });
  await page.waitForTimeout(1200);
  return page;
}

// a. evidence drawer from ASSUMED chip on the recommendation card
{
  const page = await open("/compare");
  await page.waitForSelector(".recommendation", { timeout: 90000 });
  await page.click(".recommendation .ev");
  await page.waitForTimeout(700);
  await page.screenshot({ path: OUT + "/live-drawer-assumed.png" });
  const drawerText = await page.evaluate(() => document.querySelector("dialog.drawer")?.innerText?.slice(0, 3000));
  console.log("DRAWER TEXT:\n", drawerText);
  await page.keyboard.press("Escape");
  await page.close();
}

// b. mission with limits (read-only URL params)
{
  const page = await open("/compare?power=high&comms=none&landing=high&max_slope=4&max_dark=10");
  await page.waitForSelector(".recommendation", { timeout: 90000 });
  await page.waitForTimeout(1500);
  const el = await page.$(".recommendation");
  await el.screenshot({ path: OUT + "/live-mission-limits.png" });
  console.log("MISSION LIMITS RECOMMENDATION TEXT:\n", (await el.innerText()).slice(0, 2500));
  await page.close();
}

// c. shaky robustness (de Gerlache batch)
{
  const page = await open("/compare?sites=" + B2 + "&power=medium");
  await page.waitForSelector(".recommendation", { timeout: 90000 });
  await page.waitForTimeout(1500);
  const el = await page.$(".recommendation");
  await el.screenshot({ path: OUT + "/live-shaky.png" });
  console.log("SHAKY TEXT:\n", (await el.innerText()).slice(0, 2000));
  await page.close();
}

// d. 10 sites
{
  const page = await open("/compare?sites=" + TOP10);
  await page.waitForSelector("table.compare", { timeout: 90000 });
  await page.waitForTimeout(2500);
  const m = await page.evaluate(() => {
    const box = document.querySelector("table.compare").closest(".table-scroll");
    return { scrollW: box.scrollWidth, clientW: box.clientWidth, cols: document.querySelectorAll("table.compare thead th").length };
  });
  console.log("TEN SITES MATRIX", JSON.stringify(m));
  await page.screenshot({ path: OUT + "/live-ten-sites-full.png", fullPage: true });
  const card = await page.$("table.compare");
  const c2 = await (await card.evaluateHandle((el) => el.closest(".card"))).asElement();
  await c2.screenshot({ path: OUT + "/live-ten-sites-matrix.png" });
  await page.close();
}

// e. data page expanded
{
  const page = await open("/data");
  await page.waitForSelector("details.more", { timeout: 60000 });
  await page.evaluate(() => document.querySelectorAll("details.more").forEach((d) => (d.open = true)));
  await page.waitForTimeout(500);
  await page.screenshot({ path: OUT + "/live-data-expanded.png", fullPage: true });
  await page.close();
}

// f. tab order on compare
{
  const page = await open("/compare");
  await page.waitForSelector(".recommendation", { timeout: 90000 });
  const stops = [];
  for (let i = 0; i < 70; i++) {
    await page.keyboard.press("Tab");
    const d = await page.evaluate(() => {
      const a = document.activeElement;
      if (!a) return null;
      const lab = a.getAttribute("aria-label") || (a.closest("label")?.textContent || a.textContent || "").trim().slice(0, 40);
      return `${a.tagName.toLowerCase()}${a.getAttribute("type") ? ":" + a.getAttribute("type") : ""} | ${lab}`;
    });
    stops.push(d);
  }
  console.log("TAB STOPS:\n" + stops.map((s, i) => `${i + 1}. ${s}`).join("\n"));
  await page.close();
}
await browser.close();
console.log("done");
