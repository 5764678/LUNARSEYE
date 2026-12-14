const { chromium } = require('playwright');
const BASE = 'https://lunarseye.onrender.com';
const sites = {
 'Nobile rim 1':'66d3179d-597e-5a6f-b360-c3034b187bbc',
 'Leibnitz beta plateau':'db61e9f4-1fd1-51b6-b30d-79c9723e2e57',
 'Cabeus exterior wall 1':'abc2742f-cbc2-5b14-8f2b-0549264d8bcd',
 'Haworth':'ed5d90f6-affb-50f8-ac3f-c8740de58b55',
 'de Gerlache-Kocher massif':'daf7a9e5-48e6-5f7e-83f5-863768ae7e6a',
 'Shackleton rim':'62d5f09c-5c81-5064-bdcd-e167a797b9d9',
 'Shoemaker':'6e647e14-21d8-5b70-b58e-758d0b9ac053',
 'Amundsen 1':'8279e5c1-1c03-5ceb-8060-a3efc927b961',
};
(async () => {
  const browser = await chromium.launch({ args: ['--no-sandbox'] });
  const ctx = await browser.newContext();
  for (const [name, id] of Object.entries(sites)) {
    const url = `${BASE}/api/v1/sites/${id}/timeline?start_utc=2027-01-01T00%3A00%3A00Z&end_utc=2028-01-01T00%3A00%3A00Z&step_s=3600`;
    const t0 = Date.now();
    const res = await ctx.request.get(url, { timeout: 120000 });
    if (!res.ok()) { console.log(name, 'HTTP', res.status()); continue; }
    const j = await res.json();
    const sw = j.sun.terrain ? j.sun.terrain.visible_windows.length : j.sun.astronomical.visible_windows.length;
    const ew = j.earth.terrain ? j.earth.terrain.visible_windows.length : j.earth.astronomical.visible_windows.length;
    const hz = j.horizon;
    console.log(`${name}: sunlit windows ${sw}, earth windows ${ew}, skyline ${hz.min_elevation_deg}..${hz.max_elevation_deg}, truncated ${hz.truncated_count}, available ${hz.available}, ${Date.now()-t0} ms`);
  }
  await browser.close();
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
