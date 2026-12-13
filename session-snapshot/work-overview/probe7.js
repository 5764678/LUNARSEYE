const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch({ args: ['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  await page.goto('https://lunarseye.onrender.com/', { waitUntil: 'networkidle', timeout: 120000 });
  await page.waitForTimeout(3500);
  const client = await ctx.newCDPSession(page);
  async function swipe(y, label) {
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(300);
    const before = await page.evaluate(() => scrollY);
    await client.send('Input.synthesizeScrollGesture', { x: 195, y, yDistance: -250, speed: 800, gestureSourceType: 'touch' });
    await page.waitForTimeout(800);
    const after = await page.evaluate(() => scrollY);
    console.log(label, 'start y=', y, 'scrollY', before, '->', after);
  }
  await swipe(300, 'on intro text   ');
  await swipe(700, 'on the globe     ');
  await swipe(560, 'on globe top/HUD ');
  await browser.close();
})().catch(e => { console.error('ERR', e); process.exit(1); });
