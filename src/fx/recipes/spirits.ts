import { tile, atlas } from '../textures'
import type { FxStage } from '../FxStage'
import { pigments, type Mark, type Hue } from '../inkDraw'
import type { Point } from '../anchors'

type Rite = [Hue, Mark, number, string]
export const rites: Record<string, Rite> = {
  taotie: ['ink', 'rock', 12, 'M-41 -122L-13 -90 0 -108 13 -90 41 -122 21 -54 8 -86 0 -66 -8 -86 -21 -54Z'],
  fuzhu: ['water', 'crown', 4, 'M0 -115Q72 -120 63 -60Q44 -103 24 -80T9 -99Q41 -77 27 -97Z'],
  yinglong: ['water', 'bolt', 8, 'M-18 -120L10 -120 -2 -98 16 -103 -23 -59 -10 -84 -26 -81Z'],
  fox: ['peach', 'flame', 9, 'M0 -126Q-54 -87 0 -44Q54 -87 0 -126L0 -69Z'],
  fenghuang: ['fire', 'leaf', 16, 'M0 -125Q29 -96 0 -61L3 -93 -8 -73Z'],
  bifang: ['fire', 'flame', 3, 'M0 -127L51 -46 8 -76 0 -48 -10 -87 -51 -46Z'],
  xuanwu: ['water', 'shield', 6, 'M0 -123L35 -101 35 -67 0 -47 -35 -67 -35 -101Z'],
  qiongqi: ['metal', 'fang', 8, 'M-33 -118L19 -125 -9 -109Q0 -84 34 -49Q-30 -66 -33 -118Z'],
  baize: ['wood', 'scroll', 7, 'M-32 -117Q0 -109 0 -94Q0 -110 32 -117L28 -73Q6 -69 0 -56Q-7 -70 -28 -73Z'],
  qilin: [
    'metal',
    'leaf',
    5,
    'M0 -127Q18 -96 5 -76L34 -104Q33 -67 0 -51Q-33 -67 -34 -104L-5 -76Q-18 -96 0 -127Z',
  ],
}
export function sigil(id: string) {
  const key = 'sigil/' + id
  let c = atlas.get(key)
  if (c) return c
  c = tile(256)
  const g = c.getContext('2d')!
  g.translate(128, 128)
  const [hue, , n, path] = rites[id] ?? rites.qilin
  const [edge, base, bright] = pigments[hue]
  for (let i = 0; i < 4; i++) {
    g.beginPath()
    g.arc(0, 0, [116, 109, 54, 39][i], 0, Math.PI * 2)
    g.strokeStyle = i % 2 ? bright : edge
    g.lineWidth = i % 2 ? 3 : 7
    g.stroke()
  }
  const glyph = new Path2D(path)
  for (let i = 0; i < n; i++) {
    g.rotate((Math.PI * 2) / n)
    g.fillStyle = i % 2 ? bright : base
    g.strokeStyle = '#141418'
    g.lineWidth = 3
    g.fill(glyph, 'evenodd')
    g.stroke(glyph)
    g.beginPath()
    g.moveTo(0, -110)
    g.lineTo(0, -80)
    g.strokeStyle = '#fff'
    g.lineWidth = 1.8
    g.stroke()
  }
  atlas.set(key, c)
  return c
}
export function apparition(f: FxStage, id: string, a: Point, delay: number) {
  const k = f.ink,
    [h, mark, n] = rites[id] ?? rites.qilin
  k.spray(
    sigil(id),
    h,
    { x: a.x, y: a.y + 95 },
    { size: 321, height: 321, end: 1.36, spin: 2.5, alpha: 0.83, life: 861, layer: 0, delay },
  )
  for (let i = 0; i < n; i++) {
    const angle = (2 * Math.PI * i) / n
    const edge = { x: a.x + 183 * Math.cos(angle), y: a.y + 104 * Math.sin(angle) }
    const opt = { delay: delay + i * 19, size: 58, life: 612 }
    switch (id) {
      case 'taotie':
        k.spray('rock', 'ink', edge, { ...opt, to: a, spin: 4, end: 0.15 })
        k.spray('cloud', 'fire', edge, { ...opt, to: a, alpha: 0.47 })
        break
      case 'fuzhu':
        k.spray('crown', h, edge, { ...opt, arc: 108, gravity: 48, end: 1.7 })
        k.burst(edge, h, 'drop', 12, 79, delay)
        break
      case 'yinglong':
        k.spray('cloud', 'ink', edge, { ...opt, size: 157, alpha: 0.42 })
        break
      case 'fox':
        k.spray(mark, h, edge, { ...opt, to: { x: a.x - 107, y: a.y + 12 }, arc: 50, end: 0.28 })
        k.burst(edge, h, 'leaf', 3, 46, delay)
        break
      case 'fenghuang':
        k.spray(mark, h, { x: a.x, y: a.y + 71 }, { ...opt, to: edge, arc: 175, gravity: 90, spin: 3 })
        break
      case 'bifang':
        k.spray(mark, h, { x: a.x, y: a.y + 107 }, { ...opt, to: edge, end: 2.6, angle: angle + 1.57 })
        break
      case 'xuanwu':
        k.spray(mark, h, edge, { ...opt, arc: 58, alpha: 0.65, size: 93 })
        break
      case 'qiongqi':
        k.link(edge, { x: 2 * a.x - edge.x, y: 2 * a.y - edge.y }, h, mark, 150, delay + i * 34, 408)
        break
      case 'baize':
        k.spray(mark, h, edge, { ...opt, to: a, arc: 42, spin: 5.1 })
        break
      default:
        k.spray('leaf', i % 2 ? 'wood' : 'metal', edge, { ...opt, angle, arc: 43, end: 1.4 })
        k.burst(edge, 'metal', 'star', 5, 67, delay)
    }
  }
  if (id === 'fuzhu')
    for (let i = -1; i <= 1; i++)
      k.spray(
        'wave',
        h,
        { x: a.x + 144 * i, y: a.y + 109 },
        { size: 148, arc: 109, life: 613, delay: delay + (i + 1) * 45, end: 1.52 },
      )
  if (id === 'yinglong')
    for (const d of [-1, 1])
      k.spray(
        'bolt',
        h,
        { x: a.x + d * 155, y: a.y - 40 },
        { size: 96, height: 316, life: 370, delay: delay + 130 },
      )
  if (id === 'xuanwu') k.spray('wave', h, a, { spin: 4 * Math.PI, size: 316, alpha: 0.57, life: 840, delay })
}
