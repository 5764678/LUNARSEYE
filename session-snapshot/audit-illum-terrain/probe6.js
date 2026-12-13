const { chromium } = require('playwright');
const OUT = '/tmp/claude-0/s/394161030896/scratchpad/audit-illum-terrain/';
const BASE = 'https://lunarseye.onrender.com';
(async () => {
  const browser = await chromium.launch({ args: ['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  await page.goto(BASE + '/terrain?site=8279e5c1-1c03-5ceb-8060-a3efc927b961', { waitUntil: 'domcontentloaded', timeout: 180000 });
  await page.waitForSelector('canvas', { timeout: 180000 });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: OUT + 'terrain-amundsen1-loading.png' });
  await page.waitForTimeout(18000);
  await page.screenshot({ path: OUT + 'terrain-amundsen1-loaded.png' });
  console.log(await page.evaluate(() => document.querySelector('.hud').innerText));
  await browser.close();
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
