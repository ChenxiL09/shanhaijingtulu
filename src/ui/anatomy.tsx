// Sockets refer to the painted contour on a 600 × 360 board, not the image bounds.
import { useId, type ReactNode } from 'react'
const anchor = (x: number, y: number, scale: number, rotate: number) => ({ x, y, scale, rotate })
type Anchor = ReturnType<typeof anchor>
const rig = (headAnchor: Anchor, tailAnchor: Anchor, wingAnchor: Anchor, ink: string) => ({
  headAnchor,
  tailAnchor,
  wingAnchor,
  ink,
})
export const skeletons: Record<string, ReturnType<typeof rig>> = {
  sheep: rig(anchor(433, 158, 0.96, -3), anchor(171, 198, 1, 6), anchor(321, 167, 0.96, 2), '#bca382'),
  horse: rig(anchor(443, 149, 0.9, -6), anchor(174, 181, 1, -4), anchor(311, 174, 0.94, -6), '#d4c4a6'),
  serpent: rig(anchor(441, 149, 1.04, -5), anchor(167, 191, 1, 2), anchor(317, 163, 1, 3), '#994e35'),
  turtle: rig(anchor(439, 195, 0.86, 6), anchor(164, 216, 0.85, -16), anchor(304, 180, 0.87, 9), '#60756b'),
  beast: rig(anchor(436, 158, 0.98, 4), anchor(170, 182, 0.98, 3), anchor(302, 163, 1, 3), '#c58c4d'),
  obsidian: rig(anchor(441, 160, 1.05, 5), anchor(164, 183, 0.96, 1), anchor(308, 169, 1.02, 6), '#695244'),
  dragon: rig(anchor(448, 147, 1.04, -7), anchor(167, 179, 0.98, -1), anchor(324, 151, 1.07, -2), '#418191'),
  basilisk: rig(anchor(439, 147, 0.99, -4), anchor(175, 179, 1.04, 4), anchor(310, 152, 1.05, 2), '#76666a'),
  iron: rig(anchor(445, 187, 0.93, 4), anchor(169, 211, 0.9, -9), anchor(305, 167, 0.97, 7), '#a5844e'),
  jadeShell: rig(
    anchor(440, 164, 0.92, -2),
    anchor(170, 204, 0.88, -7),
    anchor(302, 159, 0.97, 1),
    '#45887a',
  ),
  blaze: rig(anchor(444, 152, 1.08, 3), anchor(174, 183, 1.06, 5), anchor(311, 166, 1.08, 3), '#ab482b'),
  rot: rig(anchor(444, 158, 0.85, 8), anchor(169, 180, 0.89, -5), anchor(317, 180, 0.88, 3), '#897563'),
}
export function Socket({ at, kind, children }: { at: Anchor; kind: string; children: ReactNode }) {
  const { x, y, rotate, scale } = at
  return (
    <g transform={`translate(${x} ${y}) rotate(${rotate}) scale(${scale})`}>
      <g className={'joint-' + kind}>{children}</g>
    </g>
  )
}
export function Ruff({
  ink,
  armored = false,
  tail = false,
}: {
  ink: string
  armored?: boolean
  tail?: boolean
}) {
  return (
    <g
      transform={tail ? 'rotate(63) scale(.55)' : 'rotate(-18)'}
      fill={ink}
      stroke="#141210"
      strokeWidth="1.7"
    >
      {Array.from({ length: 9 }, (_, i) => {
        const length = (armored ? 62 : 47) + ((i * 29) % 19)
        return (
          <g key={i} transform={`rotate(${i * 11 - 43}) translate(-10 4)`}>
            <path d={`M-6 -19 Q-25 -14 -${length} 12 Q-40 11 -34 7 L-44 15 Q-18 13 5 0 Z`} />
            <path
              fill={armored ? '#dca746' : '#e6d7bc'}
              stroke="none"
              d={`M-7 -15 Q-24 -14 -${length - 6} 9 Q-27 -6 -14 -6 L-27 0Z`}
            />
            {armored && <path d="M-25 -6l-9 6 9 -2 6 -5Z" fill="#c83622" />}
          </g>
        )
      })}
    </g>
  )
}
export function Ground({ size }: { size: number }) {
  const mist = useId()
  return (
    <g transform={`translate(287 339) scale(${size})`}>
      <defs>
        <radialGradient id={mist}>
          <stop stopColor="#1a1714" stopOpacity=".52" />
          <stop offset=".65" stopColor="#1a1714" stopOpacity=".23" />
          <stop offset="1" stopColor="#2e5955" stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse cy="-4" rx="257" ry="23" fill={'url(#' + mist + ')'} />
      {Array.from({ length: 13 }, (_, i) => (
        <path
          key={i}
          transform={'translate(' + (-206 + i * 31) + ' ' + (((i * 17) % 21) - 10) + ')'}
          stroke={i % 4 ? '#e8dec6' : '#c99e52'}
          opacity=".33"
          fill="none"
          d="M-28 1 q20 -3 46 0 t24 0"
        />
      ))}
      <g className="ground-wisp" fill="#e6d7bc" opacity=".16">
        <path d="M-239 -4Q-143 -7 -192 -27T-145 -68Q-187 -54 -153 -33T-239 -4M104 2Q202 -3 168 -32T223 -61Q167 -53 190 -34T104 2" />
      </g>
    </g>
  )
}

// Coverts attach at the front of the scapula. The long feathers behind the
// body remain the ones rolled by the player. These short vanes cross the seam.
export function Coverts({ id, spirit, ink }: { id: string; spirit?: string; ink: string }) {
  const gold = 'url(#' + id + 'gold)'
  const ember = spirit === 'fenghuang',
    ash = spirit === 'bifang'
  const shade = ember ? '#e57c39' : ash ? '#78bdaf' : spirit === 'xuanwu' ? '#8fc2e3' : ink
  const strength = ember || ash ? 0.83 : spirit ? 0.64 : 0.52
  return (
    <g
      transform={`translate(22 16) scale(${strength})`}
      opacity=".94"
      stroke="#39160f"
      strokeLinejoin="round"
    >
      {Array.from({ length: 7 }, (_, i) => {
        const width = 1 - i * 0.057
        const color = i % 2 ? gold : shade
        return (
          <g key={i} transform={`rotate(${39 - i * 10}) translate(${-3 * i} -2) scale(${width} .93)`}>
            <path
              strokeWidth="1.7"
              fill={i % 2 ? '#833c1e' : '#562210'}
              d="M5 0Q-12 -26 -59 -23L-55 -19Q-88 -17 -115 -35L-106 -23L-127 -34Q-92 -2 -64 -2L-71 1Q-13 19 5 0Z"
            />
            <path
              fill={color}
              strokeWidth="1.3"
              d="M-2 0 Q-26 -24 -64 -17L-53 -13Q-99 -19 -106 -24Q-81 -5 -51 -5L-54 -2Q-16 11 -2 0Z"
            />
            <path fill="#e6d7bc" stroke="none" d="M-1 1Q-43 -12 -99 -20Q-50 -14 -1 1Z" />
            {[0, 1, 2, 3, 4].map((n) => (
              <path
                key={n}
                d="M-37 -7l-13 -9 10 9 -10 5Z"
                transform={`translate(${n * 6} ${n})`}
                stroke="none"
                fill={n % 2 ? '#141210' : '#eed3a1'}
                opacity=".7"
              />
            ))}
            {(ash || ember) && (
              <path
                d="M-51 -10 Q-60 -19 -79 -15 Q-63 -5 -51 -10Z"
                fill={ash ? '#eb5728' : '#498679'}
                stroke={gold}
                strokeWidth="2"
              />
            )}
          </g>
        )
      })}
      <path fill={gold} d="M9 7Q-11 -21 -42 -28L-37 -18L-57 -19L-42 -6L-52 -1Q-28 18 9 7Z" />
      <path fill={shade} d="M3 4Q-14 -14 -43 -14Q-24 6 3 4Z" />
      <path fill="#e6d7bc" d="M-6 0l-16 -10 -7 1 12 8Z" />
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
