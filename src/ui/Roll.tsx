import { useLayoutEffect, useRef } from 'react'
import { director } from '../fx/director'
// All counters share a single frame callback. Only the label text changes.
const changing = new Map<HTMLElement, { from: number; to: number; at: number; ms: number }>()
let handle = 0
function tick(time: number) {
  for (const [el, r] of changing) {
    const t = Math.min(1, Math.max(0, (time - r.at) / r.ms))
    el.textContent = String(Math.round(r.from + (r.to - r.from) * (1 - (1 - t) ** 3)))
    if (t >= 1) changing.delete(el)
  }
  handle = changing.size ? requestAnimationFrame(tick) : 0
}
export function Roll({ value, speed = 1 }: { value: number; speed?: number }) {
  const ref = useRef<HTMLSpanElement>(null),
    previous = useRef(value)
  useLayoutEffect(() => {
    const el = ref.current!,
      f = director.stage
    const from = previous.current
    previous.current = value
    if (value === from || f?.simple || matchMedia('(prefers-reduced-motion:reduce)').matches) return
    changing.set(el, {
      from,
      to: value,
      at: performance.now(),
      ms: 215 / (speed * (f?.time.speedRef.current ?? 1)),
    })
    if (!handle) handle = requestAnimationFrame(tick)
    return () => {
      changing.delete(el)
    }
  }, [value, speed])
  return (
    <span ref={ref} className="numeral">
      {value}
    </span>
  )
}
