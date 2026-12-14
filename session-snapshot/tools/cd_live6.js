const { chromium } = require('playwright');
const OUT = '/tmp/claude-0/s/394161030896/scratchpad/findings/_crops_cd/live/';
const ARGS = ['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'];
(async () => {
  const browser = await chromium.launch({ args: ARGS });
  {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 1400 }, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    await page.goto('https://lunarseye.onrender.com/data', { waitUntil: 'networkidle', timeout: 120000 });
    await page.waitForSelector('section.card', { timeout: 60000 });
    const sums = page.locator('details.more > summary');
    const n = await sums.count();
    for (let i = 0; i < n; i++) await sums.nth(i).click();
    await page.waitForTimeout(400);
    await page.screenshot({ path: OUT+'data-open-desktop.png' });
    const heads = await page.evaluate(() => Array.from(document.querySelectorAll('h1,h2,h3')).map(h => h.tagName+': '+h.textContent.trim().slice(0,50)));
    console.log('DATA HEADINGS', JSON.stringify(heads));
    const links = await page.evaluate(() => Array.from(document.querySelectorAll('a[target=_blank]')).map(a => a.textContent.trim()+' | rel='+a.rel+' | aria='+a.getAttribute('aria-label')));
    console.log('DATA EXTERNAL LINKS', JSON.stringify(links));
    const flags = await page.evaluate(() => Array.from(document.querySelectorAll('.flag')).map(f => f.textContent.trim()+' | '+getComputedStyle(f).color));
    console.log('FLAGS', JSON.stringify(flags));
    await ctx.close();
  }
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
    const page = await ctx.newPage();
    await page.goto('https://lunarseye.onrender.com/data', { waitUntil: 'networkidle', timeout: 120000 });
    await page.waitForSelector('section.card', { timeout: 60000 });
    const sums = page.locator('details.more > summary');
    await sums.nth(1).click();
    await page.waitForTimeout(400);
    const y = await page.evaluate(() => { const d = document.querySelectorAll('details.more')[1]; return Math.round(d.getBoundingClientRect().top + window.scrollY); });
    await page.evaluate((y) => window.scrollTo(0, y - 60), y);
    await page.waitForTimeout(300);
    await page.screenshot({ path: OUT+'data-open-mobile.png' });
    const H = await page.evaluate(() => document.documentElement.scrollHeight);
    console.log('DATA MOBILE height css px', H);
    await ctx.close();
  }
  await browser.close();
})().catch(e => { console.error('ERR', e); process.exit(1); });
