import { Ink, type Point, clamp, out, mix, tau } from './impactInk'

function swords(b: Ink) {
  const { ctx: c, pre, post, center: x, y, lead, colors: p } = b
  const f = 1 - out(post * 1.4)
  const count = b.heavy || b.beast === 'gudiaoElite' ? 7 : b.beast === 'tiger' ? 5 : 3
  for (let i = count - 1; i >= 0; i--) {
    const k = (i % 2 ? 1 : -1) * Math.ceil(i / 2)
    const z = clamp(pre * 1.2 - i * 0.034)
    const fly = z * z * z
    const start: Point = [lead - Math.abs(k) * 51 - 35, 150 + k * 52]
    const end: Point = [x + (post * 0.9 + 0.08) * 202, y + k * 11]
    const dx = mix(start[0], end[0], fly)
    const dy = mix(start[1], end[1], fly)
    const a = Math.atan2(end[1] - start[1], end[0] - start[0])
    if (z < 0.01) continue
    b.glow(dx, dy, 89, 31, p[1], 0.59 * f)
    b.glow(dx + 9, dy, 52, 11, p[2], 0.82 * f)
    c.save()
    c.translate(dx, dy)
    c.rotate(a)
    c.scale(clamp(z * 4) * (i ? 0.79 : 1.16), i ? 0.8 : 1.2)
    const trail = 95 + 280 * fly
    for (let j = 0; j < 4; j++) {
      const r = (j - 1.5) * 6
      b.shape(
        [
          [-trail + 20 * j, r * 1.45],
          [-15, r - 1],
          [0, r + 1.3],
        ],
        p[j % 2 ? 2 : 3],
        f * 0.88,
      )
    }
    b.shape(
      [
        [-112, 0],
        [-63, -8],
        [-16, -5],
        [23, 0],
        [-16, 5],
        [-63, 9],
      ],
      p[0],
      f,
    )
    b.shape(
      [
        [-93, 0],
        [-63, -6],
        [-16, -4],
        [23, 0],
      ],
      p[2],
      f,
    )
    b.shape(
      [
        [-93, 0],
        [23, 0],
        [-16, 3],
        [-63, 7],
      ],
      p[3],
      f,
    )
    b.stroke(
      [
        [-92, 0],
        [30, 0],
      ],
      '#fff',
      2.7,
      f,
    )
    b.shape(
      [
        [-95, 0],
        [-80, -20],
        [-81, -5],
        [-63, 0],
        [-81, 5],
        [-80, 20],
      ],
      p[2],
      f,
    )
    b.stroke(
      [
        [-104, 0],
        [-86, 0],
        [-76, 0],
      ],
      p[3],
      2,
      f,
    )
    c.restore()
  }
}

function rend(b: Ink, axe: boolean) {
  const { ctx: c, center: x, y, pre, post, colors: p } = b
  const left = b.beast === 'baihu' || b.beast === 'zheng'
  const count = axe ? 1 : b.beast === 'qiongqi' ? 6 : b.beast === 'zheng' ? 5 : 3
  const f = 1 - out(post * 1.2)
  if (axe) {
    const a = mix(-1.9, 0.57, pre ** 2) + post * 0.58
    c.save()
    c.translate(x - 137, y + 24)
    c.rotate(a)
    c.translate(144, -47)
    b.stroke(
      [
        [-170, 48],
        [30, -7],
      ],
      p[0],
      15,
      f,
    )
    b.stroke(
      [
        [-170, 45],
        [30, -10],
      ],
      p[2],
      3,
      f,
    )
    b.shape(
      [
        [-40, -42],
        [-9, -65],
        [45, -39],
        [79, -70],
        [87, -12],
        [77, 61],
        [39, 109],
        [10, 74],
        [-68, 39],
        [-16, 9],
      ],
      p[0],
      f,
    )
    b.shape(
      [
        [63, -46],
        [82, -66],
        [91, -11],
        [81, 61],
        [39, 109],
        [36, 91],
        [60, 44],
        [69, -16],
      ],
      p[3],
      f,
    )
    b.shape(
      [
        [-29, -40],
        [21, -52],
        [67, -30],
        [53, 49],
        [12, 66],
        [-29, 42],
        [1, 36],
        [30, 46],
        [47, 4],
        [27, -29],
      ],
      p[1],
      f,
    )
    b.stroke(
      [
        [-12, -41],
        [44, -33],
        [57, 11],
        [35, 52],
        [6, 39],
        [12, 10],
        [33, 13],
        [27, 26],
        [20, 21],
      ],
      p[2],
      5,
      f,
    )
    c.restore()
  }
  for (let i = 0; i < count; i++) {
    const rev = left !== i > 2
    const offset = axe ? 0 : ((i % 3) - 1) * 43
    const z = clamp((pre - 0.2) * 1.25 + post * 0.5 - i * 0.026)
    const sweep = (t: number): Point => {
      const u = mix(post * 0.95, z, t)
      return [x - 315 + u * 498 + offset, y + (rev ? -1 : 1) * (-184 + u * u * 372) - offset * 0.32]
    }
    if (z > post * 0.95) {
      const [dx, dy] = sweep(1)
      b.glow(dx, dy, 82, 63, p[1], 0.85 * f)
      b.brush(sweep, axe ? 86 : 28, f, i * 29, p, true)
    }
  }
}

function sprout(b: Ink) {
  const { ctx: c, center: x, floor, lead, pre, post, colors: p } = b
  const f = clamp((1 - post) * 1.7)
  const serpents = b.beast === 'xiangliu'
  const count = serpents ? 9 : b.beast === 'fox' ? 4 : 6
  for (let i = 0; i < count; i++) {
    const start = b.n(i) * 165 + lead - 149
    const h = b.n(i + 76) * 145 + 145
    const z = out((pre - 0.08 * i) * 1.41 + post * 0.6)
    if (z === 0) continue
    const branch = (t: number): Point => {
      const u = z * t
      return [
        mix(start, x + 35 - i * 10, u) + 56 * Math.sin((u * 1.8 + i * 0.83) * Math.PI) * u,
        mix(serpents ? 227 : floor + 22, floor - h + post * 50, u) +
          (64 + 20 * b.n(i + 1)) * Math.sin((u * 2.1 - 0.16) * Math.PI + i * 0.73),
      ]
    }
    b.brush(branch, serpents ? 19 : 21, f, i * 58, p, i % 2 === 1)
    const [ex, ey] = branch(1)
    if (serpents) {
      b.shard(ex, ey, 9, 21, 1.29, f)
      b.star(ex + 6, ey - 3, 9, 5, 0, f)
      continue
    }
    for (let j = 0; j < 9; j++) {
      const [px, py] = branch((j + 1) * 0.1)
      const a = (j % 2 ? -1 : 1) * (0.5 + b.n(i * 9 + j) * 1.4) - 0.5
      c.save()
      c.translate(px, py)
      c.rotate(a)
      const size = z * (0.48 + b.n(47 * i + j + 17))
      c.scale(size, size)
      b.color(j % 3 ? p[2] : p[1], f)
      c.beginPath()
      c.moveTo(0, 0)
      c.quadraticCurveTo(9, -26, 37, -23)
      c.quadraticCurveTo(28, -1, 0, 0)
      c.fill()
      b.stroke(
        [
          [0, 0],
          [15, -12],
          [35, -22],
        ],
        p[3],
        1,
        f * 0.8,
      )
      c.restore()
    }
  }
}

function stone(b: Ink, spikes: boolean) {
  const { ctx: c, pre, post, center: x, floor, colors: p } = b
  const top = b.beast === 'gudiaoElite' || b.beast === 'gudiao'
  const f = clamp((1 - post) * 2)
  c.save()
  if (top) {
    c.translate(0, 376)
    c.scale(1, -1)
  }
  b.glow(x - 43, floor, 325, 55, p[1], pre * f)
  for (let i = 0; i < 9; i++) {
    const z = out((pre - 0.25 - i * 0.047) * 3)
    if (!z) continue
    const at = 727 + i * 55 + b.n(i) * 47
    const height = (20 + i * 7 + b.n(i * 2) * 86) * z * (1 - post ** 2)
    b.shard(at, floor - 38 * z, height * 0.42 + 4, height * 0.7, -0.08 + 0.15 * b.n(i), f * 0.94)
    const lean = -0.16 + b.n(i + 27) * 0.97
    const ry = floor - 76 * z + 95 * post ** 2
    b.shard(at, ry, (spikes ? 7 : 13) + b.n(i + 153) * 21, height * 1.4, lean, f)
    b.glow(at, ry + 39, 51, 95, p[1], f * 0.68)
    b.stroke(
      [
        [at, ry + 25],
        [at - 4, ry + 4],
        [at + 13, ry - 3],
        [at + height * Math.sin(lean), ry - height * 1.27],
      ],
      p[3],
      1.3,
      z * f,
    )
    for (let j = 0; j < 6; j++) {
      const t = b.n(i * 6 + j + 119)
      const u = b.n(i * 6 + j + 50)
      b.shard(
        at + 172 * (t - 0.5),
        floor - z * height * u * 1.53 - 72 * post,
        2 + u * 6,
        5 + t * 11,
        4 * t + post * 6,
        f,
      )
    }
    b.stroke(
      [
        [at - 15, floor - 30],
        [at + 4, floor + 8],
        [at + 8, floor - 3],
        [at + 36, floor + 12],
      ],
      p[2],
      1.7,
      z * f,
    )
  }
  c.restore()
}

function inferno(b: Ink) {
  const { lead, pre, post, center: x, y, colors: p } = b
  const f = clamp((1 - post) * 1.7)
  const at = mix(lead, x, pre ** 1.4) + post * 67
  const py = y - 46 * Math.sin(pre * 3.14)
  b.glow(at, py, 96 + pre * 55, 83 + pre * 50, p[1], f)
  for (let i = 0; i < 21; i++) {
    const h = (b.n(i + 11) - 0.5) * (b.beast === 'zhuyin' ? 340 : 224)
    const v = 1 + b.n(i + 3) * 3
    const origin = lead - 135 * b.n(i) + post * 340
    b.brush(
      (t) => [
        mix(origin, at, t),
        mix(py + h, py, t) + Math.sin(v * t * 3 - pre * 5 + i) * 29 * (1 - t) + h * 0.24,
      ],
      19 + b.n(i) * 20,
      f * (0.47 + b.n(i + 92) * 0.5) * clamp(pre * 4),
      i * 31,
      p,
      i % 5 === 0,
    )
  }
  const radius = (14 + 57 * pre + post * 155) * f
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * tau
    const size = b.n(200 + i) * radius
    const dx = at + Math.cos(a) * radius * 0.82
    const dy = py + Math.sin(a) * radius
    b.brush(
      (t) => [
        dx + size * t * (Math.cos(a) * 0.9 + 0.38 * Math.sin(t * 6 + i + pre * 4)),
        dy + size * t * (Math.sin(a) - 1.12),
      ],
      11 + size * 0.22,
      f,
      i * 17,
    )
  }
  b.glow(at, py, radius * 1.5, radius * 1.32, p[2], f)
}

function tide(b: Ink, deluge: boolean) {
  const { ctx: c, pre, post, lead, center: x, colors: p, floor } = b
  const f = clamp((1 - post) * 1.7)
  const offset = mix(lead - 87, x - 42, pre ** 1.6) + out(post) * 105
  if (deluge) {
    for (let k = 0; k < 7; k++) {
      const top = b.n(k + 29) * 75 + 53
      const z = out(pre * 1.35 - k * 0.048)
      const dx = x + (k - 3) * 44
      b.brush(
        (t) => [dx + 26 * Math.sin(k + 5 * t + pre * 3), floor - t * z * (floor - top) - post * 100],
        45,
        0.8 * f,
        k * 7,
        p,
        true,
      )
      b.glow(dx, floor - z * 180, 38, 159, p[2], 0.6 * f)
      for (let i = 0; i < 8; i++) {
        const at = dx + b.n(k * 12 + i) * 52
        const py = floor - (112 + b.n(i * 7 + k + 70) * 180) * z - post * 130
        b.star(at, py, 3, 14, 0, f)
      }
    }
  }
  for (let k = 0; k < (deluge ? 4 : 2); k++) {
    const r = (deluge ? 115 : 94) * (0.66 + b.n(k + 64) * 0.47) * clamp(pre * 2.8)
    if (!r) continue
    const dx = offset + (k - 1) * 105
    const dy = floor - r + 24 * k - 15
    const curve = (t: number): Point => {
      if (t < 0.45) {
        const u = t / 0.45
        return [dx - 326 + 326 * u, dy + r - 2 * r * out(u) * u]
      }
      const u = (t - 0.45) / 0.55
      const a = -Math.PI * 0.5 + u * (4.8 + post * 3)
      return [dx + Math.cos(a) * r * (1 - u * 0.52), dy + Math.sin(a) * r * (1 - u * 0.52)]
    }
    b.brush(curve, deluge ? 53 : 61, f * 0.9, 13 * k, p, true)
    b.glow(dx, dy - r, r * 0.98, r * 0.5, p[2], 0.51 * f)
    for (let i = 0; i < 5; i++) {
      b.stroke(
        Array.from({ length: 78 }, (_, j) => {
          const [px, py] = curve(j / 78)
          return [px + i * 8 - 18, py + i * 11 + 7 * Math.sin(j / 5)]
        }),
        p[i % 2 ? 2 : 3],
        1 + b.n(i) * 2,
        0.62 * f,
      )
    }
    // Breaking spray
    for (let i = 0; i < 17; i++) {
      const [px, py] = curve(0.27 + b.n(k * 17 + i) * 0.53)
      const a = b.n(i * 3 + k + 95) * tau
      const l = (21 + b.n(i + 155) * 30) * (1 + post)
      b.color(p[3], f * 0.9)
      c.beginPath()
      c.moveTo(px, py)
      c.quadraticCurveTo(px + l * 0.56, py - l, px + l * Math.cos(a), py + l * Math.sin(a) * 0.66)
      c.quadraticCurveTo(px + l * 0.44, py - l + 20, px, py)
      c.fill()
      c.beginPath()
      c.arc(px + l * Math.cos(a) + 3, py + l * Math.sin(a) * 0.66 - 10, 2.8 * b.n(i) + 1, 0, tau)
      c.fill()
    }
  }
}

function lightning(b: Ink, twin: boolean) {
  const { center: x, y, post, pre, colors: p } = b
  for (let k = 0; k < (twin ? 2 : 1); k++) {
    const charge = clamp((pre - 0.58) * 2.4 + (post - k * 0.19) * 3.4)
    const f = clamp(1 - (post - k * 0.19) * 1.63)
    if (!charge || !f) continue
    const dx = k ? -189 : 144
    const px = x + (k ? -39 : 39)
    b.glow(px, 141, 123, 295, p[1], f * 0.8)
    const pts: Point[] = []
    for (let i = 0; i <= 21; i++) {
      const t = (charge * i) / 21
      const shift = b.n(i + 300 * k + Math.floor(post * 12) * 27) - 0.5
      const point: Point = [px + dx * (1 - t) + shift * 72, t * (y + 101) - 18]
      pts.push(point)
      if (i % 4 === 1) {
        const branch: Point[] = [point]
        for (let j = 1; j < 9; j++)
          branch.push([
            point[0] + j * (i % 3 ? 9 : -11) + b.n(i * j + 17) * 26,
            point[1] + 12 * j + b.n(k + j + 4) * 27,
          ])
        b.stroke(branch, p[2], 2, f)
      }
    }
    b.stroke(pts, p[1], 22, 0.39 * f)
    b.stroke(pts, p[2], 9, 0.87 * f)
    b.stroke(pts, '#fff', 4, f)
    for (let i = 1; i < pts.length; i += 4) b.glow(pts[i][0], pts[i][1], 53, 44, p[2], f * 0.81)
    b.star(px, 260, 131, 2, 0.08, f)
  }
}

function blossom(b: Ink) {
  const { ctx: c, center: x, lead, y, colors: p, pre, post } = b
  const f = clamp((1 - post) * 1.75)
  for (let i = 0; i < 9; i++) {
    const k = i - 4
    const l = clamp(pre * 1.27 - 0.05 * Math.abs(k))
    const start = lead - 158 + Math.abs(k) * 18
    const curve = (t: number): Point => {
      const u = t * l
      return [
        mix(start, x, u) + Math.sin(Math.PI * u) * (i % 2 ? 64 : -18),
        y + Math.sin(Math.PI * (u + 0.16)) * k * 42 * (1 - u * 0.28),
      ]
    }
    const [px, py] = curve(1)
    b.brush(curve, 26, f * 0.8, i * 6, p, i % 2 === 0)
    b.glow(px, py, 37, 27, p[1], f)
    b.star(px, py, 17, 7, -0.62, f)
  }
  const t = out((pre - 0.78) * 2 + post * 1.84)
  const radius = 153 * t
  c.save()
  c.translate(x, y)
  c.rotate(post * 1.75)
  for (let j = 0; j < 2; j++)
    for (let i = 0; i < 9; i++) {
      const r = radius * (j ? 0.67 : 1)
      c.rotate(tau / 9 + j * 0.04)
      b.color(p[1 + j], 0.66 * f)
      c.beginPath()
      c.moveTo(0, 0)
      c.quadraticCurveTo(-r * 0.38, -r * 0.6, 0, -r)
      c.quadraticCurveTo(r * 0.38, -r * 0.6, 0, 0)
      c.fill()
      c.strokeStyle = p[3]
      c.lineWidth = 1.8
      c.stroke()
      b.stroke(
        [
          [0, -r * 0.33],
          [0, -r * 0.89],
        ],
        p[3],
        1.2,
        f,
      )
    }
  c.restore()
}

function abyss(b: Ink, jaws: boolean) {
  const { ctx: c, center: x, y, colors: p, pre, post } = b
  const r = 160 * out(pre * 1.37) * (1 - 0.58 * out((pre - 0.73) * 3.7)) * (1 - post)
  const f = clamp((1 - post) * 2)
  c.save()
  c.translate(x, y)
  c.scale(1, 0.83)
  b.color('#090411', 0.88 * f)
  c.beginPath()
  c.arc(0, 0, r, 0, tau)
  c.fill()
  for (let i = 0; i < 9; i++) {
    const a = (i * tau) / 9 - (pre + post) * 3.8
    b.brush(
      (t) => {
        const angle = a + t * 1.96
        const w = r * (1.83 - t * 0.91)
        return [Math.cos(angle) * w, Math.sin(angle) * w]
      },
      28,
      f,
      i * 9,
      p,
      true,
    )
  }
  if (jaws) {
    for (let side = 0; side < 2; side++) {
      c.scale(1, -1)
      const radius = r + 27
      b.brush(
        (t) => [(t - 0.5) * radius * 2.21, radius * (-1.15 + Math.pow(2 * t - 1, 2) * 0.63)],
        45,
        f,
        side * 17,
        p,
        true,
      )
      for (let j = 0; j < 11; j++) {
        const u = (j - 5) / 5
        const dx = u * radius
        const py = -radius + u * u * radius * 0.56
        const h =
          (j === 2 || j === 8 ? 129 : 38 + b.n(j + side * 40) * 35) * clamp(pre * 2) * (1 - u * u * 0.58)
        const w = radius * (0.055 + 0.057 * b.n(j))
        b.shape(
          [
            [dx - w, py],
            [dx + w, py - 4],
            [dx + 6, py + h * 0.72],
            [dx - u * 17, py + h],
            [dx - w, py + h * 0.36],
          ],
          p[2],
          f * 0.84,
        )
        b.shape(
          [
            [dx - w + 2, py],
            [dx, py],
            [dx - u * 17, py + h],
          ],
          p[3],
          f * 0.84,
        )
        b.shape(
          [
            [dx, py],
            [dx + w, py - 4],
            [dx + 6, py + h * 0.72],
          ],
          p[1],
          f * 0.87,
        )
        b.glow(dx, py, w * 3, 28, p[1], 0.63 * f)
      }
    }
  } else {
    for (let i = 0; i < 25; i++) {
      const a = i * 2.4 + pre * 4 + post * 2
      const d = r * (0.8 + b.n(i + 100))
      b.shard(Math.cos(a) * d, Math.sin(a) * d, 9, 25, a, f)
    }
  }
  c.restore()
}

function howl(b: Ink) {
  const { pre, post, colors: p, center: x, lead } = b
  for (let i = 0; i < 6; i++) {
    const z = clamp(pre * 1.25 + post - i * 0.105)
    const f = clamp(2 - 2 * post)
    const dx = mix(lead, x + 66, z)
    const r = 44 + z * 115
    b.brush(
      (t) => [dx + 53 * Math.sin(t * Math.PI), 201 + Math.cos(t * Math.PI) * r],
      16 * z,
      f,
      i * 31,
      p,
      true,
    )
    for (let j = 0; j < 4; j++) b.star(dx + 39, 201 + r * (j / 2 - 0.75), 20, 6, -0.4, f)
  }
}

export function signatureMove(b: Ink) {
  switch (b.style) {
    case 'metal':
      return swords(b)
    case 'wood':
      return sprout(b)
    case 'water':
      return tide(b, false)
    case 'earth':
      return stone(b, false)
    case 'fire':
      return inferno(b)
    case 'taotie':
      return abyss(b, true)
    case 'fuzhu':
      return tide(b, true)
    case 'yinglong':
      return lightning(b, true)
    case 'fox':
      return blossom(b)
    case 'claw':
      return rend(b, false)
    case 'axe':
      return rend(b, true)
    case 'void':
      return abyss(b, false)
    case 'storm':
      return lightning(b, false)
    case 'spike':
      return stone(b, true)
    case 'pulse':
      return howl(b)
  }
}

// The first 180 ms inscribe the seal beneath the beast. The released
// strokes then cross the entire arena and converge on the collision.
export function invocation(b: Ink, ms: number, hit: number) {
  const f = clamp(1 - b.post * 1.3),
    k = out(ms / 180),
    t = clamp((ms - 180) / (hit - 180))
  const { ctx: c, center: x, y, colors: p } = b
  c.save()
  c.translate(602, 311)
  c.scale(1, 0.34)
  c.rotate(k + t)
  for (let i = 0; i < 8; i++) {
    c.rotate(tau / 8)
    b.brush((u) => [Math.cos((u * tau) / 8) * k * 203, Math.sin((u * tau) / 8) * k * 203], 6, f, i)
    for (let j = 0; j < 3; j++)
      b.stroke(
        [
          [-22, (-182 + j * 9) * k],
          [(i >> j) & 1 ? 22 : 4, (-182 + j * 9) * k],
        ],
        p[3],
        4,
        f,
      )
  }
  c.restore()
  b.glow(606, 308, 193 * k, 55 * k, p[2], f * 0.62)
  if (!t) return
  for (let i = 0; i < 14; i++) {
    const a = b.n(i + 32) * tau
    const v = out(t * 1.22 - i * 0.018),
      dx = 386 + i * 64
    const h = 168 + b.n(i) * 218
    switch (b.style) {
      case 'fire':
      case 'fox':
        b.brush(
          (u) => [dx + 55 * Math.sin(6 * u + a + t * 5) + 96 * u, 359 - u * h * v],
          (12 + (i % 4) * 5) * v,
          f * 0.86,
          i * 7,
        )
        break
      case 'earth':
      case 'spike':
        b.shard(
          dx + 31 * (1 - v),
          -133 + v * (373 + Math.cos(a) * 62),
          21 + 24 * v,
          53 + 37 * v,
          0.17 * Math.sin(a),
          f,
        )
        b.brush((u) => [dx + 56 * u, 251 * v - 211 * u], 7 * v, f, i)
        break
      case 'wood':
        b.brush(
          (u) => [dx + (x - dx) * u * v + 45 * Math.sin(9 * u + a), 382 - h * u * v],
          15 * v,
          f * 0.85,
          i,
        )
        b.shard(dx + (x - dx) * v, 382 - h * v, 19 * v, 40 * v, a, f)
        break
      case 'water':
      case 'fuzhu':
        b.brush(
          (u) => [412 + 863 * u * v, 340 - 32 * Math.sin(u * 7 + a) - h * 0.72 * u * v + i * 6],
          13 * v,
          f * 0.82,
          i,
        )
        break
      default:
        b.brush(
          (u) => [
            411 + (x - 313 + Math.sin(a) * 108) * (u * 0.4 + 0.6) * v,
            y + Math.cos(a) * 181 * (1 - u * 0.55),
          ],
          6 * v,
          f,
          i,
        )
    }
  }
}

// The rite follows the same contact clock as the elemental stroke. Its
// silhouette persists through hit stop before the debris passes the foe.
export function apparition(b: Ink, id: string) {
  const t = out(b.pre),
    v = out(b.post),
    f = t * (1 - v),
    { center: x, y, colors: p } = b
  const k = 0.22 + 0.78 * t + 0.19 * v
  if (id === 'fenghuang') {
    for (const side of [-1, 1])
      for (let i = 0; i < 9; i++) {
        const span = (158 + i * 33) * k
        b.brush(
          (u) => [x + side * span * u, y + 70 - u * (346 - i * 18) * k + Math.sin(u * 4) * 68],
          21 - i * 0.85,
          f,
          i,
        )
        b.star(x + side * span, y + 22 - (346 - i * 18) * k, 30, 5, side * 0.56, f)
      }
    b.glow(x, y, 190, 202, p[2], f)
  } else if (id === 'bifang') {
    // A shield breaks into twelve bronze scales as the one-legged bird
    // calls down a single blade. Shards keep their orientation at contact.
    const advance = out((b.pre - 0.1) / 0.82),
      core = 607 + (x - 607) * advance
    const cut = out((b.pre - 0.59) * 2.46)
    b.glow(core, y, 245 * k, 239 * k, '#dc2128', f * 0.92)
    for (let i = 0; i < 12; i++) {
      const a = ((i + 0.5) * tau) / 12 + advance * 2.4 + 0.6 * v,
        r = 161 * (1 - advance) + 47 + 245 * v
      const cx = core + Math.cos(a) * r,
        cy = y + Math.sin(a) * r
      const polar = (dist: number, turn: number): [number, number] => [
        cx + Math.cos(a + turn) * dist,
        cy + Math.sin(a + turn) * dist,
      ]
      const shard = [polar(-28, 0), polar(64, 0.43), polar(103, 0.11), polar(84, -0.3), polar(-28, 0)]
      b.shape(shard, '#210e14', f)
      b.stroke(shard, '#fc9747', 2.3, f)
      b.shape([polar(-27, 0), polar(64, 0.43), polar(103, 0.11)], i % 2 ? '#c02d19' : '#774227', f * 0.87)
      b.brush((u) => polar(26 + 116 * u, 0.21 * (1 - u)), 11, f, i)
      b.star(cx, cy, 14, 37, a, f)
    }
    if (cut) {
      for (const side of [-1, 1]) {
        b.brush(
          (u) => [x + 55 - (1 - u) * 76 + side * 168 * Math.sin(u * 3.14) * (1 - cut), -54 + 540 * u * cut],
          (40 - 18 * v) * cut,
          f,
          19 + side,
        )
      }
      b.glow(x, y, 48, 365, p[2], f * cut)
      b.star(x, y, 158, 298, 0.13, f * cut)
    }
  } else if (id === 'xuanwu') {
    for (let i = 0; i < 7; i++) {
      const a = (i * tau) / 6 + v * 0.4,
        cx = 645 + (x - 645) * t + (i ? 107 * Math.cos(a) : 0),
        cy = 189 + (i ? 107 * Math.sin(a) : 0)
      const rim = Array.from(
        { length: 7 },
        (_, n) =>
          [cx + 68 * k * Math.cos((n * tau) / 6 + 0.52), cy + 68 * k * Math.sin((n * tau) / 6 + 0.52)] as [
            number,
            number,
          ],
      )
      b.shape(rim, p[0], f * 0.63)
      b.stroke(rim, p[1], 11, f)
      b.stroke(rim, '#ffffff', 2.5, f)
      b.star(cx, cy, 34, 8, a, f)
    }
  } else if (id === 'qiongqi') {
    for (let i = 0; i < 8; i++)
      for (const d of [-1, 1]) {
        const cx = x - 200 + 52 * i
        b.brush(
          (u) => [cx + (1 - u) * d * 140, y + d * (272 - u * (235 + 63 * t)) + 22 * Math.sin(i)],
          34 * k,
          f,
          i,
        )
      }
  } else if (id === 'baize') {
    for (let i = 0; i < 9; i++) {
      const a = (i * tau) / 9 + t * 0.45,
        cx = x + Math.cos(a) * k * 301,
        cy = y + Math.sin(a) * k * 148
      b.shape(
        [
          [cx - 18, cy - 46],
          [cx + 24, cy - 51],
          [cx + 15, cy + 39],
          [cx - 24, cy + 54],
        ],
        '#ffe6ae',
        f,
      )
      b.stroke(
        [
          [cx, cy - 38],
          [cx - 7, cy - 5],
          [cx + 9, cy - 11],
          [cx - 6, cy + 36],
        ],
        '#b63822',
        4,
        f,
      )
      b.brush((u) => [cx + (x - cx) * u, cy + (y - cy) * u + Math.sin(u * tau) * 19], 5, f, i)
    }
  } else if (id === 'qilin') {
    for (let i = 0; i < 13; i++) {
      const a = (i - 6) * 0.22
      for (const d of [-1, 1])
        b.brush(
          (u) => [
            x + Math.sin(a) * u * 359 * k + Math.sin(u * Math.PI) * 27 * d,
            351 - u * 333 * k * Math.cos(a),
          ],
          12,
          f,
          i,
        )
      b.star(x + Math.sin(a) * 359 * k, 351 - 333 * k * Math.cos(a), 53, 8, -a, f)
    }
  }
}
