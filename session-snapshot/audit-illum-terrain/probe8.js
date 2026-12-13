const { chromium } = require('playwright');
const OUT = '/tmp/claude-0/s/394161030896/scratchpad/audit-illum-terrain/';
const BASE = 'https://lunarseye.onrender.com';
(async () => {
  const browser = await chromium.launch({ args: ['--no-sandbox'] });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  await page.goto(BASE + '/illumination?site=62d5f09c-5c81-5064-bdcd-e167a797b9d9', { waitUntil: 'networkidle', timeout: 120000 });
  await page.waitForSelector('svg.sky-chart', { timeout: 120000 });
  await page.waitForTimeout(800);
  // scroll main container to top and capture whole main content height
  const h = await page.evaluate(() => document.querySelector('.main').scrollHeight);
  await page.setViewportSize({ width: 1440, height: Math.min(h + 60, 2200) });
  await page.waitForTimeout(500);
  await page.screenshot({ path: OUT + 'illum-shackleton-rim-full.png' });
  await browser.close();
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
