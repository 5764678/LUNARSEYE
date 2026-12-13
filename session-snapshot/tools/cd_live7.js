const { chromium } = require('playwright');
const ARGS = ['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'];
(async () => {
  const browser = await chromium.launch({ args: ARGS });
  for (const [label, w, h] of [['320x640', 320, 640], ['390x844', 390, 844]]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
    for (const path of ['/', '/illumination', '/terrain', '/compare', '/data']) {
      const page = await ctx.newPage();
      await page.goto('https://lunarseye.onrender.com' + path, { waitUntil: 'networkidle', timeout: 120000 });
      await page.waitForTimeout(1500);
      const m = await page.evaluate(() => {
        const de = document.documentElement;
        const over = [];
        for (const el of document.querySelectorAll('body *')) {
          const r = el.getBoundingClientRect();
          if (r.right > de.clientWidth + 1 && r.width > 0 && getComputedStyle(el).position !== 'fixed') {
            // ignore elements inside a horizontal scroller
            let p = el.parentElement, scroller = false;
            while (p) { const cs = getComputedStyle(p); if ((cs.overflowX === 'auto' || cs.overflowX === 'scroll' || cs.overflowX==='hidden') && p !== document.body && p!==document.documentElement) { scroller = true; break; } p = p.parentElement; }
            if (!scroller) over.push(el.tagName + '.' + (el.className && el.className.baseVal === undefined ? el.className : '') + ' right=' + Math.round(r.right));
          }
        }
        const smallTargets = Array.from(document.querySelectorAll('a,button,input,summary,[role=button]')).filter(e => { const r = e.getBoundingClientRect(); return r.width>0 && (r.height < 24 || r.width < 24); }).length;
        const evs = Array.from(document.querySelectorAll('.ev, .inspect')).map(e => { const r = e.getBoundingClientRect(); return Math.round(r.height); });
        return { scrollW: de.scrollWidth, clientW: de.clientWidth, docH: de.scrollHeight, over: over.slice(0,5), smallTargets, evHeights: Array.from(new Set(evs)) };
      });
      console.log(label, path.padEnd(14), JSON.stringify(m));
      await page.close();
    }
    await ctx.close();
  }
  await browser.close();
})().catch(e => { console.error('ERR', e); process.exit(1); });
