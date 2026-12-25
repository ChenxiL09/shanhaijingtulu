import { fxRandom } from './ease'
type G = CanvasRenderingContext2D
export const pigments = {
  metal: ['#2b1e12', '#e6a229', '#ffe178'],
  wood: ['#0e291d', '#25a864', '#8cf298'],
  water: ['#0b2038', '#1e8ae0', '#75e8ff'],
  fire: ['#3b0b0b', '#ea3c22', '#ffa133'],
  earth: ['#2a1a12', '#bc6f35', '#f0bc73'],
  wild: ['#241136', '#9e4ce8', '#56e8ff'],
  peach: ['#311733', '#df4677', '#ffc5ae'],
  ink: ['#141418', '#232431', '#454956'],
}
export type Hue = keyof typeof pigments
export const paths = {
  brush: 'M2 79Q45 21 121 54L81 54 104 59Q38 54 3 84L31 57Z',
  wave: 'M3 100Q24 98 40 61T95 23Q126 30 120 60Q107 39 99 47T102 64Q81 58 86 46Q65 48 81 75T117 91Q58 123 3 100',
  flame: 'M15 102Q6 72 38 54L33 70Q79 35 54 4Q101 23 83 61L111 35Q98 54 114 68T100 110Q58 139 15 102',
  rock: 'M8 77 28 17 86 6 120 55 95 113 39 119Z',
  leaf: 'M7 110Q18 44 120 8Q107 98 58 98L83 67Z',
  bolt: 'M52 2 100 2 68 43 106 41 25 127 53 67 18 75Z',
  shield: 'M64 3 117 34V94L64 125 11 94V34Z',
  crown: 'M9 113Q33 66 3 19L43 58 56 8Q71 72 119 21Q89 77 109 100Z',
  star: 'M64 0 73 52 128 64 73 71 64 128 54 72 0 64 54 52Z',
  scroll: 'M27 13 103 7 94 104 111 116 21 121 12 110 23 97Z',
  fang: 'M3 77Q45 62 125 52L47 74 15 75Z',
  smear: 'M3 92Q45 49 121 40L43 42 92 34 7 43 52 51 2 69 48 61Z',
  cloud: 'M1 86Q30 72 27 58T45 37Q63 10 93 32T115 60L127 77 71 92 86 82Z',
  drop: 'M105 9Q94 46 84 87C71 151 -9 105 28 70Z',
}
export type Mark = keyof typeof paths | 'ring' | 'glow' | 'impact' | 'mist'
export function inkDraw(g: G, key: Mark, hue: Hue) {
  const palette = ['#141418', pigments[hue][1], pigments[hue][2], hue === 'ink' ? '#141418' : '#fff']
  const r = fxRandom(713)
  if (key === 'impact') {
    g.fillStyle = '#121218'
    g.fillRect(0, 0, 128, 128)
    g.translate(64, 64)
    g.fillStyle = 'white'
    for (let i = 0; i < 91; i++) {
      g.rotate(0.069)
      g.beginPath()
      g.moveTo(15 + r() * 50, 0)
      g.lineTo(109, -0.2)
      g.lineTo(100, r() * 5)
      g.fill()
    }
  } else if (key === 'glow' || key === 'mist') {
    const grad = g.createRadialGradient(64, 64, 2, 64, 64, 64)
    grad.addColorStop(0, palette[2])
    grad.addColorStop(0.44, palette[1] + '66')
    grad.addColorStop(1, palette[1] + '00')
    g.fillStyle = grad
    g.fillRect(0, 0, 128, 128)
  } else if (key === 'ring') {
    for (let i = 0; i < 7; i++) {
      g.beginPath()
      g.lineWidth = i === 0 ? 10 : i === 1 ? 6 : 2
      g.strokeStyle = palette[i % 4]
      g.arc(64, 64, i < 2 ? 55 : 45 + r() * 17, i < 3 ? 0 : r() * 5, 6.28)
      g.stroke()
    }
  } else {
    const p = new Path2D(paths[key])
    for (let i = 0; i < 4; i++) {
      g.fillStyle = palette[i]
      g.save()
      g.translate(64 + i * 1.6, 64 - i * 1.2)
      g.scale(1 - i * 0.09, 1 - i * 0.22)
      g.translate(-64, -64)
      g.fill(p)
      if (i === 0) {
        g.strokeStyle = '#141418'
        g.lineWidth = 4
        g.stroke(p)
      }
      g.restore()
    }
    if (key === 'brush' || key === 'smear' || key === 'wave') {
      for (let i = 0; i < 32; i++) {
        const x = r() * 98,
          y = 51 + r() * 31
        g.fillStyle = palette[i % 4]
        g.fillRect(x, y, r() * 24, r() * 1.2)
      }
    }
  }
}
