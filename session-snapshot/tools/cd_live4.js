const { chromium } = require('playwright');
const fs = require('fs');
const OUT = '/tmp/claude-0/s/394161030896/scratchpad/findings/_crops_cd/live/';
const DATA = '/tmp/claude-0/s/394161030896/scratchpad/data/';
const ARGS = ['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'];
async function shot(browser, url, name, opts = {}) {
  const ctx = await browser.newContext({ viewport: { width: opts.w || 1440, height: opts.h || 1500 }, deviceScaleFactor: opts.dpr || 1, isMobile: !!opts.mobile, hasTouch: !!opts.mobile });
  const page = await ctx.newPage();
  if (opts.route) await opts.route(page);
  await page.goto(url, { waitUntil: 'networkidle', timeout: 120000 });
  if (opts.waitFor) { try { await page.waitForSelector(opts.waitFor, { timeout: 90000 }); } catch (e) { console.log('wait failed', name); } }
  await page.waitForTimeout(opts.settle || 700);
  if (opts.before) await opts.before(page);
  await page.screenshot({ path: OUT + name });
  const txt = await page.evaluate(() => { const r = document.querySelector('.recommendation'); return r ? r.innerText.slice(0, 1800) : (document.querySelector('.page')||document.body).innerText.slice(0,800); });
  console.log('=== ' + name + '\n' + txt + '\n');
  await ctx.close();
}
(async () => {
  const browser = await chromium.launch({ args: ARGS });
  await shot(browser, 'https://lunarseye.onrender.com/compare?max_dark=7', 'd-excl-7.png', { waitFor: '.recommendation' });
  await shot(browser, 'https://lunarseye.onrender.com/compare?max_dark=3', 'd-excl-3.png', { waitFor: '.recommendation' });
  await shot(browser, 'https://lunarseye.onrender.com/compare?sites=', 'd-empty.png', { settle: 1500 });
  // loading state with delayed stub
  const trio = fs.readFileSync(DATA+'compare-demo-trio.json','utf8');
  await shot(browser, 'https://lunarseye.onrender.com/compare', 'd-loading.png', {
    route: async (page) => { await page.route('**/api/v1/compare**', async route => { await new Promise(r => setTimeout(r, 12000)); await route.fulfill({ status: 200, contentType: 'application/json', body: trio }); }); },
    settle: 300,
  });
  await browser.close();
})().catch(e => { console.error('ERR', e); process.exit(1); });
