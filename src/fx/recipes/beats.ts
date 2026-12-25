import type { FxStage } from '../FxStage'
import type { ResolutionStep } from '../../engine/steps'
import type { BattleState, Preview } from '../../engine/battleTypes'
import type { Anchor } from '../anchors'

export function punch(f: FxStage, a: Anchor, from = 'scale(1.22,.84)', ms = 210) {
  if (!f.simple)
    a.node?.animate([{ transform: from }, { transform: 'scale(1)' }], {
      duration: ms / f.time.speedRef.current,
      easing: 'cubic-bezier(.24,1.6,.5,1)',
    })
}
export function beat(f: FxStage, s: BattleState, p: Preview, b: ResolutionStep) {
  const a = f.anchors,
    k = f.ink,
    attack = a.get('attack'),
    defence = a.get('defence'),
    mult = a.get('mult'),
    sign = a.get('sign')
  const start =
    b.reel != null
      ? a.get('axis' + b.reel)
      : b.relic
        ? a.get('relic' + Math.min(4, s.relics.indexOf(b.relic)))
        : sign
  const delta = (v: number) => (v > 0 ? '+' : '') + v
  switch (b.kind) {
    case 'repeat':
    case 'part':
      punch(f, start, 'translateY(-6px)')
      if (b.attack) f.label('攻' + delta(b.attack), start, attack, '#ff9569', 31, 321)
      if (b.shield)
        f.label('盾' + delta(b.shield), { x: start.x + 43, y: start.y + 52 }, defence, '#76e3c4', 31, 374)
      f.time.later(246, () => {
        if (b.attack) punch(f, attack)
        if (b.shield) punch(f, defence)
      })
      break
    case 'relic':
      punch(f, start, 'translateY(-10px) rotate(12deg)')
      k.spray('star', 'metal', start, { to: mult, arc: 45, size: 64, life: 238 })
      break
    case 'seal':
      punch(f, sign, 'scale(1.3)')
      f.label('×' + p.mult.toFixed(1), sign, mult, '#ffc342', 51, 392)
      k.burst(mult, 'fire', 'flame', Math.min(16, Math.ceil(p.mult * 3)), 58, 238)
      break
    case 'counter':
      k.link(start, a.get('intent'), p.clash.weakTo, 'fang', 105)
      if (p.clash.interrupted) f.label('破', a.get('intent'), undefined, '#ff6148', 53)
      break
    case 'sky':
      k.spray('ring', 'wild', a.get('hero'), { size: 240, spin: 2, end: 1.4, life: 460 })
      k.spray('bolt', 'water', a.get('hero'), { size: 125, height: 400, life: 366 })
      break
    case 'strike':
      punch(f, attack, 'scale(1.38)', 248)
      break
  }
  if (b.mult) f.label('×' + delta(b.mult), start, mult, '#ffdc65', 30, 312)
}
