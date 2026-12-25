import { BeastAnimator } from '../ui/rig/BeastAnimator'
import { lite, type Painter } from './lite'
import { Anchors, type Point } from './anchors'
import { Emitter } from './emitter'
import { Camera } from './camera'
import { Pool } from './pool'
import { Numbers } from './numbers'
import { quality, FrameBudget, levels, type FxPreferences } from './quality'
import { Timeline } from './timeline'
import { bake } from './textures'
export let degraded = ''
export class FxStage {
  readonly time = new Timeline()
  readonly pool = new Pool()
  readonly ink = new Emitter(this.pool, this.time.now, () => this.wake())
  readonly host = document.createElement('div')
  readonly numbers = new Numbers(this.host)
  readonly anchors: Anchors
  readonly rig: BeastAnimator
  readonly camera: Camera
  private painter: Painter = lite()
  private frame = 0
  private monitor = new FrameBudget()
  private disposed = false
  private generation = 0
  private level = -1
  prefs: FxPreferences = {}
  simple = false
  constructor(readonly root: HTMLElement) {
    this.host.className = 'fx-stage'
    this.host.ariaHidden = 'true'
    root.appendChild(this.host)
    this.host.prepend(this.painter.canvas)
    this.anchors = new Anchors(root, () => this.resize())
    this.rig = new BeastAnimator(root, this.time)
    this.camera = new Camera(root.querySelector<HTMLElement>('.world')!, this.host)
    this.host.dataset.running = 'false'
    bake()
  }
  private resize() {
    if (this.level < 0) return
    const { width, height, scale } = this.anchors
    this.painter.resize(
      width,
      height,
      Math.min(1, scale * Math.min(devicePixelRatio, levels[this.level].dpr)),
    )
  }
  private install(painter: Painter, mode: string) {
    this.painter.dispose()
    this.painter = painter
    this.host.prepend(painter.canvas)
    this.host.dataset.renderer = mode
    this.resize()
  }
  private async enableGL() {
    const id = ++this.generation
    try {
      const canvas = document.createElement('canvas')
      const context = canvas.getContext('webgl2', {
        alpha: true,
        premultipliedAlpha: true,
        antialias: false,
        stencil: true,
        failIfMajorPerformanceCaveat: true,
      })
      if (!context) return
      const { webgl } = await import('./pixi')
      if (this.disposed || id !== this.generation) return
      const painter = await webgl(canvas, context)
      if (this.disposed || id !== this.generation) {
        painter.dispose()
        return
      }
      canvas.addEventListener(
        'webglcontextlost',
        () => {
          if (this.painter === painter && !this.disposed) this.install(lite(), 'canvas')
        },
        { once: true },
      )
      this.install(painter, 'pixi')
    } catch {
      /* The live Canvas surface continues across lost WebGL or failed lazy loads. */
    }
  }
  configure(p: FxPreferences, simple: boolean) {
    const next = quality(p, simple)
    this.rig.configure(simple)
    this.prefs = p
    this.simple = this.ink.simple = simple
    if (this.level !== next) {
      degraded = ''
      this.change(next)
    }
  }
  private change(n: number) {
    const previous = this.level
    this.level = n
    this.pool.limit = levels[n].limit
    this.host.dataset.quality = levels[n].name
    this.monitor.reset()
    if (n === 0) {
      this.generation++
      this.install(lite(), 'canvas')
    } else {
      this.resize()
      if (previous <= 0) {
        this.host.dataset.renderer = 'canvas'
        void this.enableGL()
      }
    }
  }
  shake(at: Point, power: number, reverse = false) {
    if (this.simple) return
    this.camera.hit(
      this.time.now(),
      at,
      power,
      (levels[this.level].shake * (this.prefs.shake ?? 100)) / 100,
      reverse,
    )
    this.wake()
  }
  label(text: string, a: Point, b?: Point, color?: string, size?: number, life?: number) {
    this.numbers.fly(this.time.now(), text, a, this.simple ? undefined : b, color, size, life)
    this.wake()
  }
  wake() {
    if (!this.disposed && !this.frame) {
      this.monitor.reset()
      this.host.dataset.running = 'true'
      this.frame = requestAnimationFrame(this.tick)
    }
  }
  private tick = (wall: number) => {
    const t = this.time.now(wall)
    if (
      this.level > 0 &&
      (!this.prefs.quality || this.prefs.quality === 'auto') &&
      this.monitor.sample(wall)
    ) {
      this.change(this.level - 1)
      degraded = '已自动降为' + levels[this.level].name + '画质'
    }
    const had = this.pool.count
    this.pool.update(t)
    if (had) {
      try {
        this.painter.paint(this.pool)
      } catch {
        this.install(lite(), 'canvas')
        this.painter.paint(this.pool)
      }
    }
    const moving = this.camera.tick(t),
      digits = this.numbers.tick(t)
    if (moving || digits || this.pool.count) this.frame = requestAnimationFrame(this.tick)
    else {
      this.frame = 0
      this.host.dataset.running = 'false'
    }
  }
  destroy() {
    this.disposed = true
    this.rig.destroy()
    this.time.cancel()
    cancelAnimationFrame(this.frame)
    this.painter.dispose()
    this.host.remove()
    this.anchors.destroy()
  }
}
