import { createRequire } from 'node:module'
const require = createRequire('/opt/node22/lib/node_modules/')
export const { chromium } = require('playwright')
export const PREVIEW = 'http://127.0.0.1:4931/'
export const DEV = 'http://127.0.0.1:5931/'
export const OUT = '/tmp/claude-0/s/394161030896/scratchpad/showcase/qa/canvas'

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

/** Installed before any page script: counts rAF chains, listeners, observers and canvas draw calls. */
export const INSTR = () => {
  const Q = (window.__qa = {
    raf: { requested: 0, cancelled: 0, fired: 0, pending: new Map(), engineFns: new Set(), cur: null, perFn: new Map() },
    listeners: new Map(), // key -> {target,type,capture,stack}
    obs: { RO: new Set(), IO: new Set(), MO: new Set() },
    obsCount: { RO: [0, 0], IO: [0, 0], MO: [0, 0] },
    lc: { added: 0, removed: 0, byType: {} },
    cv: { clear: 0, stroke: 0, draw: 0, fill: 0, widthSets: [], frameMs: [], frameStamps: [] },
    t0: performance.now(),
  })
  // ---- rAF
  const rAF = window.requestAnimationFrame.bind(window)
  const cAF = window.cancelAnimationFrame.bind(window)
  Q.raf.byKey = new Map()
  Q.bursts = []
  Error.stackTraceLimit = 40
  window.requestAnimationFrame = (cb) => {
    Q.raf.requested++
    if (Q.trackBursts && !Q.raf.engineFns.has(cb) && !String(cb).startsWith('function frame') && !String(cb).startsWith('function Dh')) {
      const other = [...Q.raf.pending.values()].some((f) => !Q.raf.engineFns.has(f) && !String(f).startsWith('function frame'))
      if (!other) Q.bursts.push({ t: Math.round(performance.now()), stack: (new Error().stack || '').split('\n').slice(2, 30).map((x) => x.trim().replace(/https?:\/\/[^/]+/, '').replace(/\/@fs.*?deps\//, 'deps/').slice(0, 110)) })
    }
    {
      const k = (cb.name || 'anon') + ' :: ' + String(cb).slice(0, 90).replace(/\s+/g, ' ')
      const e = Q.raf.byKey.get(k) || { n: 0, stack: (new Error().stack || '').split('\n').slice(2, 7).map((x) => x.trim().replace(/https?:\/\/[^/]+/, '').slice(0, 120)).join(' <- ') }
      e.n++
      Q.raf.byKey.set(k, e)
    }
    const id = rAF((t) => {
      Q.raf.pending.delete(id)
      Q.raf.fired++
      const was = Q.raf.cur
      Q.raf.cur = cb
      const s = performance.now()
      try {
        cb(t)
        if (Q.forceFlush && Q.raf.engineFns.has(cb)) {
          // force the deferred 2D canvas ops to rasterise inside the callback so the cost is attributable
          document.querySelector('canvas.scene-canvas').getContext('2d').getImageData(0, 0, 1, 1)
        }
      } finally {
        const d = performance.now() - s
        Q.raf.cur = was
        if (Q.raf.engineFns.has(cb)) {
          Q.cv.frameMs.push(d)
          Q.cv.frameStamps.push(t)
        }
      }
    })
    Q.raf.pending.set(id, cb)
    return id
  }
  window.cancelAnimationFrame = (id) => {
    if (Q.raf.pending.has(id)) Q.raf.cancelled++
    Q.raf.pending.delete(id)
    return cAF(id)
  }
  // ---- listeners
  const objIds = new WeakMap()
  let nid = 1
  const oid = (o) => {
    if (o == null) return 0
    if (!objIds.has(o)) objIds.set(o, nid++)
    return objIds.get(o)
  }
  const tname = (t) => (t === window ? 'window' : t === document ? 'document' : t && t.nodeName ? t.nodeName.toLowerCase() : t?.constructor?.name ?? '?')
  const add = EventTarget.prototype.addEventListener
  const rem = EventTarget.prototype.removeEventListener
  EventTarget.prototype.addEventListener = function (type, fn, opts) {
    if (fn) {
      const cap = typeof opts === 'boolean' ? opts : !!opts?.capture
      const key = oid(this) + '|' + type + '|' + oid(fn) + '|' + cap
      if (!Q.listeners.has(key)) {
        Q.lc.added++
        const stack = (new Error().stack || '').split('\n').slice(2, 6).map((s) => s.trim()).join(' <- ')
        Q.listeners.set(key, { target: tname(this), type, capture: cap, stack, once: !!(opts && opts.once) })
      }
    }
    return add.call(this, type, fn, opts)
  }
  EventTarget.prototype.removeEventListener = function (type, fn, opts) {
    if (fn) {
      const cap = typeof opts === 'boolean' ? opts : !!opts?.capture
      if (Q.listeners.delete(oid(this) + '|' + type + '|' + oid(fn) + '|' + cap)) Q.lc.removed++
    }
    return rem.call(this, type, fn, opts)
  }
  // ---- observers
  for (const [name, key] of [['ResizeObserver', 'RO'], ['IntersectionObserver', 'IO'], ['MutationObserver', 'MO']]) {
    const Orig = window[name]
    window[name] = class extends Orig {
      constructor(cb, o) {
        super(cb, o)
        Q.obsCount[key][0]++
        this.__q = { observed: 0, stack: (new Error().stack || '').split('\n').slice(2, 5).map((s) => s.trim()).join(' <- ') }
      }
      observe(...a) {
        this.__q.observed++
        Q.obs[key].add(this)
        return super.observe(...a)
      }
      disconnect() {
        if (Q.obs[key].has(this)) Q.obsCount[key][1]++
        Q.obs[key].delete(this)
        return super.disconnect()
      }
    }
  }
  // ---- canvas
  const isScene = (c) => c && c.classList && c.classList.contains('scene-canvas')
  const P = CanvasRenderingContext2D.prototype
  const wrap = (name, counter) => {
    const orig = P[name]
    P[name] = function (...a) {
      if (isScene(this.canvas)) {
        Q.cv[counter]++
        if (name === 'clearRect' && Q.raf.cur) Q.raf.engineFns.add(Q.raf.cur)
      }
      return orig.apply(this, a)
    }
  }
  wrap('clearRect', 'clear')
  wrap('stroke', 'stroke')
  wrap('drawImage', 'draw')
  wrap('fill', 'fill')
  const wd = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, 'width')
  Object.defineProperty(HTMLCanvasElement.prototype, 'width', {
    configurable: true,
    enumerable: wd.enumerable,
    get: wd.get,
    set(v) {
      if (isScene(this)) {
        const rec = { t: performance.now(), v, inRO: !!Q.inRO }
        Q.cv.widthSets.push(rec)
        const cv = this
        // a microtask runs right after the current callback: is the bitmap already repainted?
        queueMicrotask(() => {
          rec.tMicro = performance.now()
          try {
            const c = cv.getContext('2d')
            const d = c.getImageData(0, 0, cv.width, cv.height).data
            let a = 0
            for (let i = 3; i < d.length; i += 4 * 97) a += d[i]
            rec.alphaAfterMicrotask = a
          } catch (e) {
            rec.err = String(e)
          }
        })
      }
      wd.set.call(this, v)
    },
  })
  Q.snap = () => ({
    pendingEngine: [...Q.raf.pending.values()].filter((f) => Q.raf.engineFns.has(f)).length,
    pendingTotal: Q.raf.pending.size,
    requested: Q.raf.requested,
    cancelled: Q.raf.cancelled,
    fired: Q.raf.fired,
    clear: Q.cv.clear,
    stroke: Q.cv.stroke,
    draw: Q.cv.draw,
    fill: Q.cv.fill,
    listeners: Q.listeners.size,
    RO: Q.obs.RO.size,
    IO: Q.obs.IO.size,
    MO: Q.obs.MO.size,
  })
}

export async function newPage(browser, { width = 1440, height = 900, dpr = 1, theme = 'dark', reduced = false, touch = false, instr = true, route = true } = {}) {
  const context = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: dpr,
    colorScheme: theme,
    reducedMotion: reduced ? 'reduce' : 'no-preference',
    hasTouch: touch,
    isMobile: touch,
  })
  await context.addInitScript((t) => {
    try { localStorage.setItem('orbital-theme', t) } catch {}
  }, theme)
  if (instr) await context.addInitScript(INSTR)
  // keep the run offline-deterministic: NASA / ISS requests fail fast, the page falls back to reference data
  if (route) {
    await context.route(/^https?:\/\/(api\.nasa\.gov|api\.wheretheiss\.at|api\.open-notify\.org|apod\.nasa\.gov|img\.youtube\.com)\//, (r) => r.abort('internetdisconnected'))
  }
  const page = await context.newPage()
  const logs = []
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) logs.push(`${m.type()}: ${m.text()}`) })
  page.on('pageerror', (e) => logs.push('pageerror: ' + e.message))
  return { context, page, logs }
}

export const scrollToEl = (page, id, frac = 0, offsetPx = 0) =>
  page.evaluate(([id, frac, offsetPx]) => {
    const el = document.getElementById(id)
    const y = el.getBoundingClientRect().top + scrollY + el.offsetHeight * frac + offsetPx
    scrollTo({ top: Math.round(y), behavior: 'instant' })
  }, [id, frac, offsetPx])

export const pct = (arr, q) => {
  if (!arr.length) return NaN
  const d = [...arr].sort((a, b) => a - b)
  return d[Math.min(d.length - 1, Math.floor(d.length * q))]
}
export const r1 = (x) => (Number.isFinite(x) ? Math.round(x * 10) / 10 : x)
