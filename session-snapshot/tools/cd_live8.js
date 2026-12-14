const { chromium } = require('playwright');
const OUT = '/tmp/claude-0/s/394161030896/scratchpad/findings/_crops_cd/live/';
const ARGS = ['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'];
(async () => {
  const browser = await chromium.launch({ args: ARGS });
  const ctx = await browser.newContext({ viewport: { width: 768, height: 1400 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  await page.goto('https://lunarseye.onrender.com/compare', { waitUntil: 'networkidle', timeout: 120000 });
  await page.waitForSelector('.recommendation', { timeout: 120000 });
  await page.waitForTimeout(800);
  await page.screenshot({ path: OUT+'tablet-768.png' });
  const sticky = await page.evaluate(() => getComputedStyle(document.querySelector('.topbar')).position);
  console.log('768 topbar position', sticky);
  await ctx.close();
  await browser.close();
})().catch(e => { console.error('ERR', e); process.exit(1); });
