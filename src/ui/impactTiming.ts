import type { BattleState, Preview } from '../engine/battleTypes'
import type { ResolutionStep } from '../engine/steps'
import { currentPart, valid } from '../engine/evaluator'
import { grade, resonances } from '../engine/highlights'
import type { ElementType } from '../types/game'

export type InkElement = Exclude<ElementType, 'wild'>
export type AttackKind =
  | InkElement
  | 'taotie'
  | 'fuzhu'
  | 'yinglong'
  | 'fox'
  | 'claw'
  | 'axe'
  | 'void'
  | 'storm'
  | 'spike'
  | 'pulse'

const finishes: Record<string, AttackKind> = {
  fenghuang: 'fire',
  bifang: 'fire',
  qiongqi: 'metal',
  baize: 'wood',
  xuanwu: 'water',
  qilin: 'earth',
}
// A long chain accelerates in small steps. Leave headroom for the seal to
// make contact and for the counter glyph to settle before the actual hit.
export function beatDuration(kind: ResolutionStep['kind'], index: number, length: number) {
  if (kind === 'strike') return 0
  if (kind === 'seal') return 284
  if (kind === 'sky') return 154
  if (kind === 'counter') return 116
  return Math.max(42, 96 - index * 4 - Math.max(0, length - 5) * 2)
}
// Milliseconds at normal speed. Sound, life bars, the camera and the ink
// simulation share the contact frame, including while playing on fast forward.
export function impactTiming(cue: string, result?: Preview, s?: BattleState) {
  if (cue === 'seal-hit') return { hit: 85, total: 630 }
  if (cue === 'pursuit') return { hit: 72, total: 285 }
  if (cue === 'retaliation') return { hit: 295, total: 725 }
  if (s)
    return [
      { hit: 248, total: 653 },
      { hit: 309, total: 814 },
      { hit: 435, total: 1000 },
      { hit: 522, total: 1220 },
    ][grade(s, result) - 1]
  const kind = result?.formation.kind
  return kind === 'spirit' || kind === 'custom' ? { hit: 465, total: 1120 } : { hit: 310, total: 810 }
}

export function attackKind(state: BattleState, incoming: boolean, result?: Preview): AttackKind {
  if (incoming) {
    const { enemyId, intent, daylight } = state
    switch (enemyId) {
      case 'xingxing':
      case 'zhujian':
      case 'qiongqi':
      case 'baihu':
        return 'claw'
      case 'yulu':
        return 'water'
      case 'cangfeng':
        return 'metal'
      case 'lushu':
        return intent.name.includes('鸣') ? 'pulse' : 'earth'
      case 'gudiao':
      case 'gudiaoElite':
        return intent.name.includes('骨') ? 'spike' : 'metal'
      case 'fox':
        return intent.name.includes('火') ? 'fire' : 'fox'
      case 'xingtian':
        return 'axe'
      case 'zheng':
        return intent.name.includes('扫') ? 'claw' : 'spike'
      case 'dijiang':
        return 'pulse'
      case 'taotie':
        return 'taotie'
      case 'luwu':
        return 'storm'
      case 'xuanwu':
        return 'spike'
      case 'zhuyan':
        return 'earth'
      case 'xiangliu':
        return intent.name.includes('息') ? 'wood' : 'water'
      case 'fei':
        return intent.name === '赤瘴' ? 'fire' : 'spike'
      case 'qitu':
        return intent.name === '唳天' ? 'storm' : 'metal'
      case 'gonggong':
        return intent.name.includes('洪') ? 'water' : 'earth'
      case 'zhuyin':
        return daylight ? 'fire' : 'water'
      case 'chaos':
        return 'void'
      default:
        return 'claw'
    }
  }
  const spirit = result?.formation.recipeId
  if (spirit && Object.hasOwn(finishes, spirit)) return finishes[spirit]
  if (spirit === 'taotie' || spirit === 'fuzhu' || spirit === 'yinglong' || spirit === 'fox') return spirit
  const pair = resonances(state).find((m) => m.kind === 'element')
  if (pair && (pair.axes.length >= 3 || !result?.clash.advantage.length)) return pair.element
  const axis = result?.clash?.advantage[0]
  const lead = axis != null ? state.reels[axis] : state.reels.slice(0, 3).find(valid)
  const element = axis != null ? result?.clash?.weakTo : lead && currentPart(lead).element
  return element && element !== 'wild' ? element : 'metal'
}
