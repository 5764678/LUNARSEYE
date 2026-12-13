const { chromium } = require('playwright');
const OUT = '/tmp/claude-0/s/394161030896/scratchpad/audit-illum-terrain/';
const BASE = 'https://lunarseye.onrender.com';
const IDS = { cr: '91d5b1cd-a013-5587-a197-97254c02e844', mal: '077362d8-ff32-5440-b9e4-8358e4f411f0', sh: '6f10133c-c805-5f9a-bca5-2bbd2058efff' };
(async () => {
  const browser = await chromium.launch({ args: ['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const reqs = [];
  page.on('request', r => { if (r.url().includes('/api/')) reqs.push(r.method() + ' ' + r.url().replace(BASE,'')); });
  const t0 = Date.now();
  await page.goto(BASE + `/terrain?site=${IDS.cr}`, { waitUntil: 'networkidle', timeout: 180000 });
  await page.waitForSelector('canvas', { timeout: 180000 });
  await page.waitForTimeout(6000);
  console.log('terrain loaded', Date.now()-t0, 'ms');
  // thresholds: type only; read-only GET queries follow
  await page.fill('#max-slope', '5');
  await page.fill('#max-roughness', '0.3');
  await page.waitForTimeout(5000);
  const card = await page.$('.card:has(#max-slope)');
  await card.screenshot({ path: OUT + 'terrain-thresholds.png' });
  console.log(await card.innerText());
  // fold screenshot with sun at day 0 and exaggeration 4x
  await page.click('button:has-text("relief 4×")');
  await page.waitForTimeout(3000);
  await page.screenshot({ path: OUT + 'terrain-relief4x.png' });
  console.log(reqs.join('\n'));
  await browser.close();
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
