import { useId, type CSSProperties } from 'react'
import { nearestBranch } from '../engine/progression'
import type { BattleState } from '../engine/battleTypes'
import type { ReelSlotInstance } from '../types/game'
import { parts } from '../data'
import { partArt } from './Art'
import './molt.css'

export function MoltBadge({ state, slot }: { state: BattleState; slot: ReelSlotInstance }) {
  const near = nearestBranch(state, slot)
  if (!near || near.goal - near.count > 1) return null
  return (
    <span
      className="molt-badge"
      title={parts[near.branch.targetPartId].name + ' · ' + near.branch.branchName}
    >
      蜕变 {near.count}/{near.goal} ✦
    </span>
  )
}

const flecks = Array.from({ length: 22 }, (_, i) => {
  const theta = (2 * Math.PI * i) / 22
  const r = 94 + ((i * 31) % 87)
  return {
    '--x': Math.cos(theta) * r + 'px',
    '--y': Math.sin(theta) * r + 'px',
    '--a': theta + 'rad',
  } as CSSProperties
})

function Shell() {
  const id = useId()
  return (
    <svg className="molt-shell" aria-hidden="true" viewBox="0 0 180 216">
      <defs>
        <radialGradient id={id} cx=".33" cy=".26" r=".75">
          <stop stopColor="#f6ffdc" />
          <stop offset=".38" stopColor="#49a694" />
          <stop offset=".83" stopColor="#14504a" />
          <stop offset="1" stopColor="#152228" />
        </radialGradient>
      </defs>
      {['M91 6C20 6-43 210 91 210', 'M91 6C162 6 225 210 91 210'].map((path, i) => (
        <g key={i} className={i ? 'shell-east' : 'shell-west'}>
          <path
            fill={'url(#' + id + ')'}
            stroke="#141418"
            strokeWidth="5"
            d={path + 'L78 175L102 122L67 95L103 55Z'}
          />
          <path
            d={
              i
                ? 'M103 55L129 86L153 93M102 122L129 141L158 120'
                : 'M67 95L38 111L23 108M78 175L42 169L26 157'
            }
            fill="none"
            stroke="#95ffdf"
            strokeWidth="2"
          />
          <path
            d={
              i
                ? 'M96 63L113 49 108 69 133 61 108 82 119 84 96 89Z'
                : 'M74 104L40 82 62 103 36 98 64 119 41 113 72 134Z'
            }
            fill="#141418"
          />
          <path d="M91 210L78 175L102 122L67 95L103 55L91 6" stroke="white" strokeWidth="4" fill="none" />
        </g>
      ))}
    </svg>
  )
}

export function Molt({ ids }: { ids: string[] }) {
  return (
    <div className="molt-stage" role="status">
      {ids.map((id, i) => (
        <div key={i} className="molt-plate">
          <div className="molt-flash" />
          <Shell />
          {flecks.map((style, j) => (
            <span className="molt-fleck" key={j} style={style} />
          ))}
          <img src={partArt(id)} alt="" />
          <div className="molt-name">
            <b>蜕变</b>
            {parts[id].name}
          </div>
        </div>
      ))}
    </div>
  )
}
