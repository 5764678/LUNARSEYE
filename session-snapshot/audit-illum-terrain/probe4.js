const { chromium, devices } = require('playwright');
const OUT = '/tmp/claude-0/s/394161030896/scratchpad/audit-illum-terrain/';
const BASE = 'https://lunarseye.onrender.com';
(async () => {
  const browser = await chromium.launch({ args: ['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  await page.goto(BASE + '/terrain', { waitUntil: 'networkidle', timeout: 180000 });
  await page.waitForSelector('canvas', { timeout: 180000 });
  await page.waitForTimeout(5000);
  const info = await page.evaluate(() => {
    const c = document.querySelector('canvas');
    const r = c.getBoundingClientRect();
    const cs = getComputedStyle(c);
    const tv = document.querySelector('.terrain-view').getBoundingClientRect();
    const hud = document.querySelector('.scene-overlay .hud').getBoundingClientRect();
    const tools = document.querySelector('.scene-tools').getBoundingClientRect();
    return { canvas: { x: r.x, y: r.y + window.scrollY, w: r.width, h: r.height, touchAction: cs.touchAction },
             view: { y: tv.y + window.scrollY, h: tv.height }, hud: { y: hud.y + window.scrollY, h: hud.height, w: hud.width }, tools: { y: tools.y + window.scrollY, h: tools.height, w: tools.width, x: tools.x } };
  });
  console.log(JSON.stringify(info));
  // scroll the page so the scene fills the viewport
  await page.evaluate(() => window.scrollTo(0, document.querySelector('.terrain-view').getBoundingClientRect().y + window.scrollY - 50));
  await page.waitForTimeout(800);
  await page.screenshot({ path: OUT + 'terrain-mobile-scene.png' });
  await browser.close();
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
