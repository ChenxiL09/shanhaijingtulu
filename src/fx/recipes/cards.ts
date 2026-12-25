import { cards } from '../../data'
import type { BattleAction, BattleState } from '../../engine/battleTypes'
import type { FxStage } from '../FxStage'
import { currentPart } from '../../engine/evaluator'
import type { Mark, Hue } from '../inkDraw'
import { punch } from './beats'
import { sigil } from './spirits'

// Each script owns its destination, mark and secondary transfer. The amounts
// shown below come from the committed before/after snapshots or the card data.
type Reaction = [string, Mark, Hue]
export const casts: Record<string, Reaction> = {
  nudge: ['axis', 'cloud', 'water'],
  lock: ['axis', 'shield', 'fire'],
  gather: ['attack', 'fang', 'fire'],
  respin: ['wheel', 'ring', 'wood'],
  wild: ['axis', 'flame', 'wild'],
  pick: ['axis', 'star', 'metal'],
  bind: ['machine', 'ring', 'wild'],
  triple: ['neck', 'star', 'metal'],
  graft: ['axis0', 'leaf', 'wood'],
  remake: ['hand', 'flame', 'fire'],
  blood: ['hp', 'drop', 'fire'],
  repair: ['neck', 'fang', 'metal'],
  bellCast: ['axis', 'ring', 'metal'],
  foxGuide: ['axis', 'flame', 'peach'],
  etch: ['axis', 'shield', 'water'],
  kinVow: ['hp', 'drop', 'fire'],
  starMap: ['sign', 'star', 'water'],
  marrow: ['axis', 'drop', 'fire'],
  ransom: ['guard', 'rock', 'earth'],
  furnace: ['last', 'flame', 'fire'],
  escrow: ['sign', 'leaf', 'wood'],
  tempest: ['machine', 'bolt', 'fire'],
  abdicate: ['intent', 'wave', 'water'],
  spoil: ['axis', 'rock', 'fire'],
  almanac: ['sign', 'star', 'metal'],
  ransomStone: ['axis', 'rock', 'earth'],
  pledge: ['mana', 'ring', 'water'],
  eclipse: ['intent', 'ring', 'wild'],
  gamble: ['wheel', 'rock', 'earth'],
  mirage: ['pile1', 'scroll', 'wild'],
  tide: ['machine', 'wave', 'water'],
  hibernate: ['hero', 'ring', 'water'],
  unseal: ['hero', 'bolt', 'wild'],
  alchemy: ['machine', 'drop', 'wild'],
  pebble: ['axis1', 'rock', 'earth'],
}
export function cast(
  f: FxStage,
  s: BattleState,
  next: BattleState,
  action: Extract<BattleAction, { type: 'card' }>,
) {
  const a = f.anchors,
    k = f.ink,
    card = cards[s.hand[action.index]],
    key = card.scriptKey
  let [dest, m, h] = casts[key] ?? [card.targetType === 'enemy' ? 'foe' : 'machine', 'scroll', 'water']
  if (dest === 'axis') dest += '' + (action.reel ?? 0)
  if (dest === 'last')
    dest = 'card' + Math.max(0, s.hand.length - 1 - Number(action.index === s.hand.length - 1))
  if (key === 'gather' && action.choice === 'shield') {
    dest = 'defence'
    m = 'shield'
    h = 'wood'
  }
  const start = a.get('card' + action.index),
    end = a.get(dest),
    params = card.params ?? {}
  const jump = (from: string, to: string, shape: Mark, color: Hue, n = 1) => {
    for (let j = 0; j < n; j++)
      k.spray(shape, color, a.get(from), {
        to: a.get(to),
        delay: 128 + 33 * j,
        life: 324,
        size: 71,
        arc: 58 + 26 * j,
        spin: 3.1,
        end: 0.4,
        layer: 3,
      })
  }
  if (f.simple) {
    f.label(card.name, end, undefined, '#ffe178', 26, 247)
    return 139
  }
  k.spray('star', 'metal', { x: start.x, y: start.y - 28 }, { size: 106, life: 128 })
  jump('card' + action.index, 'mana', 'drop', 'water')
  k.spray('scroll', h, start, { to: end, size: 110, height: 149, arc: 96, life: 172, end: 0.57, layer: 3 })
  k.spray('scroll', h, end, {
    to: a.get('pile1'),
    size: 74,
    arc: 64,
    delay: 218,
    life: 292,
    end: 0.23,
    alpha: 0.7,
    layer: 3,
  })
  k.burst(end, h, 'scroll', 16, 102, 137)
  k.spray(m, h, end, { size: 136, life: 332, delay: 130, spin: m === 'ring' ? 3 : 0, end: 1.4 })
  if (card.upgraded) k.spray('brush', 'metal', end, { angle: -0.83, size: 334, delay: 135 })
  f.time.later(168, () => punch(f, end))
  f.time.later(453, () => punch(f, a.get('pile1')))
  switch (key) {
    case 'nudge':
      k.spray('ring', 'water', end, { spin: 4.5, size: 154, life: 298 })
      break
    case 'lock':
      k.spray(
        'fang',
        'fire',
        { x: end.x, y: end.y - 217 },
        { to: end, angle: 1.76, size: 243, height: 230, life: 166 },
      )
      f.time.later(160, () => f.rig.hero.freeze(f.time.now() + 40))
      break
    case 'gather':
      jump(dest, 'hero', m, h, 3)
      break
    case 'respin':
      punch(f, end, 'rotate(-150deg)', 460)
      break
    case 'wild':
      k.spray(sigil('fox'), 'wild', end, { size: 169, spin: 2 })
      break
    case 'pick':
    case 'almanac':
    case 'starMap':
    case 'tide':
    case 'bind':
    case 'kinVow':
    case 'alchemy':
      s.reels.forEach((r, i) => {
        if (
          ((key === 'bind' || key === 'tide') && !r.locked) ||
          (key === 'kinVow' && i > 2) ||
          (key === 'alchemy' && currentPart(r).tier !== 'junk')
        )
          return
        const id = 'axis' + i,
          b = a.get(id)
        k.link(end, b, h, m, 72, 109 + i * 25)
        if (key === 'starMap') punch(f, b, 'rotateX(180deg)', 373)
        if (key === 'bind') f.label('×1.5', b)
        if (key === 'kinVow') f.label('+' + params.attack + '攻', b)
        if (key === 'tide') {
          jump(id, 'defence', 'shield', 'wood')
          f.label('+' + params.shield + '盾', b)
        }
        if (key === 'alchemy') k.burst(b, 'wild', 'drop', 16, 114)
      })
      break
    case 'triple':
      for (const d of [-1, 1])
        k.spray('star', 'metal', end, { to: { x: end.x + 62 * d, y: end.y - 52 }, size: 96, life: 433 })
      break
    case 'graft':
      k.link(end, a.get('axis2'), 'wood', 'leaf', 92, 104, 502)
      k.burst(a.get('axis2'), 'peach', 'leaf', 16, 69, 238)
      break
    case 'remake':
      s.hand.forEach((_, i) => {
        if (i !== action.index) {
          jump('card' + i, 'mult', 'flame', 'fire')
          f.label('+' + params.perCard, a.get('card' + i))
        }
      })
      break
    case 'blood':
    case 'furnace':
      jump(dest, 'mana', 'drop', key === 'blood' ? 'fire' : 'metal', 2)
      break
    case 'bellCast':
      for (let i = 0; i < 3; i++)
        k.spray('ring', 'metal', end, { size: 60, end: 4, life: 382, delay: i * 78 })
      break
    case 'foxGuide':
    case 'etch':
      k.burst(end, h, key === 'etch' ? 'shield' : 'leaf', 14, 105, 147)
      break
    case 'marrow':
      f.label('+' + params.attack + '攻 +' + params.shield + '盾', end)
      break
    case 'ransom':
      jump('guard', 'attack', 'shield', 'wood', 5)
      break
    case 'escrow':
      jump('machine', 'mana', 'leaf', 'wood', 3)
      break
    case 'tempest':
      k.burst(end, 'fire', 'bolt', 14, 189)
      break
    case 'abdicate':
      jump('intent', 'guard', 'wave', 'water', 3)
      break
    case 'spoil':
      jump(dest, 'attack', 'flame', 'fire', 4)
      break
    case 'ransomStone': {
      const reel = action.reel!
      const recipient = s.reels[reel].slots[s.reels[reel].currentIndex]
      const after = next.reels[reel].slots.find((slot) => slot.uid === recipient.uid)
      if (after) f.label('+' + (after.permAttackBonus - recipient.permAttackBonus) + '攻', end)
      jump('machine', dest, 'rock', 'earth')
      break
    }
    case 'pledge':
      jump('sign', 'mana', 'drop', 'water', 2)
      break
    case 'eclipse':
      f.label(String(s.intent.attack), end, a.get('guard'))
      f.label(String(s.enemyShield), a.get('guard'), end, '#86f8cf')
      punch(f, end, 'rotateY(180deg)', 340)
      punch(f, a.get('guard'), 'rotateY(-180deg)', 340)
      break
    case 'gamble':
      f.label(next.hp < s.hp ? '失运' : '得势', a.get(next.hp < s.hp ? 'hp' : 'mult'))
      break
    case 'mirage':
      jump('pile1', 'hand', 'scroll', 'wild')
      f.label('0', a.get('hand'))
      break
    case 'hibernate':
      k.spray(sigil('xuanwu'), 'water', end, { size: 287, spin: 3.14, alpha: 0.71 })
      break
    case 'unseal':
      f.label('×' + params.boost, end)
      k.burst(end, 'wild', 'bolt', 7, 139)
      break
    case 'pebble':
      jump('axis1', 'mana', 'drop', 'water', 2)
      jump('axis1', 'wheel', 'rock', 'metal')
      break
  }
  const draws = Math.max(0, next.hand.length - s.hand.length + 1)
  for (let i = 0; i < draws; i++) jump('pile0', 'hand', 'scroll', 'metal')
  return 247
}
