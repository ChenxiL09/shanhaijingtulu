import { useEffect, useRef } from 'react'
import { random } from '../engine/rng'

export const weatherCount = [10, 32, 42, 12] as const
export function Atmosphere({ act, quiet, attack }: { act: number; quiet: boolean; attack: number }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const width = matchMedia('(pointer: coarse)').matches ? 800 : 1280
  useEffect(() => {
    const node = ref.current!,
      c = node.getContext('2d')
    if (!c) return
    c.setTransform(node.width / 1600, 0, 0, node.height / 442, 0, 0)
    const motion = matchMedia('(prefers-reduced-motion: reduce)')
    const rng = { seed: 1345 + act },
      particles = Array.from({ length: weatherCount[act - 1] }, () => ({
        x: random(rng) * 1600,
        y: random(rng) * 442,
        r: random(rng) + 0.42,
      }))
    let frame = 0,
      last = -Infinity
    const paint = (ms: number) => {
      frame = requestAnimationFrame(paint)
      // Slow drifting paper and snow need fewer updates than a wheel or hit.
      if (ms - last < 32) return
      last = ms
      const t = ms / 1000
      c.clearRect(0, 0, 1600, 442)
      c.save()
      if (act === 4) {
        c.translate(815, 184)
        c.rotate(t * 0.018)
        c.strokeStyle = '#c99e526e'
        for (const radius of [120, 157, 162, 179]) {
          c.beginPath()
          c.setLineDash(radius === 157 ? [2, 6] : [135, 4, 28, 3])
          c.arc(0, 0, radius, 0, Math.PI * 2)
          c.stroke()
        }
        c.setLineDash([])
        c.lineWidth = 2
        c.strokeStyle = '#c94932'
        c.globalAlpha = 0.26 + 0.15 * Math.cos(t * (1.5 + Math.min(attack / 90, 2)))
        for (const p of particles) {
          c.rotate(Math.PI / 6)
          c.beginPath()
          c.moveTo(0, -116)
          c.lineTo(11, -138)
          c.lineTo(5, -159)
          c.lineTo(p.r * 29, -193)
          c.stroke()
        }
      } else {
        const haze = c.createRadialGradient(
          812 + Math.sin(t * 0.22) * 123,
          act === 2 ? 100 : 392,
          5,
          800,
          act === 2 ? 75 : 425,
          430,
        )
        haze.addColorStop(0, ['#8bbda54a', '#dfa75459', '#a3becb4d'][act - 1])
        haze.addColorStop(1, 'transparent')
        c.globalAlpha = 0.76 + 0.17 * Math.sin(t * 1.6)
        c.fillStyle = haze
        c.fillRect(0, 0, 1600, 442)
        for (const p of particles) {
          const dy = t * p.r * (act === 2 ? 4 : act === 1 ? 18 : 55)
          c.save()
          c.translate(
            (p.x + (act === 2 ? t * 150 * p.r : dy * 0.7) + 18 * Math.sin(t * 0.75 + p.y) + 1600) % 1600,
            (p.y + dy) % 442,
          )
          c.scale(p.r, p.r)
          c.fillStyle = act === 1 ? '#345943bb' : act === 2 ? '#dcaa75bb' : '#e8e7dcd0'
          if (act === 1) {
            c.rotate(p.x + Math.sin(t + p.y))
            c.beginPath()
            c.moveTo(-14, 1)
            c.quadraticCurveTo(0, -7, 13, 3)
            c.quadraticCurveTo(0, -1, -14, 1)
            c.fill()
          } else if (act === 3) {
            c.beginPath()
            c.arc(0, 0, 1.92, 0, Math.PI * 2)
            c.fill()
          } else c.fillRect(-3, 0, 5, 1.8)
          c.restore()
        }
      }
      c.restore()
    }
    const sync = () => {
      cancelAnimationFrame(frame)
      c.clearRect(0, 0, 1600, 442)
      if (!quiet && !motion.matches && !document.hidden) frame = requestAnimationFrame(paint)
    }
    sync()
    motion.addEventListener('change', sync)
    document.addEventListener('visibilitychange', sync)
    return () => {
      cancelAnimationFrame(frame)
      motion.removeEventListener('change', sync)
      document.removeEventListener('visibilitychange', sync)
    }
  }, [act, quiet, attack, width])
  return (
    <canvas
      className="weather"
      width={width}
      height={Math.round((width * 442) / 1600)}
      ref={ref}
      aria-hidden
      data-act={act}
    />
  )
}
