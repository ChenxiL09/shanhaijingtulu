import { fxRandom } from '../../fx/ease'

const realms = [
  ['#2A4346', '#557B75', '#B9C8B7', '#1E3033', '#D9422B', '#f9eac7'],
  ['#3A2426', '#824433', '#D89A68', '#29191A', '#F2A93B', '#ffd4a0'],
  ['#192636', '#3B5870', '#9EB8C7', '#121B26', '#63D5E8', '#dbf8fe'],
  ['#13101C', '#2B1F3C', '#5F3D5E', '#0B0911', '#E53D35', '#e3b891'],
]
// Draw directly into detached canvases. Nothing in this file runs on the
// battle clock. A resize replaces the five finished plates together.
export function drawScene(act: number, w: number, h: number, dpr: number) {
  const [top, sky, fog, ink, sun, paper] = realms[act - 1] ?? realms[0]
  const random = fxRandom(7641 + act * 4099)
  const layers: HTMLCanvasElement[] = []
  const layer = (name: string) => {
    const canvas = document.createElement('canvas')
    canvas.className = 'mist-' + name
    canvas.width = Math.round(w * dpr)
    canvas.height = Math.round(h * dpr)
    layers.push(canvas)
    const ctx = canvas.getContext('2d')!
    ctx.scale(dpr, dpr)
    return ctx
  }
  let g = layer('sky')
  function wash(y: number, height: number, colors: string[]) {
    const grad = g.createLinearGradient(0, y, 0, y + height)
    colors.forEach((c, i) => grad.addColorStop(i / (colors.length - 1), c))
    g.fillStyle = grad
    g.fillRect(0, y, w, height)
  }
  function polygon(fill: string, ...points: number[]) {
    g.beginPath()
    g.moveTo(points[0], points[1])
    for (let i = 2; i < points.length; i += 2) g.lineTo(points[i], points[i + 1])
    g.closePath()
    g.fillStyle = fill
    g.fill()
  }
  function cloud(x: number, y: number, r: number, c: string) {
    g.fillStyle = c
    g.beginPath()
    g.moveTo(x - r, y)
    g.bezierCurveTo(x - r * 0.2, y - r * 0.04, x - r * 0.13, y - r * 0.01, x + r * 0.5, y - r * 0.05)
    g.lineTo(x + r * 0.27, y - r * 0.026)
    g.quadraticCurveTo(x + r * 0.76, y - r * 0.012, x + r, y - r * 0.025)
    g.lineTo(x - r * 0.45, y + r * 0.018)
    g.lineTo(x - r * 0.24, y)
    g.closePath()
    g.fill()
  }
  wash(0, h, [top, sky, fog, fog])
  const diskY = h * 0.4,
    r = Math.min(h * 0.183, 151)
  const glow = g.createRadialGradient(w / 2, diskY, 0, w / 2, diskY, r * 2.75)
  glow.addColorStop(0, sun + '9f')
  glow.addColorStop(1, sun + '00')
  g.fillStyle = glow
  g.fillRect(0, 0, w, h)
  g.beginPath()
  g.arc(w * 0.5, diskY, r, 0, Math.PI * 2)
  g.fillStyle = sun
  g.fill()
  g.strokeStyle = paper + '85'
  g.lineWidth = 1.5
  g.stroke()
  cloud(w * 0.5 + r * 0.69, diskY + r * 0.44, r * 2.1, sky + 'b8')
  cloud(w * 0.5 - r * 0.74, diskY + r * 0.57, r * 2.4, sky + 'e5')
  for (let i = 0; i < 23; i++) cloud(random() * w, random() * h * 0.68, 22 + random() * 274, paper + '23')
  for (let i = 0; i < 490; i++) {
    const x = random() * w,
      y = random() * h
    g.fillStyle = paper + '33'
    g.fillRect(x, y, random() * 3, random() * 1.35)
  }
  function pine(x: number, y: number, s: number, d: number) {
    g.save()
    g.translate(x, y)
    g.scale(d * s, s)
    polygon(ink, -5, 3, 2, -36, 23, -49, 21, -74, 48, -100, 27, -72, 30, -45, 10, -31, 9, 3)
    for (let k = 0; k < 7; k++) {
      const q = k % 2 ? -1 : 1,
        base = 12 + 4 * k,
        level = -41 - k * 9,
        len = (35 + random() * 28) * (1 - k * 0.075)
      polygon(
        ink,
        base,
        level + 6,
        base + q * len * 0.6,
        level - 8,
        base + q * len,
        level - 7,
        base + q * len * 0.62,
        level - 4,
        base,
        level + 10,
      )
      for (let t = 0; t < 52; t++) {
        const dx = random() * 2 - 1,
          bx = base + q * len * 0.8 + dx * len * 0.75,
          by = level - 6 - (1 - dx * dx) * (random() * 9 + 4)
        polygon(ink, bx - 6, by + 6, bx + random() * 8, by - random() * 6, bx + 7, by + 6, bx - 5, by + 4)
      }
    }
    g.restore()
  }
  function ridge(base: number, roughness: number, paint: string, opacity: number, count: number) {
    const heights: number[] = []
    const split = (a: number, b: number, x: number, y: number, m: number) => {
      heights[a] = x
      heights[b] = y
      if (b - a < 2) return
      const i = (a + b) >> 1,
        z = (x + y) / 2 + (random() - 0.5) * m
      split(a, i, x, z, m * 0.63)
      split(i, b, z, y, m * 0.63)
    }
    for (let n = 0; n < count; n++) {
      const valley = 1 - Math.abs(n / count - 0.5) * 2
      split(
        n * 32,
        n * 32 + 32,
        heights[n * 32] ?? base,
        base + valley * 0.11 - random() * roughness,
        roughness * 0.72,
      )
    }
    const u = w / (count * 32)
    g.globalAlpha = opacity
    g.beginPath()
    g.moveTo(0, h)
    heights.forEach((y, x) => g.lineTo(x * u, y * h))
    g.lineTo(w, h)
    g.closePath()
    g.fillStyle = paint
    g.fill()
    g.save()
    g.clip()
    for (let n = 0; n < heights.length - 1; n++) {
      const x = n * u,
        y = heights[n] * h
      const dy = heights[n + 1] - heights[n]
      const dx = (x < w / 2 ? -1 : 1) * random() * 42
      const c = dy * dx > 0 ? ink + '7b' : paper + '34'
      polygon(
        c,
        x,
        y,
        x + u * 1.4,
        y + dy * h,
        x + dx + u * 3,
        y + h * 0.12,
        x + dx * 0.74,
        y + h * (0.09 + random() * 0.39),
      )
      if (n % 3 === 0) polygon(ink + '77', x, y, x + 1.8, y, x + dx, y + random() * h * 0.36)
    }
    g.restore()
    g.globalAlpha = 1
  }
  g = layer('far')
  ridge(0.43, 0.28, ink, 0.36, 27)
  wash(h * 0.24, h * 0.55, [fog + '00', fog + 'b4', fog])
  ridge(0.56, 0.31, ink, 0.64, 16)
  wash(h * 0.4, h * 0.4, [fog + '00', fog + 'ce'])
  g = layer('mid')
  ridge(0.73, 0.3, ink, 0.81, 14)
  for (const d of [1, -1]) {
    g.save()
    if (d < 0) {
      g.translate(w, 0)
      g.scale(-1, 1)
    }
    polygon(
      ink,
      0,
      h * 0.27,
      w * 0.061,
      h * 0.4,
      w * 0.064,
      h * 0.48,
      w * 0.12,
      h * 0.59,
      w * 0.106,
      h * 0.65,
      w * 0.17,
      h * 0.92,
      0,
      h,
    )
    for (let i = 0; i < 7; i++)
      pine(w * (0.02 + i * 0.014), h * (0.31 + i * 0.06), ((0.49 + random() * 0.83) * h) / 490, 1)
    g.restore()
  }
  wash(h * 0.48, h * 0.44, [fog + '00', fog + '81', fog + 'c9'])
  g = layer('clouds')
  for (let n = 0; n < 3; n++)
    for (let i = 0; i < 14; i++)
      cloud(
        random() * w,
        h * (0.55 + n * 0.093 + random() * 0.06),
        90 + random() * 305,
        paper + ['30', '55', '77'][n],
      )
  g = layer('rock')
  const floor = h - (h > 540 ? 148 : 69)
  wash(floor, h - floor, [fog, sky, ink])
  for (let i = 0; i < 185; i++) {
    const x = random() * w,
      y = floor + random() * (h - floor)
    polygon(
      i % 2 ? paper + '43' : ink + '73',
      x,
      y,
      x + random() * 100,
      y - 1,
      x + random() * 90,
      y + random() * 7,
      x - 11,
      y + random() * 3,
    )
  }
  for (let i = 0; i < 260; i++) {
    const x = random() * w
    if (x > w * 0.14 && x < w * 0.86 && Math.abs(x - w / 2) > w * 0.076) continue
    const y = floor + random() * 24
    polygon(ink, x - 3, y, x + random() * 39 - 22, y - random() * 34, x + 3, y)
  }
  return layers
}
