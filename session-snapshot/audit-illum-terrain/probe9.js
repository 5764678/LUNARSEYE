const { chromium } = require('playwright');
const BASE = 'https://lunarseye.onrender.com';
(async () => {
  const browser = await chromium.launch({ args: ['--no-sandbox'] });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  await page.goto(BASE + '/illumination', { waitUntil: 'networkidle', timeout: 120000 });
  await page.waitForSelector('svg.sky-chart', { timeout: 120000 });
  const m = await page.evaluate(() => {
    const svg = document.querySelector('svg.sky-chart');
    const r = svg.getBoundingClientRect();
    const play = [...document.querySelectorAll('button')].find(b => b.textContent.trim() === 'Play');
    const pr = play.getBoundingClientRect();
    const tbl = document.querySelector('.table-scroll');
    return { svgW: r.width, svgH: r.height, svgTop: r.top + scrollY, playTop: pr.top + scrollY, viewportH: innerHeight,
      scrollW: tbl.scrollWidth, clientW: tbl.clientWidth, ticks: [...svg.querySelectorAll('text')].map(t => t.textContent).join(' ') };
  });
  console.log(JSON.stringify(m));
  const pxH = (m.svgW - 54) / 360, pxV = (m.svgH - 36) / 18;
  console.log('horizontal px/deg', pxH.toFixed(2), 'vertical px/deg', pxV.toFixed(2), 'exaggeration', (pxV / pxH).toFixed(1));
  await browser.close();
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
