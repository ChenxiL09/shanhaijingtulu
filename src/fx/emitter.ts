import type { Pool } from './pool'
import type { Point } from './anchors'
import type { Hue, Mark } from './inkDraw'
import { stamp } from './textures'
import { fxRandom } from './ease'

export interface Brush {
  to?: Point
  delay?: number
  life?: number
  size?: number
  height?: number
  end?: number
  alpha?: number
  angle?: number
  spin?: number
  arc?: number
  drag?: number
  gravity?: number
  layer?: number
  fade?: number
}
export class Emitter {
  random = fxRandom(1)
  strength = 1
  simple = false
  constructor(
    readonly pool: Pool,
    private clock: () => number,
    private wake: () => void,
  ) {}
  spray(mark: Mark | HTMLCanvasElement, hue: Hue, at: Point, opt: Brush = {}) {
    const p = this.pool.take()
    if (!p) return
    p.image = typeof mark === 'string' ? stamp(mark, hue) : mark
    p.start = this.clock() + (opt.delay ?? 0)
    p.life = opt.life ?? 390
    p.layer = opt.layer ?? 1
    p.x = at.x
    p.y = at.y
    p.dx = (opt.to?.x ?? at.x) - at.x
    p.dy = (opt.to?.y ?? at.y) - at.y
    p.alpha = opt.alpha ?? 1
    p.w = opt.size ?? 60
    p.h = opt.height ?? p.w
    p.arc = opt.arc ?? 0
    p.spin = opt.spin ?? 0
    p.angle = opt.angle ?? 0
    p.end = opt.end ?? 1
    p.drag = opt.drag ?? 0
    p.gravity = opt.gravity ?? 0
    p.fade = opt.fade ?? 0.38
    this.wake()
  }
  burst(at: Point, hue: Hue, mark: Mark = 'drop', count = 12, radius = 120, delay = 0) {
    const r = this.random
    const n = Math.round(count * this.strength * (this.simple ? 0.2 : 1))
    for (let i = 0; i < n; i++) {
      const a = r() * Math.PI * 2,
        d = radius * (0.34 + 0.66 * r()),
        s = 10 + 26 * r()
      this.spray(mark, hue, at, {
        to: { x: at.x + Math.cos(a) * d, y: at.y + Math.sin(a) * d },
        size: s,
        arc: r() * radius * 0.44,
        delay,
        drag: 0.8,
        life: 300 + 240 * r(),
        gravity: radius * 0.65,
        angle: a,
        spin: 4 * r(),
        end: 0.08,
        fade: 0.58,
        layer: 2,
      })
    }
  }
  link(a: Point, b: Point, hue: Hue, mark: Mark = 'brush', size = 64, delay = 0, life = 290) {
    this.spray(
      mark,
      hue,
      { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
      {
        size: Math.hypot(b.x - a.x, b.y - a.y) * 1.15,
        height: size,
        angle: Math.atan2(b.y - a.y, b.x - a.x) + 0.19,
        delay,
        life,
        fade: 0.62,
      },
    )
  }
}
