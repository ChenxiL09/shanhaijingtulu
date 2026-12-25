export type Point = { x: number; y: number }
export interface Anchor extends Point {
  w: number
  h: number
  node?: Element
}
const singles = {
  hero: '.animal',
  foe: '.foe',
  world: '.world',
  intent: '.intent',
  hp: '.receipt .vital',
  enemyHp: '.villain .hp',
  attack: '.meter.hit',
  defence: '.meter.guard',
  mult: '.mult-badge,.receipt .shape-name',
  mana: '.mana',
  wheel: '.spin-btn',
  sign: '.instruction',
  machine: '.reels',
  book: '[aria-label="图鉴"],[aria-label="山海图鉴"]',
  hand: '.hand',
  guard: '.villain .hp .guard',
}
const groups = {
  axis: '.reels > .reel',
  card: '.hand .grip',
  pile: '.hand-area .pile',
  relic: 'header .relics button',
}
export class Anchors {
  private points = new Map<string, Anchor>()
  private observer: ResizeObserver
  private fallback = { x: 800, y: 410, w: 60, h: 60 }
  width = 1600
  height = 900
  scale = 1
  constructor(
    readonly root: HTMLElement,
    resize: () => void,
  ) {
    this.observer = new ResizeObserver(() => {
      const box = root.getBoundingClientRect()
      const side = document.documentElement.classList.contains('sideways')
      this.width = root.clientWidth
      this.height = root.clientHeight
      const scale = (this.scale = (side ? box.width : box.height) / this.height || 1)
      const read = (key: string, node: Element | null) => {
        if (!node) return
        const r = node.getBoundingClientRect()
        const x = (r.left + r.right) * 0.5,
          y = (r.top + r.bottom) * 0.5
        this.points.set(key, {
          node,
          x: (side ? y - box.top : x - box.left) / scale,
          y: (side ? box.right - x : y - box.top) / scale,
          w: (side ? r.height : r.width) / scale,
          h: (side ? r.width : r.height) / scale,
        })
      }
      this.points.clear()
      for (const [key, selector] of Object.entries(singles)) read(key, root.querySelector(selector))
      for (const [key, selector] of Object.entries(groups))
        root.querySelectorAll(selector).forEach((n, i) => read(key + i, n))
      root.querySelectorAll<SVGElement>('.animal [data-socket]').forEach((n) => read(n.dataset.socket!, n))
      resize()
    })
    this.observer.observe(root)
    root.querySelectorAll('.hand,.reels,.arena,header,.spin-btn').forEach((n) => this.observer.observe(n))
  }
  refresh() {
    // Observe replaced surfaces too, without forcing style or measuring during input.
    this.root.querySelectorAll('.hand .grip,.animal .creature,.reel').forEach((n) => this.observer.observe(n))
  }
  get(key: string): Anchor {
    return (
      this.points.get(key) ??
      this.points.get(key === 'guard' ? 'enemyHp' : key === 'book' ? 'intent' : 'hero') ??
      this.fallback
    )
  }
  destroy() {
    this.observer.disconnect()
  }
}
