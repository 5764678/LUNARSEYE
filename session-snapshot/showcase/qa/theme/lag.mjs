import { chromium, newPage, settle, scrollTo, positions, BASE, OUT } from './common.mjs'
const browser = await chromium.launch()
const { context, page } = await newPage(browser, { width: 1440, height: 900, theme: 'dark' })
await page.goto(BASE, { waitUntil: 'load' }); await settle(page, 1500)
const pos = await positions(page)
const out = {}
for (const [name, y] of [['hero', 0], ['tele2', pos.tele2], ['tele3', pos.tele3], ['end', pos.end]]) {
  await scrollTo(page, y); await settle(page, 1800)
  // reset to dark if needed
  const th = await page.evaluate(() => document.documentElement.dataset.theme)
  if (th !== 'dark') { await page.getByRole('switch', { name: 'Light mode' }).first().click(); await settle(page, 1400) }
  const res = await page.evaluate(async () => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms))
    document.querySelector('[role=switch]').click()
    await wait(430)
    const body = getComputedStyle(document.body)
    const bodyColor = body.color, bodyBg = body.backgroundColor
    const varFg = getComputedStyle(document.documentElement).getPropertyValue('--c-fg').trim()
    const items = []
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    let n
    while ((n = walker.nextNode())) {
      const t = n.nodeValue.trim(); if (!t) continue
      const el = n.parentElement; const r = el.getBoundingClientRect()
      if (r.width < 3 || r.bottom < 0 || r.top > innerHeight) continue
      if (el.closest('.sr-only')) continue
      const cs = getComputedStyle(el)
      items.push({ t: t.slice(0, 40), cls: (el.className && el.className.baseVal === undefined ? el.className : '').toString().slice(0, 80), color: cs.color, tr: cs.transitionProperty.slice(0, 40) })
    }
    return { bodyColor, bodyBg, varFg, items }
  })
  out[name] = res
  await wait_ms(1400)
}
function wait_ms(ms) { return new Promise((r) => setTimeout(r, ms)) }
for (const [k, v] of Object.entries(out)) {
  console.log(`\n[${k}] t=430ms after dark->light  body.color=${v.bodyColor} body.bg=${v.bodyBg} --c-fg=${v.varFg}`)
  const groups = {}
  for (const it of v.items) (groups[it.color] ||= []).push(it)
  for (const [c, arr] of Object.entries(groups)) console.log(`  ${c}  x${arr.length}  e.g. ${arr.slice(0, 3).map((a) => `'${a.t}' [${a.cls.slice(0, 40)}] tr=${a.tr}`).join(' | ')}`)
}
await browser.close()
