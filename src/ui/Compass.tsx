import { useEscape } from './escape'
import { useId, useState } from 'react'
import { elementNames } from '../data'
import { jewel } from './beastRegalia'
export function Compass() {
  const id = useId()
  const order = ['wood', 'fire', 'earth', 'metal', 'water'] as const
  const nodes = order.map((element, i) => ({
    element,
    x: 150 + 112 * Math.sin(i * Math.PI * 0.4),
    y: 150 - 112 * Math.cos(i * Math.PI * 0.4),
  }))
  return (
    <svg
      viewBox="0 0 300 300"
      className="cycles"
      role="img"
      aria-label="外圈木火土金水顺次相生，内星木克土、土克水、水克火、火克金、金克木"
    >
      {[1, 2].map((n) => {
        const color = n === 1 ? '#80d7be' : '#fc8a5e'
        return (
          <g key={n}>
            <defs>
              <marker
                id={id + n}
                orient="auto"
                viewBox="0 0 10 10"
                refX="9"
                refY="5"
                markerWidth="6"
                markerHeight="6"
              >
                <path d="M0 0L10 5 0 10 2 5Z" fill={color} />
              </marker>
            </defs>
            {nodes.map(({ x, y }, i) => {
              const b = nodes[(i + n) % 5]
              const a = Math.atan2(b.y - y, b.x - x) + (n === 1 ? 0.45 : 0)
              return (
                <path
                  key={i}
                  stroke={color}
                  fill="none"
                  strokeWidth="2.5"
                  d={`M${x} ${y}${n === 1 ? 'A112 112 0 0 1' : 'L'}${b.x - 29 * Math.cos(a)} ${b.y - 29 * Math.sin(a)}`}
                  markerEnd={`url(#${id + n})`}
                />
              )
            })}
          </g>
        )
      })}
      {nodes.map(({ x, y, element: e }) => (
        <g key={e}>
          <circle cx={x} cy={y} r="25" fill="#101919" stroke={jewel[e]} strokeWidth="3" />
          <text x={x} y={y + 11} fill="#fff1cc" fontSize="32" fontFamily="var(--brush)" textAnchor="middle">
            {elementNames[e]}
          </text>
        </g>
      ))}
    </svg>
  )
}
export function FiveButton() {
  const [fixed, toggle] = useState(false)
  const [hover, show] = useState(false)
  const active = fixed || hover
  function close() {
    toggle(false)
    show(false)
  }
  useEscape(60, active, close)
  return (
    <button
      className="five"
      aria-label="五行生克罗盘"
      aria-expanded={active}
      onPointerEnter={(e) => {
        if (e.pointerType === 'mouse') show(true)
      }}
      onPointerLeave={() => show(false)}
      onClick={() => (fixed ? close() : toggle(true))}
      onBlur={close}
    >
      <span>五行</span>
      <div className="diagram">
        <Compass />
        <b>外圈顺生</b>　<i>内星相克</i>
        <p>首躯尾两处克敌，打断反击</p>
      </div>
    </button>
  )
}
