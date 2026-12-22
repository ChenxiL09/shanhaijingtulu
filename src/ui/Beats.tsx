import type { ResolutionStep } from '../engine/steps'
import './beats.css'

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
