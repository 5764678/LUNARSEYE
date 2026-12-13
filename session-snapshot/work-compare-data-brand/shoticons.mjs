import { createRequire } from "node:module";
const require = createRequire("/opt/node22/lib/node_modules/");
const { chromium } = require("playwright");
const b = await chromium.launch({ args: ["--no-sandbox", "--allow-file-access-from-files"] });
const p = await b.newPage({ viewport: { width: 1180, height: 600 }, deviceScaleFactor: 2 });
await p.goto("file:///tmp/claude-0/s/394161030896/scratchpad/work-compare-data-brand/icons.html");
await p.waitForTimeout(600);
await p.screenshot({ path: "/tmp/claude-0/s/394161030896/scratchpad/work-compare-data-brand/icons-check.png" });
await b.close();
