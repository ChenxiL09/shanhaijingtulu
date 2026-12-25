import { memo } from 'react'
export const JadeLights = memo(function JadeLights() {
  return (
    <svg className="jade-lights" aria-hidden viewBox="0 0 300 150" preserveAspectRatio="none">
      <path
        d="M12 4H288Q296 4 296 13V137Q296 146 288 146H12Q4 146 4 137V13Q4 4 12 4Z"
        fill="none"
        stroke="#141418"
        strokeWidth="8"
      />
      {Array.from({ length: 16 }, (_, i) => {
        const x = i < 6 ? 30 + 48 * i : i < 8 ? 296 : i < 14 ? 270 - (i - 8) * 48 : 4
        const y = i < 6 ? 5 : i < 8 ? 49 + 52 * (i - 6) : i < 14 ? 145 : 101 - 52 * (i - 14)
        return <circle key={i} cx={x} cy={y} r="4" fill="currentColor" stroke="#f7e9bb" strokeWidth="1" />
      })}
      <circle cx="0" cy="0" r="5" className="runner" fill="#fff6a2" />
    </svg>
  )
})
export const Ridge = memo(function Ridge() {
  return (
    <svg className="peak-sign" viewBox="0 0 900 64" preserveAspectRatio="none" aria-hidden>
      <path
        d="M0 56L82 39 105 19 147 29 210 6 246 22 286 16 318 32 405 0 445 14 543 4 690 39 748 9 777 29 824 21 861 43 900 56Z"
        fill="#141418"
      />
      <path
        d="M0 56L98 37 106 24 131 34 107 31 88 46 191 15 178 25 212 11 186 36 253 23 220 38 286 27 258 45 634 50 701 33 688 43 747 14 734 38 789 34 754 47 820 28 864 48 815 37 828 50Z"
        fill="#557871"
      />
      <circle cx="319" cy="33" r="26" fill="#e24632" />
      <path fill="#141418" d="M282 33L334 29 301 38 358 36 308 53 271 48Z" />
    </svg>
  )
})
export const Dial = memo(function Dial() {
  return (
    <svg className="trigrams" aria-hidden viewBox="-86 -86 172 172">
      <circle r="83" fill="#527466" stroke="#141418" strokeWidth="6" />
      <circle r="72" fill="#212832" stroke="#9eb695" strokeWidth="2" />
      {Array.from({ length: 8 }, (_, i) => (
        <g key={i} transform={'rotate(' + 45 * i + ')'}>
          <circle cy="-77" r="3.6" fill="#eecc80" stroke="#141418" strokeWidth="1.7" />
          {[0, 1, 2].map((j) => (
            <path
              key={j}
              transform={'translate(0 ' + (j * 6 - 66) + ')'}
              d={(i >> j) & 1 ? 'M-14 0H-3M3 0H14' : 'M-14 0H14'}
              stroke={i % 2 ? '#b2e1c9' : '#f2cd7b'}
              strokeWidth="3.5"
            />
          ))}
        </g>
      ))}
      <circle r="48" fill="#b43c23" stroke="#141418" strokeWidth="4" />
      <path fill="#e9943d" opacity=".57" d="M-44 -7Q-23 -62 26 -32L9 -30 29 -25 -3 -22 3 -26Z" />
    </svg>
  )
})
