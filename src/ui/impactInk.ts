import { random } from '../engine/rng'
import type { AttackKind, InkElement } from './impactTiming'

type Context = CanvasRenderingContext2D
export type Point = [number, number]
type Paint = string | CanvasGradient
type Scheme = [base: string, edge: string, highlight: string, light: string]

export const pigment: Record<InkElement | 'rose' | 'void' | 'blood' | 'thunder' | 'jade', Scheme> = {
  metal: ['#47240f', '#db791d', '#ffd55e', '#fffbd8'],
  wood: ['#092a24', '#239559', '#a0f063', '#f8ffd3'],
  water: ['#081c42', '#1462b4', '#51dfff', '#edffff'],
  fire: ['#6b100c', '#e7360c', '#ff990e', '#fff9b8'],
  earth: ['#301c21', '#a6532a', '#f1a657', '#ffe9a9'],
  rose: ['#571348', '#d34090', '#ff92c4', '#fff5df'],
  void: ['#140723', '#6c29bc', '#d38bff', '#ffffe9'],
  blood: ['#360916', '#c41518', '#ff543d', '#ffe4ab'],
  thunder: ['#181147', '#6c62ec', '#90dfff', '#fffed5'],
  jade: ['#092a33', '#028582', '#52ffe1', '#f0fff2'],
}
export const tau = 2 * Math.PI
export const clamp = (v: number) => Math.min(1, Math.max(0, v))
export const out = (v: number) => 1 - (1 - clamp(v)) ** 3
export const mix = (a: number, b: number, t: number) => a + (b - a) * t

type InkOptions = {
  style: AttackKind
  colors: Scheme
  beast: string
  seed: number
  incoming: boolean
  heavy: boolean
  amount: number
  blocked: number
  shattered: boolean
  interrupted: boolean
  intensity: number
}

// The same soft brush is reused by strikes and by reel highlights.
const washes = new Map<string, HTMLCanvasElement>()
function wash(paint: string) {
  const ready = washes.get(paint)
  if (ready) return ready
  const brush = document.createElement('canvas')
  brush.width = brush.height = 96
  const b = brush.getContext('2d')!
  const gradient = b.createRadialGradient(48, 48, 0, 48, 48, 48)
  gradient.addColorStop(0, paint)
  gradient.addColorStop(0.28, paint + '99')
  gradient.addColorStop(1, paint + '00')
  b.fillStyle = gradient
  b.fillRect(0, 0, 96, 96)
  washes.set(paint, brush)
  return brush
}

// Each random sample is indexed, so a slow frame can be skipped without a
// different set of rocks, splinters or veins appearing in the next frame.
export class Ink {
  readonly noise: number[]
  readonly center: number
  readonly floor = 352
  readonly y: number
  readonly lead: number
  readonly power: number
  readonly colors: Scheme
  readonly ctx: Context
  readonly heavy: boolean
  readonly style: AttackKind
  readonly beast: string
  readonly incoming: boolean
  readonly amount: number
  readonly blocked: number
  readonly shattered: boolean
  readonly interrupted: boolean
  readonly intensity: number
  pre = 0
  post = 0

  constructor(ctx: Context, options: InkOptions) {
    const {
      style,
      colors,
      beast,
      seed,
      incoming,
      heavy,
      amount,
      blocked,
      shattered,
      interrupted,
      intensity,
    } = options
    this.ctx = ctx
    this.style = style
    this.colors = colors
    this.beast = beast
    this.incoming = incoming
    this.heavy = heavy
    this.amount = amount
    this.blocked = blocked
    this.shattered = shattered
    this.interrupted = interrupted
    this.intensity = intensity
    const source = { seed }
    this.noise = Array.from({ length: 1024 }, () => random(source))
    this.power = heavy ? 1.25 : 0.8 + 0.28 * clamp((amount + blocked) / (incoming ? 40 : 210))
    // Work in left-to-right space. The incoming canvas transform mirrors it.
    this.center = incoming ? (blocked ? 970 : 1030) : blocked ? 995 : 1082
    this.y = incoming ? 211 : 209
    this.lead = incoming ? 747 : 784
  }

  n(i: number) {
    return this.noise[i & 1023]
  }

  color(paint: Paint, opacity = 1) {
    this.ctx.fillStyle = paint
    this.ctx.globalAlpha = clamp(opacity)
  }

  shape(points: Point[], paint: Paint, opacity = 1) {
    this.color(paint, opacity)
    const c = this.ctx
    c.beginPath()
    for (const [x, y] of points) c.lineTo(x, y)
    c.closePath()
    c.fill()
  }

  stroke(points: Point[], paint: Paint, width: number, opacity = 1) {
    const c = this.ctx
    c.globalAlpha = clamp(opacity)
    c.strokeStyle = paint
    c.lineWidth = width
    c.beginPath()
    for (const [x, y] of points) c.lineTo(x, y)
    c.stroke()
  }

  glow(x: number, y: number, rx: number, ry: number, paint: string, opacity: number) {
    if (opacity <= 0 || rx < 1 || ry < 1) return
    const c = this.ctx
    c.save()
    c.globalCompositeOperation = 'lighter'
    c.globalAlpha = clamp(opacity) * 0.78
    c.drawImage(wash(paint), x - rx, y - ry, 2 * rx, 2 * ry)
    c.restore()
  }

  // Draw a tapered, split-bristle mark along a parametric spine. Width is
  // measured along the normal so bends and vertical strokes stay sharp.
  brush(
    path: (u: number) => Point,
    width: number,
    alpha: number,
    seed = 0,
    colors = this.colors,
    dry = false,
  ) {
    if (width <= 0 || alpha <= 0) return
    const end = dry ? 40 : 22
    const spine = Array.from({ length: end + 1 }, (_, i) => path(i / end))
    const bars = spine.map(([x, y], i) => {
      const [ax, ay] = spine[Math.max(0, i - 1)]
      const [bx, by] = spine[Math.min(end, i + 1)]
      const l = Math.hypot(bx - ax, by - ay) || 1
      const d = (width * Math.sin((i * Math.PI) / end) ** 0.74) / l
      return (h: number, wobble = 0): Point => {
        const w = d * (h + wobble * (this.n(seed + i) - 0.5))
        return [x - (by - ay) * w, y + (bx - ax) * w]
      }
    })
    const fillBand = (lo: number, hi: number, ink: string, opacity: number, fuzz: number) =>
      this.shape(
        [...bars.map((b) => b(lo, fuzz)), ...bars.map((b) => b(hi, -fuzz)).reverse()],
        ink,
        opacity * alpha,
      )
    fillBand(-0.84, 0.81, colors[0], 0.46, 0.15)
    fillBand(-0.54, 0.53, colors[1], 0.68, 0.12)
    fillBand(-0.36, 0.19, colors[2], 0.75, 0.13)
    fillBand(-0.2, -0.04, colors[3], 0.96, 0.04)
    this.stroke(
      bars.map((b) => b(-0.14, 0.012)),
      '#ffffff',
      1.35,
      alpha,
    )
    if (dry) {
      for (let i = 0; i < 10; i++) {
        const h = (this.n(seed + i + 125) - 0.5) * 1.95
        const start = Math.floor(this.n(seed + i + 170) * 8)
        this.stroke(
          bars.slice(start, end - 3 + Math.floor(this.n(seed + i + 280) * 5)).map((b) => b(h, 0.08)),
          colors[i % 4],
          0.6 + this.n(seed + 360 + i) * 1.3,
          0.72 * alpha,
        )
      }
      for (let i = 0; i < 22; i++) {
        const h = (this.n(seed + i + 386) - 0.5) * 3.95
        const at = Math.floor(this.n(seed + i + 230) * (end - 6))
        const [x, y] = bars[at](h)
        const [u, v] = bars[at + 3](h * 0.92)
        this.stroke(
          [
            [x, y],
            [u, v],
          ],
          i % 3 ? colors[2] : colors[3],
          1.24,
          alpha * 0.67,
        )
      }
    }
  }

  // Carved facets catch the light on one face. The same debris shapes are
  // used for armor shards, basalt, ice and gold leaf at different scales.
  shard(x: number, y: number, w: number, h: number, angle: number, opacity: number, colors = this.colors) {
    const c = this.ctx
    c.save()
    c.translate(x, y)
    c.rotate(angle)
    c.scale(w, h)
    this.shape(
      [
        [-0.8, 0.7],
        [-0.9, -0.26],
        [0.05, -1],
        [0.87, -0.18],
        [0.56, 1],
      ],
      colors[0],
      opacity,
    )
    this.shape(
      [
        [-0.8, 0.7],
        [-0.91, -0.26],
        [0.05, -1],
        [-0.28, 0.18],
      ],
      colors[1],
      opacity,
    )
    this.shape(
      [
        [-0.26, 0.17],
        [0.05, -1],
        [0.9, -0.18],
      ],
      colors[2],
      opacity,
    )
    this.shape(
      [
        [0.85, -0.17],
        [0.55, 1],
        [0.3, 0.29],
        [0.25, -0.03],
      ],
      colors[1],
      opacity * 0.73,
    )
    this.shape(
      [
        [-0.9, -0.26],
        [0.05, -1],
        [-0.74, -0.23],
        [-0.73, 0.41],
      ],
      colors[3],
      opacity,
    )
    if (h > 40) {
      this.shape(
        [
          [-0.27, 0.18],
          [0.43, -0.08],
          [-0.38, 0.56],
        ],
        colors[1],
        opacity * 0.8,
      )
      this.shape(
        [
          [-0.5, 0.85],
          [0.54, 0.68],
          [0.18, 0.94],
        ],
        colors[2],
        opacity * 0.5,
      )
      this.shape(
        [
          [0.31, 0.29],
          [0.64, 0.83],
          [0.68, -0.04],
        ],
        colors[0],
        opacity * 0.5,
      )
      this.shape(
        [
          [-0.54, 0.07],
          [-0.1, -0.61],
          [0.05, -1],
          [-0.19, -0.46],
        ],
        '#fff',
        opacity * 0.7,
      )
    }
    c.restore()
  }

  // A four-point lens flare with unequal rays, cut like a woodblock gouge.
  star(x: number, y: number, w: number, h: number, angle: number, opacity: number, paint = this.colors[3]) {
    const c = this.ctx
    c.save()
    c.translate(x, y)
    c.rotate(angle)
    this.shape(
      [
        [-w, 0],
        [-w * 0.08, -h * 0.09],
        [0, -h],
        [w * 0.08, -h * 0.07],
        [w, 0.1],
        [w * 0.06, h * 0.1],
        [0, h],
        [-w * 0.06, h * 0.08],
      ],
      paint,
      opacity,
    )
    c.restore()
  }
}
