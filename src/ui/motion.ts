import type { BattleState, VisualEvent, Preview } from '../engine/battleTypes'
import { cards, parts } from '../data'
import { attackKind, impactTiming } from './impactTiming'

export interface DrumRun {
  start: number
  stop: number
  to: string
  steps: number
}
export interface Motion {
  highlights?: import('../engine/highlights').SpinHighlightEvent[]
  rolling: number[]
  suspense: number | null
  drums?: Record<number, DrumRun>
  contact?: number
  cue?: string
  result?: Preview
  strikeStep?: number
  foeHP?: number
  stamp?: string
  caption?: string
  incoming?: { damage: number; blocked: number; name: string }
  skill?: string
}
export const quiet: Motion = { rolling: [], suspense: null }
export type Sound = (name: string, part?: string, power?: number) => void

const rites: Record<string, string> = {
  fenghuang: '丹穴重生',
  bifang: '独足焚甲',
  xuanwu: '玄冥返照',
  qiongqi: '逆鳞噬金',
  baize: '百鬼伏名',
  qilin: '玉趾生莲',
}
const techniques: Record<ReturnType<typeof attackKind>, string> = {
  metal: '庚金裂空',
  wood: '虬根缚地',
  water: '沧浪决堤',
  fire: '离火焚野',
  earth: '崩山',
  taotie: '饕餮吞天',
  fuzhu: '夫诸唤潮',
  yinglong: '应龙降雷',
  fox: '青丘狐火',
  claw: '裂爪',
  axe: '干戚',
  void: '归墟',
  storm: '雷殛',
  spike: '地刺',
  pulse: '震啸',
}

// Time and distance travelled by one drum. The first notch pulls back against
// the ratchet, momentum builds, then the final teeth engage much more slowly.
export const track = [
  [0, 0],
  [0.065, -0.056],
  [0.135, 0.025],
  [0.29, 0.287],
  [0.51, 0.626],
  [0.66, 0.86],
  [0.82, 0.975],
  [0.913, 1.021],
  [0.963, 0.996],
  [1, 1],
]
export function drumRuns(events: VisualEvent[], index: number, speed: number) {
  const event = events[index]
  const drums: Record<number, DrumRun> = {}
  if (event.type === 'spin') {
    const start = performance.now()
    for (const [n, i] of event.reels.entries()) {
      const target = events.slice(index + 1).find((e) => e.type === 'land' && e.reel === i)
      if (target?.type !== 'land') continue
      const slow = event.suspense === i
      const ms = (event.reels.length === 1 ? 525 : 580) + n * 138 + (slow ? 535 : 0)
      drums[i] = { start, stop: start + ms / speed, to: target.partId, steps: 6 + n + (slow ? 3 : 0) }
    }
  }
  return drums
}
export async function animate(
  before: BattleState,
  after: BattleState,
  events: VisualEvent[],
  frame: (m: Motion, b: BattleState) => void,
  sound: Sound,
  speed: number,
) {
  const visible = structuredClone(before)
  let motion: Motion = { ...quiet }
  const show = (patch: Partial<Motion>) => {
    motion = { ...motion, ...patch }
    frame(motion, { ...visible, reels: visible.reels.slice() })
  }
  const until = (time: number) =>
    new Promise<void>((resolve) => setTimeout(resolve, Math.max(0, time - performance.now())))
  const wait = (duration: number) => until(performance.now() + duration / speed)
  const strike = events.find((e) => e.type === 'strike')
  for (const [index, e] of events.entries()) {
    switch (e.type) {
      case 'spin': {
        const drums = drumRuns(events, index, speed)
        visible.spinsLeft = after.spinsLeft
        visible.daylight = after.daylight
        motion = { ...quiet }
        show({ drums, rolling: e.reels, suspense: e.suspense, cue: 'spinning' })
        sound('spin', undefined, e.reels.length)
        if (e.suspense !== null) sound('suspense')
        break
      }
      case 'land': {
        const i = e.reel
        const drum = motion.drums?.[i]
        if (drum) {
          if (i === motion.suspense) {
            await until(drum.stop - 297 / speed)
            sound('land', e.partId, 0.45)
          }
          await until(drum.stop)
        }
        const r = structuredClone(visible.reels[i])
        const dest = after.reels[i]?.currentIndex
        if (r.slots[dest]?.partId === e.partId) r.currentIndex = dest
        else
          r.currentIndex = Math.max(
            0,
            r.slots.findIndex((x) => x.partId === e.partId),
          )
        visible.reels[i] = r
        const rolling = motion.rolling.filter((x) => x !== i)
        const final = !rolling.length
        if (final) visible.phase = 'modify'
        sound('land', e.partId, drum ? (final ? 1.24 : 0.84) : 0.57)
        show({ rolling, contact: i, caption: '', cue: 'seating' })
        if (final) await wait(events[index + 1]?.type === 'highlight' ? 28 : drum ? 130 : 102)
        break
      }
      case 'highlight': {
        const major = e.items.some((item) => item.kind === 'reveal')
        sound(
          major ? 'revelation' : 'harmony',
          undefined,
          Math.max(...e.items.map((item) => item.axes.length)),
        )
        frame({ ...quiet, highlights: e.items, cue: 'resonating' }, after)
        await wait(major ? 182 : 108)
        break
      }
      case 'lock':
        sound(e.locked ? 'lock' : 'unlock')
        visible.reels[e.reel] = { ...visible.reels[e.reel], locked: e.locked }
        show({})
        break
      case 'card':
        sound('card', e.cardId)
        show({ caption: cards[e.cardId].name, cue: 'cast' })
        await wait(175)
        break
      case 'charm':
        sound('cast', 'fox')
        show({ cue: 'charm', caption: '魅惑扰轴' })
        await wait(255)
        break
      case 'seal':
        show({ caption: '', cue: 'seal-hit', stamp: e.text, contact: undefined })
        await wait(85)
        sound('seal')
        await wait(320)
        show({ stamp: '', cue: '' })
        break
      case 'devour':
        sound('devour')
        visible.enemyShield = 0
        show({ caption: '吞盾 +' + e.amount })
        await wait(300)
        break
      case 'strike': {
        const kind = attackKind(visible, false, e.result)
        const skill =
          e.result.formation.kind === 'custom'
            ? e.result.formation.name
            : (rites[e.result.formation.recipeId ?? ''] ?? techniques[kind])
        for (const i of [1, 2, 3]) {
          sound('count' + i)
          show({ strikeStep: i, caption: '', result: e.result, contact: undefined })
          await wait(54)
        }
        const { hit, total } = impactTiming('striking', e.result, visible)
        sound('cast', kind)
        show({ cue: 'striking', skill })
        await wait(hit)
        sound('impact', kind, e.result.hpDamage >= before.enemyHp ? 1.25 : 1)
        visible.enemyShield = e.result.enemyShieldAfter
        visible.hp = Math.min(before.maxHp, Math.max(0, visible.hp + e.result.healing - e.result.selfDamage))
        const amount = e.result.hpDamage
        const split = amount >= 100 || (amount > 1 && hit >= 400)
        const started = performance.now()
        for (const [offset, ratio] of split
          ? [
              [0, 0.52],
              [65, 0.87],
              [116, 1],
            ]
          : [[0, 1]]) {
          if (offset) await until(started + offset / speed)
          const number = Math.round(ratio * amount)
          show({ caption: amount ? '−' + number : '挡下', foeHP: Math.max(0, before.enemyHp - number) })
        }
        await until(started + (total - hit) / speed)
        show({ cue: '', caption: '', skill: '' })
        break
      }
      case 'evolve':
        sound('evolve')
        visible.reels[e.reel] = after.reels[e.reel]
        show({ caption: '蜕变 · ' + parts[e.partId].name })
        await wait(310)
        break
      case 'enemy': {
        if (strike?.result.stunned || (!e.damage && !e.blocked)) break
        const kind = attackKind(visible, true, strike?.result)
        const cue = e.name === '追击' ? 'pursuit' : 'retaliation'
        const { hit, total } = impactTiming(cue)
        sound('cast', kind, 0.78)
        show({ cue, caption: '', incoming: e, skill: e.name })
        await wait(hit)
        sound(e.damage ? 'impact' : 'repel', kind, 0.85)
        visible.hp = Math.max(0, visible.hp - e.damage)
        show({ caption: e.damage ? '−' + e.damage : '格挡 ' + e.blocked })
        await wait(total - hit)
        show({ cue: '', caption: '', skill: '', incoming: undefined })
        break
      }
      case 'turn':
        break
      case 'stage':
      case 'revive':
      case 'won':
      case 'lost':
        sound(e.type)
        show({
          cue: e.type,
          caption: {
            stage: '异变 · 第' + after.stage + '阶段',
            revive: '补天续命',
            won: '降 伏',
            lost: '气 运 已 尽',
          }[e.type],
        })
        await wait(e.type === 'won' ? 485 : 595)
    }
  }
}
