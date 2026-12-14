// WCAG 2.2 contrast table for every text/background and graphic/background pair the UI uses.
// Usage: node scripts/contrast.mjs   (prints Markdown; exits 1 if any pair misses its threshold)
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
const lum = ([r, g, b]) => {
  const f = (v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b)
}
const over = (fg, a, bg) => fg.map((c, i) => Math.round(c * a + bg[i] * (1 - a)))
const ratio = (a, b) => {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

const T = {
  dark: {
    bg: hex('#000000'), surface: hex('#0e0e11'), pop: hex('#1c1c1e'), pill: hex('#3a3a3c'),
    fg: hex('#f5f5f7'), fg2: hex('#86868b'), nav: hex('#f5f5f7'), navA: 0.8, link: hex('#2997ff'),
    live: hex('#30d158'), partial: hex('#ff9f0a'), focus: hex('#2997ff'), cobalt: hex('#0071e3'),
    stroke: hex('#f5f5f7'), strokeA: 0.5, accentLine: hex('#2997ff'), amberLine: hex('#ff9f0a'), amberA: 0.5 * 1.15,
  },
  light: {
    bg: hex('#ffffff'), surface: hex('#f5f5f7'), pop: hex('#ffffff'), pill: hex('#ffffff'),
    fg: hex('#1d1d1f'), fg2: hex('#68686d'), nav: hex('#1d1d1f'), navA: 0.8, link: hex('#0066cc'),
    live: hex('#1d8a3b'), partial: hex('#a85a00'), focus: hex('#0071e3'), cobalt: hex('#0071e3'),
    stroke: hex('#1d1d1f'), strokeA: 0.62, accentLine: hex('#0066cc'), amberLine: hex('#884000'), amberA: 0.62 * 1.15,
  },
}
const glass = { dark: [28, 28, 30, 0.72], light: [255, 255, 255, 0.78] }
const seg = { dark: [255, 255, 255, 0.07], light: [0, 0, 0, 0.05] }

const rows = []
for (const [name, t] of Object.entries(T)) {
  const g = glass[name]
  const headerOnBg = over(g.slice(0, 3), g[3], t.bg)
  const headerOnSurface = over(g.slice(0, 3), g[3], t.surface)
  const segOnBg = over(seg[name].slice(0, 3), seg[name][3], t.bg)
  const add = (label, fg, bg, min) => rows.push({ theme: name, label, r: ratio(fg, bg), min })
  add('Headline / body text on page', t.fg, t.bg, 4.5)
  add('Headline text on card', t.fg, t.surface, 4.5)
  add('Secondary text on page', t.fg2, t.bg, 4.5)
  add('Secondary text on card', t.fg2, t.surface, 4.5)
  // the cobalt glow tints the page behind the stage copy; 232/238/248 is the measured median of that area in light
  if (name === 'light') add('Secondary text on the cobalt stage glow (measured background)', t.fg2, [232, 238, 248], 4.5)
  add('Primary text on glass header', t.fg, headerOnBg, 4.5)
  // header chrome (nav links, clock, wordmark tail, theme icons) uses --c-nav, an 80% fg: it has to hold up over whatever
  // scrolls under the glass, down to the worst picture pixel of the opposite polarity (white under dark glass, black under light)
  const nav = (bg) => over(t.nav, t.navA, bg)
  const worst = name === 'dark' ? [255, 255, 255] : [0, 0, 0]
  const headerOnWorst = over(g.slice(0, 3), g[3], worst)
  add('Header chrome text on glass header (over page)', nav(headerOnBg), headerOnBg, 4.5)
  add('Header chrome text on glass header (over card colour)', nav(headerOnSurface), headerOnSurface, 4.5)
  add(`Header chrome text on glass header over a pure-${name === 'dark' ? 'white' : 'black'} image pixel (worst case)`, nav(headerOnWorst), headerOnWorst, 4.5)
  add('Secondary text on segmented track (page)', t.fg2, segOnBg, 4.5)
  add('Selected tab text on active pill', t.fg, t.pill, 4.5)
  add('Text on popover', t.fg, t.pop, 4.5)
  add('Link text on page', t.link, t.bg, 4.5)
  add('Link text on card', t.link, t.surface, 4.5)
  add('Live dot (graphic) on card', t.live, t.surface, 3)
  add('Partial dot (graphic) on card', t.partial, t.surface, 3)
  add('Focus ring on page', t.focus, t.bg, 3)
  add('Focus ring on card', t.focus, t.surface, 3)
  add('Cobalt accent (graphic) on page', t.cobalt, t.bg, 3)
  add('Canvas wireframe at peak alpha on page', over(t.stroke, t.strokeA, t.bg), t.bg, 3)
  add('Canvas accent trajectory at peak alpha', over(t.accentLine, 0.95, t.bg), t.bg, 3)
  add('Canvas amber trajectory at its stroke alpha (line alpha x 1.15)', over(t.amberLine, t.amberA, t.bg), t.bg, 3)
}
const worstCaseOnImage = ratio([255, 255, 255], over([0, 0, 0], 0.72, [255, 255, 255]))
rows.push({ theme: 'both', label: 'White caption on a pure-white image pixel under the 72% scrim (worst case)', r: worstCaseOnImage, min: 4.5 })
const chipWorst = ratio([255, 255, 255], over([0, 0, 0], 0.6, [255, 255, 255]))
rows.push({ theme: 'both', label: 'White badge text on a pure-white image pixel under the 60% chip (worst case)', r: chipWorst, min: 4.5 })

let fail = 0
console.log('| Theme | Pair | Ratio | Needs | Result |\n|---|---|---|---|---|')
for (const x of rows) {
  const ok = x.r >= x.min
  if (!ok) fail++
  console.log(`| ${x.theme} | ${x.label} | ${x.r.toFixed(2)}:1 | ${x.min}:1 | ${ok ? 'pass' : 'FAIL'} |`)
}
process.exit(fail ? 1 : 0)
