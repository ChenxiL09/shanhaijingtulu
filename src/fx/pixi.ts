import { WebGLRenderer, Container, Sprite, Texture, CanvasSource } from 'pixi.js'
import { atlas } from './textures'
import type { Painter } from './lite'

// Own the renderer directly. No Application plugin or shared ticker can
// schedule a frame in the absence of ink.
export async function webgl(canvas: HTMLCanvasElement, context: WebGL2RenderingContext): Promise<Painter> {
  const renderer = new WebGLRenderer()
  await renderer.init({
    canvas,
    context,
    width: 1,
    height: 1,
    backgroundAlpha: 0,
    antialias: false,
    manageImports: false,
    autoDensity: false,
  })
  const stage = new Container()
  const layers = ['back', 'mid', 'front', 'ui-front'].map((label) => stage.addChild(new Container({ label })))
  // Project seals onto the ground plane after their local rotation.
  layers[0].scale.y = 0.29
  const sprites = Array.from({ length: 1200 }, () => {
    const s = new Sprite()
    s.anchor.set(0.5)
    return s
  })
  const cache = new Map<HTMLCanvasElement, Texture>()
  function texture(c: HTMLCanvasElement) {
    let t = cache.get(c)
    if (!t) {
      t = new Texture({ source: new CanvasSource({ resource: c }) })
      cache.set(c, t)
    }
    return t
  }
  for (const c of atlas.values()) texture(c)
  // Upload a first quad at mount, before a timed attack can start.
  const first = sprites[0]
  first.texture = texture(atlas.get('starmetal')!)
  layers[1].addChild(first)
  renderer.render(stage)
  first.visible = false
  renderer.render(stage)
  let last = 0
  return {
    canvas,
    resize(w, h, k) {
      renderer.resize(w, h, k)
    },
    paint(pool) {
      for (let i = 0; i < pool.count; i++) {
        const p = pool.list[i],
          s = sprites[i],
          layer = layers[p.layer]
        if (s.parent !== layer) layer.addChild(s)
        s.visible = p.opacity > 0
        if (!s.visible) continue
        s.texture = texture(p.image)
        s.position.set(p.px, p.layer === 0 ? p.py / 0.29 : p.py)
        s.scale.set(p.sx / p.image.width, p.sy / p.image.height)
        s.rotation = p.rotation
        s.alpha = p.opacity
      }
      for (let i = pool.count; i < last; i++) sprites[i].visible = false
      last = pool.count
      renderer.render(stage)
    },
    dispose() {
      canvas.remove()
      for (const t of cache.values()) t.destroy(true)
      stage.destroy({ children: true })
      renderer.destroy()
    },
  }
}
