import type { ReactNode } from 'react'
import type { Anchor } from './rig/poseSpec'
export function Socket({ at, kind, children }: { at: Anchor; kind: string; children: ReactNode }) {
  const { x, y, rotate, scale } = at
  return (
    <g transform={`translate(${x} ${y}) rotate(${rotate}) scale(${scale})`}>
      <g data-socket={kind} className={'joint-' + kind}>
        {children}
      </g>
    </g>
  )
}

export function Ruff({
  ink,
  tip,
  armored,
  tail,
}: {
  ink: string
  tip: string
  armored?: boolean
  tail?: boolean
}) {
  return (
    <g transform={tail ? 'rotate(56) scale(.52)' : 'rotate(-14)'} strokeLinejoin="round">
      {Array.from({ length: 7 }, (_, i) => {
        const l = (armored ? 70 : 58) + ((i * 19) % 24)
        return (
          <g key={i} transform={'rotate(' + (i * 14 - 49) + ') translate(-6 2)'}>
            <path
              d={`M6 -17Q-21 -25 -${l} 14L-41 9 -58 20Q-24 16 5 3Z`}
              fill={i % 3 === 1 ? tip : ink}
              stroke="#141418"
              strokeWidth="4"
            />
            <path d={`M2 -14Q-26 -15 -${l - 11} 10L-28 0 -43 6 -17 -3Z`} fill="#fff6d9" />
            <path d="M0 -4L-29 6 -10 3 -24 11Z" fill="#141418" />
          </g>
        )
      })}
    </g>
  )
}
export function Ground({ size }: { size: number }) {
  return (
    <g transform={`translate(291 341) scale(${size})`}>
      <g className="ground-ink" fill="#141418">
        <path opacity=".52" d="M-245 3Q-112 -24 183 -10L143 -6 241 -4Q179 11 -48 12L-7 8 -213 9 -125 5Z" />
        <path opacity=".8" d="M-198 0Q-121 -10 162 -2L58 4 -120 5Z" />
        {Array.from({ length: 17 }, (_, i) => (
          <ellipse
            key={i}
            cx={i * 29 - 224}
            cy={((i * 7) % 29) - 14}
            rx={4 + (i % 5) * 4}
            ry={(i % 3) + 0.55}
            opacity=".4"
          />
        ))}
      </g>
    </g>
  )
}
export function Coverts({ ink, spirit }: { id: string; ink: string; spirit?: string }) {
  return (
    <g transform="translate(19 17) scale(.66)" strokeLinejoin="round">
      {Array.from({ length: 6 }, (_, i) => (
        <g key={i} transform={'rotate(' + (36 - 13 * i) + ') scale(' + (1 - i * 0.073) + ')'}>
          <path
            d="M8 1Q-11 -24 -54 -21L-46 -16Q-91 -17 -132 -42L-98 -13 -113 -17Q-65 4 -31 6L-48 10Q-16 18 8 1Z"
            fill={spirit && i % 2 ? '#c8542d' : ink}
            stroke="#141418"
            strokeWidth="4"
          />
          <path d="M3 2Q-47 -12 -82 -12L-44 -6 -95 -12 -53 -4 -65 -3Z" fill="#fff4d3" />
        </g>
      ))}
    </g>
  )
}
export function WatchEye({ long }: { long: boolean }) {
  return (
    <g className="watch-eye" transform={'translate(34 ' + (long ? -13 : -21) + ') rotate(15)'}>
      <path d="M-25 -1L-3 -5 31 0 2 5Z" fill="#c99e52" />
      <circle r="4" fill="#b83423" />
    </g>
  )
}
