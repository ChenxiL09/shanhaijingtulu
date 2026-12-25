import type { Point } from './anchors'
import { spring } from './ease'
export class Numbers {
  private index = 0
  private list = Array.from({ length: 12 }, () => ({
    el: document.createElement('b'),
    at: 0,
    life: 0,
    x: 0,
    y: 0,
    dx: 0,
    dy: 0,
    arc: 0,
  }))
  constructor(host: HTMLElement) {
    for (const { el } of this.list) {
      el.className = 'fx-number'
      host.appendChild(el)
    }
  }
  fly(now: number, text: string, a: Point, b?: Point, color = '#ffe178', size = 32, life = 510) {
    const n = this.list[this.index++ % 12]
    n.x = a.x
    n.y = a.y
    n.dx = (b?.x ?? a.x) - a.x
    n.dy = (b?.y ?? a.y - 43) - a.y
    n.at = now
    n.life = life
    n.arc = b ? 58 : 76
    n.el.style.setProperty('--tone', color)
    n.el.style.fontSize = size + 'px'
    n.el.textContent = text
  }
  tick(now: number) {
    let live = false
    for (let i = 0; i < 12; i++) {
      const n = this.list[i]
      if (!n.life) continue
      const t = (now - n.at) / n.life
      if (t >= 1) {
        n.el.style.opacity = '0'
        n.life = 0
        continue
      }
      live = true
      const u = Math.max(0, t)
      n.el.style.opacity = String(Math.min(1, (1 - u) * 5))
      n.el.style.transform =
        'translate3d(' +
        (n.x + u * n.dx) +
        'px,' +
        (n.y + u * n.dy - 4 * n.arc * u * (1 - u)) +
        'px,0) translate(-50%,-50%) scale(' +
        spring(Math.min(1, u * 1.8), 4.5) +
        ')'
    }
    return live
  }
}
