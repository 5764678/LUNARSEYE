const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch({ args: ['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  await page.goto('https://lunarseye.onrender.com/', { waitUntil: 'networkidle', timeout: 120000 });
  await page.waitForTimeout(4000);

  // 1. hover over the selected marker area & another marker -> tooltip?
  const cv = await page.$('canvas');
  const box = await cv.boundingBox();
  console.log('canvas box', JSON.stringify(box));
  await page.mouse.move(box.x + box.width*0.62, box.y + box.height*0.72);
  await page.waitForTimeout(600);
  await page.screenshot({ path: 'probe-hover-marker.png', clip: {x: box.x, y: box.y, width: box.width, height: box.height} });
  console.log('cursor style over canvas:', await page.evaluate(() => getComputedStyle(document.querySelector('canvas')).cursor));

  // 2. Click the intro's CALC chip (a span?)
  const introChip = await page.$('.intro .ev-calculation');
  console.log('intro chip tag:', introChip ? await introChip.evaluate(e => e.tagName + ' cursor=' + getComputedStyle(e).cursor) : 'none');

  // 3. HUD note expand
  const sum = await page.$('.hud-note summary');
  if (sum) { await sum.click(); await page.waitForTimeout(400); }
  await page.screenshot({ path: 'probe-hud-open.png', clip: {x: box.x, y: box.y, width: 420, height: 330} });
  console.log('HUD text:', (await page.evaluate(() => document.querySelector('.hud').innerText)).replace(/\n/g,' | '));

  // 4. Open evidence for a number
  const val = await page.$('table.stats .inspect');
  if (val) { await val.click(); await page.waitForTimeout(600); }
  await page.screenshot({ path: 'probe-evidence.png' });
  console.log('drawer text:', (await page.evaluate(() => (document.querySelector('dialog.drawer')||{}).innerText||'')).slice(0,1800));
  await page.keyboard.press('Escape');
  await browser.close();
})().catch(e => { console.error('ERR', e); process.exit(1); });
