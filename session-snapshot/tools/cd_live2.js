const { chromium } = require('playwright');
const fs = require('fs');
const OUT = '/tmp/claude-0/s/394161030896/scratchpad/findings/_crops_cd/live/';
const DATA = '/tmp/claude-0/s/394161030896/scratchpad/data/';
const ARGS = ['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'];
(async () => {
  const browser = await chromium.launch({ args: ARGS });

  // ---------- A. mobile, real demo trio ----------
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
    const page = await ctx.newPage();
    await page.goto('https://lunarseye.onrender.com/compare', { waitUntil: 'networkidle', timeout: 120000 });
    await page.waitForSelector('.recommendation', { timeout: 120000 });
    await page.waitForTimeout(500);
    const H = await page.evaluate(() => document.documentElement.scrollHeight);
    console.log('MOBILE compare doc height (css px):', H);
    // positions of key blocks
    const pos = await page.evaluate(() => {
      const q = (s) => { const e = document.querySelector(s); if(!e) return null; const r = e.getBoundingClientRect(); return Math.round(r.top + window.scrollY); };
      return { questions: q('.mission'), picker: q('.chips'), recommendation: q('.recommendation'), ranking: q('table.ranking'), verdict: q('.verdict'), measures: q('table.compare'), assumptions: q('.card:last-child') };
    });
    console.log('MOBILE block tops (css px):', JSON.stringify(pos));
    // ranking table
    await page.evaluate((y) => window.scrollTo(0, y - 80), pos.ranking);
    await page.waitForTimeout(300);
    await page.screenshot({ path: OUT+'m-ranking.png' });
    // measures matrix
    await page.evaluate((y) => window.scrollTo(0, y - 120), pos.measures);
    await page.waitForTimeout(300);
    await page.screenshot({ path: OUT+'m-measures-1.png' });
    await page.evaluate((y) => window.scrollTo(0, y + 500), pos.measures);
    await page.waitForTimeout(300);
    await page.screenshot({ path: OUT+'m-measures-2.png' });
    // scroll the table horizontally to see the recommended column
    const sw = await page.evaluate(() => { const t = document.querySelector('.card.table-scroll'); return t ? {sw: t.scrollWidth, cw: t.clientWidth} : null; });
    console.log('MOBILE matrix scroll width vs client width', JSON.stringify(sw));
    await page.evaluate(() => { const t = document.querySelector('.card.table-scroll'); if (t) t.scrollLeft = 10000; });
    await page.waitForTimeout(300);
    await page.screenshot({ path: OUT+'m-measures-3-scrolled.png' });
    // end of page
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await page.waitForTimeout(300);
    await page.screenshot({ path: OUT+'m-bottom.png' });
    // drawer on mobile
    await page.evaluate((y) => window.scrollTo(0, y), pos.recommendation);
    await page.waitForTimeout(200);
    await page.locator('.recommendation .ev').first().tap();
    await page.waitForTimeout(500);
    await page.screenshot({ path: OUT+'m-drawer-assumed.png' });
    // sticky topbar?
    const sticky = await page.evaluate(() => getComputedStyle(document.querySelector('.topbar')).position);
    console.log('MOBILE topbar position:', sticky);
    await ctx.close();
  }

  // ---------- B. desktop with 9-site stub ----------
  {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    const all0 = JSON.parse(fs.readFileSync(DATA+'compare-all-0.json','utf8'));
    const ids = all0.rows.map(r => r.site_id);
    await page.route('**/api/v1/compare**', async route => {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(all0) });
    });
    await page.goto('https://lunarseye.onrender.com/compare?sites='+ids.join(','), { waitUntil: 'networkidle', timeout: 120000 });
    await page.waitForSelector('.recommendation', { timeout: 120000 });
    await page.waitForTimeout(600);
    await page.screenshot({ path: OUT+'d9-full.png', fullPage: true });
    const info = await page.evaluate(() => { const t = document.querySelector('.card.table-scroll'); return {sw: t.scrollWidth, cw: t.clientWidth}; });
    console.log('DESKTOP 9-site matrix scroll width vs client width', JSON.stringify(info));
    await ctx.close();
  }
  await browser.close();
})().catch(e => { console.error('ERR', e); process.exit(1); });
