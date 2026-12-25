import { fxRandom } from '../../fx/ease'

const tones = { paper: [245, 238, 220], stone: [42, 49, 61], bronze: [76, 113, 100], wood: [91, 58, 44] }
export function makeSurfaces() {
  const random = fxRandom(9417)
  const queue = Object.entries(tones)
  function paint() {
    const item = queue.shift()
    if (!item) return
    const [kind, base] = item
    const c = document.createElement('canvas')
    c.width = c.height = 256
    const g = c.getContext('2d')!
    const pixels = g.createImageData(256, 256)
    for (let i = 0; i < 65536; i++) {
      const x = i % 256,
        y = i >> 8
      const grain =
        kind === 'wood'
          ? Math.sin(y * 1.35 + 5 * Math.sin(x * 0.025) + Math.sin(y * 0.08)) * 7
          : kind === 'bronze'
            ? Math.cos(x * 0.025 + y * 0.025) * 11 + Math.sin(x + y * 0.2) * 2
            : kind === 'stone'
              ? Math.sin(y * 0.19 + Math.sin(x * 0.1)) * 2
              : 0
      const noise = (random() - 0.5) * (kind === 'paper' ? 9 : 18) + grain
      for (let j = 0; j < 3; j++) pixels.data[i * 4 + j] = base[j] + noise
      pixels.data[i * 4 + 3] = 255
    }
    g.putImageData(pixels, 0, 0)
    for (let n = 0; n < 430; n++) {
      const x = random() * 256,
        y = random() * 256
      g.strokeStyle = n % 2 ? '#fff9dc29' : '#180f1217'
      g.lineWidth = random() * 0.9
      g.beginPath()
      g.moveTo(x, y)
      if (kind === 'bronze') g.arc(x, y, random() * 3, 0, 5)
      else
        g.lineTo(
          x + random() * (kind === 'wood' ? 90 : 17),
          y + (random() - 0.5) * (kind === 'wood' ? 1 : 10),
        )
      g.stroke()
    }
    c.toBlob(
      (b) => {
        if (b)
          document.documentElement.style.setProperty('--tex-' + kind, 'url(' + URL.createObjectURL(b) + ')')
      },
      'image/webp',
      0.88,
    )
    if (queue.length) idle()
  }
  function idle() {
    if ('requestIdleCallback' in window) requestIdleCallback(paint, { timeout: 1200 })
    else setTimeout(paint, 75)
  }
  idle()
}
