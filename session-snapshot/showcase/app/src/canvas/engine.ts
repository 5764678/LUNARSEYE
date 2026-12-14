import { DEG, TAU, clamp, dampFactor, lerp, mulberry32, sampleKeys, smoothstep } from '../lib/math'
import { modelIssGroundTrack } from '../lib/orbit'
import { STAGE_WINDOWS, stageWeight } from '../lib/stages'
import { FACTS } from '../data/facts'
import type { MissionId } from '../data/missions'
import { PAL, PAL_LEN, readPalette } from './palette'
import { MISSION_ORDER, MISSION_SCENES } from './params'

/**
 * The orbital stage: one 2D canvas, one rAF chain, hand-projected 3D (no WebGL, no three.js).
 * React never renders per frame: the engine pulls scroll/velocity values from MotionValues
 * inside its own loop and writes only to the canvas.
 */
export interface SceneInputs {
  /** 0..1 progress through the hero (spring-smoothed) */
  hero: () => number
  /** 0..1 progress through the pinned 300vh track (spring-smoothed) */
  scrub: () => number
  /** 0..1 how far the mission switcher has come into view */
  mission: () => number
  /** scroll velocity in px/s (spring-smoothed) */
  velocity: () => number
}

export type StillZone = 'hero' | 'mission' | 'none'

export interface SceneEngine {
  setMission: (id: MissionId) => void
  setReducedMotion: (on: boolean) => void
  /** the loop only runs while a zone that shows the canvas is on screen */
  setActive: (on: boolean) => void
  setStillZone: (zone: StillZone) => void
  refreshTheme: () => void
  destroy: () => void
}

const INERT_ENGINE: SceneEngine = {
  setMission: () => undefined,
  setReducedMotion: () => undefined,
  setActive: () => undefined,
  setStillZone: () => undefined,
  refreshTheme: () => undefined,
  destroy: () => undefined,
}

// ---------------------------------------------------------------- constants
const D = 3.4 // camera distance in Earth radii
const FOCAL = Math.sqrt(D * D - 1)
const MAX_PARTICLES = 520
const RING_SEG = 120
const POLY_MAX = 48
const POLY_PTS = RING_SEG + 8
const SPRITE = 256
const NO_DASH: number[] = []
const AXIS_DASH = [2, 7]

// backing-store budget: DPR is capped at 2 (a 3x canvas quadruples the fill cost of hairlines that read the same at 2x)
// and the bitmap is limited to a pixel count, so a 5K display does not rasterise 15 MP every frame
const DPR_CAP = 2
const MAX_PIXELS = 6_000_000 // 1440x900 @ 2x (5.2 MP) and 390x844 @ 3x phones stay at full resolution
// frame-time governor: this many slow frames in net steps the resolution down by half a DPR, and never back up
const SLOW_FRAME_MS = 40
const SLOW_FRAME_LIMIT = 45

/** Camera keyframes along u = hero + scrub: 0 page top, 1 scrub start, 2 scrub end. */
const U_KEYS = [0, 1, 1.19, 1.53, 1.88, 2]
const ZOOM_KEYS = [1.9, 1.0, 1.16, 0.92, 0.66, 0.64]
const PITCH_KEYS = [0.24, 0.34, 0.5, 0.58, 0.36, 0.34]
const TILT_KEYS = [0, 0, 0, 0.34, -0.36, -0.36]

/** NASA Deep Space Network complexes: Goldstone, Madrid, Canberra (lat, lon in degrees). */
const STATIONS: ReadonlyArray<readonly [number, number]> = [
  [35.43, -116.89],
  [40.43, -4.25],
  [-35.4, 148.98],
]
const JEZERO: readonly [number, number] = [18.4446, 77.4509]

// polyline styles
const S_RING = 0
const S_ACCENT = 1
const S_AMBER = 2
const S_AXIS = 3

// ---------------------------------------------------------------- static geometry
function buildGlobe() {
  const xs: number[] = []
  const ys: number[] = []
  const zs: number[] = []
  const starts: number[] = []
  const lens: number[] = []
  const push = (lat: number, lon: number) => {
    const cl = Math.cos(lat)
    xs.push(cl * Math.sin(lon))
    ys.push(Math.sin(lat))
    zs.push(cl * Math.cos(lon))
  }
  for (let la = -80; la <= 80; la += 20) {
    starts.push(xs.length)
    lens.push(73)
    for (let i = 0; i <= 72; i++) push(la * DEG, (i / 72) * TAU)
  }
  for (let lo = 0; lo < 360; lo += 20) {
    starts.push(xs.length)
    lens.push(37)
    for (let i = 0; i <= 36; i++) push((-90 + i * 5) * DEG, lo * DEG)
  }
  return {
    n: xs.length,
    gx: Float32Array.from(xs),
    gy: Float32Array.from(ys),
    gz: Float32Array.from(zs),
    starts,
    lens,
  }
}
const GLOBE = buildGlobe()

// ---------------------------------------------------------------- tiny 3x3 matrix kit (row-major)
function rotX(o: Float64Array, a: number): void {
  const c = Math.cos(a)
  const s = Math.sin(a)
  o[0] = 1
  o[1] = 0
  o[2] = 0
  o[3] = 0
  o[4] = c
  o[5] = -s
  o[6] = 0
  o[7] = s
  o[8] = c
}
function rotY(o: Float64Array, a: number): void {
  const c = Math.cos(a)
  const s = Math.sin(a)
  o[0] = c
  o[1] = 0
  o[2] = s
  o[3] = 0
  o[4] = 1
  o[5] = 0
  o[6] = -s
  o[7] = 0
  o[8] = c
}
function rotZ(o: Float64Array, a: number): void {
  const c = Math.cos(a)
  const s = Math.sin(a)
  o[0] = c
  o[1] = -s
  o[2] = 0
  o[3] = s
  o[4] = c
  o[5] = 0
  o[6] = 0
  o[7] = 0
  o[8] = 1
}
/** o = a * b (o must not alias a or b) */
function mul(o: Float64Array, a: Float64Array, b: Float64Array): void {
  for (let r = 0; r < 3; r++) {
    const a0 = a[r * 3]!
    const a1 = a[r * 3 + 1]!
    const a2 = a[r * 3 + 2]!
    o[r * 3] = a0 * b[0]! + a1 * b[3]! + a2 * b[6]!
    o[r * 3 + 1] = a0 * b[1]! + a1 * b[4]! + a2 * b[7]!
    o[r * 3 + 2] = a0 * b[2]! + a1 * b[5]! + a2 * b[8]!
  }
}

function stageLocal(i: number, s: number): number {
  const w = STAGE_WINDOWS[i]!
  return clamp((s - w[0]) / (w[3] - w[0]))
}

function kepler(meanAnomaly: number, e: number): number {
  let ea = meanAnomaly + e * Math.sin(meanAnomaly)
  for (let i = 0; i < 4; i++) ea -= (ea - e * Math.sin(ea) - meanAnomaly) / (1 - e * Math.cos(ea))
  return ea
}

// ---------------------------------------------------------------- engine
interface Sprite {
  c: HTMLCanvasElement
  g: CanvasRenderingContext2D
}

interface Body {
  wx: number
  wy: number
  br: number
  tint: number
  alpha: number
  stride: number
  vx: number
  vy: number
  vz: number
  scx: number
  scy: number
  limbR: number
  frontZ: number
}

interface RingState {
  m: Float64Array
  cx: number
  cz: number
  a: number
  b: number
}

const newBody = (): Body => ({
  wx: 0,
  wy: 0,
  br: 1,
  tint: 0,
  alpha: 0,
  stride: 1,
  vx: 0,
  vy: 0,
  vz: 0,
  scx: 0,
  scy: 0,
  limbR: 1,
  frontZ: 0,
})
const newRing = (): RingState => ({ m: new Float64Array(9), cx: 0, cz: 0, a: 1, b: 1 })

export function createSceneEngine(canvas: HTMLCanvasElement, inputs: SceneInputs): SceneEngine {
  const context = canvas.getContext('2d')
  if (!context) return INERT_ENGINE
  const ctx: CanvasRenderingContext2D = context

  // ---- lifecycle state
  let W = 0
  let H = 0
  let dpr = 1
  let dprCeil = DPR_CAP
  let slowFrames = 0
  let frames = 0
  let dprQuery: MediaQueryList | null = null
  let destroyed = false
  let active = false
  let reduced = false
  let still: StillZone = 'hero'
  let rafId = 0
  let last = 0
  let time = 0
  let mobile = false
  let shortLandscape = false
  let hushLeft: CanvasGradient | null = null
  let hushBottom: CanvasGradient | null = null
  let hushHero: CanvasGradient | null = null
  let nParticles = MAX_PARTICLES

  // ---- smoothed inputs
  let vN = 0
  let spin = 0.9
  let ptrX = 0
  let ptrY = 0
  let camPX = 0
  let camPY = 0
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches

  // ---- palette (target = what CSS says, current = what is drawn; eased over ~500 ms)
  const palT = new Float64Array(PAL_LEN)
  const palC = new Float64Array(PAL_LEN)
  let palMoving = false
  let palDirty = true
  let cssStroke = ''
  let cssAccentLine = ''
  let cssAmberLine = ''
  let cssParticle = ''

  // ---- cross-fade weights per mission
  const mw = new Float64Array(3)
  const mwT = new Float64Array(3)
  mw[0] = 1
  mwT[0] = 1

  // ---- camera / projection
  let K = 1
  let camCx = 0
  let camCy = 0
  let basePx = 100
  const V = new Float64Array(9)
  const G = new Float64Array(9)
  const T1 = new Float64Array(9)
  const T2 = new Float64Array(9)
  const T3 = new Float64Array(9)
  const OUT = { x: 0, y: 0, z: 0 }

  const ringA = newRing()
  const ringB = newRing()
  const ringC = newRing()
  const bodyMain = newBody()
  const bodyMinor = newBody()

  // ---- globe scratch
  const grx = new Float32Array(GLOBE.n)
  const gry = new Float32Array(GLOBE.n)
  const grz = new Float32Array(GLOBE.n)
  const gsx = new Float32Array(GLOBE.n)
  const gsy = new Float32Array(GLOBE.n)

  // ---- polyline batch (rings, field lines, traces)
  const polyX = new Float32Array(POLY_MAX * POLY_PTS)
  const polyY = new Float32Array(POLY_MAX * POLY_PTS)
  const polyZ = new Float32Array(POLY_MAX * POLY_PTS)
  const polyLen = new Uint16Array(POLY_MAX)
  const polyStyle = new Uint8Array(POLY_MAX)
  const polyAlpha = new Float32Array(POLY_MAX)
  let polyN = 0

  // ---- particles
  const ppx = new Float32Array(MAX_PARTICLES)
  const ppy = new Float32Array(MAX_PARTICLES)
  const ppz = new Float32Array(MAX_PARTICLES)
  const ppv = new Float32Array(MAX_PARTICLES)
  const psx = new Float32Array(MAX_PARTICLES)
  const psy = new Float32Array(MAX_PARTICLES)
  const psx2 = new Float32Array(MAX_PARTICLES)
  const psy2 = new Float32Array(MAX_PARTICLES)
  const pbk = new Uint8Array(MAX_PARTICLES)
  const rnd = mulberry32(20261213)
  for (let i = 0; i < MAX_PARTICLES; i++) {
    ppx[i] = (rnd() * 2 - 1) * 7
    ppy[i] = (rnd() * 2 - 1) * 4.2
    ppz[i] = -9 + rnd() * 11
    ppv[i] = 0.4 + rnd() * 0.9
  }

  // ---- ISS ground track in globe-local unit vectors (static, rotates with the globe)
  const TRACK_N = 110
  const track = new Float32Array(TRACK_N * 3)
  {
    const t0 = Date.now()
    const dt = (FACTS.iss.period_min * 60 * 1.1) / (TRACK_N - 1)
    for (let i = 0; i < TRACK_N; i++) {
      const p = modelIssGroundTrack(t0 + i * dt * 1000, FACTS.iss.inclination_deg, FACTS.iss.period_min)
      const lat = p.lat * DEG
      const lon = p.lon * DEG
      track[i * 3] = Math.cos(lat) * Math.sin(lon)
      track[i * 3 + 1] = Math.sin(lat)
      track[i * 3 + 2] = Math.cos(lat) * Math.cos(lon)
    }
  }

  // ---- sprites (regenerated only when the palette moves)
  const makeSprite = (size: number): Sprite => {
    const c = document.createElement('canvas')
    c.width = size
    c.height = size
    const g = c.getContext('2d')
    if (!g) throw new Error('2d context unavailable')
    return { c, g }
  }
  const sprGlowE = makeSprite(SPRITE)
  const sprGlowM = makeSprite(SPRITE)
  const sprDiscE = makeSprite(SPRITE)
  const sprDiscM = makeSprite(SPRITE)
  const sprBlob = makeSprite(SPRITE)
  const sprDotA = makeSprite(64)
  const sprDotB = makeSprite(64)

  const pal = (i: number): number => palC[i]!
  const rgb = (o: number): string =>
    `rgb(${Math.round(palC[o]!)},${Math.round(palC[o + 1]!)},${Math.round(palC[o + 2]!)})`
  const rgba = (o: number, a: number): string =>
    `rgba(${Math.round(palC[o]!)},${Math.round(palC[o + 1]!)},${Math.round(palC[o + 2]!)},${a})`

  function paintRadial(
    s: Sprite,
    x0: number,
    y0: number,
    r0: number,
    x1: number,
    y1: number,
    r1: number,
    stops: ReadonlyArray<readonly [number, string]>,
    clipDisc: boolean,
  ): void {
    const size = s.c.width
    s.g.clearRect(0, 0, size, size)
    const gr = s.g.createRadialGradient(x0 * size, y0 * size, r0 * size, x1 * size, y1 * size, r1 * size)
    for (const [o, c] of stops) gr.addColorStop(o, c)
    s.g.fillStyle = gr
    if (clipDisc) {
      s.g.beginPath()
      s.g.arc(size / 2, size / 2, size / 2 - 0.5, 0, TAU)
      s.g.fill()
    } else {
      s.g.fillRect(0, 0, size, size)
    }
  }

  function rebuildColors(): void {
    cssStroke = rgb(PAL.stroke)
    cssAccentLine = rgb(PAL.accentLine)
    cssAmberLine = rgb(PAL.amberLine)
    cssParticle = rgb(PAL.particle)
    const ac = PAL.accent
    const am = PAL.amber
    const st = PAL.stroke
    const d0 = pal(PAL.disc0)
    const d1 = pal(PAL.disc1)
    const glow = (o: number): ReadonlyArray<readonly [number, string]> => [
      [0, rgba(o, 0)],
      [0.575, rgba(o, 0)],
      [0.59, rgba(o, 0.5)],
      [0.7, rgba(o, 0.18)],
      [0.85, rgba(o, 0.05)],
      [1, rgba(o, 0)],
    ]
    paintRadial(sprGlowE, 0.5, 0.5, 0, 0.5, 0.5, 0.5, glow(ac), false)
    paintRadial(sprGlowM, 0.5, 0.5, 0, 0.5, 0.5, 0.5, glow(am), false)
    paintRadial(
      sprDiscE,
      0.36,
      0.3,
      0,
      0.5,
      0.5,
      0.5,
      [
        [0, rgba(ac, d0)],
        [0.62, rgba(ac, (d0 + d1) * 0.5)],
        [1, rgba(st, d1)],
      ],
      true,
    )
    paintRadial(
      sprDiscM,
      0.36,
      0.3,
      0,
      0.5,
      0.5,
      0.5,
      [
        [0, rgba(am, Math.max(d0, 0.09))],
        [0.62, rgba(am, Math.max((d0 + d1) * 0.5, 0.05))],
        [1, rgba(st, d1)],
      ],
      true,
    )
    paintRadial(sprBlob, 0.5, 0.5, 0, 0.5, 0.5, 0.5, [
      [0, rgba(am, 0.5)],
      [0.35, rgba(am, 0.2)],
      [1, rgba(am, 0)],
    ], false)
    paintRadial(sprDotA, 0.5, 0.5, 0, 0.5, 0.5, 0.5, [
      [0, rgba(PAL.accentLine, 1)],
      [0.22, rgba(PAL.accentLine, 0.85)],
      [0.55, rgba(PAL.accentLine, 0.18)],
      [1, rgba(PAL.accentLine, 0)],
    ], false)
    paintRadial(sprDotB, 0.5, 0.5, 0, 0.5, 0.5, 0.5, [
      [0, rgba(PAL.amberLine, 1)],
      [0.22, rgba(PAL.amberLine, 0.85)],
      [0.55, rgba(PAL.amberLine, 0.18)],
      [1, rgba(PAL.amberLine, 0)],
    ], false)
    palDirty = false
  }

  function stepPalette(dt: number): void {
    if (!palMoving) return
    const f = dampFactor(0.16, dt)
    let maxDelta = 0
    for (let i = 0; i < PAL_LEN; i++) {
      const d = palT[i]! - palC[i]!
      palC[i] = palC[i]! + d * f
      const ad = Math.abs(d)
      if (ad > maxDelta) maxDelta = ad
    }
    if (maxDelta < 0.004) {
      palC.set(palT)
      palMoving = false
    }
    palDirty = true
  }

  // ---------------------------------------------------------------- polyline batch
  function polyBegin(style: number, alpha: number): number {
    if (polyN >= POLY_MAX) return -1
    const i = polyN++
    polyLen[i] = 0
    polyStyle[i] = style
    polyAlpha[i] = alpha
    return i
  }
  function polyPush(i: number, x: number, y: number, z: number): void {
    if (i < 0) return
    const n = polyLen[i]!
    if (n >= POLY_PTS) return
    const o = i * POLY_PTS + n
    polyX[o] = x
    polyY[o] = y
    polyZ[o] = z
    polyLen[i] = n + 1
  }

  /** Strokes one half (back: z < 0, front: z >= 0) of every polyline in the batch. */
  function flushPolys(front: boolean): void {
    ctx.lineJoin = 'round'
    ctx.lineCap = 'round'
    const w = pal(PAL.lineW)
    const lineA = pal(PAL.lineA)
    const backA = pal(PAL.backA)
    for (let p = 0; p < polyN; p++) {
      const n = polyLen[p]!
      const a = polyAlpha[p]!
      if (n < 2 || a < 0.012) continue
      const style = polyStyle[p]!
      ctx.strokeStyle = style === S_RING ? cssStroke : style === S_AMBER ? cssAmberLine : cssAccentLine
      ctx.lineWidth = style === S_AXIS ? w * 0.9 : w
      ctx.setLineDash(style === S_AXIS ? AXIS_DASH : NO_DASH)
      ctx.globalAlpha = a * (style === S_RING ? (front ? lineA : backA) : front ? lineA * 1.15 : backA * 1.4)
      const base = p * POLY_PTS
      ctx.beginPath()
      let pen = false
      let any = false
      for (let i = 0; i < n - 1; i++) {
        const o = base + i
        const f = (polyZ[o]! + polyZ[o + 1]!) * 0.5 >= 0
        if (f === front) {
          if (!pen) {
            ctx.moveTo(polyX[o]!, polyY[o]!)
            pen = true
          }
          ctx.lineTo(polyX[o + 1]!, polyY[o + 1]!)
          any = true
        } else {
          pen = false
        }
      }
      if (any) ctx.stroke()
    }
    ctx.setLineDash(NO_DASH)
  }

  // ---------------------------------------------------------------- rings
  function setRing(r: RingState, cx: number, cz: number, a: number, b: number, inc: number, rot: number): void {
    rotY(T1, rot)
    rotX(T2, inc)
    mul(T3, T1, T2)
    mul(r.m, V, T3)
    r.cx = cx
    r.cz = cz
    r.a = a
    r.b = b
  }

  function ringPoint(r: RingState, th: number): void {
    const lx = r.cx + r.a * Math.cos(th)
    const lz = r.cz + r.b * Math.sin(th)
    const m = r.m
    const x = m[0]! * lx + m[2]! * lz
    const y = m[3]! * lx + m[5]! * lz
    const z = m[6]! * lx + m[8]! * lz
    const s = K / (D - z)
    OUT.x = camCx + x * s
    OUT.y = camCy - y * s
    OUT.z = z
  }

  function ringPoly(r: RingState, style: number, alpha: number, start: number, sweep: number): void {
    if (alpha < 0.012) return
    const p = polyBegin(style, alpha)
    for (let j = 0; j <= RING_SEG; j++) {
      ringPoint(r, start + (sweep * j) / RING_SEG)
      polyPush(p, OUT.x, OUT.y, OUT.z)
    }
  }

  // ---------------------------------------------------------------- sprites on screen
  function dot(s: Sprite, x: number, y: number, size: number, alpha: number): void {
    if (alpha < 0.01) return
    ctx.globalAlpha = alpha
    ctx.drawImage(s.c, x - size / 2, y - size / 2, size, size)
  }

  function core(x: number, y: number, r: number, alpha: number, style: string): void {
    if (alpha < 0.01) return
    ctx.globalAlpha = alpha
    ctx.fillStyle = style
    ctx.beginPath()
    ctx.arc(x, y, r, 0, TAU)
    ctx.fill()
  }

  // ---------------------------------------------------------------- bodies
  function prepBody(b: Body): void {
    const vx = V[0]! * b.wx + V[1]! * b.wy
    const vy = V[3]! * b.wx + V[4]! * b.wy
    const vz = V[6]! * b.wx + V[7]! * b.wy
    const dist = D - vz
    const s0 = K / dist
    b.vx = vx
    b.vy = vy
    b.vz = vz
    b.scx = camCx + vx * s0
    b.scy = camCy - vy * s0
    b.limbR = (K * b.br) / Math.sqrt(dist * dist - b.br * b.br)
    b.frontZ = b.br / dist
  }

  function drawBodyGlow(b: Body): void {
    if (b.alpha < 0.012) return
    const glowA = pal(PAL.glowA) * b.alpha
    const size = b.limbR / 0.294
    ctx.globalAlpha = glowA * (1 - b.tint)
    if (b.tint < 0.99) ctx.drawImage(sprGlowE.c, b.scx - size / 2, b.scy - size / 2, size, size)
    ctx.globalAlpha = glowA * b.tint
    if (b.tint > 0.01) ctx.drawImage(sprGlowM.c, b.scx - size / 2, b.scy - size / 2, size, size)
    // sun-side rim light, a soft amber bloom hugging the upper-right limb
    const bs = b.limbR * 1.9
    ctx.globalAlpha = glowA * 0.85
    ctx.drawImage(sprBlob.c, b.scx + b.limbR * 0.66 - bs / 2, b.scy - b.limbR * 0.58 - bs / 2, bs, bs)
  }

  function strokeMesh(b: Body, front: boolean, alpha: number): void {
    ctx.beginPath()
    for (let l = 0; l < GLOBE.starts.length; l += b.stride) {
      const o = GLOBE.starts[l]!
      const len = GLOBE.lens[l]!
      let pen = false
      for (let i = 0; i < len - 1; i++) {
        const a = o + i
        const f = (grz[a]! + grz[a + 1]!) * 0.5 > b.frontZ * 0.9
        if (f === front) {
          if (!pen) {
            ctx.moveTo(gsx[a]!, gsy[a]!)
            pen = true
          }
          ctx.lineTo(gsx[a + 1]!, gsy[a + 1]!)
        } else {
          pen = false
        }
      }
    }
    ctx.globalAlpha = alpha
    ctx.stroke()
  }

  function drawBodySolid(b: Body, wireStyle: number): void {
    if (b.alpha < 0.012) return
    // erase what is behind the planet so the sphere reads as solid
    ctx.globalCompositeOperation = 'destination-out'
    ctx.globalAlpha = Math.min(1, b.alpha * 1.05)
    ctx.fillStyle = '#000'
    ctx.beginPath()
    ctx.arc(b.scx, b.scy, b.limbR, 0, TAU)
    ctx.fill()
    ctx.globalCompositeOperation = 'source-over'

    const d = b.limbR * 2
    ctx.globalAlpha = b.alpha * (1 - b.tint)
    if (b.tint < 0.99) ctx.drawImage(sprDiscE.c, b.scx - b.limbR, b.scy - b.limbR, d, d)
    ctx.globalAlpha = b.alpha * b.tint
    if (b.tint > 0.01) ctx.drawImage(sprDiscM.c, b.scx - b.limbR, b.scy - b.limbR, d, d)

    // rotate + project the lat/lon mesh
    const g0 = G[0]!
    const g1 = G[1]!
    const g2 = G[2]!
    const g3 = G[3]!
    const g4 = G[4]!
    const g5 = G[5]!
    const g6 = G[6]!
    const g7 = G[7]!
    const g8 = G[8]!
    const { gx, gy, gz, n } = GLOBE
    for (let i = 0; i < n; i++) {
      const x = gx[i]!
      const y = gy[i]!
      const z = gz[i]!
      const rx = g0 * x + g1 * y + g2 * z
      const ry = g3 * x + g4 * y + g5 * z
      const rz = g6 * x + g7 * y + g8 * z
      grx[i] = rx
      gry[i] = ry
      grz[i] = rz
      const pz = b.vz + b.br * rz
      const s = K / (D - pz)
      gsx[i] = camCx + (b.vx + b.br * rx) * s
      gsy[i] = camCy - (b.vy + b.br * ry) * s
    }

    ctx.lineJoin = 'round'
    ctx.lineCap = 'round'
    ctx.lineWidth = pal(PAL.lineW) * (b.br < 0.5 ? 0.85 : 1)
    const lineA = pal(PAL.lineA)
    const backA = pal(PAL.backA)
    const earthW = b.alpha * (1 - b.tint)
    const marsW = b.alpha * b.tint
    if (earthW > 0.012) {
      ctx.strokeStyle = cssStroke
      strokeMesh(b, false, backA * earthW)
      strokeMesh(b, true, lineA * earthW)
    }
    if (marsW > 0.012) {
      ctx.strokeStyle = wireStyle === 1 ? cssAmberLine : cssStroke
      strokeMesh(b, false, backA * marsW)
      strokeMesh(b, true, lineA * marsW)
    }
    // crisp limb
    ctx.strokeStyle = cssStroke
    ctx.lineWidth = pal(PAL.lineW)
    ctx.globalAlpha = b.alpha * lineA * 0.9
    ctx.beginPath()
    ctx.arc(b.scx, b.scy, b.limbR, 0, TAU)
    ctx.stroke()
  }

  /** Projects a lat/lon on a body into OUT (x, y) and returns facing (> 0 means visible). */
  function surfacePoint(b: Body, lat: number, lon: number, lift: number): number {
    const cl = Math.cos(lat)
    const ux = cl * Math.sin(lon)
    const uy = Math.sin(lat)
    const uz = cl * Math.cos(lon)
    const nx = G[0]! * ux + G[1]! * uy + G[2]! * uz
    const ny = G[3]! * ux + G[4]! * uy + G[5]! * uz
    const nz = G[6]! * ux + G[7]! * uy + G[8]! * uz
    const r = b.br * lift
    const pz = b.vz + r * nz
    const s = K / (D - pz)
    OUT.x = camCx + (b.vx + r * nx) * s
    OUT.y = camCy - (b.vy + r * ny) * s
    OUT.z = nz
    return nz - b.frontZ * 0.9
  }

  // ---------------------------------------------------------------- particles
  function updateParticles(dt: number, flow: number): void {
    const v0 = V[0]!
    const v1 = V[1]!
    const v2 = V[2]!
    const v3 = V[3]!
    const v4 = V[4]!
    const v5 = V[5]!
    const v6 = V[6]!
    const v7 = V[7]!
    const v8 = V[8]!
    const speedV = Math.abs(vN)
    const driftZ = 0.1 + 1.5 * speedV
    const streakX = -flow * 0.17
    const streakY = -vN * 0.3
    for (let i = 0; i < nParticles; i++) {
      let x = ppx[i]!
      let y = ppy[i]!
      let z = ppz[i]!
      const k = ppv[i]!
      if (dt > 0) {
        z += driftZ * k * dt
        y += vN * 1.1 * k * dt
        if (flow > 0.02) {
          x += flow * 1.7 * k * dt
          // the magnetosphere pushes the wind around the planet
          const r2 = x * x + y * y + z * z
          const rm = x < 0 ? 1.7 : 2.1
          if (r2 < rm * rm * 1.2 && r2 > 0.0001) {
            const r = Math.sqrt(r2)
            const push = (rm - r) * flow * 5 * dt
            if (push > 0) {
              x += (x / r) * push
              y += (y / r) * push
              z += (z / r) * push
            }
          }
        }
        if (z > 2.1) {
          z = -9
          x = (rnd() * 2 - 1) * 7
          y = (rnd() * 2 - 1) * 4.2
        }
        if (x > 7.2) {
          x = -7.2
          y = (rnd() * 2 - 1) * 4.2
        }
        if (y > 4.4) y = -4.4
        else if (y < -4.4) y = 4.4
        ppx[i] = x
        ppy[i] = y
        ppz[i] = z
      }
      const vx = v0 * x + v1 * y + v2 * z
      const vy = v3 * x + v4 * y + v5 * z
      const vz = v6 * x + v7 * y + v8 * z
      const dist = D - vz
      if (dist < 0.7) {
        pbk[i] = 255
        continue
      }
      const s = K / dist
      const sx = camCx + vx * s
      const sy = camCy - vy * s
      psx[i] = sx
      psy[i] = sy
      const sk = 0.5 + k
      psx2[i] = sx + (v0 * streakX + v1 * streakY) * s * sk + 0.01
      psy2[i] = sy - (v3 * streakX + v4 * streakY) * s * sk
      pbk[i] = vz < -4.5 ? 0 : vz < 0 ? 1 : 2
    }
  }

  const BUCKET_W = [0.8, 1.1, 1.5]
  const BUCKET_A = [0.26, 0.42, 0.7]
  function drawParticles(first: number, lastBucket: number): void {
    ctx.strokeStyle = cssParticle
    ctx.lineCap = 'round'
    const pa = pal(PAL.partA)
    for (let b = first; b <= lastBucket; b++) {
      ctx.lineWidth = BUCKET_W[b]!
      ctx.globalAlpha = BUCKET_A[b]! * pa
      ctx.beginPath()
      for (let i = 0; i < nParticles; i++) {
        if (pbk[i] !== b) continue
        ctx.moveTo(psx[i]!, psy[i]!)
        ctx.lineTo(psx2[i]!, psy2[i]!)
      }
      ctx.stroke()
    }
  }

  // ---------------------------------------------------------------- the frame
  function render(dt: number): void {
    if (W === 0 || H === 0) return
    let h: number
    let s: number
    let m: number
    if (reduced) {
      if (still === 'none') {
        ctx.clearRect(0, 0, W, H)
        return
      }
      h = still === 'hero' ? 0 : 1
      s = still === 'hero' ? 0 : 1
      m = still === 'mission' ? 1 : 0
    } else {
      h = clamp(inputs.hero())
      s = clamp(inputs.scrub())
      m = clamp(inputs.mission())
    }

    if (palMoving) stepPalette(dt)
    if (palDirty) rebuildColors()

    // cross-fade weights
    const wf = dampFactor(0.32, dt)
    let wsum = 0
    for (let k = 0; k < 3; k++) {
      mw[k] = reduced ? mwT[k]! : mw[k]! + (mwT[k]! - mw[k]!) * wf
      wsum += mw[k]!
    }
    const w0 = mw[0]! / wsum
    const w1 = mw[1]! / wsum
    const w2 = mw[2]! / wsum

    // ---- director: scroll progress -> camera
    const u = h + s
    const heroT = smoothstep(0, 1, h)
    const mE = smoothstep(0, 1, m)
    const sc0 = MISSION_SCENES[MISSION_ORDER[0] as MissionId]
    const sc1 = MISSION_SCENES[MISSION_ORDER[1] as MissionId]
    const sc2 = MISSION_SCENES[MISSION_ORDER[2] as MissionId]
    const zoomMission = sc0.zoom * w0 + sc1.zoom * w1 + sc2.zoom * w2
    const panMission = sc0.panX * w0 + sc1.panX * w1 + sc2.panX * w2
    const pitchMission = sc0.pitch * w0 + sc1.pitch * w1 + sc2.pitch * w2
    const zoom = lerp(sampleKeys(U_KEYS, ZOOM_KEYS, u), zoomMission, mE)
    const pitchBase = lerp(sampleKeys(U_KEYS, PITCH_KEYS, u), pitchMission, mE)
    const planeTilt = sampleKeys(U_KEYS, TILT_KEYS, u) * (1 - mE)

    // pointer parallax and scroll-velocity response (eased, frame-rate independent)
    const vTarget = reduced ? 0 : clamp(inputs.velocity() / 3200, -1, 1)
    vN += (vTarget - vN) * dampFactor(0.14, dt)
    const pf = dampFactor(0.3, dt)
    camPX += (ptrX - camPX) * pf
    camPY += (ptrY - camPY) * pf
    const pitch = pitchBase + vN * 0.05 + camPY * 0.05
    const yawCam = camPX * 0.09

    basePx = mobile ? Math.min(W * 0.3, H * 0.21) : Math.min(W, H) * (shortLandscape ? 0.27 : 0.3)
    const R = basePx * zoom
    K = R * FOCAL
    // short portrait phones have less room under the sub-heading, so the opening globe sits lower
    const heroLift = mobile ? 0.6 + 0.16 * clamp((760 - H) / 160) : 0.62
    const cyHero = H * heroLift + basePx * ZOOM_KEYS[0]!
    const cxScrub = mobile ? W * 0.5 : W * (shortLandscape ? 0.74 : 0.62)
    const cyScrub = mobile ? H * 0.32 : H * (shortLandscape ? 0.5 : 0.4)
    const cyMission = mobile ? H * 0.27 : H * (shortLandscape ? 0.46 : 0.32)
    const cxMission = shortLandscape ? W * 0.76 : W * 0.5
    camCx = lerp(lerp(W * 0.5, cxScrub, heroT), cxMission, mE) + panMission * R * mE
    camCy = lerp(lerp(cyHero, cyScrub, heroT), cyMission, mE)

    // stage weights (shared windows with the DOM callouts)
    const baseA = 1 - mE
    const sw0 = stageWeight(0, s) * baseA
    const sw1 = stageWeight(1, s) * baseA
    const sw2 = stageWeight(2, s) * baseA

    // view / globe matrices
    rotX(T1, pitch)
    rotY(T2, yawCam)
    mul(V, T1, T2)
    rotZ(T1, 0.41)
    rotY(T2, spin)
    mul(T3, T1, T2)
    mul(G, V, T3)

    // main body morphs between the base scene and the active mission
    const bm = bodyMain
    bm.wx = (sc0.body.x * w0 + sc1.body.x * w1 + sc2.body.x * w2) * mE
    bm.wy = (sc0.body.y * w0 + sc1.body.y * w1 + sc2.body.y * w2) * mE
    bm.br = lerp(1, sc0.body.r * w0 + sc1.body.r * w1 + sc2.body.r * w2, mE)
    bm.tint = (sc0.body.tint * w0 + sc1.body.tint * w1 + sc2.body.tint * w2) * mE
    bm.alpha = 1
    bm.stride = 1
    prepBody(bm)

    const bn = bodyMinor
    bn.wx = -2.7
    bn.wy = 0
    bn.br = 0.27
    bn.tint = 0
    bn.alpha = mE * w1
    bn.stride = 2
    prepBody(bn)

    // ---- orbital geometry into the polyline batch
    polyN = 0
    const ri = sc0.ring
    const rp = sc1.ring
    const rj = sc2.ring
    const aCx = lerp(0, ri.cx * w0 + rp.cx * w1 + rj.cx * w2, mE)
    const aA = lerp(1.36, ri.a * w0 + rp.a * w1 + rj.a * w2, mE)
    const aB = lerp(1.36, ri.b * w0 + rp.b * w1 + rj.b * w2, mE)
    const aInc = lerp(0.9, ri.inc * w0 + rp.inc * w1 + rj.inc * w2, mE) + planeTilt
    const aRot = lerp(-0.45, ri.rot * w0 + rp.rot * w1 + rj.rot * w2, mE)
    const aStart = lerp(0, ri.start * w0 + rp.start * w1 + rj.start * w2, mE)
    const aSweep = lerp(TAU, ri.sweep * w0 + rp.sweep * w1 + rj.sweep * w2, mE)
    setRing(ringA, aCx, 0, aA, aB, aInc, aRot)
    const aAlpha = lerp(0.5 + 0.5 * stageWeight(1, s), 0.95, mE)
    ringPoly(ringA, S_RING, aAlpha, aStart, aSweep)

    setRing(ringB, 0, 0, 2.05, 2.0, -0.3 + planeTilt * 0.6, 1.1)
    ringPoly(ringB, S_RING, baseA * (0.38 + 0.62 * stageWeight(0, s)), 0, TAU)

    const ecc = 0.45
    const ca = 2.6
    setRing(ringC, -ca * ecc, 0, ca, ca * Math.sqrt(1 - ecc * ecc), 0.5 + planeTilt, 2.5)
    ringPoly(ringC, S_ACCENT, baseA * (0.2 + 0.8 * stageWeight(2, s)), 0, TAU)

    // stage 2: dipole field lines + bow shock
    if (sw1 > 0.02) {
      rotZ(T1, 0.41)
      mul(T3, V, T1)
      for (let li = 0; li < 3; li++) {
        const L = 1.9 + li * 0.65
        const lmax = Math.acos(1 / Math.sqrt(L))
        for (let q = 0; q < 4; q++) {
          const phi = (q * Math.PI) / 2
          const cphi = Math.cos(phi)
          const sphi = Math.sin(phi)
          const p = polyBegin(S_ACCENT, sw1 * (0.62 - li * 0.12))
          for (let k = 0; k <= 26; k++) {
            const lam = -lmax + (2 * lmax * k) / 26
            const r = L * Math.cos(lam) * Math.cos(lam)
            const lx = r * Math.cos(lam) * cphi
            const ly = r * Math.sin(lam)
            const lz = r * Math.cos(lam) * sphi
            const x = T3[0]! * lx + T3[1]! * ly + T3[2]! * lz
            const y = T3[3]! * lx + T3[4]! * ly + T3[5]! * lz
            const z = T3[6]! * lx + T3[7]! * ly + T3[8]! * lz
            const sc = K / (D - z)
            polyPush(p, camCx + x * sc, camCy - y * sc, z)
          }
        }
      }
      const shock = polyBegin(S_AMBER, sw1 * 0.7)
      for (let k = 0; k <= 30; k++) {
        const ty = (k / 30 - 0.5) * 7
        const lx = -2.75 + (ty * ty) / 3.1
        const x = V[0]! * lx + V[1]! * ty
        const y = V[3]! * lx + V[4]! * ty
        const z = V[6]! * lx + V[7]! * ty
        const sc = K / (D - z)
        polyPush(shock, camCx + x * sc, camCy - y * sc, 0.001)
      }
    }

    // mission decor in the polyline batch
    const wIss = w0 * mE
    if (wIss > 0.02) {
      const p = polyBegin(S_ACCENT, wIss * 0.95)
      for (let i = 0; i < TRACK_N; i++) {
        const ux = track[i * 3]!
        const uy = track[i * 3 + 1]!
        const uz = track[i * 3 + 2]!
        const nx = G[0]! * ux + G[1]! * uy + G[2]! * uz
        const ny = G[3]! * ux + G[4]! * uy + G[5]! * uz
        const nz = G[6]! * ux + G[7]! * uy + G[8]! * uz
        const r = bm.br * 1.006
        const sc = K / (D - (bm.vz + r * nz))
        // surface points on the far side must be classed as "behind" so the planet hides them
        polyPush(p, camCx + (bm.vx + r * nx) * sc, camCy - (bm.vy + r * ny) * sc, nz - bm.frontZ * 0.9)
      }
    }
    const wJwst = w2 * mE
    if (wJwst > 0.02) {
      const axis = polyBegin(S_AXIS, wJwst * 0.7)
      for (let k = 0; k <= 1; k++) {
        const lx = lerp(-6.4, 1.95, k)
        const x = V[0]! * lx
        const y = V[3]! * lx
        const z = V[6]! * lx
        const sc = K / (D - z)
        polyPush(axis, camCx + x * sc, camCy - y * sc, 0.001)
      }
    }

    // ---- paint: back to front
    ctx.setLineDash(NO_DASH)
    ctx.clearRect(0, 0, W, H)

    updateParticles(reduced ? 0 : dt, sw1)

    // JWST: the Sun, far to the left of the Sun-Earth line
    if (wJwst > 0.02) {
      const sx = V[0]! * -6.6
      const sy = V[3]! * -6.6
      const sz = V[6]! * -6.6
      const sc = K / (D - sz)
      const size = R * 5.2
      ctx.globalAlpha = wJwst * pal(PAL.glowA) * 1.1
      ctx.drawImage(sprBlob.c, camCx + sx * sc - size / 2, camCy - sy * sc - size / 2, size, size)
    }

    drawParticles(0, 1)
    drawBodyGlow(bm)
    drawBodyGlow(bn)
    flushPolys(false)
    drawBodySolid(bm, 1)
    drawBodySolid(bn, 0)
    flushPolys(true)

    // ---- surface markers and overlays (always above the sphere)
    ctx.lineJoin = 'round'
    ctx.lineCap = 'round'
    const lineW = pal(PAL.lineW)
    const earthShare = 1 - bm.tint

    // stage 1: ground stations on Earth and signal arcs to a deep-space craft
    if (sw0 > 0.02 && earthShare > 0.05) {
      // the craft sits on the camera-facing side, high and to the right
      const cxw = 2.9
      const cyw = 1.25
      const czw = 0.5
      const cvx = V[0]! * cxw + V[1]! * cyw + V[2]! * czw
      const cvy = V[3]! * cxw + V[4]! * cyw + V[5]! * czw
      const cvz = V[6]! * cxw + V[7]! * cyw + V[8]! * czw
      const cs = K / (D - cvz)
      const craftX = camCx + cvx * cs
      const craftY = camCy - cvy * cs
      ctx.lineWidth = lineW
      for (let i = 0; i < STATIONS.length; i++) {
        const st = STATIONS[i]!
        const facing = surfacePoint(bm, st[0] * DEG, st[1] * DEG, 1.004)
        const vis = smoothstep(-0.05, 0.25, facing)
        const px = OUT.x
        const py = OUT.y
        // control point bulges away from the planet centre
        const mx = (px + craftX) * 0.5
        const my = (py + craftY) * 0.5
        const dx = mx - bm.scx
        const dy = my - bm.scy
        const dl = Math.hypot(dx, dy) || 1
        const bulge = bm.limbR * 0.7
        const qx = mx + (dx / dl) * bulge
        const qy = my + (dy / dl) * bulge
        const a = sw0 * vis * earthShare
        if (a > 0.015) {
          ctx.strokeStyle = cssAccentLine
          ctx.globalAlpha = a * 0.75
          ctx.beginPath()
          ctx.moveTo(px, py)
          ctx.quadraticCurveTo(qx, qy, craftX, craftY)
          ctx.stroke()
          // a pulse travelling from craft to station: telemetry latency made visible
          const t = 1 - ((time * 0.3 + i * 0.31) % 1)
          const omt = 1 - t
          const bx = omt * omt * px + 2 * omt * t * qx + t * t * craftX
          const by = omt * omt * py + 2 * omt * t * qy + t * t * craftY
          dot(sprDotA, bx, by, 15, a)
        }
        dot(sprDotA, px, py, 20, sw0 * vis * earthShare)
        core(px, py, 2.4, sw0 * vis * earthShare, cssStroke)
      }
      dot(sprDotB, craftX, craftY, 24, sw0 * earthShare)
      core(craftX, craftY, 2.8, sw0 * earthShare, cssStroke)
    }

    // Perseverance marker on Mars, with a slow pulse
    const wMars = w1 * mE
    if (wMars > 0.02) {
      const facing = surfacePoint(bm, JEZERO[0] * DEG, JEZERO[1] * DEG, 1.004)
      const vis = smoothstep(-0.05, 0.25, facing) * wMars
      if (vis > 0.02) {
        const pulse = (time * 0.5) % 1
        ctx.strokeStyle = cssAmberLine
        ctx.lineWidth = lineW
        ctx.globalAlpha = vis * (1 - pulse) * 0.8
        ctx.beginPath()
        ctx.arc(OUT.x, OUT.y, 4 + pulse * 16, 0, TAU)
        ctx.stroke()
        dot(sprDotB, OUT.x, OUT.y, 18, vis)
        core(OUT.x, OUT.y, 2.4, vis, cssStroke)
      }
    }

    // ---- rings: static nodes that light per stage + travelling nodes
    // ring B nodes belong to stage 1 (deep space comms)
    for (let k = 0; k < 6; k++) {
      ringPoint(ringB, (k / 6) * TAU + 0.4)
      const lit = sw0 * smoothstep(k / 6 - 0.1, k / 6 + 0.1, stageLocal(0, s))
      const base = baseA * 0.26
      dot(sprDotA, OUT.x, OUT.y, 12 + lit * 8, base + lit * 0.75)
    }
    // the Moon rides ring B
    ringPoint(ringB, time * 0.12 + 1.2)
    {
      const mr = R * 0.17
      ctx.strokeStyle = cssStroke
      ctx.lineWidth = lineW
      ctx.globalAlpha = baseA * pal(PAL.lineA) * 0.9
      ctx.beginPath()
      ctx.arc(OUT.x, OUT.y, mr, 0, TAU)
      ctx.stroke()
      core(OUT.x, OUT.y, mr * 0.92, baseA * 0.1, cssStroke)
    }
    // ring A nodes belong to stage 2
    for (let k = 0; k < 6; k++) {
      const th = aStart + (aSweep * (k + 0.5)) / 6
      ringPoint(ringA, th)
      const lit = sw1 * smoothstep(k / 6 - 0.1, k / 6 + 0.1, stageLocal(1, s))
      dot(sprDotA, OUT.x, OUT.y, 11 + lit * 8, (0.22 + lit * 0.78) * Math.max(baseA, mE * 0.9))
    }
    // travelling node on ring A (the station / the transfer craft / the halo orbiter)
    {
      const speed = lerp(0.42, 0.42 * w0 + 0.09 * w1 + 0.3 * w2, mE)
      const ph = (time * speed) / TAU
      const th = aStart + aSweep * (ph - Math.floor(ph))
      ringPoint(ringA, th)
      const aa = Math.max(baseA * 0.9, mE)
      dot(sprDotB, OUT.x, OUT.y, 22, aa)
      core(OUT.x, OUT.y, 2.6, aa, cssStroke)
    }
    // ring C: nodes + the asteroid with a Kepler-timed trail
    const s3 = stageLocal(2, s)
    for (let k = 0; k < 8; k++) {
      ringPoint(ringC, (k / 8) * TAU)
      const lit = sw2 * smoothstep(k / 8 - 0.1, k / 8 + 0.06, s3)
      dot(sprDotA, OUT.x, OUT.y, 11 + lit * 9, baseA * 0.2 + lit * 0.8)
    }
    {
      const mean0 = 4.6 + time * 0.32
      const trail = 18
      ctx.strokeStyle = cssAccentLine
      ctx.lineWidth = lineW * 1.4
      const aC = baseA * (0.35 + 0.65 * stageWeight(2, s))
      let px = 0
      let py = 0
      for (let t = trail; t >= 0; t--) {
        ringPoint(ringC, kepler(mean0 - t * 0.05, ecc))
        if (t < trail && aC > 0.02) {
          ctx.globalAlpha = aC * (1 - t / trail) * 0.9
          ctx.beginPath()
          ctx.moveTo(px, py)
          ctx.lineTo(OUT.x, OUT.y)
          ctx.stroke()
        }
        px = OUT.x
        py = OUT.y
      }
      dot(sprDotB, px, py, 26, aC)
      core(px, py, 3, aC, cssStroke)
      // closest-approach marker at perigee
      ringPoint(ringC, 0)
      const near = sw2 * smoothstep(0.35, 0.7, s3)
      if (near > 0.02) {
        const pulse = (time * 0.6) % 1
        ctx.strokeStyle = cssAmberLine
        ctx.lineWidth = lineW
        ctx.globalAlpha = near * (1 - pulse) * 0.85
        ctx.beginPath()
        ctx.arc(OUT.x, OUT.y, 5 + pulse * 20, 0, TAU)
        ctx.stroke()
        dot(sprDotB, OUT.x, OUT.y, 18, near)
      }
    }
    // JWST at L2: a small marker on the halo orbit centre
    if (wJwst > 0.02) {
      const lx = 1.95
      const x = V[0]! * lx
      const y = V[3]! * lx
      const z = V[6]! * lx
      const sc = K / (D - z)
      const l2x = camCx + x * sc
      const l2y = camCy - y * sc
      ctx.strokeStyle = cssStroke
      ctx.lineWidth = lineW
      ctx.globalAlpha = wJwst * 0.8
      ctx.beginPath()
      ctx.moveTo(l2x - 5, l2y)
      ctx.lineTo(l2x + 5, l2y)
      ctx.moveTo(l2x, l2y - 5)
      ctx.lineTo(l2x, l2y + 5)
      ctx.stroke()
    }
    // near particles last, so they pass in front of everything
    drawParticles(2, 2)

    // keep the copy legible: soften whatever is drawn behind the stage callouts and the mission text
    const stageText = Math.min(1, sw0 + sw1 + sw2)
    const heroText = 1 - smoothstep(0, 0.55, h)
    if ((stageText > 0.02 || mE > 0.02 || heroText > 0.02) && hushLeft && hushBottom && hushHero) {
      ctx.globalCompositeOperation = 'destination-out'
      if (heroText > 0.02) {
        ctx.globalAlpha = 0.72 * heroText
        ctx.fillStyle = hushHero
        ctx.fillRect(0, 0, W, H)
      }
      if (stageText > 0.02) {
        ctx.globalAlpha = 0.62 * stageText
        ctx.fillStyle = mobile ? hushBottom : hushLeft
        ctx.fillRect(0, 0, W, H)
      }
      if (mE > 0.02) {
        ctx.globalAlpha = 0.55 * mE
        ctx.fillStyle = hushBottom
        ctx.fillRect(0, 0, W, H)
      }
      ctx.globalCompositeOperation = 'source-over'
    }

    ctx.globalAlpha = 1
    if (!reduced) spin += dt * (0.1 + 0.55 * Math.abs(vN))
  }

  // ---------------------------------------------------------------- loop control
  const trackRaf = (delta: number): void => {
    if (import.meta.env.DEV) {
      const r = (window.__raf ??= { active: 0, started: 0 })
      r.active += delta
      if (delta > 0) r.started += 1
    }
  }

  function frame(now: number): void {
    rafId = requestAnimationFrame(frame)
    const gap = now - last
    const dt = clamp(gap / 1000, 0, 0.05)
    last = now
    time += dt
    // safety net for environments that change devicePixelRatio without firing the resolution media query (emulation)
    frames += 1
    if (frames % 90 === 0 && wantedDpr(W, H) !== dpr) resize()
    // a device that cannot hold the frame rate at this resolution trades pixels for smoothness (one way, in half steps)
    slowFrames = gap > SLOW_FRAME_MS ? slowFrames + 1 : Math.max(0, slowFrames - 1)
    if (slowFrames > SLOW_FRAME_LIMIT && dprCeil > 1) {
      dprCeil = Math.max(1, dprCeil - 0.5)
      slowFrames = 0
      resize()
    }
    render(dt)
  }

  function start(): void {
    if (rafId || destroyed || reduced || !active || document.hidden) return
    last = performance.now()
    rafId = requestAnimationFrame(frame)
    trackRaf(1)
  }

  function stop(): void {
    if (!rafId) return
    cancelAnimationFrame(rafId)
    rafId = 0
    trackRaf(-1)
  }

  /** Radial falloff used to quiet the canvas behind copy (erased with destination-out, so only alpha matters). */
  function hush(cx: number, cy: number, r: number): CanvasGradient {
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r)
    g.addColorStop(0, 'rgba(0,0,0,1)')
    g.addColorStop(0.55, 'rgba(0,0,0,0.55)')
    g.addColorStop(1, 'rgba(0,0,0,0)')
    return g
  }

  // ---------------------------------------------------------------- sizing
  /** The device-pixel ratio to draw at: the display's, within the DPR cap, the governor's ceiling and the pixel budget. */
  function wantedDpr(w: number, h: number): number {
    return Math.min(window.devicePixelRatio || 1, dprCeil, Math.sqrt(MAX_PIXELS / (w * h)))
  }

  function resize(): void {
    const rect = canvas.getBoundingClientRect()
    const w = Math.max(1, Math.round(rect.width))
    const h = Math.max(1, Math.round(rect.height))
    const nd = wantedDpr(w, h)
    if (w === W && h === H && nd === dpr) return
    W = w
    H = h
    dpr = nd
    canvas.width = Math.round(W * dpr)
    canvas.height = Math.round(H * dpr)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    mobile = W < 820 || H > W
    shortLandscape = !mobile && H < 520
    hushLeft = hush(W * 0.14, H, Math.min(W * 0.44, H * 0.8))
    hushBottom = hush(W * 0.5, H, Math.max(W * 0.5, H * 0.45))
    hushHero = hush(W * 0.5, H * 0.5, Math.max(W * 0.46, H * 0.38))
    nParticles = mobile ? 260 : MAX_PARTICLES
    render(0) // repaint in the same task: no blank flash on resize
  }

  const ro = new ResizeObserver(() => resize())
  ro.observe(canvas)
  window.addEventListener('resize', resize, { passive: true })

  // a display change (dragging the window to another monitor, an OS scale change) moves devicePixelRatio without a
  // resize event; the resolution query fires once per change, even while the loop is paused, and is re-armed each time
  const onDprChange = (): void => {
    watchDpr()
    resize()
  }
  function watchDpr(): void {
    dprQuery?.removeEventListener('change', onDprChange)
    dprQuery = window.matchMedia(`(resolution: ${window.devicePixelRatio || 1}dppx)`)
    dprQuery.addEventListener('change', onDprChange, { once: true })
  }
  watchDpr()

  const onPointer = (e: PointerEvent): void => {
    if (e.pointerType === 'touch') return
    ptrX = (e.clientX / Math.max(1, W)) * 2 - 1
    ptrY = (e.clientY / Math.max(1, H)) * 2 - 1
  }
  if (finePointer) window.addEventListener('pointermove', onPointer, { passive: true })

  const onVisibility = (): void => {
    if (document.hidden) stop()
    else start()
  }
  document.addEventListener('visibilitychange', onVisibility)

  readPalette(palT)
  palC.set(palT)
  rebuildColors()
  resize()

  return {
    setMission(id) {
      const idx = MISSION_ORDER.indexOf(id)
      for (let k = 0; k < 3; k++) mwT[k] = k === idx ? 1 : 0
      if (reduced) {
        mw.set(mwT)
        render(0)
      }
    },
    setReducedMotion(on) {
      reduced = on
      if (on) {
        stop()
        mw.set(mwT)
        render(0)
      } else {
        start()
      }
    },
    setActive(on) {
      active = on
      if (on) {
        start()
        if (reduced) render(0)
      } else {
        stop()
      }
    },
    setStillZone(zone) {
      still = zone
      if (reduced) render(0)
    },
    refreshTheme() {
      readPalette(palT)
      if (reduced || !rafId) {
        palC.set(palT)
        palDirty = true
        render(0)
      } else {
        palMoving = true
      }
    },
    destroy() {
      destroyed = true
      stop()
      ro.disconnect()
      window.removeEventListener('resize', resize)
      dprQuery?.removeEventListener('change', onDprChange)
      window.removeEventListener('pointermove', onPointer)
      document.removeEventListener('visibilitychange', onVisibility)
    },
  }
}
