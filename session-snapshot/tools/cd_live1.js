const { chromium } = require('playwright');
const OUT = '/tmp/claude-0/s/394161030896/scratchpad/findings/_crops_cd/live/';
(async () => {
  const browser = await chromium.launch({ args: ['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const logs = [];
  page.on('console', m => logs.push(m.type()+': '+m.text().slice(0,200)));
  await page.goto('https://lunarseye.onrender.com/compare', { waitUntil: 'networkidle', timeout: 120000 });
  await page.waitForSelector('.recommendation', { timeout: 120000 });
  await page.waitForTimeout(500);
  // 1. ASSUMED chip -> drawer
  await page.locator('.recommendation .ev').first().click();
  await page.waitForTimeout(500);
  await page.screenshot({ path: OUT+'drawer-assumed-desktop.png' });
  // drawer text
  const dtxt = await page.locator('dialog.drawer').innerText();
  console.log('DRAWER ASSUMED TEXT LEN', dtxt.length);
  console.log(dtxt.slice(0, 3500));
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  // 2. a number in the matrix
  const nums = page.locator('table.compare button.inspect');
  console.log('inspect buttons in matrix:', await nums.count());
  await nums.nth(3).scrollIntoViewIfNeeded();
  await nums.nth(3).click();
  await page.waitForTimeout(500);
  await page.screenshot({ path: OUT+'drawer-number-desktop.png' });
  const d2 = await page.locator('dialog.drawer').innerText();
  console.log('DRAWER NUMBER TEXT:\n', d2.slice(0, 3000));
  await page.keyboard.press('Escape');
  // focusable counts
  const focusables = await page.evaluate(() => {
    const sel = 'a[href],button:not([disabled]),input:not([disabled]),select,textarea,summary,[tabindex]:not([tabindex="-1"])';
    const all = Array.from(document.querySelectorAll(sel)).filter(e => e.offsetParent !== null || getComputedStyle(e).position==='fixed');
    return { total: all.length, inMatrix: document.querySelectorAll('table.compare button.inspect').length, chips: document.querySelectorAll('.chip input').length };
  });
  console.log('FOCUSABLES', JSON.stringify(focusables));
  // headings
  const heads = await page.evaluate(() => Array.from(document.querySelectorAll('h1,h2,h3,h4,[role=heading]')).map(h => h.tagName+': '+h.textContent.trim().slice(0,60)));
  console.log('HEADINGS', JSON.stringify(heads, null, 1));
  const landmarks = await page.evaluate(() => Array.from(document.querySelectorAll('header,nav,main,aside,footer,[role=main],[role=banner],[role=navigation]')).map(e => e.tagName+(e.getAttribute('aria-label')?'['+e.getAttribute('aria-label')+']':'')));
  console.log('LANDMARKS', JSON.stringify(landmarks));
  const live = await page.evaluate(() => Array.from(document.querySelectorAll('[aria-live],[role=status],[role=alert]')).map(e => e.tagName+'.'+e.className+':'+e.textContent.trim().slice(0,50)));
  console.log('LIVE REGIONS', JSON.stringify(live));
  console.log('TITLE', await page.title());
  console.log('CONSOLE', JSON.stringify(logs.slice(0,10)));
  await browser.close();
})().catch(e => { console.error('ERR', e); process.exit(1); });
