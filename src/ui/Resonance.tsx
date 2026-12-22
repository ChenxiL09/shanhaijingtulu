import { useLayoutEffect, useRef } from 'react'
import type { SpinHighlightEvent } from '../engine/highlights'
import { Ink, pigment, out, clamp, tau, type Point } from './impactInk'
import type { InkElement } from './impactTiming'
import './resonance.css'

function orbit(b: Ink, element: InkElement, t: number, doubled: boolean) {
  const fade = Math.min(1, (1 - t) * 3)
  const count = doubled ? 24 : 12
  const gain = out(t * 3) * fade
  const cx = 512,
    cy = 192
  const p = b.colors
  for (let i = 0; i < count; i++) {
    const a = i * 2.4 + t * 4,
      x = cx + Math.cos(a) * (136 + b.n(i) * 84),
      y = cy + Math.sin(a) * 67
    const rise = out(t * 0.9 + 0.1) * (80 + b.n(i + 30) * 160)
    switch (element) {
      case 'fire':
        b.brush(
          (u) => [x + 19 * Math.sin(7 * u - a) * u, y + 51 - u * rise],
          (8 + b.n(i) * 10) * gain,
          fade,
          i * 8,
        )
        b.star(x, y + 38 - rise, 3, 10, a, gain)
        break
      case 'water':
        b.brush(
          (u) => [
            cx + (215 + 35 * u) * Math.cos(a + u * 1.7),
            300 + (42 + t * 22) * Math.sin(a + u * 1.7) - 36 * u * u,
          ],
          9 * gain,
          fade,
          i,
        )
        b.shard(x, y - 35 * gain, 3, 9, a, fade)
        break
      case 'wood': {
        const h = rise * 1.2
        b.brush((u) => [x + 34 * Math.cos(7 * u + a), y + 61 - u * h], 6 * gain, fade, i)
        b.shard(x + 34 * Math.cos(7 + a), y + 61 - h, 8, 21, a, gain)
        break
      }
      case 'metal':
        if (i % 2 === 0)
          b.brush(
            (u) => [
              cx + 240 * Math.cos(a + u * 2.7),
              cy + 83 * Math.sin(a + u * 2.7) + Math.cos(a + u * 2.7) * (i % 4 ? 104 : -104),
            ],
            6 * gain,
            fade,
            i,
          )
        b.star(x, y, 9, 3, a, fade)
        break
      case 'earth':
        b.shard(x, 337 - rise * 4 * t * (1 - t) * 0.52, 9, 20, a, fade)
        if (i < 8)
          b.brush(
            (u) => [cx + Math.cos(((i + u) * tau) / 8) * 242, 309 + Math.sin(((i + u) * tau) / 8) * 55],
            10 * gain,
            fade,
            i,
          )
        break
    }
    if (i % 4 === 0) b.glow(x, y, 55, 42, p[1], gain * 0.49)
  }
}
const poses: Record<InkElement, string> = {
  fire: 'translateY(-17px) rotate(-6deg) scale(1.07)',
  metal: 'scale(1.09,.86) skew(-7deg)',
  earth: 'translateY(13px) scale(1.13,.83)',
  wood: 'scale(1.04,1.13) translateY(-7px)',
  water: 'translateY(-26px) rotate(-3deg)',
}
function wave(b: Ink, t: number) {
  const { ctx: c } = b,
    x = 800,
    y = 184
  const k = out(t * 2.6),
    r = 55 + 145 * k + 32 * t
  c.save()
  c.translate(x, y)
  c.rotate(0.72 * k + t * 0.6)
  c.globalAlpha = clamp(2.6 * (1 - t))
  c.strokeStyle = '#120e0cd6'
  c.lineWidth = 49 * (1 - t)
  c.beginPath()
  c.arc(0, 0, r, 0, tau)
  c.stroke()
  for (let i = 0; i < 8; i++) {
    c.rotate(tau / 8)
    c.fillStyle = '#ffda82'
    for (let j = 0; j < 3; j++) {
      const w = (i >> j) & 1 ? 28 : 12
      c.fillRect(-28, r - j * 8, w, 4)
      c.fillRect(28 - w, r - j * 8, w, 4)
    }
  }
  c.restore()
  for (let i = 0; i < 86; i++) {
    const a = b.n(i) * tau
    const d = t < 0.2 ? (1 - 5 * t) ** 2 * 242 : out((t - 0.2) * 2) * (112 + b.n(i + 7) * 196)
    const px = x + Math.cos(a) * d,
      py = y + Math.sin(a) * d * 0.78
    b.shard(px, py, 2 + b.n(i) * 3, 6 + b.n(i + 2) * 17, a + Math.PI / 2, clamp((1 - t) * 2))
    if (i % 9 === 0) b.star(px, py, 4, 12, a, 1 - t)
  }
}
function center(el: HTMLElement, parent: HTMLElement) {
  let x = el.offsetWidth / 2,
    y = el.offsetHeight / 2
  for (let n: HTMLElement | null = el; n && n !== parent; n = n.offsetParent as HTMLElement | null) {
    x += n.offsetLeft
    y += n.offsetTop
  }
  return { x, y, w: el.offsetWidth, h: el.offsetHeight }
}
export function Resonance({
  items,
  speed,
  simple,
  reset,
}: {
  items?: SpinHighlightEvent[]
  speed: number
  simple?: boolean
  reset: boolean
}) {
  const ref = useRef<HTMLDivElement>(null)
  const compact = matchMedia('(pointer:coarse)').matches
  const active = useRef<() => void>()
  useLayoutEffect(() => () => active.current?.(), [])
  useLayoutEffect(() => {
    if (reset) active.current?.()
    const el = ref.current,
      root = el?.parentElement
    if (!el || !root || !items?.length) return
    active.current?.()
    const canvas = el.querySelector('canvas')!
    const c = canvas.getContext('2d')
    if (!c) return
    const width = root.clientWidth
    c.setTransform(canvas.width / width, 0, 0, canvas.height / 650, 0, 0)
    const reels = Array.from(root.querySelectorAll<HTMLElement>('.reel'))
    const points = reels.map((r) => center(r, root))
    const intent = center(root.querySelector<HTMLElement>('.intent')!, root)
    const mark = el.querySelector<HTMLElement>('.fracture')!
    mark.style.left = intent.x + 'px'
    mark.style.top = intent.y + 'px'
    const banner = el.querySelector<HTMLElement>('.proclamation')!
    const reveal = items.find((i) => i.kind === 'reveal')
    banner.textContent = reveal?.text ?? ''
    const broken = items.some((i) => i.kind === 'break')
    const reduced = simple || matchMedia('(prefers-reduced-motion: reduce)').matches
    const duration = 690 / speed
    const actors: Animation[] = []
    if (reveal)
      actors.push(
        banner.animate(
          [
            { opacity: 0, transform: 'scale(1.86) rotate(-5deg)' },
            { offset: 0.2, opacity: 1, transform: 'scale(.96) rotate(-2deg)' },
            { offset: 0.31, opacity: 1, transform: 'scale(.96) rotate(-2deg)' },
            { offset: 0.46, opacity: 1, transform: 'scale(1.06)' },
            { offset: 0.79, opacity: 1, transform: 'scale(1)' },
            { opacity: 0, transform: 'translateY(-23px) scale(.85)' },
          ],
          { duration },
        ),
      )
    if (broken)
      actors.push(
        mark.animate(
          [
            { opacity: 0 },
            { offset: 0.34, opacity: 0, transform: 'scale(2)' },
            { offset: 0.44, opacity: 1, transform: 'rotate(13deg)' },
            { offset: 0.85, opacity: 1 },
            { opacity: 0 },
          ],
          { duration },
        ),
      )
    const pair = items.find((e) => e.kind === 'element')
    if (pair && !reduced) {
      const pose = poses[pair.element]
      actors.push(
        root
          .querySelector('.animal')!
          .animate(
            [
              { transform: 'none' },
              { offset: 0.22, transform: pose },
              { offset: 0.32, transform: pose },
              { offset: 0.41, transform: pose + ' translate(3px,3px)' },
              { transform: 'none' },
            ],
            { duration, easing: 'cubic-bezier(.2,.6,.32,1)' },
          ),
      )
    }
    const inks = items.map(
      ({ element }) =>
        new Ink(c, {
          style: element,
          colors: pigment[element],
          beast: '',
          seed: 416,
          incoming: false,
          heavy: true,
          amount: 0,
          blocked: 0,
          shattered: false,
          interrupted: false,
          intensity: 1,
        }),
    )
    const start = performance.now()
    let request = 0
    const paint = (now: number) => {
      const t = clamp((now - start) / duration)
      c.clearRect(0, 0, width, 650)
      if (t >= 1) return
      items.forEach(({ axes, element, kind }, idx) => {
        const b = inks[idx]
        const fade = clamp((1 - t) * 3)
        if (reduced) return
        if (kind === 'reveal' || kind === 'element') {
          c.save()
          c.scale(width / 1600, 1)
          if (kind === 'reveal') wave(b, t)
          else orbit(b, element, t, axes.length >= 3)
          c.restore()
          if (kind === 'reveal') return
        }
        axes.forEach((axis, i) => {
          const q = clamp(t - i * 0.072),
            k = out(q * 2.6)
          const { x, y, w, h } = points[axis]
          if (q <= 0) return
          const rare = kind === 'rare'
          c.save()
          c.globalCompositeOperation = 'lighter'
          c.strokeStyle = b.colors[2]
          c.globalAlpha = fade * k
          c.lineWidth = rare ? 6 : 3
          c.strokeRect(x - w / 2, y - h / 2, w, h)
          c.lineWidth = 1.6
          c.strokeStyle = '#fff'
          c.strokeRect(x - w / 2 + 2, y - h / 2 + 2, w - 4, h - 4)
          c.restore()
          b.glow(x, y, w * 0.68, h * 0.72, b.colors[2], fade * (rare ? 0.89 : 0.31))
          for (let j = 0; j < (rare ? 36 : 9); j++) {
            const a = b.n(j) * tau
            b.shard(x + Math.cos(a) * k * w * 0.66, y + Math.sin(a) * h * k * 0.68 - 62 * k, 3, 16, a, fade)
          }
          const counter = kind === 'counter' || kind === 'break'
          const target = counter ? intent : points[axes[i + 1]]
          if (!target) return
          const path = (u: number): Point => [
            x + (target.x - x) * u,
            y +
              (target.y - y) * u -
              (counter ? 176 : 63) * Math.sin(u * Math.PI) +
              4 * Math.sin(u * 29 + q * 11),
          ]
          b.brush((u) => path(u * k), counter ? 7 : 5, fade, i * 13)
          const [px, py] = path(k)
          b.star(px, py, 19, 30, q * 3, fade)
          b.glow(px, py, 49, 52, b.colors[2], fade)
          if (kind === 'break' && q > 0.34)
            for (let n = -6; n <= 6; n++) {
              const r = out((q - 0.34) * 2.1)
              c.save()
              c.translate(intent.x + n * 22 * r, intent.y + Math.sin(n * 8) * 100 * r)
              c.rotate(n * r)
              c.strokeStyle = '#ffe5ae'
              c.lineWidth = 3
              c.globalAlpha = fade
              c.strokeRect(-9, -4, 18, 8)
              c.restore()
            }
        })
      })
      request = requestAnimationFrame(paint)
    }
    if (!reduced) request = requestAnimationFrame(paint)
    active.current = () => {
      cancelAnimationFrame(request)
      actors.forEach((a) => a.cancel())
      c.clearRect(0, 0, width, 650)
    }
  }, [items, reset, speed, simple, compact])
  return (
    <div className="resonance" ref={ref} aria-hidden>
      <canvas width={compact ? 960 : 1440} height={compact ? 390 : 585} />
      <div className="proclamation" />
      <div className="fracture">破</div>
    </div>
  )
}
