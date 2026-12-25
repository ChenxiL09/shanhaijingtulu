export class Particle {
  x = 0
  y = 0
  dx = 0
  dy = 0
  arc = 0
  angle = 0
  spin = 0
  start = 0
  life = 0
  w = 0
  h = 0
  end = 0
  alpha = 1
  drag = 0
  gravity = 0
  layer = 1
  fade = 0.3
  image!: HTMLCanvasElement
  px = 0
  py = 0
  sx = 0
  sy = 0
  rotation = 0
  opacity = 0
}
export class Pool {
  list = Array.from({ length: 1200 }, () => new Particle())
  count = 0
  limit = 1200
  take() {
    if (this.count < this.limit) return this.list[this.count++]
  }
  update(now: number) {
    for (let i = 0; i < this.count; i++) {
      const p = this.list[i],
        t = (now - p.start) / p.life
      if (t >= 1) {
        this.list[i--] = this.list[--this.count]
        this.list[this.count] = p
        continue
      }
      if (t < 0) {
        p.opacity = 0
        continue
      }
      const u = t * (1 + p.drag * (1 - t))
      const size = 1 + (p.end - 1) * t
      p.px = p.x + p.dx * u
      p.py = p.y + p.dy * u - 4 * u * (1 - u) * p.arc + p.gravity * t * t
      p.sx = p.w * size
      p.sy = p.h * size
      p.rotation = p.angle + p.spin * t
      p.opacity = p.alpha * Math.min(1, (1 - t) / p.fade)
    }
  }
}
