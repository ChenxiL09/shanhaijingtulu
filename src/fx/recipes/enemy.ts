import type { FxStage } from '../FxStage'
import type { AttackKind } from '../../ui/impactTiming'
import { symbols } from './spin'
export function hostile(f: FxStage, kind: AttackKind, hit: number) {
  const x = f.anchors.get('foe'),
    b = f.anchors.get('hero'),
    k = f.ink
  const life = Math.max(117, hit)
  if (f.simple) {
    k.spray('star', 'fire', b, { size: 87, life })
    return
  }
  switch (kind) {
    case 'claw':
      for (let i = -1; i < 2; i++)
        k.spray(
          'brush',
          'metal',
          { x: b.x + 37 * i, y: b.y },
          { size: 390, height: 220, angle: -0.86, delay: hit * 0.54, life },
        )
      break
    case 'axe':
      k.spray('brush', 'fire', b, { angle: -0.81, size: 610, height: 389, delay: hit * 0.33, life })
      k.burst(b, 'earth', 'rock', 18, 149, hit)
      break
    case 'taotie':
      k.spray('ring', 'ink', b, { size: 472, spin: 6, end: 0, life })
      k.spray('shield', 'water', b, { to: x, spin: 6, life })
      break
    case 'storm':
    case 'yinglong':
      for (const d of [-1, 1])
        k.spray(
          'bolt',
          'water',
          { x: b.x + 68 * d, y: b.y - 35 },
          { size: 151, height: 333, life, delay: hit * 0.35 },
        )
      break
    case 'void':
      k.spray('glow', 'ink', b, { size: 488, spin: 8, end: 0.22, life })
      k.spray('ring', 'wild', b, { size: 292, end: 0.05, life, spin: 6 })
      break
    case 'spike':
      for (let i = -1; i < 2; i++)
        k.spray(
          'fang',
          'wild',
          { x: b.x + i * 67, y: b.y + 127 },
          { to: b, angle: -1.35, size: 353, height: 416, life, delay: hit * 0.23 },
        )
      break
    case 'pulse':
      for (let i = 0; i < 3; i++)
        k.spray('ring', 'earth', x, { to: b, life, delay: i * hit * 0.2, size: 91, end: 2.4 })
      break
    case 'fox':
      for (let i = 0; i < 6; i++)
        k.spray('flame', 'peach', x, { to: b, arc: 132 - 44 * i, life, delay: i * 17, size: 82 })
      break
    case 'fuzhu':
      k.spray('wave', 'water', x, { to: b, size: 324, life })
      break
    default:
      k.spray(symbols[kind], kind, x, {
        to: b,
        size: 246,
        life,
        angle: kind === 'metal' ? Math.PI : 0,
        fade: 0.13,
      })
      k.burst(b, kind, symbols[kind], 11, 138, hit)
  }
}
