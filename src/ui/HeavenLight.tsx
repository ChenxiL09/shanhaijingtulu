import { useLayoutEffect, useRef } from 'react'
import type { BattleState } from '../engine/battleTypes'
import { currentPart } from '../engine/evaluator'
import { Ink, clamp, out, pigment, tau, type Point } from './impactInk'
import './heaven.css'

// A suspended brass astrolabe in perspective. Five carved points align with
// the pillars of light instead of spinning independently of the aura.
function render(b: Ink, t: number) {
  const { ctx: c, colors: p } = b
  const fall = out(t * 3.4)
  const flare = Math.sin(Math.PI * clamp((t - 0.1) * 1.8))
  const fade = (1 - out((t - 0.54) * 2.18)) * out(t * 9)
  const radius = 220 * out(t * 4.1)
  const angle = (fall - 1) * 0.74 + t * 0.17
  const center = 284
  const onRing = (a: number, r = radius): Point => [
    center + Math.cos(a + angle) * r,
    330 + Math.sin(a + angle) * r * 0.205,
  ]
  c.globalCompositeOperation = 'lighter'
  const gradient = c.createLinearGradient(0, 0, 0, 340)
  gradient.addColorStop(0, p[2] + 'b8')
  gradient.addColorStop(0.5, p[1] + '48')
  gradient.addColorStop(1, p[2] + '00')
  b.glow(center, 19, 231, 305, p[2], 0.3 * fade)
  for (let ray = 0; ray < 19; ray++) {
    const offset = 145 * Math.sin(ray * 2.4 + t * 0.21)
    const x = center + offset
    const end = center + offset * 1.65
    const width = 2 + b.n(ray + 510) * 24
    b.shape(
      [
        [x - width, 0],
        [x + width, 0],
        [end + width * 0.5, 340],
        [end - width * 0.5, 340],
      ],
      gradient,
      (0.06 + b.n(ray + 530) * 0.19) * fade,
    )
  }
  for (let j = 0; j < 5; j++) {
    const a = (j * tau) / 5 - 0.314
    const [x, y] = onRing(a)
    const height = y * out((t - j * 0.017) * 3.7)
    if (!height) continue
    const z = (x - center) * 0.75 + center
    const dx = z + ((x - z) * height) / y
    const width = 8 * fade
    b.shape(
      [
        [z - width, 0],
        [z + width, 0],
        [dx + width * 0.36, height],
        [dx - width * 0.36, height],
      ],
      p[1],
      0.52 * fade,
    )
    b.stroke(
      [
        [z, 0],
        [dx, height],
      ],
      p[2],
      3.8,
      0.78 * fade,
    )
    b.stroke(
      [
        [z, 0],
        [dx, height],
      ],
      '#ffffff',
      1.6,
      fade,
    )
    b.glow(dx, height, 47, 43, p[1], fade)
    b.star(dx, height, 24, 39, a, fade, '#fff')
    b.stroke([onRing(a), onRing(a + (tau * 2) / 5)], p[2], 1.25, flare * 0.63)
    // The five Cloud Thunder motifs turn towards the next pillar.
    b.stroke(
      [
        onRing(a + 0.015, radius * 1.06),
        onRing(a + 0.19, radius * 1.06),
        onRing(a + 0.19, radius * 1.18),
        onRing(a + 0.08, radius * 1.18),
        onRing(a + 0.08, radius * 1.12),
      ],
      p[3],
      2,
      fade,
    )
  }
  for (const size of [0.88, 1, 1.04]) {
    b.stroke(
      Array.from({ length: 81 }, (_, k) => onRing((k * tau) / 80, radius * size)),
      size === 1 ? '#fff' : p[2],
      size === 1 ? 2.2 : 1.3,
      fall * fade * 0.88,
    )
  }
  b.glow(center, 326, 262, 60, p[1], flare * 0.77)
  b.star(center, 324, 248 * flare, 53, 0, flare, '#fff')
  for (let j = 0; j < 54; j++) {
    const u = out((t - 0.13 - b.n(j) * 0.32) * 1.85)
    if (u <= 0 || u >= 1) continue
    const [x, y] = onRing(b.n(j + 58) * tau, radius * (0.4 + b.n(j + 116) * 0.72))
    const size = (1 - u * u) * (1.5 + 4 * b.n(j + 175))
    const h = y - u * (73 + 218 * b.n(j + 232))
    b.shard(x, h, size * 0.52, size * 1.54, j + u * 2.4, fade)
    if (!(j % 3)) b.glow(x, h, size * 3, size * 4, p[2], 0.5 * fade)
  }
}

export function HeavenLight({
  state,
  speed,
  simple,
}: {
  state: BattleState
  speed: number
  simple: boolean
}) {
  const surface = useRef<HTMLCanvasElement>(null)
  const aura = state.reels.find((r) => r.axis === 'aura')
  const element = aura && currentPart(aura).element
  const style = !element || element === 'wild' ? 'metal' : element
  const seed = state.seed ^ state.turn
  useLayoutEffect(() => {
    const c = surface.current?.getContext('2d')
    if (!c || simple || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const ink = new Ink(c, {
      style,
      colors: pigment[style],
      beast: '',
      seed,
      incoming: false,
      heavy: false,
      amount: 0,
      blocked: 0,
      shattered: false,
      interrupted: false,
      intensity: 1,
    })
    const start = performance.now()
    let request = 0
    const paint = (now: number) => {
      const t = clamp(((now - start) * speed) / 544)
      c.clearRect(0, 0, 568, 400)
      if (t >= 1) return
      render(ink, t)
      request = requestAnimationFrame(paint)
    }
    request = requestAnimationFrame(paint)
    return () => cancelAnimationFrame(request)
  }, [seed, style, speed, simple])
  return (
    <div className="heaven-light" aria-hidden>
      <canvas width={568} height={400} ref={surface} />
      <b>天人感应　×1.15</b>
    </div>
  )
}
