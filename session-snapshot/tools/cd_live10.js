const { chromium } = require('playwright');
const fs = require('fs');
const OUT = '/tmp/claude-0/s/394161030896/scratchpad/findings/_crops_cd/live/';
const DATA = '/tmp/claude-0/s/394161030896/scratchpad/data/';
const ARGS = ['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'];
(async () => {
  const browser = await chromium.launch({ args: ARGS });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const trio = fs.readFileSync(DATA+'compare-demo-trio.json','utf8');
  let calls = 0;
  await page.route('**/api/v1/compare**', async route => {
    calls++;
    if (calls > 1) await new Promise(r => setTimeout(r, 9000));
    await route.fulfill({ status: 200, contentType: 'application/json', body: trio });
  });
  await page.goto('https://lunarseye.onrender.com/compare', { waitUntil: 'networkidle', timeout: 120000 });
  await page.waitForSelector('.recommendation', { timeout: 60000 });
  await page.waitForTimeout(500);
  // change priority of the first question to Critical
  await page.locator('.question').nth(0).locator('button', { hasText: 'Critical' }).click();
  await page.waitForTimeout(1500);
  // scroll the main container so the recommendation is in view
  await page.evaluate(() => { document.querySelector('.recommendation').scrollIntoView({ block: 'start' }); });
  await page.waitForTimeout(300);
  await page.screenshot({ path: OUT+'stale-while-computing.png' });
  const info = await page.evaluate(() => ({
    fetchingMsg: Array.from(document.querySelectorAll('.controls .dim.small')).map(e => e.textContent.trim()),
    recOpacity: getComputedStyle(document.querySelector('.recommendation')).opacity,
    ariaBusy: document.querySelector('.recommendation').getAttribute('aria-busy'),
    url: location.search,
  }));
  console.log(JSON.stringify(info));
  await browser.close();
})().catch(e => { console.error('ERR', e); process.exit(1); });
