import { memo, useLayoutEffect, useRef } from 'react'
import { drawScene } from './landscape'
export const Landscape = memo(function Landscape({ act, className }: { act: number; className: string }) {
  const host = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const root = host.current!
    let last = ''
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect
      if (!width || !height) return
      const dpr = Math.min(devicePixelRatio, Math.max(1, Math.sqrt(2000000 / (width * height))))
      const key = [width, height, dpr].join('/')
      if (key === last) return
      last = key
      root.replaceChildren(...drawScene(act, width, height, dpr))
    })
    observer.observe(root)
    return () => observer.disconnect()
  }, [act])
  return (
    <div className={'mountains ' + className} aria-hidden>
      <div ref={host} />
      {act === 4 &&
        [0, 1, 2, 3, 4].map((i) => (
          <i
            key={i}
            style={{ left: 11 + i * 18 + '%', top: 25 + (i % 3) * 13 + '%', animationDelay: -i * 1.3 + 's' }}
          />
        ))}
    </div>
  )
})
