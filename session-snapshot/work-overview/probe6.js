const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch({ args: ['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  await page.goto('https://lunarseye.onrender.com/', { waitUntil: 'networkidle', timeout: 120000 });
  await page.waitForTimeout(4000);
  const info = await page.evaluate(() => {
    const c = document.querySelector('canvas');
    // walk up and list inline touch-action and the style attribute
    const chain = [];
    let e = c;
    for (let i=0;i<5 && e;i++){ chain.push({tag:e.tagName, cls:e.className && e.className.toString().slice(0,40), style:e.getAttribute('style'), ta:getComputedStyle(e).touchAction}); e = e.parentElement; }
    return chain;
  });
  console.log(JSON.stringify(info, null, 1));
  // simulate a vertical touch-drag scroll that starts on the globe and see whether the page scrolls (CDP touch)
  const client = await ctx.newCDPSession(page);
  const before = await page.evaluate(() => scrollY);
  const y0 = 700; // on the globe area given page layout (canvas at y 500..920) 
  await client.send('Input.synthesizeScrollGesture', { x: 195, y: 700, yDistance: -250, speed: 800, gestureSourceType: 'touch' });
  await page.waitForTimeout(600);
  const after = await page.evaluate(() => scrollY);
  console.log('scrollY before/after a touch swipe that starts on the globe:', before, after);
  await browser.close();
})().catch(e => { console.error('ERR', e); process.exit(1); });
