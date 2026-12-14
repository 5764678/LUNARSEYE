// End-to-end smoke test of the demo path against any running LUNARSEYE (local or deployed).
//
//   BASE_URL=http://localhost:3000 NODE_PATH=$(npm root -g) node scripts/smoke.mjs
//
// Needs `playwright` resolvable (preinstalled in the Claude cloud container). Exits non-zero
// on the first failed check. Checks: API health through the web proxy; each of the five
// pages renders its one-sentence answer (`.answer-line`) with no console errors; the Compare
// answer line says Malapert massif is only just ahead when only landing safety matters; the
// mission-fit ladder ranks Malapert first with a narrow lead, and Peak near Shackleton once
// sunlight is marked critical; a compare value opens its evidence drawer with a source and method.
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const BASE = (process.env.BASE_URL ?? "http://localhost:3000").replace(/\/$/, "");
const failures = [];
const check = (ok, what) => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${what}`);
  if (!ok) failures.push(what);
};

const health = await fetch(`${BASE}/api/health`).then((r) => r.json()).catch(() => null);
check(health?.status === "ok", `/api/health is ok (${JSON.stringify(health?.checks?.map((c) => c.status))})`);

const browser = await chromium.launch();
const pages = [
  ["/", ".answer-line"],
  ["/illumination", ".answer-line"],
  ["/terrain", ".answer-line"],
  ["/compare?power=none&comms=none&landing=high", ".ladder-row.pick"],
  ["/data", ".answer-line"],
];
for (const [route, selector] of pages) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text().slice(0, 120)));
  page.on("pageerror", (e) => errors.push(e.message.slice(0, 120)));
  await page.goto(BASE + route, { waitUntil: "domcontentloaded" });
  let rendered = true;
  try {
    await page.waitForSelector(selector, { timeout: 90_000 });
  } catch {
    rendered = false;
  }
  check(rendered && errors.length === 0, `${route} renders without console errors ${errors.join(" | ")}`);

  if (route.startsWith("/compare") && rendered) {
    const answer = await page.textContent(".answer-line");
    check(
      /Malapert massif is only just ahead/.test(answer),
      `compare answer line says Malapert massif is only just ahead (got "${answer.slice(0, 70)}")`,
    );
    const pick = async () =>
      `${await page.textContent(".ladder-row.pick .ladder-site")} / ${await page.textContent(".ladder-card .conf-chip")}`;
    check(
      (await pick()) === "Malapert massif / Narrow lead",
      `landing-only mission recommends Malapert, narrowly (got ${await pick()})`,
    );
    await page
      .getByRole("group", { name: /depend on sunlight/ })
      .getByRole("button", { name: "Critical" })
      .click();
    const changed = await page
      .waitForFunction(() => document.querySelector(".ladder-row.pick .ladder-site")?.textContent === "Peak near Shackleton", null, {
        timeout: 60_000,
      })
      .then(() => true, () => false);
    check(changed, `answering "sunlight: critical" changes the pick to Peak near Shackleton (got ${await pick()})`);
    await page.locator("table button.inspect").first().click();
    const drawer = await page.locator("dialog[open]").textContent();
    check(/Sources/.test(drawer) && /Method/.test(drawer), "evidence value opens source + method");
  }
  await page.close();
}
await browser.close();
console.log(failures.length ? `\n${failures.length} check(s) failed` : "\nall checks passed");
process.exit(failures.length ? 1 : 0);
