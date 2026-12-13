// Recon: desktop Overview, unthrottled. Aria snapshot, landmarks, headings, interactive inventory.
import { launch, newCtx, attachLogs, save, waitOverviewReady, interactiveSnapshotFn, BASE, SHOTS, sleep } from "./lib.mjs";
import fs from "node:fs";

const browser = await launch();
const ctx = await newCtx(browser, "desktop");
const page = await ctx.newPage();
const log = attachLogs(page);
const t0 = Date.now();
await page.goto(BASE + "/", { waitUntil: "domcontentloaded", timeout: 90000 });
await waitOverviewReady(page);
console.log("overview ready in", Date.now() - t0, "ms");
await sleep(2500);

const out = {};
out.url = page.url();
out.title = await page.title();
out.aria = await page.locator("body").ariaSnapshot();
fs.writeFileSync(JSON_DIR_FILE("aria-overview-desktop.yml"), out.aria);
out.structure = await page.evaluate(() => {
  const q = (s) => [...document.querySelectorAll(s)];
  return {
    landmarks: q("header,nav,main,aside,footer,[role=banner],[role=navigation],[role=main],[role=complementary],[role=contentinfo],section[aria-label],section[aria-labelledby]").map((e) => `${e.tagName.toLowerCase()}${e.getAttribute("aria-label") ? `[${e.getAttribute("aria-label")}]` : ""}${e.className ? "." + String(e.className).split(" ")[0] : ""}`),
    headings: q("h1,h2,h3,h4,h5,h6").map((h) => ({ level: h.tagName, text: h.textContent.trim().slice(0, 70), srOnly: h.classList.contains("sr-only") })),
    canvases: q("canvas").map((c) => ({ label: c.getAttribute("aria-label"), role: c.getAttribute("role"), tabindex: c.getAttribute("tabindex"), w: c.width, h: c.height, parent: c.parentElement?.className })),
    svgs: q("svg").map((s) => ({ label: s.getAttribute("aria-label"), role: s.getAttribute("role"), hidden: s.getAttribute("aria-hidden"), cls: String(s.getAttribute("class") || "").slice(0, 30), title: !!s.querySelector("title"), inButton: !!s.closest("button,a") })).filter((s) => !s.inButton),
    liveRegions: q("[aria-live],[role=status],[role=alert],[role=log]").map((e) => ({ tag: e.tagName.toLowerCase(), role: e.getAttribute("role"), live: e.getAttribute("aria-live"), text: e.textContent.trim().slice(0, 60) })),
    skipLink: q("a[href^='#']").map((a) => a.textContent.trim().slice(0, 30)),
    lang: document.documentElement.lang,
    scrollContainers: q("*").filter((e) => { const cs = getComputedStyle(e); return (cs.overflowY === "auto" || cs.overflowY === "scroll") && e.scrollHeight > e.clientHeight + 2; }).map((e) => ({ tag: e.tagName.toLowerCase(), cls: String(e.className).split(" ")[0], sh: e.scrollHeight, ch: e.clientHeight })),
    docScroll: { sh: document.documentElement.scrollHeight, ch: document.documentElement.clientHeight },
    focusableCount: q('a[href],button,input,select,textarea,summary,[tabindex]:not([tabindex="-1"])').length,
  };
});
out.interactive = await page.evaluate(interactiveSnapshotFn);
out.logs = log;
save("recon-overview-desktop", out);
await page.screenshot({ path: SHOTS + "/recon-overview-desktop-fold.png" });
await browser.close();

function JSON_DIR_FILE(n) { return "/tmp/claude-0/s/394161030896/scratchpad/lens/ease/json/" + n; }
