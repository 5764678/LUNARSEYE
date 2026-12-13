const { chromium } = require('playwright');
const fs = require('fs');
const OUT = '/tmp/claude-0/s/394161030896/scratchpad/findings/_crops_cd/';
(async () => {
  const browser = await chromium.launch({ args: ['--no-sandbox'] });
  const page = await browser.newPage({ viewport: { width: 900, height: 360 }, deviceScaleFactor: 2 });
  const svg = fs.readFileSync('/tmp/claude-0/s/394161030896/scratchpad/deployed-src/apps/web/src/app/icon.svg','utf8');
  const b64 = Buffer.from(svg).toString('base64');
  const logo = 'data:image/png;base64,' + fs.readFileSync('/home/user/LUNARSEYE/apps/web/public/logo.png').toString('base64');
  const icon = 'data:image/png;base64,' + fs.readFileSync('/home/user/LUNARSEYE/apps/web/src/app/icon.png').toString('base64');
  const html = `<body style="margin:0;font:12px sans-serif;color:#ccc;background:#111">
  <div style="display:flex;gap:24px;padding:16px;align-items:flex-end">
    <div><div>live favicon (icon.svg) 128</div><img src="data:image/svg+xml;base64,${b64}" width=128 height=128></div>
    <div><div>on dark tab 32 / 16</div><div style="background:#202124;padding:8px"><img src="data:image/svg+xml;base64,${b64}" width=32 height=32> <img src="data:image/svg+xml;base64,${b64}" width=16 height=16></div></div>
    <div><div>on light tab 32 / 16</div><div style="background:#f1f3f4;padding:8px"><img src="data:image/svg+xml;base64,${b64}" width=32 height=32> <img src="data:image/svg+xml;base64,${b64}" width=16 height=16></div></div>
    <div><div>repo icon.png 32/16 on dark tab</div><div style="background:#202124;padding:8px"><img src="${icon}" width=32 height=32> <img src="${icon}" width=16 height=16></div></div>
    <div><div>repo icon.png 32/16 on light tab</div><div style="background:#f1f3f4;padding:8px"><img src="${icon}" width=32 height=32> <img src="${icon}" width=16 height=16></div></div>
  </div>
  <div style="display:flex;gap:24px;padding:16px;align-items:center;background:#0b0f14">
    <div style="font:600 13px 'IBM Plex Mono',monospace;letter-spacing:.18em;color:#e6eaef;display:flex;align-items:center;gap:10px"><img src="${logo}" width=28 height=28>LUNARSEYE <span style="font-weight:400;color:#8d97a6;letter-spacing:0">(logo.png as header mark, 28px, on panel #0b0f14)</span></div>
    <div style="display:flex;align-items:center;gap:10px;"><img src="${logo}" width=64 height=64><img src="${logo}" width=96 height=96></div>
  </div></body>`;
  await page.setContent(html);
  await page.screenshot({ path: OUT + 'favicon-sheet.png' });
  await browser.close();
})();
