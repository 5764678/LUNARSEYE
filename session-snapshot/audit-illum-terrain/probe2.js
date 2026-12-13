const { chromium } = require('playwright');
const OUT = '/tmp/claude-0/s/394161030896/scratchpad/audit-illum-terrain/';
const BASE = 'https://lunarseye.onrender.com';
const IDS = { cr: '91d5b1cd-a013-5587-a197-97254c02e844', mal: '077362d8-ff32-5440-b9e4-8358e4f411f0', sh: '6f10133c-c805-5f9a-bca5-2bbd2058efff' };
(async () => {
  const browser = await chromium.launch({ args: ['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  async function chartShot(name, url) {
    await page.goto(BASE + url, { waitUntil: 'networkidle', timeout: 120000 });
    await page.waitForSelector('svg.sky-chart', { timeout: 120000 });
    await page.waitForTimeout(800);
    const el = await page.$('.card:has(svg.sky-chart)');
    await el.screenshot({ path: OUT + name + '.png' });
  }
  await chartShot('sky-malapert-year', `/illumination?site=${IDS.mal}`);
  await chartShot('sky-shackleton-year', `/illumination?site=${IDS.sh}`);
  await chartShot('sky-cr-90d', `/illumination?site=${IDS.cr}&window=90d`);
  await chartShot('sky-cr-30d', `/illumination?site=${IDS.cr}&window=30d`);
  await browser.close();
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
