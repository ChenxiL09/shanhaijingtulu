import { Ink, clamp, mix, out, pigment, tau, type Point } from './impactInk'
import type { PartDefinition } from '../types/game'

// Color and shape of the charge come from the actual parts on the altar.
// Each part's trail starts where it attaches, then converges on the muzzle.
const socket: Record<PartDefinition['axis'], Point> = {
  head: [753, 135],
  body: [545, 222],
  tail: [416, 149],
  wing: [440, 98],
  aura: [544, 74],
}

export function channelParts(b: Ink, parts: PartDefinition[]) {
  const t = clamp(b.pre / 0.76)
  if (t <= 0 || t >= 1) return
  const alpha = Math.sin(Math.PI * t) ** 0.74
  const advance = t * t * (3 - 2 * t)
  for (const part of parts) {
    const p = part.element === 'wild' ? pigment.rose : pigment[part.element]
    const [x, y] = socket[part.axis]
    const head = part.axis === 'head'
    const source = part.parentId ?? part.id
    const curve = (u: number): Point => {
      const s = mix(advance * 0.46, advance, u)
      return [mix(x, b.lead, s), mix(y, 182, s) + Math.sin(Math.PI * s) * (y > 180 ? 67 : -47)]
    }
    const [sx, sy] = curve(1)
    if (!head) {
      b.brush(curve, 7, alpha, part.name.length, p)
      b.star(sx, sy, 24, 7, t * 2, alpha, '#fff')
      b.glow(sx, sy, 46, 34, p[1], alpha * 0.75)
      continue
    }
    const r = 96 * alpha
    if (source === 'deer') {
      for (const dir of [-1, 1]) {
        for (let i = 0; i < 3; i++) {
          const dx = x + dir * (28 + i * 22) * alpha
          const dy = y - (15 + i * 13) * alpha
          b.stroke(
            [
              [dx, dy],
              [dx - dir * 6, dy - 17],
              [dx + dir * 12, dy - 33],
            ],
            p[3],
            1.6,
            alpha,
          )
        }
        b.brush((u) => [x + dir * r * u, y - r * u * u * 0.84], 7, alpha, 33, p)
      }
    } else if (['fox', 'moonFox'].includes(source)) {
      for (let i = 0; i < (part.tier === 'evolved' ? 9 : 5); i++) {
        const a = i * 2.4 + t * 3.1
        const dx = sx + Math.cos(a) * r,
          dy = sy + Math.sin(a) * r * 0.68
        b.glow(dx, dy, 27, 25, p[1], alpha)
        b.star(dx, dy, 16, 6, a, alpha)
      }
    } else if (['snake', 'dragonHead', 'xiangliuHead'].includes(source)) {
      for (let i = 0; i < 2; i++)
        b.brush(
          (u) => [sx + (u - 0.5) * 202, sy + Math.sin(u * 9 + t * 5 + i * Math.PI) * r * 0.27],
          9,
          alpha,
          44 * i,
          p,
          true,
        )
    } else if (part.genus === 'deity' || source === 'ghost') {
      for (let i = 0; i < 3; i++) {
        const corners: Point[] = Array.from({ length: 5 }, (_, j) => {
          const a = j * Math.PI * 0.5 + t * 2 + i * 0.33
          return [sx + Math.cos(a) * r * (1 - i * 0.16), sy + Math.sin(a) * r * (1 - i * 0.16)]
        })
        b.stroke(corners, p[i + 1], 3 - i, alpha)
      }
    } else {
      for (let i = -1; i <= 1; i++)
        b.brush((u) => [sx - r + u * r * 1.66, sy - r * 0.56 + u * u * r + i * 19], 9, alpha, i * 29, p)
    }
  }
}

// Gather light towards the mouth, leaving short streaks that accelerate
// inward. The backlight falls away as the attack crosses the arena.
export function gather(b: Ink) {
  const { ctx: c, pre, post, lead, colors: p, power } = b
  const wind = pre * (1 - out(post * 1.8))
  const focus = Math.sin(Math.PI * clamp(pre * 1.5))
  const shade = c.createLinearGradient(270, 0, 1330, 0)
  shade.addColorStop(0, '#04071000')
  shade.addColorStop(0.32, '#040710')
  shade.addColorStop(0.7, '#040710')
  shade.addColorStop(1, '#04071000')
  b.color(shade, (b.heavy ? 0.4 : 0.21) * (focus + wind * 0.57))
  c.fillRect(270, 0, 1060, 442)
  if (focus < 0.01) return
  b.glow(lead, 182, 156, 129, p[1], focus * 0.77)
  b.glow(lead, 182, 65, 54, p[2], focus)
  b.star(lead, 182, 94 * focus, 25 * focus, -0.04, focus)
  for (let j = 0; j < 58; j++) {
    const a = b.n(j + 37) * tau
    const r = pre * 1.75 - b.n(j) * 0.45
    if (r < 0 || r > 1) continue
    const d = mix(260, 4, r * r)
    const dx = Math.cos(a) * d * power,
      dy = Math.sin(a) * d * 0.73
    const t = clamp((1 - r) * 3)
    b.stroke(
      [
        [lead + dx, 182 + dy],
        [lead + dx * (0.97 - r * 0.31), 182 + dy * (0.97 - r * 0.31)],
      ],
      p[1 + (j % 3)],
      0.8 + b.n(j + 150) * 2,
      t * focus,
    )
  }
}

// Separate curved scale plates. If the shield holds they flex and settle;
// if it breaks, each plate spins off with its own velocity and gravity.
export function guard(b: Ink) {
  const { ctx: c, pre, post, center: x, y, shattered } = b
  const p = pigment.jade
  const rise = out((pre - 0.43) * 2.8)
  if (!rise || !b.blocked) return
  const alpha = rise * clamp((1 - post) * 1.46)
  const burst = shattered ? out(post) : 0
  b.glow(x, y, 98, 218, p[1], alpha * 0.64 * (1 - burst))
  for (let row = -4; row <= 4; row++)
    for (let col = 0; col < 4; col++) {
      const n = 43 + row * 5 + col
      const off = (row % 2 === 0 ? 0 : 0.5) + col
      if (Math.abs(row) === 4 && off > 2) continue
      const dx = x + 13 + off * 24 + row * row * 3.4
      const dy = y + (row * 33 + off * 5) * rise
      c.save()
      c.translate(
        dx + burst * (b.n(n) * 210 - 72) + Math.sin(post * 13) * 8 * (1 - post),
        dy + burst * (row * 21 - 79 * b.n(n + 227)) + post ** 2 * 185 * burst,
      )
      c.rotate(-row * 0.13 + burst * (b.n(n + 60) - 0.5) * 9)
      c.scale(1 - 0.2 * burst, rise)
      const edge: Point[] = [
        [-12, -15],
        [4, -21],
        [12, -11],
        [12, 15],
        [-4, 21],
        [-12, 11],
      ]
      b.shape(edge, p[col ? 0 : 1], alpha * 0.62)
      b.shape(
        [
          [-12, -15],
          [4, -21],
          [0, -5],
          [-12, 11],
        ],
        p[2],
        alpha * 0.4,
      )
      b.stroke([...edge, edge[0]], p[col % 2 ? 2 : 3], col ? 1.2 : 2.2, alpha * (1 - col * 0.15))
      c.restore()
    }
  if (!shattered) b.glow(x + 15, y, 45, 185, p[2], alpha * 0.7)
}

function flyingLeaf(b: Ink, x: number, y: number, angle: number, r: number, opacity: number) {
  const { ctx: c, colors: p } = b
  c.save()
  c.translate(x, y)
  c.rotate(angle)
  c.scale(r, r)
  b.color(p[2], opacity)
  c.beginPath()
  c.moveTo(-1, 0)
  c.bezierCurveTo(-0.44, -0.96, 0.57, -0.39, 1, 0.04)
  c.bezierCurveTo(0.3, 0.9, -0.32, 0.42, -1, 0)
  c.fill()
  b.stroke(
    [
      [-0.9, 0],
      [0.2, -0.09],
      [0.81, 0],
    ],
    p[3],
    0.12,
    opacity,
  )
  c.restore()
}

export function burst(b: Ink, seal: boolean, simple = false) {
  const { post: t, power, style } = b
  const x = seal ? 800 : b.center
  const y = seal ? 171 : b.y
  const blocked = b.blocked > 0 && !b.amount
  const p = seal ? pigment.blood : blocked ? pigment.jade : b.colors
  const f = 1 - t
  const radius = (seal ? 108 : 142) * power
  const flare = clamp(1 - t * 3.4)
  b.glow(x, y, radius * 1.73, radius * 1.44, p[1], flare * 0.83)
  b.glow(x, y, radius, radius * 0.65, p[2], flare)
  if (!seal) {
    b.star(x, y, 238, 47, -0.08, flare, '#ffffff')
    b.star(x, y, 112, 87, -0.77, flare * 0.86, '#ffffff')
    b.glow(x, y, 67, 66, '#ffffff', flare * 0.87)
    b.glow(x, b.floor, 305, 48, p[1], f * 0.84)
  }
  if (simple) return
  const trail = out(t * 1.16)
  // A few long calligraphic flecks amidst a cloud of short irregular debris.
  const count = (b.heavy ? 159 : 106) * b.intensity
  for (let i = 0; i < count; i++) {
    const a = b.n(i) * tau
    const r = b.n(i + 151)
    const l = (0.22 + r) * radius * (0.39 + trail * 1.8)
    const speed = 0.7 + b.n(i + 386) * 0.58
    const alpha = clamp((1 - speed * t) * 1.36)
    const dx = Math.cos(a) * l
    const dy = Math.sin(a) * l * 0.56
    const px = x + dx + (blocked ? -1 : 1) * trail * 52
    const py = y + dy + (r > 0.4 ? 132 : 220) * t * t - 64 * t
    if (i % 9 === 0 && !seal) {
      if (style === 'fox' || style === 'wood') flyingLeaf(b, px, py, a + t * 7, 7 + r * 7, alpha)
      else if (style === 'earth' || style === 'spike' || style === 'metal' || blocked)
        b.shard(px, py, 4 + r * 7, 5 + r * 11, a + t * 6, alpha, blocked ? p : b.colors)
      else b.star(px, py, 8 + r * 10, 1.6 + r * 3, a, alpha, p[3])
    } else {
      const len = (i % 5 ? 0.085 : 0.38) * f
      const w = (1 + r * 5) * (i % 3 === 0 ? 1.7 : 1)
      const tone = i % 4 === 0 ? '#0a080a' : i % 6 === 0 ? '#fff0a6' : p[2 + (i % 2)]
      b.shape(
        [
          [px, py],
          [px - dx * len + w, py - dy * len - w * 0.52],
          [px - dx * len * 1.19, py - dy * len * 0.91],
        ],
        tone,
        alpha,
      )
    }
  }
  if (seal) return
  // Low dust thrown sideways and a folded edge of light running over the floor.
  for (let i = 0; i < 27; i++) {
    const sign = i % 2 ? 1 : -1
    const px = x + sign * trail * (b.n(520 + i) * 234 + 32)
    const py = b.floor - 71 * b.n(288 + i) * Math.sin(t * 2.5)
    b.glow(px, py, 46 + b.n(i) * 46, 19 + b.n(i + 463) * 20, p[1], f * 0.075)
    if (i % 4 === 0) b.star(px, py, 17 * b.n(i) + 3, 2, -0.22 * sign, f * 0.83, p[3])
  }
  b.brush(
    (u) => [x + (u - 0.5) * trail * 652, b.floor - 26 * trail * Math.sin(Math.PI * u)],
    9,
    f * trail,
    137,
    p,
    true,
  )
  if (b.interrupted || b.shattered) {
    for (let i = 0; i < 11; i++) {
      const a = (tau * (i + b.n(i + 232) * 0.55)) / 11
      const len = (154 + b.n(i + 90) * 94) * out(t * 3)
      const pts: Point[] = Array.from({ length: 9 }, (_, k) => [
        x + (Math.cos(a) * k * len) / 8 + b.n(55 * i + k) * 16,
        y + (Math.sin(a) * k * len) / 11 + b.n(50 * i + k) * 12,
      ])
      b.stroke(pts, '#151015', 6 * f, f * 0.8)
      b.stroke(pts, p[3], 1.7 * f, f * 0.9)
    }
  }
}
