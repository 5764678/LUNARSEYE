const { chromium } = require('playwright');
const BASE = 'https://lunarseye.onrender.com';
(async () => {
  const browser = await chromium.launch({ args: ['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  await page.goto(BASE + '/terrain', { waitUntil: 'networkidle', timeout: 180000 });
  await page.waitForSelector('canvas', { timeout: 180000 });
  await page.waitForTimeout(4000);
  const chain = await page.evaluate(() => {
    const out = [];
    let el = document.querySelector('canvas');
    while (el && el !== document.body) {
      const cs = getComputedStyle(el);
      out.push({ tag: el.tagName.toLowerCase(), cls: el.className && el.className.toString().slice(0,40), touchAction: cs.touchAction, h: Math.round(el.getBoundingClientRect().height) });
      el = el.parentElement;
    }
    return out;
  });
  console.log(JSON.stringify(chain, null, 0));
  await browser.close();
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
