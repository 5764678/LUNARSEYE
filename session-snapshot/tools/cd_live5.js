const { chromium } = require('playwright');
const OUT = '/tmp/claude-0/s/394161030896/scratchpad/findings/_crops_cd/live/';
const ARGS = ['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'];
(async () => {
  const browser = await chromium.launch({ args: ARGS });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  await page.goto('https://lunarseye.onrender.com/compare', { waitUntil: 'networkidle', timeout: 120000 });
  await page.waitForSelector('.recommendation', { timeout: 120000 });
  await page.waitForTimeout(600);

  // 1. tab stops before the recommendation
  const order = await page.evaluate(() => {
    const sel = 'a[href],button:not([disabled]),input:not([disabled]),select,textarea,summary,[tabindex]:not([tabindex="-1"])';
    const all = Array.from(document.querySelectorAll(sel));
    const rec = document.querySelector('.recommendation');
    let before = 0, within = 0, after = 0;
    for (const e of all) {
      if (rec.contains(e)) within++;
      else if (rec.compareDocumentPosition(e) & Node.DOCUMENT_POSITION_PRECEDING) before++;
      else after++;
    }
    const first = all.slice(0, 8).map(e => e.tagName + ':' + (e.textContent||e.getAttribute('aria-label')||'').trim().slice(0,24));
    const skip = !!Array.from(document.querySelectorAll('a')).find(a => /skip/i.test(a.textContent));
    return { before, within, after, total: all.length, first, skip };
  });
  console.log('TAB ORDER', JSON.stringify(order));

  // 2. font sizes / line lengths
  const type = await page.evaluate(() => {
    const out = {};
    const meas = (label, el) => {
      if (!el) return;
      const cs = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      const lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.45;
      const lines = Math.max(1, Math.round(r.height / lh));
      const chars = el.textContent.trim().length;
      out[label] = { fs: cs.fontSize, color: cs.color, w: Math.round(r.width), lines, charsPerLine: Math.round(chars / lines), chars };
    };
    meas('h1', document.querySelector('h1'));
    meas('page-head dim', document.querySelector('.page-head .dim'));
    meas('h2 card', document.querySelector('.card h2'));
    meas('h3 Why', document.querySelector('.rec-why h3'));
    meas('question-text', document.querySelector('.question-text'));
    meas('question hint', document.querySelector('.question .dim'));
    meas('rec-name', document.querySelector('.rec-name'));
    meas('rec-score', document.querySelector('.rec-score'));
    meas('rec-headline', document.querySelector('.rec-headline'));
    meas('rec-why li', document.querySelector('.rec-why li'));
    meas('method footnote (rec)', document.querySelector('.recommendation > p.dim.small'));
    meas('verdict-text', document.querySelector('.verdict-text'));
    meas('verdict method', document.querySelector('.verdict > p.dim.small'));
    meas('standings li', document.querySelector('.standings li'));
    meas('matrix td', document.querySelector('table.compare tbody td'));
    meas('matrix baseline', document.querySelector('table.compare td .dim.small'));
    meas('matrix th row', document.querySelector('table.compare tbody th'));
    meas('matrix legend', document.querySelector('.table-scroll > p.dim.small'));
    meas('chip', document.querySelector('.chip'));
    meas('tag demo', document.querySelector('.chip .tag'));
    meas('ev chip', document.querySelector('.ev'));
    meas('conf-chip', document.querySelector('.conf-chip'));
    meas('health', document.querySelector('.health'));
    meas('brand', document.querySelector('.brand'));
    meas('nav a', document.querySelector('.topbar nav a'));
    const chip = document.querySelector('.chip').getBoundingClientRect();
    const seg = document.querySelector('.segmented button').getBoundingClientRect();
    const inspect = document.querySelector('table.compare .inspect').getBoundingClientRect();
    const ev = document.querySelector('.ev').getBoundingClientRect();
    out.targets = { chip: [Math.round(chip.width), Math.round(chip.height)], segmented: [Math.round(seg.width), Math.round(seg.height)], inspect: [Math.round(inspect.width), Math.round(inspect.height)], evChip: [Math.round(ev.width), Math.round(ev.height)] };
    return out;
  });
  console.log('TYPE', JSON.stringify(type, null, 1));

  // 3. focus states
  await page.keyboard.press('Tab'); await page.keyboard.press('Tab');
  await page.screenshot({ path: OUT+'focus-nav.png', clip: { x: 0, y: 0, width: 720, height: 140 } });
  // focus a segmented button
  const seg = page.locator('.segmented button').nth(5);
  await seg.focus(); await page.keyboard.press('Shift+Tab'); await page.keyboard.press('Tab');
  await page.screenshot({ path: OUT+'focus-seg.png', clip: { x: 1000, y: 150, width: 440, height: 190 } });
  const chipIn = page.locator('.chip input').nth(3);
  await chipIn.focus(); await page.keyboard.press('Shift+Tab'); await page.keyboard.press('Tab');
  await page.screenshot({ path: OUT+'focus-chip.png', clip: { x: 0, y: 460, width: 720, height: 120 } });
  await browser.close();
})().catch(e => { console.error('ERR', e); process.exit(1); });
