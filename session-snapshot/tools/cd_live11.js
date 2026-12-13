const { chromium } = require('playwright');
const fs = require('fs');
const DATA = '/tmp/claude-0/s/394161030896/scratchpad/data/';
const ARGS = ['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'];
(async () => {
  const browser = await chromium.launch({ args: ARGS });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  const trio = fs.readFileSync(DATA+'compare-demo-trio.json','utf8');
  await page.route('**/api/v1/compare**', async route => route.fulfill({ status: 200, contentType: 'application/json', body: trio }));
  await page.goto('https://lunarseye.onrender.com/compare', { waitUntil: 'networkidle', timeout: 120000 });
  await page.waitForSelector('.recommendation', { timeout: 60000 });
  await page.waitForTimeout(500);
  const info = await page.evaluate(() => {
    const top = (el) => el ? Math.round(el.getBoundingClientRect().top + window.scrollY) : null;
    const h = (el) => el ? Math.round(el.getBoundingClientRect().height) : null;
    const cards = Array.from(document.querySelectorAll('.page > .card, .page > div.card'));
    const chips = document.querySelector('ul.chips');
    const rows = new Set(Array.from(chips.querySelectorAll('li')).map(li => Math.round(li.getBoundingClientRect().top)));
    return {
      docH: document.documentElement.scrollHeight,
      vh: window.innerHeight,
      cards: cards.map(c => ({ cls: c.className, top: top(c), h: h(c), head: (c.querySelector('h2,h3,.eyebrow')||{}).textContent })),
      chipsH: h(chips), chipRows: rows.size, chipCount: chips.querySelectorAll('li').length,
      firstQuestionTop: top(document.querySelector('.question')),
      recTop: top(document.querySelector('.recommendation')),
      pageHead: h(document.querySelector('.page-head')),
      topbarH: h(document.querySelector('.topbar')),
      topbarPos: getComputedStyle(document.querySelector('.topbar')).position,
      segH: h(document.querySelector('.segmented button')),
      chipH: h(document.querySelector('.chip')),
      evH: h(document.querySelector('.ev')),
      inspectH: (() => { const e = document.querySelector('.inspect'); return e ? h(e) : null; })(),
    };
  });
  console.log(JSON.stringify(info, null, 1));
  await browser.close();
})().catch(e => { console.error('ERR', e); process.exit(1); });
