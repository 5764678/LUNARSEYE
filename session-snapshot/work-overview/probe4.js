const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch({ args: ['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 1420 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  await page.goto('https://lunarseye.onrender.com/', { waitUntil: 'networkidle', timeout: 120000 });
  await page.waitForTimeout(3500);
  const track = await page.$('.track');
  const tb = await track.boundingBox();
  console.log('track', JSON.stringify(tb));
  // sample several positions across the year
  for (const f of [0.115, 0.23, 0.40, 0.62]) {
    await page.mouse.click(tb.x + tb.width * f, tb.y + 40);
    await page.waitForTimeout(900);
    const t = await page.evaluate(() => document.querySelector('.epoch').innerText);
    const out = await page.evaluate(() => document.querySelector('.at-cursor').innerText.replace(/\n/g,' | '));
    console.log(f, t, '=>', out.slice(0, 420));
    await page.screenshot({ path: `probe-cursor-${Math.round(f*1000)}.png` });
  }
  await browser.close();
})().catch(e => { console.error('ERR', e); process.exit(1); });
