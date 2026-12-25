import type { Point } from './anchors'
export class Camera {
  private far?: HTMLElement | null
  private mid?: HTMLElement | null
  private start = -1e6
  private power = 0
  private zoom = 0
  private sign = 1
  private origin = { x: 0, y: 0 }
  constructor(
    private world: HTMLElement,
    private canvas: HTMLElement,
  ) {}
  hit(now: number, at: Point, grade: number, amount: number, reverse = false) {
    this.start = now
    this.origin = at
    this.sign = reverse ? -1 : 1
    this.power = amount * [0.16, 0.32, 0.52, 0.82][grade - 1]
    this.zoom = amount > 0 ? [0, 0.02, 0.04, 0.07][grade - 1] : 0
    this.canvas.style.transformOrigin = at.x + 'px ' + at.y + 'px'
    this.world.style.transformOrigin = reverse ? '26% 56%' : '74% 56%'
    this.far = this.world.querySelector('.mist-far')
    this.mid = this.world.querySelector('.mist-mid')
  }
  tick(now: number) {
    if (!this.power && !this.zoom) return false
    const t = Math.min(1, (now - this.start) / 320),
      fall = (1 - t) ** 2,
      amp = this.power * fall
    const tr =
      'translate3d(' +
      this.sign * amp * Math.cos(t * 43) +
      'px,' +
      amp * 0.34 * Math.sin(32 * t) +
      'px,0) scale(' +
      (1 + this.zoom * fall) +
      ')'
    this.canvas.style.transform = this.world.style.transform = t >= 1 ? '' : tr
    const shift = this.sign * amp * Math.cos(t * 43)
    if (this.far)
      this.far.style.transform =
        t >= 1 ? '' : 'translateX(' + -shift * 0.8 + 'px) scale(' + (1 - this.zoom * fall * 0.8) + ')'
    if (this.mid)
      this.mid.style.transform =
        t >= 1 ? '' : 'translateX(' + -shift * 0.5 + 'px) scale(' + (1 - this.zoom * fall * 0.5) + ')'
    if (t >= 1) this.power = this.zoom = 0
    return t < 1
  }
}
