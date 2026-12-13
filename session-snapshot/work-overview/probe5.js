const { chromium, devices } = require('playwright');
(async () => {
  const browser = await chromium.launch({ args: ['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  await page.goto('https://lunarseye.onrender.com/', { waitUntil: 'networkidle', timeout: 120000 });
  await page.waitForTimeout(4000);
  const info = await page.evaluate(() => {
    const c = document.querySelector('canvas');
    const r = c.getBoundingClientRect();
    const out = { canvas: {x:r.x,y:r.y+scrollY,w:r.width,h:r.height}, touchAction: getComputedStyle(c).touchAction, parentTouch: getComputedStyle(c.parentElement).touchAction, vw: innerWidth, vh: innerHeight };
    const hud = document.querySelector('.hud').getBoundingClientRect();
    out.hud = {x:hud.x,y:hud.y+scrollY,w:hud.width,h:hud.height};
    const intro = document.querySelector('.intro').getBoundingClientRect();
    out.intro = {y:intro.y+scrollY,h:intro.height};
    const track = document.querySelector('.track'); const tr = track.getBoundingClientRect();
    out.track = {y:tr.y+scrollY, h:tr.height, touch: getComputedStyle(track).touchAction};
    const btns = [...document.querySelectorAll('.segmented button, .btn')].map(b => { const q=b.getBoundingClientRect(); return [b.innerText.trim(), Math.round(q.width), Math.round(q.height)]; });
    out.buttons = btns;
    const lanes = [...document.querySelectorAll('.lane')].map(l => Math.round(l.getBoundingClientRect().height));
    out.laneHeights = lanes;
    return out;
  });
  console.log(JSON.stringify(info, null, 1));
  await browser.close();
})().catch(e => { console.error('ERR', e); process.exit(1); });
