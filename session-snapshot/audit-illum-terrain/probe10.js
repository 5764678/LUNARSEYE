const { chromium } = require('playwright');
const OUT = '/tmp/claude-0/s/394161030896/scratchpad/audit-illum-terrain/';
const BASE = 'https://lunarseye.onrender.com';
(async () => {
  const browser = await chromium.launch({ args: ['--no-sandbox'] });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 1500 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  await page.goto(BASE + '/illumination?window=30d', { waitUntil: 'networkidle', timeout: 120000 });
  await page.waitForSelector('svg.sky-chart', { timeout: 120000 });
  await page.waitForTimeout(800);
  await page.screenshot({ path: OUT + 'illum-cr-30d-page.png' });
  console.log(await page.evaluate(() => [...document.querySelectorAll('.card')].slice(1).map(c => c.innerText.replace(/\n+/g,' | ')).join('\n---\n')));
  await browser.close();
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
