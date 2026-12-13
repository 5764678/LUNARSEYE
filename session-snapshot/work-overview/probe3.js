const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch({ args: ['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 1420 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  await page.goto('https://lunarseye.onrender.com/', { waitUntil: 'networkidle', timeout: 120000 });
  await page.waitForTimeout(3000);

  async function pickSite(name) {
    await page.locator('button.site', { hasText: name }).first().click();
    // loading state snapshot
    await page.waitForTimeout(250);
    const loading = await page.evaluate(() => (document.querySelector('.lanes-placeholder')||{}).innerText || null);
    const sideTxt = await page.evaluate(() => (document.querySelector('.side')||{}).innerText.slice(0,120));
    console.log('LOADING?', name, JSON.stringify(loading), '| side:', JSON.stringify(sideTxt));
    await page.waitForFunction(() => !document.querySelector('.lanes-placeholder'), null, { timeout: 90000 }).catch(()=>{});
    await page.waitForTimeout(1500);
  }

  await pickSite('Shackleton rim');
  await page.screenshot({ path: 'probe-site-shackleton-rim.png' });
  console.log((await page.evaluate(() => document.querySelector('.side').innerText)).replace(/\n/g,' | ').slice(0,900));

  await pickSite('Amundsen 1');
  await page.screenshot({ path: 'probe-site-amundsen1.png' });
  console.log((await page.evaluate(() => document.querySelector('.side').innerText)).replace(/\n/g,' | ').slice(0,900));

  // windows
  await page.locator('.segmented[aria-label="Analysis window"] button', { hasText: '30 days' }).click();
  await page.waitForTimeout(2500);
  await page.waitForFunction(() => !document.querySelector('.lanes-placeholder'), null, { timeout: 90000 }).catch(()=>{});
  await page.screenshot({ path: 'probe-30d-amundsen1.png' });
  await page.locator('button.site', { hasText: 'Connecting ridge' }).first().click();
  await page.waitForTimeout(2500);
  await page.waitForFunction(() => !document.querySelector('.lanes-placeholder'), null, { timeout: 90000 }).catch(()=>{});
  await page.screenshot({ path: 'probe-30d-connecting.png' });
  await page.locator('.segmented[aria-label="Analysis window"] button', { hasText: '90 days' }).click();
  await page.waitForTimeout(2500);
  await page.waitForFunction(() => !document.querySelector('.lanes-placeholder'), null, { timeout: 90000 }).catch(()=>{});
  await page.screenshot({ path: 'probe-90d-connecting.png' });
  await browser.close();
})().catch(e => { console.error('ERR', e); process.exit(1); });
