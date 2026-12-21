import { memo, type CSSProperties } from 'react'
import type { BattleState, Preview } from '../engine/battleTypes'
import type { ResolutionStep } from '../engine/steps'
import './beats.css'

export const fireGrade = (p: Preview, s: BattleState) =>
  p.damage >= 10000 ? 3 : p.damage >= 1000 ? 2 : p.hpDamage >= s.enemyHp ? 1 : 0

export const Embers = memo(function Embers({ grade }: { grade: number }) {
  return (
    <i className="sparks" aria-hidden="true">
      {Array.from({ length: 9 + grade * 4 }, (_, i) => (
        <i
          key={i}
          style={
            {
              left: ((i * 41.7) % 100) + '%',
              '--lift': -(16 + ((i * 7) % 23) + grade * 7) + 'px',
              '--drift': ((i * 17) % 31) - 15 + 'px',
              animationDuration: 0.7 + (i % 7) * 0.11 + 's',
              animationDelay: -(i * 0.281) + 's',
            } as CSSProperties
          }
        />
      ))}
    </i>
  )
})

export function BeatLabel({ step: b }: { step: ResolutionStep }) {
  const sign = (n: number) => (n >= 0 ? '+' + n : String(n))
  const label = [
    b.attack ? '攻' + sign(b.attack) : '',
    b.shield ? '盾' + sign(b.shield) : '',
    b.mult ? '倍' + sign(b.mult) : '',
  ]
    .filter(Boolean)
    .join(' ')
  return (
    <span className="beat-tally">
      {b.pass ? '再 · ' : ''}
      {label || b.label}
    </span>
  )
}
