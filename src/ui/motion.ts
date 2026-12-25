import { grade } from '../engine/highlights'
import type { FxDirector } from '../fx/director'
import type { Timeline } from '../fx/timeline'
import type { BattleAction } from '../engine/battleTypes'
import { bossVerses } from '../data/bossRules'
import { stopNote } from './voicePrint'
import { reelPan } from './audioScore'
import type { BattleState, VisualEvent, Preview } from '../engine/battleTypes'
import type { ResolutionStep } from '../engine/steps'
import { cards, parts } from '../data'
import { attackKind, beatDuration, impactTiming } from './impactTiming'

export interface DrumRun {
  clock?: Timeline
  start: number
  stop: number
  to: string
  steps: number
  suspense?: boolean
}
export interface Motion {
  frenzy?: number
  stage?: number
  drama?: { beat: 'enter' | 'shift' | 'fall'; index: number }
  mirror?: { ids: string[]; broken: boolean; spirit?: string }
  evolution?: string[]
  beat?: ResolutionStep
  sun?: boolean
  highlights?: import('../engine/highlights').SpinHighlightEvent[]
  rolling: number[]
  suspense: number | null
  drums?: Record<number, DrumRun>
  contact?: number
  startedAt?: number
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
export type Sound = (
  name: string,
  part?: string,
  power?: number,
  position?: { from: number; to?: number; seconds?: number; note?: number },
) => void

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
// The clutch holds one notch above the winning face, then slips under load.
export const suspenseTrack = [
  [0, 0],
  [0.046, -0.032],
  [0.115, 0.076],
  [0.267, 0.499],
  [0.424, 0.787],
  [0.557, 0.862],
  [0.735, 0.89],
  [0.816, 0.913],
  [0.892, 1.018],
  [0.938, 0.993],
  [0.972, 1.002],
  [1, 1],
]

// Side reels may still be free when the core is one face short. Defer just
// the suspense reel and its jade lock until all the other faces have landed.
export function presentationOrder(events: VisualEvent[]) {
  const ordered: VisualEvent[] = []
  for (let i = 0; i < events.length; i++) {
    const e = events[i]
    if (e.type !== 'spin' || e.suspense === null) {
      ordered.push(e)
      continue
    }
    ordered.push({ ...e, reels: [...e.reels.filter((r) => r !== e.suspense), e.suspense] })
    const delayed: VisualEvent[] = []
    while (i + 1 < events.length) {
      const landing = events[i + 1]
      if (landing.type !== 'land' && landing.type !== 'lock') break
      if (landing.reel === e.suspense) delayed.push(landing)
      else ordered.push(landing)
      i++
    }
    ordered.push(...delayed)
  }
  return ordered
}
export function drumRuns(events: VisualEvent[], index: number, speed: number, clock?: Timeline) {
  const event = events[index]
  const drums: Record<number, DrumRun> = {}
  if (event.type === 'spin') {
    const start = clock?.now() ?? performance.now()
    for (const [n, i] of event.reels.entries()) {
      const target = events.slice(index + 1).find((e) => e.type === 'land' && e.reel === i)
      if (target?.type !== 'land') continue
      const slow = event.suspense === i
      const ms = slow ? 1120 + n * 76 : (event.reels.length === 1 ? 525 : 580) + n * 138
      drums[i] = {
        start,
        clock,
        stop: start + ms / speed,
        to: target.partId,
        steps: slow ? 9 : 6 + n,
        suspense: slow,
      }
    }
  }
  return drums
}
export async function animate(
  before: BattleState,
  after: BattleState,
  sequence: VisualEvent[],
  frame: (m: Motion, b: BattleState) => void,
  sound: Sound,
  speed: number,
  opts: { fx?: FxDirector; action?: BattleAction } = {},
) {
  const { fx, action } = opts
  const clock = fx?.begin(before, speed, action)
  const now = clock?.now ?? (() => performance.now())
  if (clock) speed = 1
  try {
    const events = presentationOrder(sequence)
    let frenzy = 0
    const wildSpin = events.some((e) => e.type === 'card' && e.cardId.startsWith('tempest'))
    // A deterministic card is committed on click, including its energy cost,
    // cast count and reactions. Keep the old faces only while a reel spins.
    const nudge =
      action?.type === 'card' && cards[before.hand[action.index]].scriptKey === 'nudge' ? action : undefined
    const immediate = events.some((e) => e.type === 'card') && !events.some((e) => e.type === 'spin')
    const visible = structuredClone(immediate ? after : before)
    if (nudge && immediate) visible.reels = before.reels.slice()
    let seated: number | undefined
    let motion: Motion = { ...quiet }
    const show = (patch: Partial<Motion>) => {
      motion = {
        ...motion,
        ...patch,
        startedAt: patch.cue && patch.cue !== motion.cue ? performance.now() : motion.startedAt,
      }
      frame(motion, { ...visible, reels: visible.reels.slice() })
    }
    const until = (time: number) =>
      clock
        ? clock.until(time)
        : new Promise<void>((resolve) => setTimeout(resolve, Math.max(0, time - performance.now())))
    const wait = (duration: number) => until(now() + duration / speed)
    const strike = events.find((e) => e.type === 'strike')
    const changes = events.filter((e) => e.type === 'evolve')
    for (const [index, e] of events.entries()) {
      const previous = events[index - 1]
      const hold = fx?.play(e, before, after, action)
      switch (e.type) {
        case 'spin': {
          const drums = drumRuns(events, index, speed, clock)
          for (const id of e.reels) {
            const reel = visible.reels[id],
              dest = events.slice(index + 1).find((v) => v.type === 'land' && v.reel === id)
            if (dest?.type === 'land' && dest.slip && drums[id]) {
              const n = reel.slots.length
              const end = reel.slots.findIndex((slot) => slot.partId === dest.partId)
              drums[id].to = reel.slots[(end - dest.slip + n) % n].partId
            }
          }
          visible.spinsLeft = after.spinsLeft
          if (before.enemyId === 'zhuyin') {
            visible.daylight = !visible.daylight
            sound('dusk', undefined, 1, { from: -0.5, to: 0.6, seconds: 0.46 })
          }
          motion = { ...quiet }
          show({
            drama: before.enemyId === 'zhuyin' ? { beat: 'shift', index } : undefined,
            frenzy: wildSpin ? ++frenzy : 0,
            drums,
            rolling: e.reels,
            suspense: e.suspense,
            cue: 'spinning',
          })
          sound('spin', undefined, e.reels.length)
          if (e.suspense !== null && drums[e.suspense]) {
            const run = drums[e.suspense]
            sound('suspense', undefined, ((run.stop - run.start) * speed) / 1000)
          }
          break
        }
        case 'land': {
          const i = e.reel
          const drum = motion.drums?.[i]
          if (drum) {
            if (i === motion.suspense) {
              await until(drum.start + (drum.stop - drum.start) * 0.706)
              sound('tooth', undefined, 5)
            }
            await until(drum.stop - 45 / speed)
            fx?.stage?.rig.hero.shrink(i)
            await until(drum.stop)
          }
          if (e.slip) {
            await wait(85)
          }
          fx?.land(e, after, motion.suspense === i)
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
          if (final) {
            if (!strike && !events.slice(index + 1).some((item) => item.type === 'spin'))
              Object.assign(visible, structuredClone(after))
            else visible.phase = 'modify'
          }
          sound('land', e.partId, drum ? (final ? 1.24 : 0.84) : 0.57, {
            from: reelPan(i, visible.reels.length),
            note: stopNote(
              visible.reels.map((x) => x.slots[x.currentIndex].partId),
              i,
            ),
          })
          if (r.blinded) sound('listen', e.partId, 0.76, { from: reelPan(i, visible.reels.length) })
          if (drum && i === motion.suspense) sound('reveal')
          if (e.coupled || e.slip)
            sound(e.slip ? 'slip' : 'gear', undefined, 1, { from: reelPan(i, visible.reels.length) })
          // Immediate resonance and the last physical notch share one visual
          // update. Retain the seat cue on its reel while revealing the result.
          if (nudge && fx && final && !e.slip && !e.coupled && events[index + 1]?.type === 'highlight') {
            seated = i
            motion = { ...quiet, contact: i, cue: 'seating' }
            break
          }
          show({
            rolling,
            contact: i,
            caption: e.slip ? '滑齿 ' + (e.slip === 1 ? '+1' : '−1') : '',
            cue: e.slip ? 'skidding' : e.coupled ? 'coupling' : 'seating',
          })
          if (final) await wait(fx ? 0 : events[index + 1]?.type === 'highlight' ? 28 : drum ? 130 : 102)
          break
        }
        case 'highlight': {
          const major = e.items.some((item) => item.kind === 'reveal')
          const tier = Number(fx?.stage?.host.dataset.tier ?? (major ? 4 : 1))
          sound('formation', undefined, tier, {
            from: 0,
            seconds: hold === 950 ? 0.192 : hold === 280 ? 0.18 : 0.762,
          })
          frame({ ...quiet, contact: seated, highlights: e.items, cue: 'resonating' }, after)
          seated = undefined
          await wait(hold ?? (major ? 182 : 108))
          break
        }
        case 'lock':
          sound(e.locked ? 'lock' : 'unlock', undefined, 1, { from: reelPan(e.reel, visible.reels.length) })
          visible.reels[e.reel] = { ...visible.reels[e.reel], locked: e.locked }
          show({})
          break
        case 'card':
          sound('card', e.cardId)
          if (after.hand.length >= before.hand.length) sound('draw')
          if (action?.type === 'card' && action.reel != null && !after.reels[action.reel].blinded) {
            const r = after.reels[action.reel]
            sound('listen', r.slots[r.currentIndex].partId, 0.24, {
              from: reelPan(action.reel, after.reels.length),
            })
          }
          if (nudge && nudge.reel != null && clock) {
            const i = nudge.reel,
              start = clock.now()
            const drum = {
              clock,
              start,
              stop: start + 235,
              steps: Math.abs(nudge.direction ?? 1),
              to: after.reels[i].slots[after.reels[i].currentIndex].partId,
            }
            show({ rolling: [i], drums: { [i]: drum }, cue: 'cast' })
          } else show({ caption: fx ? '' : cards[e.cardId].name, cue: 'cast' })
          await wait(hold ?? 175)
          break
        case 'charm':
          sound('cast', 'fox')
          show({ cue: 'charm', caption: '魅惑扰轴' })
          await wait(255)
          break
        case 'seal':
          if (previous?.type === 'evolve' && parts[previous.partId].name === e.text) break
          // The formation and interruption stamps are already in the strike
          // timeline. Post-strike status changes still get their own seal.
          if (
            strike &&
            index < events.indexOf(strike) &&
            strike.result.steps.some((s) => s.kind === (e.text === '破招' ? 'counter' : 'seal'))
          )
            break
          if (fx && action?.type === 'card' && !strike) {
            fx.stage?.label(e.text, fx.stage.anchors.get('sign'))
            sound('seal')
            break
          }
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
          if (e.result.flow.storm) {
            show({
              cue: 'calamity',
              stamp: '五德天劫',
              caption: '穿盾 +' + e.result.flow.storm + ' · 护盾 +60',
            })
            sound('formation', undefined, 5, { from: 0, seconds: 0.58 })
            await wait(hold ?? 690)
          }
          const kind = attackKind(visible, false, e.result)
          const skill =
            e.result.formation.kind === 'custom'
              ? e.result.formation.name
              : (rites[e.result.formation.recipeId ?? ''] ?? techniques[kind])
          let at = now()
          const { steps } = e.result
          fx?.windup(steps.reduce((n, b, i) => n + beatDuration(b.kind, i, steps.length), 0))
          let relicBeat = 0
          for (const [i, beat] of steps.entries()) {
            const { kind } = beat
            fx?.beat(visible, e.result, beat)
            sound('beat', kind, i, beat.relic ? { from: relicBeat++ % 2 ? 0.35 : -0.35 } : undefined)
            if (kind === 'strike') break
            const delay = beatDuration(kind, i, steps.length)
            const seal = kind === 'seal'
            show({
              beat,
              result: e.result,
              contact: undefined,
              sun: motion.sun || kind === 'sky',
              strikeStep: kind === 'part' || kind === 'repeat' ? 1 : kind === 'relic' || seal ? 2 : 3,
              cue: seal ? 'seal-hit' : 'resolving',
              stamp: seal ? beat.label : '',
              caption: '',
            })
            if (seal) {
              await until(at + 85 / speed)
              sound('seal')
            }
            at += delay / speed
            await until(at)
          }
          const { hit, total } = impactTiming('striking', e.result, visible)
          fx?.launch(visible, false, hit, e.result)
          const voice = e.result.formation.recipeId ?? kind
          if (e.result.formation.kind === 'spirit' || e.result.formation.kind === 'custom')
            sound('inhale', undefined, 1, { from: 0.18, seconds: hit / 1000 })
          sound('cast', voice, 1, { from: -0.5, to: 0.6, seconds: hit / 1000 })
          show({
            cue: 'striking',
            beat: steps.at(-1),
            result: e.result,
            strikeStep: 3,
            stamp: '',
            skill,
            caption: '',
          })
          await wait(hit)
          fx?.contact(visible, e.result)
          fx?.hit(
            false,
            e.result.hpDamage > 0 || (!!visible.enemyShield && !e.result.enemyShieldAfter),
            grade(visible, e.result),
          )
          sound('impact', voice, e.result.hpDamage >= before.enemyHp ? 1.25 : 1, { from: 0.6 })
          visible.enemyShield = e.result.enemyShieldAfter
          visible.hp = Math.min(
            before.maxHp,
            Math.max(0, visible.hp + e.result.healing - e.result.selfDamage),
          )
          const amount = e.result.hpDamage
          const started = now()
          show({
            beat: undefined,
            sun: false,
            caption: fx ? '' : amount ? '−' + amount : '挡下',
            foeHP: Math.max(0, before.enemyHp - amount),
          })
          await until(started + (total - hit) / speed)
          show({ cue: '', caption: '', skill: '' })
          if (
            bossVerses[before.enemyId] &&
            !['xingtian', 'zhuyin', 'chaos'].includes(before.enemyId) &&
            before.enemyHp > before.enemyMaxHp / 2 &&
            after.enemyHp <= before.enemyMaxHp / 2 &&
            after.enemyHp > 0
          ) {
            show({ drama: { beat: 'shift', index } })
            await wait(780)
            show({ drama: undefined })
          }
          break
        }
        case 'evolve':
          // Parallel transformations share one break and seal. Do not block
          // the next turn with one timeline per participating reel.
          if (changes[0] !== e) break
          sound('evolve')
          for (const change of changes) visible.reels[change.reel] = after.reels[change.reel]
          show({ cue: 'molting', caption: '', evolution: changes.map((c) => c.partId) })
          await wait(310)
          sound('seal')
          await wait(570)
          show({ cue: '', evolution: undefined })
          break
        case 'enemy': {
          if (strike?.result.stunned || (!e.damage && !e.blocked)) break
          const kind = attackKind(visible, true, strike?.result)
          const cue = e.name === '追击' ? 'pursuit' : 'retaliation'
          const { hit, total } = impactTiming(cue)
          sound('cast', kind, 0.78, { from: 0.6, to: -0.5, seconds: hit / 1000 })
          fx?.launch(visible, true, hit, strike?.result, kind)
          show({ cue, caption: '', incoming: e, skill: e.name })
          await wait(hit)
          if (strike) fx?.contact(visible, strike.result, e)
          fx?.hit(true, !!e.damage, 2)
          sound(e.damage ? 'impact' : 'repel', kind, 0.85, { from: -0.5 })
          visible.hp = Math.max(0, visible.hp - e.damage)
          show({ caption: fx ? '' : e.damage ? '−' + e.damage : '格挡 ' + e.blocked })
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
          const drama = !!bossVerses[before.enemyId] && (e.type === 'stage' || e.type === 'won')
          if (e.type === 'stage' && before.enemyId === 'xingtian') sound('chain')
          const mirror =
            e.type === 'stage' && before.enemyId === 'chaos' && after.stage === 2 && strike?.lineup
              ? { ...strike.lineup, spirit: strike.result.formation.recipeId }
              : undefined
          show({
            stage: after.stage,
            drama: drama ? { beat: e.type === 'stage' ? 'shift' : 'fall', index } : undefined,
            mirror,
            cue: e.type,
            caption: {
              stage: drama ? '' : '异变 · 第' + after.stage + '阶段',
              revive: '补天续命',
              won: fx ? '' : '降 伏',
              lost: '气 运 已 尽',
            }[e.type],
          })
          await wait(hold ?? (drama ? 810 : e.type === 'won' ? 485 : 595))
          if (drama) show({ drama: undefined, mirror: undefined })
      }
    }
    if (after.turn !== before.turn && after.hand.length) sound('draw')
    if (!before.pendingSpecies && after.pendingSpecies) sound('formation', undefined, 5)
    await fx?.settle(before, after)
  } finally {
    fx?.finish()
  }
}
