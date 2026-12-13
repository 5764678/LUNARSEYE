const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch({ args: ['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  await page.goto('https://lunarseye.onrender.com/', { waitUntil: 'networkidle', timeout: 120000 });
  await page.waitForTimeout(3500);
  const client = await ctx.newCDPSession(page);
  const docInfo = await page.evaluate(() => ({ scrollingEl: document.scrollingElement && document.scrollingElement.tagName, docH: document.documentElement.scrollHeight, bodyH: document.body.scrollHeight, innerH: innerHeight }));
  console.log(JSON.stringify(docInfo));
  async function drag(y0, y1, label) {
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(300);
    const before = await page.evaluate(() => scrollY);
    await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 195, y: y0 }] });
    const steps = 12;
    for (let i = 1; i <= steps; i++) {
      await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 195, y: y0 + (y1 - y0) * i / steps }] });
      await page.waitForTimeout(16);
    }
    await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await page.waitForTimeout(700);
    const after = await page.evaluate(() => scrollY);
    console.log(label, 'start y=', y0, 'scrollY', before, '->', after);
  }
  await drag(400, 100, 'on intro/buttons  ');
  await drag(780, 520, 'on the globe      ');
  await browser.close();
})().catch(e => { console.error('ERR', e); process.exit(1); });
