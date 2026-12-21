import { hasEnchant, activePair } from '../data/equipment'
import type { BattleState, Preview } from './battleTypes'
import { currentPart, valid } from './evaluator'
import { relics } from '../data'

export type ResolutionStep = {
  kind: 'part' | 'repeat' | 'relic' | 'seal' | 'counter' | 'sky' | 'strike'
  label: string
  value: number
  reel?: number
  relic?: string
  pass?: number
  attack?: number
  shield?: number
  mult?: number
}

type Subtotal = { baseAttack: number; baseShield: number; mult: number }
// Capture the actual order and deltas, including reverse flow and shield conversions.
export function partBeat(
  steps: ResolutionStep[],
  state: BattleState,
  reel: BattleState['reels'][number],
  pass: number,
  before: Subtotal,
  after: Subtotal,
) {
  const attack = after.baseAttack - before.baseAttack
  const shield = after.baseShield - before.baseShield
  const mult = +(after.mult - before.mult).toFixed(4)
  const part = currentPart(reel)
  const accent = pass === 1 && hasEnchant(reel.slots[reel.currentIndex], 'crimson_gold') ? '赤金漆' : '重演'
  steps.push({
    kind: pass ? 'repeat' : 'part',
    label: (pass ? accent + ' · ' : '') + part.name,
    value: attack || shield || mult,
    attack,
    shield,
    mult,
    pass,
    reel: state.reels.indexOf(reel),
  })
}

// Projection drives both the steady header light and the one-shot chime.
export function finishSteps(s: BattleState, p: Preview) {
  const { formation: f, steps, clash: c } = p
  const { spell: m } = s
  const pins = s.reels.filter((r) => r.locked && valid(r))
  const spirit = f.kind === 'spirit' || f.kind === 'custom'
  const lit = (id: string) => {
    const pair = activePair(s.relics, id)
    if (
      pair &&
      (pair.key === 'atlas' ||
        (pair.key === 'bastion' && c.bodyGuard) ||
        (pair.key === 'cinder' && m.discards) ||
        (pair.key === 'fortune' && m.respins > 0 && s.fortuneUsed && m.fortune))
    )
      return true
    switch (id) {
      case 'remnant':
        return s.reels.some((r) => valid(r) && s.sharedParts?.includes(currentPart(r).id))
      case 'gears':
        return p.flow.gears
      case 'cauldron':
        return !!p.flow.stored
      case 'hub':
        return !!s.reels[1]?.locked && s.reels[1].slots[s.reels[1].currentIndex].enchant !== 'none'
      case 'oil':
        return s.overloadMult > 0
      case 'mill':
        return s.millMult > 0
      case 'lotus':
        return (
          s.reels.slice(0, 3).some((r) => currentPart(r).tier === 'junk') && ['pure', 'pair'].includes(f.kind)
        )
      case 'reliquary':
        return !!s.melted
      case 'xuanyuan':
        return spirit || f.kind === 'pure'
      case 'scroll':
        return spirit
      case 'taiji':
        return m.respins > 0 && s.reels.some(valid)
      case 'staff':
        return true
      case 'stone':
        return !s.revived && s.hp + p.healing - p.selfDamage - c.loss <= 0
      case 'sundial':
        return m.respins >= 2
      case 'shackle':
        return pins.length === 1 && ['head', 'tail'].includes(pins[0].axis)
      case 'ash':
        return m.discards >= 1
      case 'cocoon':
        return s.turn === 1 && s.reels.some((r) => valid(r) && currentPart(r).evolutions?.length)
      case 'mirror':
        return f.kind === 'mixed' || f.kind === 'custom'
      case 'thorn':
        return s.hp * 2 < s.maxHp
      case 'jadeRing':
        return f.kind === 'cycle'
      case 'shellDrum':
        return c.bodyGuard && (s.spinsLeft > 0 || m.freeSpin)
      case 'featherKnife':
        return c.interrupted
      case 'inkPot':
        return !m.casts
      case 'die':
        return !pins.length && !s.spinsLeft && !m.freeSpin
      case 'bellTree':
        return c.loss > 0 && p.hpDamage < s.enemyHp && c.hpAfter > 0
      default:
        return false
    }
  }
  for (const relic of s.relics)
    if (lit(relic))
      steps.push({ kind: 'relic', relic, label: relics[relic].name, value: relics[relic].xMult ?? 1 })
  if (p.attuned) steps.push({ kind: 'sky', label: '天人感应', value: 1.15 })
  if (spirit || f.kind === 'pure' || f.kind === 'cycle')
    steps.push({ kind: 'seal', label: f.name, value: f.baseMult })
  if (c.advantage.length)
    steps.push({ kind: 'counter', label: c.interrupted ? '双克破招' : '五行相克', value: c.factor })
  steps.push({ kind: 'strike', label: p.hpDamage >= s.enemyHp ? '降伏' : '出击', value: p.hpDamage })
}
