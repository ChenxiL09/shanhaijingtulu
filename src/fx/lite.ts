import type { Pool } from './pool'
export interface Painter {
  canvas: HTMLCanvasElement
  resize: (w: number, h: number, dpr: number) => void
  paint: (pool: Pool) => void
  dispose: () => void
}
export function lite(): Painter {
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')!
  let k = 1
  return {
    canvas,
    resize(w, h, dpr) {
      k = dpr
      canvas.width = Math.ceil(w * k)
      canvas.height = Math.ceil(h * k)
    },
    paint(pool) {
      ctx.resetTransform()
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      for (let layer = 0; layer < 4; layer++)
        for (let i = 0; i < pool.count; i++) {
          const p = pool.list[i]
          if (!p.opacity || p.layer !== layer) continue
          const a = k * Math.cos(p.rotation),
            b = k * Math.sin(p.rotation)
          const projection = layer === 0 ? 0.29 : 1
          ctx.setTransform(a, b * projection, -b, a * projection, k * p.px, k * p.py)
          ctx.globalAlpha = p.opacity
          ctx.drawImage(p.image, -p.sx / 2, -p.sy / 2, p.sx, p.sy)
        }
    },
    dispose: () => canvas.remove(),
  }
}
