import type { BattleState, Preview, VisualEvent } from '../../engine/battleTypes'
import { preview } from '../../engine/combatReducer'
import { currentPart } from '../../engine/evaluator'
import type { SpinHighlightEvent } from '../../engine/highlights'
import type { FxStage } from '../FxStage'
import { jointByAxis } from '../../ui/rig/poseSpec'
import { parts } from '../../data'
import type { Hue, Mark } from '../inkDraw'

export function tier(p: Preview, items: SpinHighlightEvent[]) {
  const kind = p.formation.kind
  if (kind === 'custom' || p.flow.storm) return 5
  if (kind === 'spirit') return 4
  if (
    kind === 'cycle' ||
    kind === 'pure' ||
    items.some((i) => i.kind === 'rare' || (i.kind === 'element' && i.axes.length >= 3))
  )
    return 3
  if (p.clash.advantage.length || items.some((i) => i.kind === 'counter' || i.kind === 'break')) return 2
  return kind === 'pair' || items.some((i) => i.kind === 'element' || i.kind === 'genus') ? 1 : 0
}
export const symbols: Record<Hue, Mark> = {
  metal: 'fang',
  wood: 'leaf',
  water: 'wave',
  fire: 'flame',
  earth: 'rock',
  wild: 'bolt',
  peach: 'flame',
  ink: 'drop',
}
export function spin(f: FxStage, e: VisualEvent, s: BattleState, combo: number) {
  const { anchors: a, ink: k } = f
  const machine = a.get('machine')
  if (e.type === 'spin') {
    f.host.dataset.tier = '0'
    for (const d of [-1, 1]) {
      const x = machine.x + d * machine.w * 0.46,
        y = machine.y - machine.h * 0.28
      k.spray(
        'cloud',
        'water',
        { x, y },
        { size: 88, height: 46, to: { x: x + 50 * d, y: y - 80 }, alpha: 0.73, end: 1.8, life: 320 },
      )
      if (s.overloadMult || combo) {
        k.burst({ x, y }, 'fire', 'flame', 7, 112)
        k.spray('cloud', 'metal', { x, y }, { size: 122, to: { x, y: y - 175 }, life: 620, alpha: 0.55 })
      }
    }
    if (combo) f.label('狂轮 +' + combo, a.get('mult'), undefined, '#ff8936')
  }
  if (e.type === 'devour') {
    const g = a.get('guard')
    k.spray('ring', 'ink', g, { size: 240, spin: 6, end: 0.04, life: 355 })
    for (let i = 0; i < 9; i++)
      k.spray('shield', 'water', g, {
        to: a.get('attack'),
        arc: 40 + i * 6,
        size: 25,
        spin: 5,
        life: 310,
        delay: i * 24,
        end: 0.4,
      })
  }
  if (e.type === 'charm') {
    const b = a.get('axis' + e.reel)
    for (let i = 0; i < 3; i++)
      k.spray('brush', 'peach', a.get('foe'), {
        to: { x: b.x, y: b.y - 33 + 27 * i },
        size: 216,
        height: 97,
        angle: -0.58,
        life: 320,
        fade: 0.19,
      })
    k.spray('flame', 'peach', a.get('sign'), { size: 84 })
  }
  if (e.type === 'lock')
    k.spray('ring', e.locked ? 'fire' : 'water', a.get('axis' + e.reel), { size: 36, end: 4, life: 246 })
}
export function landing(
  f: FxStage,
  e: Extract<VisualEvent, { type: 'land' }>,
  s: BattleState,
  suspense: boolean,
) {
  const { anchors: a, ink: k } = f,
    r = s.reels[e.reel],
    p = parts[e.partId],
    slot = r.slots[r.currentIndex]
  const b = a.get('axis' + e.reel),
    edge = { x: b.x, y: b.y + b.h * 0.25 }
  if (r.blinded) {
    k.spray('ring', p.element, b, { size: 42, end: 3.5, life: 350 })
    return
  }
  if (e.slip) {
    k.burst(b, 'metal', 'star', 10, 125)
    f.label('滑齿 ' + (e.slip > 0 ? '+1' : '−1'), b)
  }
  if (e.coupled) {
    const other = s.chain?.pair.find((v) => v !== e.reel) ?? Math.max(0, e.reel - 1)
    k.link(a.get('axis' + other), b, 'metal', 'brush', 90)
    k.spray('ring', 'metal', b, { size: 92, spin: 3 })
  }
  k.spray('smear', 'ink', edge, { size: b.w * 0.56, height: 42, life: 205, end: 1.52, alpha: 0.5 })
  const target = a.get(jointByAxis[r.axis])
  k.spray('star', p.element, b, { to: target, size: 56, end: 0.17, life: 204, arc: 55, layer: 3 })
  const rare = p.tier === 'rare' || p.tier === 'evolved'
  k.spray(
    'fang',
    rare ? 'metal' : p.element,
    { x: b.x - 52, y: b.y + 33 },
    { to: { x: b.x + 50, y: b.y - 50 }, angle: -0.63, life: 181, size: 186, alpha: rare ? 0.98 : 0.72 },
  )
  if (rare) k.burst(b, 'metal', 'star', 12, 125)
  if (p.tier === 'junk') k.burst(edge, 'earth', 'rock', 4, 61)
  if (p.tier === 'cursed') k.spray('cloud', 'wild', b, { to: { x: b.x, y: b.y - 125 }, end: 1.9, life: 477 })
  const seals = {
    crimson_gold: 'fang',
    soul_jade: 'shield',
    omni_pattern: 'star',
    taichu_ink: 'drop',
    azure_plume: 'leaf',
    thunder_seal: 'bolt',
  } as const
  for (const mark of [slot.enchant, slot.extraEnchant])
    if (mark && mark !== 'none')
      k.spray(seals[mark], p.element, { x: b.x + b.w * 0.34, y: edge.y + 12 }, { size: 84, end: 0.25 })
  if (suspense) {
    const hit = preview(s).formation.kind
    if (hit === 'spirit' || hit === 'custom') k.burst(b, 'metal', 'star', 22, 185)
    else {
      k.spray('cloud', 'water', b, { size: 84, end: 1.8, life: 230 })
      f.rig.hero.act('bow', f.time.now(), 180)
    }
  }
}
export function resonate(f: FxStage, s: BattleState, items: SpinHighlightEvent[]) {
  const { anchors: a, ink: k } = f,
    p = preview(s),
    t = tier(p, items)
  f.host.dataset.tier = String(t)
  const intent = a.get('intent')
  const pair = items.find((i) => i.kind === 'element' || i.kind === 'genus')
  if (pair) {
    const [i, j] = pair.axes
    k.link(a.get('axis' + i), a.get('axis' + j), pair.element, 'brush', 121)
    if (t === 1) {
      f.label('同源 +25%', a.get('sign'))
      f.rig.hero.pop(i)
      f.rig.hero.pop(j)
    }
  }
  for (const i of p.clash.advantage)
    k.spray('fang', p.clash.weakTo, a.get('axis' + i), {
      to: intent,
      angle: -0.44,
      size: 156,
      life: 228,
      fade: 0.12,
      layer: 3,
    })
  if (p.clash.interrupted) {
    k.burst(intent, 'fire', 'scroll', 12, 108, 134)
    f.time.later(133, () => {
      f.label('破', intent, undefined, '#ff5435', 65)
      f.rig.enemy.act('hit', f.time.now(), 189)
    })
  }
  if (t === 3) {
    const chain = p.formation.kind === 'cycle'
    const hero = a.get('hero')
    k.spray('ring', pair?.element ?? 'metal', hero, { size: 135, end: 2.35, spin: 3, life: 620, alpha: 0.76 })
    for (let i = 0; i < 3; i++) {
      const b = a.get('axis' + i),
        h = currentPart(s.reels[i]).element
      k.spray(symbols[h], h, b, {
        to: chain ? a.get(i === 2 ? 'sign' : 'axis' + (i + 1)) : undefined,
        size: 112 + i * 12,
        end: 1.6,
        arc: chain ? 74 : 0,
        delay: chain ? i * 144 : 0,
        life: chain ? 252 : 550,
      })
      k.burst(a.get(jointByAxis[s.reels[i].axis]), h, 'star', 7, 67, 120)
    }
    f.label(
      p.formation.kind === 'mixed' ? '珍稀入轮' : p.formation.name,
      a.get('sign'),
      undefined,
      '#ffe178',
      39,
      613,
    )
  }
  return f.simple ? Math.min(160, t * 80) : [0, 160, p.clash.interrupted ? 460 : 300, 620, 950, 1150][t]
}
