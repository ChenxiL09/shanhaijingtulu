import { Landscape } from './theme/SceneLayers'
import { Button, Badge, Chip, ProgressCapsule } from './kit'
import { director } from '../fx/director'
import { useRef, useLayoutEffect } from 'react'
import { sound } from './audio'
import { reelPan } from './audioScore'
import { Atmosphere } from './Atmosphere'
import { Drama } from './Drama'
import { taxed, cardSurcharge, lawGuard, mirrored, offBeat, pressureHint } from '../engine/pressure'
import { following } from '../engine/mechanics'
import { cycle } from '../engine/evaluator'
import { freeFirstLock } from '../engine/controls'
import { art, wheelKey } from './artSource'
import { memo, useMemo, useState, useEffect, type CSSProperties } from 'react'
import {
  Heart,
  LockKeyhole,
  LockKeyholeOpen,
  Shield,
  Swords,
  Sword,
  Flame,
  ChevronRight,
  X,
  BookOpen,
  HelpCircle,
} from './InkIcons'
import {
  cards,
  baseCardId,
  parts,
  axisNames,
  elementNames,
  genusNames,
  slotEnchants,
  hasEnchant,
  enemies,
  recipes,
  machines,
  rules,
} from '../data'
import { SoulPin, Drum, Rail, Crank, FoxOmen, usePull } from './Drum'
import { useEscape } from './escape'
import { matchup, foxMove } from '../engine/clash'
import './relic.css'
import { BeatLabel } from './Beats'
import { arcanaHint } from './arcanaPreview'
import './arcana.css'
import {
  canSpin,
  cardCost,
  combatReducer,
  projectCard,
  preview,
  type BattleState,
  type BattleAction,
} from '../engine/combatReducer'
import { available, currentPart, suspenseKind, evaluateFormation } from '../engine/evaluator'
import { evolutionGoal, nearestBranch } from '../engine/progression'
import type { ReelState } from '../types/game'
import { Beast, EnemyBeast, Corners, partArt, cardArt, PartLore } from './Art'
import { Molt, MoltBadge } from './Molt'
import { Ledger, forecast } from './Forecast'
import { FiveButton } from './Compass'
import { JadeLights, Ridge, Dial } from './Mechanism'
import { tier as spinTier } from '../fx/recipes/spin'
import { Roll } from './Roll'
import type { Motion } from './motion'

const nudgeDirections = (upgraded?: boolean) => (upgraded ? ([-1, 1, -2, 2] as const) : ([-1, 1] as const))
const nudgeLabel = (value: number) =>
  (value > 0 ? '后拨' : '前拨') + (Math.abs(value) === 2 ? '二格' : '一格')

import { Creature } from './Art'
import { hazardNames } from '../engine/hazards'
export type Panel =
  | 'gene'
  | 'laws'
  | 'roots'
  | 'record'
  | 'choose'
  | 'book'
  | 'map'
  | 'deck'
  | 'discard'
  | 'settings'
  | 'start'
  | 'help'
  | 'log'
  | 'reels'
  | 'draw'
type Controls = {
  act?: number
  state: BattleState
  readout?: ReturnType<typeof preview>
  play: (action: BattleAction) => void
  open: (panel: Panel) => void
  notify: (text: string) => void
  motion: Motion
  busy: boolean
  speed: number
  simple?: boolean
  inspect?: (type: 'cost' | 'attack' | null, pin?: boolean) => void
  lesson?: number
  goal?: string
  warning?: string
  tier?: number
}
const actions = ['点击或下拉轮盘，唤醒本命兽', '可点选部位锁定，重转其余部位', '使用手牌改命，或直接出击']
const format = (n: number) => +n.toFixed(2)
const badge = { mixed: '凡', pair: '同', pure: '纯', cycle: '生', spirit: '真', custom: '灵' }

export const Gauge = ProgressCapsule

type Readings = Controls & { readout: ReturnType<typeof preview> }

function Receipt({ state: s, motion, readout, open, inspect }: Readings) {
  const { formation: f, damage, shield, hpDamage, clash } = readout
  const blind = s.reels[0].blinded && !motion.result
  const waiting = s.phase === 'initial' && !motion.result
  const obscure = blind || waiting || !!motion.rolling.length
  const subtotal =
    motion.beat && motion.beat.kind !== 'strike'
      ? readout.steps.slice(0, readout.steps.indexOf(motion.beat) + 1)
      : null
  const total = (key: 'attack' | 'shield', end: number) =>
    subtotal ? subtotal.reduce((sum, b) => sum + (b[key] ?? 0), 0) : end
  const effect = waiting
    ? '转动造化轮，拼合本命兽'
    : blind
      ? '听声辨形'
      : s.enemyId === 'chaos' && f.recipeId
        ? s.stage === 1
          ? '古方倍率减半 · 终结技保留'
          : readout.reflected
            ? '旧方伤×0.2，双克免镜反'
            : '古方未入镜 · 终结技保留'
        : f.recipeId
          ? s.campaign && f.recipeId === 'fuzhu'
            ? '回复4气运，敌方下回合攻击减半。'
            : recipes[f.recipeId].description
          : f.description
  return (
    <button
      className={'receipt ' + f.kind}
      aria-label="查看攻防与倍率明细"
      data-inspect={effect}
      onClick={() => (obscure ? open('book') : inspect?.('attack', true))}
    >
      <span className="shape-name" style={f.name.length > 5 && !obscure ? { fontSize: 30 } : undefined}>
        {waiting ? '本命兽' : blind ? '无相' : f.name}
        {!waiting && <i className="seal">{blind ? '隐' : badge[f.kind]}</i>}
      </span>
      <Gauge
        hp={s.hp}
        max={s.maxHp}
        loss={obscure || motion.result ? 0 : Math.max(0, s.hp - clash.hpAfter)}
      />
      <span className="vital">
        <Heart size={21} /> 气运{' '}
        <strong>
          <Roll value={s.hp} /> <small>/ {s.maxHp}</small>
        </strong>
      </span>
      <span className="predictions">
        <span className="meter hit">
          <Swords size={22} />攻{' '}
          <strong>
            {obscure ? '–' : <Roll value={total('attack', damage)} speed={motion.beat ? 6 : 2} />}
          </strong>
        </span>
        <span className="meter guard">
          <Shield size={22} />盾{' '}
          <strong>
            {obscure ? '–' : <Roll value={total('shield', shield)} speed={motion.beat ? 6 : 2} />}
          </strong>
        </span>
        {!obscure && <Badge className="mult-badge">×{format(readout.mult)}</Badge>}
      </span>
      {!obscure && damage !== hpDamage && <Chip className="net">实伤 {Math.min(s.enemyHp, hpDamage)}</Chip>}
      <Chip className="effect">{effect}</Chip>
    </button>
  )
}

const traits: Record<string, string> = {
  xingxing: '受伤后下回合少转一次',
  lushu: '长鸣蓄盾，下一招冲锋',
  yulu: '留一转或相生穿雨幕',
  cangfeng: '收翼留转，展翼重转',
  gudiao: '偶数回合塞入腐骨',
  gudiaoElite: '偶数回合塞入腐骨',
  fox: '出击前拨歪未锁目标',
  xingtian: '断首强化躯，半血披甲',
  qiongqi: '纯血生盾，杂交克敌',
  baihu: '先蓄盾，后猛扑',
  zheng: '横扫后冲撞附盾',
  dijiang: '偶数回合盲转',
  taotie: '连锁同槽会被吞噬',
  luwu: '奉律则破招，伤害翻倍',
  xuanwu: '玄甲蓄盾，蛇击穿盾',
  zhuyan: '撼地后飞石重击',
  zhujian: '裂吼破多锁，双克免',
  fei: '水木交替，克敌免疫',
  qitu: '三首齐攻，锁翼截击',
  xiangliu: '吐息接洪流护体',
  gonggong: '次回合起逆序结算',
  zhuyin: '每转交换昼夜',
  chaos: '古方减半，自创增幅',
}
function Opponent({ state: s, motion, tier = 2 }: Controls) {
  const e = enemies[s.enemyId]
  const foeHP = motion.foeHP ?? s.enemyHp
  const description = s.rival?.name ?? e.name
  return (
    <div className="foe" data-inspect={description}>
      {s.enemyShield > 0 && <i className="jade-shell" />}
      {s.rival ? (
        <Creature
          stage
          tier={4}
          ids={s.rival.partIds}
          moodState={foeHP <= s.enemyMaxHp * 0.35 ? 'cracked' : ''}
        />
      ) : (
        <EnemyBeast
          stage
          id={s.enemyId}
          moodState={
            foeHP <= s.enemyMaxHp * 0.35 ||
            s.stage > 1 ||
            motion.stage ||
            (motion.result && s.enemyShield > 0 && motion.result.enemyShieldAfter === 0)
              ? 'cracked'
              : undefined
          }
          intent={s.intent.name}
          tier={
            e.rank === 'boss'
              ? Math.min(4, tier + 1)
              : e.rank === 'elite'
                ? Math.min(4, Math.max(2, tier + 1))
                : tier
          }
        />
      )}
    </div>
  )
}

function Enemy({ state: s, motion, open, readout: p }: Readings) {
  const e = enemies[s.enemyId]
  const description = s.rival
    ? s.rival.name + ' · ' + s.intent.description
    : e.name + '　' + e.description + '　' + pressureHint(s)
  const c = p.clash
  const isBlind = s.reels[0].blinded && !motion.result
  const initial = s.phase === 'initial'
  const reveal = !initial && !isBlind && !motion.rolling.length
  const stage = s.stage > 1 ? ' · ' + ['', '一', '二', '三'][s.stage] + '阶' : ''
  const alert =
    reveal && s.campaign && p.lawMet
      ? '律令已成 · ' + (s.law === 'cycle' ? '五行相生' : '护盾达标')
      : reveal && s.campaign && s.enemyId === 'chaos' && s.stage > 1 && p.stunned
        ? '镜面已破 · 反击中断'
        : s.swallowed > 0
          ? '夺回轮槽 · 还差 ' + s.swallowed
          : c.warning
  const foeHP = motion.foeHP ?? s.enemyHp
  return (
    <>
      {s.shadow.length > 0 && (
        <div className="shadow" key={s.turn}>
          <span>{s.intent.description}</span>
          <div>
            {s.shadow.map((r, i) => (
              <div
                className={
                  reveal && s.campaign && i < 3 && mirrored(s, i)
                    ? s.reels[i].locked
                      ? 'grounded'
                      : 'echo-match'
                    : ''
                }
                key={r.axis}
              >
                <img src={partArt(currentPart(r).id)} alt="" />
                <span>{currentPart(r).name}</span>
              </div>
            ))}
          </div>
        </div>
      )}
      <button
        data-inspect={[
          description,
          alert,
          traits[e.id],
          s.sigil && s.turn === 1 ? '劫印 · 转尽失 8，双克免' : '',
        ]
          .filter(Boolean)
          .join(' · ')}
        className={'villain' + (alert || s.sigil ? ' marked' : '')}
        onClick={() => open('log')}
        aria-label="敌方意图与交战记录"
      >
        <div className="cap">
          {s.rival
            ? s.rival.kind === 'duel'
              ? '以兽会友'
              : s.rival.kind === 'invasion'
                ? '宿业拦路'
                : '焦土隐劫'
            : e.rank === 'boss'
              ? '镇卷之神'
              : e.rank === 'elite'
                ? '劫云精英'
                : '凡兽拦路'}
          {stage}
        </div>
        <div className="foe-name">
          {s.rival ? <span className="rival-name">{s.rival.name}</span> : e.name}
          <i className={'sigil ' + c.element}>{elementNames[c.element]}</i>
        </div>
        <Gauge
          hp={foeHP}
          max={s.enemyMaxHp}
          loss={
            s.phase === 'modify' && !s.reels[0].blinded && !motion.result && !motion.rolling.length
              ? p.hpDamage
              : 0
          }
        />
        <div className="hp">
          <Roll value={foeHP} /> <small>/ {s.enemyMaxHp}</small>
          {s.enemyShield > 0 && (
            <span className="guard">
              {' '}
              <Shield size={18} /> <Roll value={s.enemyShield} />
            </span>
          )}
        </div>
        <div
          data-broken={(reveal && p.stunned) || undefined}
          className={'intent' + (s.intent.shield > 0 ? ' split' : '')}
        >
          <Sword size={27} />
          <span>{s.intent.name}</span>{' '}
          <strong>
            {reveal && p.stunned ? (
              '已破'
            ) : (
              <Roll value={c.volleys && reveal ? c.incoming : s.intent.attack} />
            )}
          </strong>
          {s.intent.shield > 0 && (
            <b className="guard">
              <Shield size={18} />
              <Roll value={s.intent.shield} />
            </b>
          )}
        </div>
        <div className={'duel ' + (!reveal ? '' : c.advantage.length ? 'good' : c.pierce ? 'danger' : '')}>
          {reveal
            ? p.stunned && !c.interrupted
              ? '已打断本回合反击'
              : c.hint
            : '首躯尾 · ' + elementNames[c.weakTo] + '克敌，双克破招'}
        </div>
        {alert && <div className="alert">{alert}</div>}
        {!alert && reveal && c.next && <div className="foretell">下招　{c.next}</div>}
        <div className="enemy-skill">
          {s.hazard
            ? hazardNames[s.hazard] +
              (s.hazard === 'theft'
                ? ' · 余转化攻盾'
                : s.chain
                  ? ' · 余' + (s.chain.until - s.turn + 1) + '回'
                  : '')
            : s.rival
              ? s.intent.description.split(' · ')[0]
              : traits[e.id]}
        </div>
        {s.sigil && s.turn === 1 && <strong className="seal-risk">劫印 · 转尽失 8，双克免</strong>}
        <div className="tip">
          {s.intent.description !== e.description ? s.intent.description : '查看下一招与过往交锋'}
          <br />
          点击查看战报
        </div>
      </button>
    </>
  )
}

export function PartInfo({ reel: r, state: s }: { reel: ReelState; state: BattleState }) {
  const slot = r.slots[r.currentIndex]
  const p = parts[slot.partId]
  if (r.blinded) return <div>盲转中，留意五行微光。</div>
  return (
    <>
      <div className="part-info-title">
        {p.name}{' '}
        <small>
          {elementNames[p.element]} · {genusNames[p.genus]}
        </small>
      </div>
      <div>
        攻 {p.baseAttack + slot.permAttackBonus}　盾 {p.baseShield + slot.permShieldBonus}　倍率 +
        {format(p.addMult + slot.permMultBonus)}
      </div>
      {p.description && (
        <div>
          <PartLore id={p.id} />
        </div>
      )}
      {p.tier !== 'junk' && (
        <div className="guard">
          {
            {
              head: '锁首 · 破除轻招护体',
              body: '锁躯 · 解除护盾倍率上限',
              tail: '锁尾 · 阻止敌招穿盾，仍须备盾',
              wing: '锁翼 · 抵消一段追击',
              aura: '锁象 · 稳固天象，场地反伤减半',
            }[r.axis]
          }
        </div>
      )}
      {slotEnchants(slot).map((e) => (
        <div key={e.id} className="guard">
          {e.name} · {e.description}
        </div>
      ))}
      {p.evolutions?.map((b) => (
        <div className="evolve" key={b.targetPartId}>
          {b.branchName} → {parts[b.targetPartId].name}　{slot.evolutionProgress[b.targetPartId] ?? 0}/
          {evolutionGoal(s, b)}
        </div>
      ))}
      {slot.tempDisabledTurns ? (
        <div>饕餮吞槽中 · 还需 {s.captive?.[slot.uid] ?? s.swallowed} 伤害</div>
      ) : null}
    </>
  )
}

const Pearls = memo(function Pearls({ chain }: { chain: BattleState['crossTurn']['elementChain'] }) {
  const next = chain.length ? following(chain.at(-1)) : null
  const order = cycle.map((_, i) => cycle[(cycle.findIndex((e) => e === (chain[0] ?? 'wood')) + i) % 5])
  return (
    <div
      className="virtues"
      data-inspect="五德终始｜首躯尾按纯血、相生尾行、最高攻判定。连生三德下回气转各一，五德穿盾四分之一并加盾60。"
    >
      {order.map((e, i) => (
        <i key={e} className={'sigil ' + e + (i < chain.length ? ' lit' : i === chain.length ? ' due' : '')}>
          {elementNames[e]}
        </i>
      ))}
      <b>{next ? '宜' + elementNames[next] : '五德'}</b>
    </div>
  )
})
function Cog({ left }: { left: number }) {
  return (
    <svg aria-hidden className="cog" style={{ left: left + '%' }} viewBox="-24 -24 48 48">
      <g>
        {Array.from({ length: 10 }, (_, i) => (
          <path key={i} transform={'rotate(' + i * 36 + ')'} d="M-4-13L-3-22H3L4-13Z" />
        ))}
        <circle r="16" />
        <circle r="10" fill="#393024" />
        <path d="M-4-4H4V4H-4Z" />
      </g>
    </svg>
  )
}
function Reels({
  state: s,
  play,
  motion,
  notify,
  busy,
  simple,
  warning,
  readout: now,
  listening,
  aim,
  choosing,
  onAxis,
}: Readings & {
  aim: number | null
  choosing: boolean
  onAxis: (i: number) => void
  listening: ReturnType<typeof suspenseKind>
}) {
  const choices = useMemo(
    () =>
      aim == null
        ? []
        : s.reels.map((r, reel) => {
            if (!available(r)) return null
            const { after, result } = projectCard(s, { type: 'card', index: aim, reel })
            return after === s ? null : result
          }),
    [s, aim],
  )
  const [detail, showDetail] = useState(-1)
  const duel = useMemo(() => matchup(s), [s])
  // Charm checks 白泽 before moving the face. It may itself complete 白泽.
  const omen = useMemo(
    () => (!busy && s.enemyId === 'fox' && evaluateFormation(s).recipeId !== 'baize' ? foxMove(s) : null),
    [s, busy],
  )
  const starter = s.phase === 'initial'
  const hint = useMemo(() => {
    if (motion.rolling.length) return motion.suspense !== null ? '一轴定局' : '造化流转'
    if (busy) return motion.beat?.label ?? motion.skill ?? '造化流转'
    if (starter)
      return s.turn === 1
        ? actions[0]
        : '迎战' + s.intent.name + '　·　留意' + elementNames[duel.weakTo] + '系部位'
    if (s.reels[0].blinded) return '帝江盲转 · 听声辨形'
    if (warning) return warning
    if (omen && !omen.prevented)
      return '锁住' + axisNames[s.reels[omen.reel].axis] + '轴可防魅惑　·　预览已计入干扰'
    if (offBeat(s, now.formation.kind)) return s.turn % 2 ? '留1灵气或改用自创真灵' : '用尽转数或改用自创真灵'
    if (now.reflected) return '旧方伤×0.2、反12 · 换方或双克'
    if (listening === 'counter' && canSpin(s))
      return '首躯尾 · 差一处' + elementNames[duel.weakTo] + '系打断重击'
    if (now.clash.lethal) return '此击后气运将尽　·　可用双克破招或补盾'
    if (now.formation.kind === 'spirit' || now.formation.kind === 'custom')
      return '真灵已成 · ' + now.formation.name
    if (now.hpDamage >= s.enemyHp && s.enemyId !== 'chaos') return '此击可降伏' + enemies[s.enemyId].name
    if (now.clash.interrupted) return '双克破招 · 敌人本回合无法反击'
    if (now.clash.pierce) return '敌招穿盾　·　锁尾或首躯尾拼入' + elementNames[duel.weakTo] + '系消解'
    if (now.clash.guarded)
      return (
        (available(s.reels[0]) ? '锁首或首躯尾用' : '首躯尾用') + elementNames[duel.weakTo] + '系可破护体'
      )
    if (now.clash.shieldCap && now.mult > now.clash.shieldCap && now.clash.loss > 0)
      return '护盾倍率受限　·　锁躯可解除限制'
    if (listening !== null && canSpin(s))
      return listening === 'custom' ? '旧灵听牌 · 再转可唤回冠名真灵' : '真灵听牌 · 重转有望唤出真灵'
    const nudge = s.hand.findIndex((id, i) => baseCardId(id) === 'nudge' && cardCost(s, i) <= s.energy)
    if (nudge !== -1) {
      for (const [i, r] of s.reels.slice(0, 3).entries()) {
        if (!available(r)) continue
        for (const direction of nudgeDirections(cards[s.hand[nudge]].upgraded)) {
          const [variant] = combatReducer(s, { type: 'card', index: nudge, reel: i, direction })
          const f = preview(variant).formation
          if (f.kind === 'spirit')
            return '拨云见日 · ' + axisNames[r.axis] + '轴' + nudgeLabel(direction) + '可成' + f.name
        }
      }
    }
    if (now.clash.loss && canSpin(s)) return '反击将损失 ' + now.clash.loss + ' 气运　·　可锁轴重转或补盾'
    return actions[canSpin(s) ? 1 : 2]
  }, [s, motion, warning, busy, starter, listening, now])
  const pull = usePull<HTMLDivElement>(!starter || busy, simple, () => play({ type: 'spin' }))
  const lock = (i: number) => {
    if (starter) return
    if (!s.freeLocks && !freeFirstLock(s) && !s.reels[i].locked)
      return notify('锁魂钉已用尽，试试「镇魂锁」或解开一轴')
    play({ type: 'lock', reel: i })
  }
  return (
    <div
      {...pull}
      data-tier={starter || s.reels.some((r) => r.blinded) ? 0 : spinTier(now, motion.highlights ?? [])}
      data-tense={(motion.suspense !== null && motion.rolling.length === 1) || undefined}
      className={'wheel-bed count' + s.reels.length + (s.reversed !== !!s.spell.invert ? ' tilted' : '')}
    >
      <div className="instruction">
        <Ridge />
        {!!(motion.frenzy || s.next.spins < 0) && (
          <svg className="fractured-beam" viewBox="0 0 960 48" aria-hidden>
            {Array.from({ length: motion.frenzy || 3 }, (_, i) => (
              <path
                key={i}
                transform={'translate(' + [97, 780, 211][i] + ')'}
                d="M-32 9L14 21 -7 28 35 43 23 34 69 39"
                stroke="#f65532"
                strokeWidth="3"
                fill="none"
              />
            ))}
          </svg>
        )}
        <b>
          {starter
            ? '造化初开'
            : s.reels.some((r) => r.blinded)
              ? '无相'
              : motion.rolling.length
                ? '轮转中'
                : now.formation.name}
        </b>
        <div>
          {s.overloadMult > 0
            ? '过载 +' + s.overloadMult + '　·　' + (s.relics.includes('oil') ? '寒铁免滑' : '滑齿险 25%')
            : s.rerollsThisTurn === 2 && canSpin(s)
              ? '再转过载 +0.8　·　' + (s.relics.includes('oil') ? '寒铁免滑' : '滑齿险 25%')
              : hint}
        </div>
      </div>
      <div className={'reels' + (s.overloadMult > 0 ? ' overheating' : '')}>
        <Rail />
        {s.chain && (
          <svg
            className="iron-chain"
            aria-label="铁索连轴"
            viewBox="0 0 140 26"
            style={{ left: (s.chain.pair[1] * 100) / s.reels.length + '%' }}
          >
            {Array.from({ length: 7 }, (_, i) => (
              <rect
                key={i}
                x={2 + i * 18}
                y={i % 2 ? 9 : 4}
                width={27}
                height={i % 2 ? 8 : 18}
                rx="7"
                fill="none"
                stroke={i % 2 ? '#dfbd7a' : '#917956'}
                strokeWidth={5}
              />
            ))}
          </svg>
        )}
        {s.relics.includes('gears') && [1, 2].map((i) => <Cog key={i} left={(i * 100) / s.reels.length} />)}
        {!!(s.crossTurn?.storedMult || s.spell.hold || s.millMult) && (
          <span className="stored">
            {s.spell.hold
              ? '蛰伏 · 封气 +' + format(now.flow.stored)
              : s.crossTurn?.storedMult
                ? '封气 +' + format(s.crossTurn.storedMult)
                : '石磨 +' + format(s.millMult)}
          </span>
        )}
        {s.reels.map((r, i) => {
          const p = currentPart(r),
            slot = r.slots[r.currentIndex]
          const rolling = motion.rolling.includes(i)
          const broken = r.brokenTurns > 0
          const hidden = broken || r.blinded
          const listen = () => {
            showDetail(i)
            if (r.blinded && !broken && !rolling && !busy && !starter)
              sound('listen', p.id, 1, { from: reelPan(i, s.reels.length) })
          }
          const shift =
            !starter && !hidden && !busy && omen?.reel === i && !omen.prevented
              ? r.slots[omen.slot].partId
              : null
          const special = r.tempWildThisTurn || hasEnchant(slot, 'omni_pattern')
          return (
            <button
              className={[
                'reel',
                choices[i] ? 'axis-choice' : '',
                r.tempWildThisTurn ? 'rainbow' : '',
                s.spell.etchedUid === slot.uid ? 'frosted' : '',
                slot.permAttackBonus && slot.permShieldBonus ? 'blood-seam' : '',
                shift ? 'charmed' : '',
                motion.contact === i ? 'seated' : '',
                !starter && !hidden && !rolling && duel.advantage.includes(i) ? 'counter-axis' : '',
                !starter && !hidden && !rolling && !duel.advantage.length && duel.disadvantage.includes(i)
                  ? 'vulnerable'
                  : '',
                hidden ? 'blind-face' : p.element,
                !hidden ? 'tier-' + p.tier : '',
                r.locked ? 'locked' : '',
                motion.beat?.reel === i ? 'beat-lit' : '',
                rolling ? 'rolling' : '',
                motion.suspense === i ? 'suspense' : '',
                hidden ? 'broken' : '',
              ].join(' ')}
              key={r.axis}
              onMouseEnter={listen}
              onMouseLeave={() => showDetail(-1)}
              onFocus={listen}
              onBlur={() => showDetail(-1)}
              data-inspect={
                hidden
                  ? '部位已遮蔽'
                  : p.name +
                    '　' +
                    elementNames[p.element] +
                    ' · ' +
                    genusNames[p.genus] +
                    '　攻 ' +
                    (p.baseAttack + slot.permAttackBonus) +
                    '　盾 ' +
                    (p.baseShield + slot.permShieldBonus) +
                    '　倍率 +' +
                    format(p.addMult + slot.permMultBonus) +
                    '　' +
                    (p.description ?? p.loreFragment) +
                    (shift ? '　魅惑将偏至' + parts[shift].name + '，锁此轴可免' : '') +
                    slotEnchants(slot)
                      .map((e) => '　' + e.name + ' · ' + e.description)
                      .join('')
              }
              disabled={choosing ? !choices[i] : (!starter && !available(r)) || busy}
              onClick={() => (choosing ? onAxis(i) : lock(i))}
              aria-label={
                axisNames[r.axis] +
                '轴' +
                (r.locked ? '解锁' : '锁定') +
                (shift ? '，魅惑将偏至' + parts[shift].name : '')
              }
              aria-pressed={r.locked}
            >
              <JadeLights />
              {choosing && choices[i] && (
                <span className="axis-preview">
                  {s.reels[0].blinded ? (
                    '无相 · 可选'
                  ) : (
                    <>
                      攻 {choices[i].damage}　盾 {choices[i].shield}
                      <br />
                      击后气运 {choices[i].clash.hpAfter}
                    </>
                  )}
                </span>
              )}
              {!hidden && (
                <span className="axis-charms">
                  {r.locked && s.spell.bind && <b>+50%</b>}
                  {s.spell.bellAxis === r.axis && <b>钟</b>}
                  {!!(slot.permAttackBonus || slot.permShieldBonus) && (
                    <b>
                      ↑{slot.permAttackBonus}/{slot.permShieldBonus}
                    </b>
                  )}
                </span>
              )}
              {motion.suspense === i && <i className="suspense-ring" />}
              {motion.beat?.reel === i && <BeatLabel key={motion.beat.pass} step={motion.beat} />}
              {r.locked && <SoulPin />}
              {r.blinded && !broken && !starter && <span className="blind-halo" />}
              <div className="axis">{axisNames[r.axis]}</div>
              <div className="window">
                {!hidden &&
                  ([-1, 1] as const).map((direction) => {
                    const part = r.slots[(r.currentIndex + direction + r.slots.length) % r.slots.length]
                    return (
                      <div
                        key={direction}
                        aria-hidden="true"
                        className={'neighbour ' + (direction === -1 ? 'above' : 'below')}
                      >
                        {part.tempDisabledTurns ? (
                          '封'
                        ) : (
                          <>
                            <img alt="" src={partArt(part.partId)} />
                            {parts[part.partId].name}
                          </>
                        )}
                      </div>
                    )
                  })}
                <div className="face" key={slot.uid + slot.partId}>
                  {hidden ? (
                    <span className="hidden-mark">{broken ? '断' : '？'}</span>
                  ) : (
                    <img className={'art-' + p.id + ' tier-' + p.tier} alt={p.name} src={partArt(p.id)} />
                  )}
                  <span className="part-label">
                    <b className={p.name.length >= 4 ? 'long' : ''}>
                      {hidden
                        ? broken
                          ? s.enemyId === 'xingtian' && i === 0
                            ? '断首'
                            : '封' + axisNames[r.axis]
                          : '盲转'
                        : p.name}
                    </b>
                    <small>
                      {hidden ? (
                        broken ? (
                          '余 ' + r.brokenTurns + ' 回合'
                        ) : (
                          '无相'
                        )
                      ) : (
                        <>
                          <i>{special ? '灵' : elementNames[p.element]}</i>
                          {r.tempWildThisTurn ? '百搭' : genusNames[p.genus]}
                        </>
                      )}
                    </small>
                    {!hidden && (
                      <span className="axis-stats">
                        <em>攻 {p.baseAttack + slot.permAttackBonus}</em>
                        <em>盾 {p.baseShield + slot.permShieldBonus}</em>
                      </span>
                    )}
                  </span>
                </div>
                <Drum reel={r} run={rolling ? motion.drums?.[i] : undefined} simple={!!simple} />
              </div>
              {!hidden && !starter && !busy && <MoltBadge state={s} slot={slot} />}
              {shift && omen && <FoxOmen id={shift} direction={omen.direction} />}
              <div className="lock-row">
                {!hidden && !starter && !busy && duel.advantage.includes(i) && (
                  <b className="counter-tag">克</b>
                )}
                {r.locked ? <LockKeyhole size={17} /> : <LockKeyholeOpen size={17} />}
                {broken ? '损坏' : r.locked ? '已锁' : '锁定'}
                {!hidden &&
                  !slot.tempDisabledTurns &&
                  slot.enchant === 'none' &&
                  (s.enemyId !== 'taotie' || s.previousLocks?.[i] !== slot.uid) && (
                    <small>{['破护体', '保全盾', '防穿盾', '截追击', '减反伤'][i]}</small>
                  )}
                {s.enemyId === 'taotie' && s.previousLocks?.[i] === slot.uid && <small>再锁将吞</small>}
                {!hidden && slot.enchant !== 'none' && (
                  <small className={slot.extraEnchant ? 'twin-mark' : ''}>
                    {slotEnchants(slot).map((e) => (
                      <span key={e.id}>{e.name}</span>
                    ))}
                  </small>
                )}
              </div>
              {!busy && !choosing && detail === i && (
                <div className="tip">
                  <PartInfo reel={r} state={s} />
                </div>
              )}
            </button>
          )
        })}
      </div>
    </div>
  )
}

function Resources({ state: s, open }: Controls) {
  return (
    <div className="resources">
      <button aria-label="查看全部轮槽" className="machine" onClick={() => open('reels')}>
        <Dial />
        {machines[s.machineId].name}
        <ChevronRight size={19} />
      </button>
      {taxed(s) && (
        <div
          className={'oath ' + (cardSurcharge(s) || lawGuard(s) ? 'hot' : '')}
          title={
            s.machineId === 'fox'
              ? '青丘免疫连牌加费，陆吾仍会叠盾。'
              : '精英、首领每回合第 4 张起，每张多耗 1 灵气。锁魂钉不计张数。'
          }
        >
          {lawGuard(s) ? '陆吾叠盾 +18 · ' : '本回合 ' + (s.spell.casts ?? 0) + ' 张 · '}
          {s.machineId === 'fox' ? '青丘免加费' : cardSurcharge(s) ? '灵气 +1 费' : '第 4 张起 +1 费'}
        </div>
      )}
      <div className="mana" data-many={s.energy > 5 || undefined}>
        <Flame fill="currentColor" />
        灵气{' '}
        <span>
          {Array.from({ length: Math.min(5, Math.max(s.energy, rules.energy)) }, (_, i) => (
            <i className={i < s.energy ? 'lit' : ''} key={i} />
          ))}
        </span>
        <strong>{s.energy}</strong>
      </div>
      {s.spell.bank?.energy ? (
        <span className="bank-stamp">
          {s.spell.bank.energy > 0 ? '春种 +' : '欠气 '}
          {s.spell.bank.energy}
        </span>
      ) : null}
      <div className="pins">
        <LockKeyhole />
        锁魂钉 {freeFirstLock(s) && <small className="pin-gift">首锁免钉</small>}
        <strong>{s.freeLocks}</strong>
      </div>
      {s.campaign &&
      ((s.spell.bank?.energy ?? 0) < 0 ||
        (s.turn === 1 && s.log.some((line) => line.startsWith('偿还透支')))) ? (
        <button className="guide debt-note" onClick={() => open('help')}>
          {(s.spell.bank?.energy ?? 0) < 0 ? '下回合 · 灵气 ' + s.spell.bank!.energy : '本战已偿还透支'}
        </button>
      ) : (
        <button className="guide" onClick={() => open('help')}>
          <HelpCircle size={19} /> 玩法指引
        </button>
      )}
    </div>
  )
}

function Pile({ label, count, onClick }: { label: string; count: number; onClick: () => void }) {
  return (
    <button className="pile" onClick={onClick}>
      <div>
        <Corners />
        <img src={art('wheel')} alt="" />
        <b>{count}</b>
      </div>
      {label}
    </button>
  )
}

export function cardType(id: string) {
  const c = cards[id]
  return c.targetType === 'enemy'
    ? '制敌'
    : c.targetType === 'single_reel'
      ? '调轴'
      : c.targetType === 'two_reels' || ['triple', 'gather', 'hibernate', 'unseal'].includes(c.scriptKey)
        ? '御兽'
        : '运筹'
}
function emphasis(text: string) {
  return text
    .split(/([+×]?\d+(?:\.\d+)?%?|灵气|护盾|攻击|锁定|倍率)/g)
    .map((v, i) => (i % 2 ? <b key={i}>{v}</b> : v))
}
export function CardFace({ id, cost }: { id: string; cost: number }) {
  const text = cards[id].description
  // A short two-clause effect can break at punctuation without shortening it.
  const split = text.length <= 17 ? /^(.{3,8}?[，。])(.{3,9})$/.exec(text) : null
  return (
    <>
      <span aria-hidden className={'ribbon ' + cards[id].rarity}>
        {cardType(id)}
      </span>
      {cards[id].exhaust && <span className="burn-seal">耗尽</span>}
      <div className="card-image engraved" style={{ backgroundImage: 'url(' + cardArt(id) + ')' }} />
      <div className={'card-title' + (cards[id].upgraded ? ' tempered-title' : '')}>
        {cards[id].upgraded ? (
          <>
            {cards[baseCardId(id)].name}
            <em>+</em>
          </>
        ) : (
          cards[id].name
        )}
      </div>
      <span className="cost">{cost}</span>
      <div
        className={
          'card-info ' +
          (cards[id].description.length > 26
            ? 'dense compact'
            : cards[id].description.length > 17
              ? 'dense'
              : '')
        }
      >
        {split ? (
          <span>
            {emphasis(split[1])}
            <span className="clause">{emphasis(split[2])}</span>
          </span>
        ) : (
          emphasis(text)
        )}
      </div>
    </>
  )
}

type CardAction = Extract<BattleAction, { type: 'card' }>
const HandFace = memo(CardFace)

function Target({
  s,
  index,
  play,
  close,
}: {
  s: BattleState
  index: number
  play: (a: CardAction) => void
  close: () => void
}) {
  const card = cards[s.hand[index]]
  const id = card.scriptKey
  const note = arcanaHint(s, index)
  const [tab, select] = useState(s.reels.findIndex(available))
  function status(r: ReelState) {
    if (r.brokenTurns > 0)
      return (
        <em className="axis-state severed">
          {r.axis === 'head' && s.enemyId === 'xingtian' ? '已断首' : '已封'}
        </em>
      )
    if (r.locked) return <em className="axis-state">已锁</em>
    if (!available(r)) return <em className="axis-state severed">已吞</em>
  }
  function option(opts: Partial<CardAction>, label: string, partId?: string) {
    const a: CardAction = { type: 'card', index, ...opts }
    const { after, result: res } = projectCard(s, a)
    const blind = s.reels[0].blinded
    const axis = opts.reel == null ? null : s.reels[opts.reel]
    const badge = axis && id !== 'nudge' && id !== 'pick' ? status(axis) : null
    const growth =
      axis && id === 'foxGuide' && !blind && after !== s
        ? nearestBranch(s, axis.slots[axis.currentIndex])
        : undefined
    return (
      <button
        className={badge ? 'has-axis-state' : undefined}
        disabled={after === s || (!!axis && !available(axis))}
        key={JSON.stringify(opts)}
        onClick={() => play(a)}
      >
        {partId && !blind && <img className={'art-' + partId} alt="" src={partArt(partId)} />}
        <strong>
          {label}
          {badge}
        </strong>
        <span>{partId && !blind ? parts[partId].name : blind ? '无相' : null}</span>
        {!blind && id === 'foxGuide' && after !== s && (
          <span className="arcana-roll">
            {growth
              ? '→ ' +
                parts[growth.branch.targetPartId].name +
                ' · ' +
                (growth.count + Number(card.params!.steps) >= growth.goal
                  ? '即刻蜕变'
                  : growth.count + Number(card.params!.steps) + '/' + growth.goal)
              : '已臻化境 · 只抽牌'}
          </span>
        )}
        {!blind && id === 'almanac' && after !== s && (
          <span className="arcana-roll">
            {after.reels.map((r) => (r.brokenTurns ? '断' : currentPart(r).name)).join(' · ')}
          </span>
        )}
        {!blind && after !== s && (
          <p>
            {res.formation.name}
            <br />
            <Swords size={17} /> {res.damage}　<Shield size={17} /> {res.shield}
            <br />
            <span className={res.clash.lethal || res.clash.hpAfter < s.hp ? 'hit' : 'guard'}>
              {after.phase === 'lost' || res.clash.lethal ? '气运耗尽' : '击后气运 ' + res.clash.hpAfter}
            </span>
          </p>
        )}
      </button>
    )
  }
  return (
    <div className="veil" onClick={close}>
      <div className={'modal target target-' + id} onClick={(e) => e.stopPropagation()} role="dialog">
        <Corners />
        <button className="close" aria-label="取消出牌" onClick={close}>
          <X />
        </button>
        <h2>{card.name}</h2>
        <p>
          {card.description}
          {note && id !== 'almanac' && <>　·　{note.text}</>}
        </p>
        {id === 'pick' && (
          <div className="tabs">
            {s.reels.map((r, i) => (
              <button
                key={r.axis}
                className={tab === i ? 'on' : ''}
                onClick={() => select(i)}
                disabled={!available(r)}
              >
                {axisNames[r.axis]}轴{status(r)}
              </button>
            ))}
          </div>
        )}
        <div className="option-row">
          {id === 'gather'
            ? (['attack', 'shield'] as const).map((choice) =>
                option({ choice }, (choice === 'attack' ? '攻' : '盾') + ' +' + card.params!.bonus),
              )
            : id === 'pick'
              ? s.reels[tab]?.slots.map((slot, i) =>
                  option({ reel: tab, slot: i }, '第 ' + (i + 1) + ' 槽', slot.partId),
                )
              : s.reels.map((r, i) => {
                  const label = axisNames[r.axis] + '轴'
                  if (id !== 'nudge') return option({ reel: i }, label, currentPart(r).id)
                  return (
                    <div className={'nudge-col' + (card.upgraded ? ' tempered-nudge' : '')} key={i}>
                      <div>
                        {label} · {r.blinded ? '无相' : currentPart(r).name}
                        {status(r)}
                      </div>
                      {nudgeDirections(card.upgraded).map((direction) =>
                        option(
                          { reel: i, direction },
                          card.upgraded ? nudgeLabel(direction) : direction === 1 ? '后拨' : '前拨',
                          r.slots[
                            (r.currentIndex + r.slots.length + (direction % r.slots.length)) % r.slots.length
                          ].partId,
                        ),
                      )}
                    </div>
                  )
                })}
        </div>
      </div>
    </div>
  )
}

export function Battle(props: Controls) {
  const { state: s, play, open, busy, notify, motion } = props
  const host = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => director.mount(host.current!.closest<HTMLElement>('.game')!), [])
  useEffect(() => {
    if (!busy) director.prepare(s)
  }, [busy, s])
  useLayoutEffect(() => director.stage?.rig.update(s, motion), [s, motion])
  const [ledger, peek] = useState<'cost' | 'attack' | null>(null)
  const [pinned, pin] = useState<'cost' | 'attack' | null>(null)
  const [hover, over] = useState(-1)
  const [target, setTarget] = useState<number | null>(null)
  function closeLedger() {
    pin(null)
    peek(null)
  }
  const point = target ?? (hover >= 0 && !s.blot?.includes(hover) ? hover : null)
  const pickCard = point === null ? null : cards[s.hand[point]]
  const aim =
    pickCard?.targetType === 'single_reel' &&
    !['nudge', 'pick'].includes(pickCard.scriptKey) &&
    !busy &&
    s.phase === 'modify'
      ? point
      : null
  const choosing = aim !== null && target !== null
  useEffect(() => {
    if (!choosing) return
    function cancel(e: Event) {
      if (e.target instanceof Element && !e.target.closest('.reel,.grip')) {
        e.stopPropagation()
        e.preventDefault()
        setTarget(null)
      }
    }
    window.addEventListener('click', cancel, true)
    return () => window.removeEventListener('click', cancel, true)
  }, [choosing])
  useEscape(90, target !== null, () => setTarget(null))
  useEscape(60, !!pinned || !!ledger, closeLedger)
  function inspect(type: 'cost' | 'attack' | null, stay = false) {
    if (props.lesson != null || busy || target !== null) return
    if (stay) {
      pin(type === pinned ? null : type)
      peek(null)
    } else peek(type)
  }
  useEffect(() => {
    if (busy || target !== null || motion.highlights) {
      closeLedger()
      over(-1)
    }
  }, [busy, target, motion.highlights])
  useEffect(() => {
    if (!pinned && !ledger) return
    function outside(e: Event) {
      if (e.target instanceof Element && e.target.closest('.receipt,.check-hp')) return
      closeLedger()
    }
    // Capture keyboard-triggered button clicks, touches (including long press)
    // and clicks outside the combat stage, e.g. inventory in the header.
    window.addEventListener('pointerdown', outside, true)
    document.addEventListener('click', outside, true)
    return () => {
      window.removeEventListener('pointerdown', outside, true)
      document.removeEventListener('click', outside, true)
    }
  }, [pinned, ledger])
  const initial = s.phase === 'initial'
  function cast(index: number) {
    const id = s.hand[index]
    if (!id || busy || (props.lesson != null && (props.lesson !== 4 || index !== 2))) return
    if (initial && !(id === 'repair' && s.enemyId === 'xingtian' && s.reels[0].brokenTurns))
      return notify('先转动造化轮，再用手牌改命')
    if (cardCost(s, index) > s.energy) {
      const cost = host.current?.querySelectorAll('.grip .cost')[index]
      if (!props.simple)
        cost?.animate(
          [{ transform: 'translateX(-6px)' }, { transform: 'translateX(6px)' }, { transform: 'none' }],
          { duration: 94, iterations: 3 },
        )
      return notify('灵气不足')
    }
    const note = arcanaHint(s, index)
    if (note?.denied) return notify(note.text)
    if (cards[id].targetType === 'single_reel' || cards[id].scriptKey === 'gather') setTarget(index)
    else play({ type: 'card', index })
  }
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (e.repeat && e.key === 'Enter') e.preventDefault()
      if (busy || e.repeat || e.ctrlKey || e.altKey || e.metaKey || s.pendingSpecies) return
      if (target !== null || document.querySelector('.veil')) return
      if (e.code === 'Space') {
        e.preventDefault()
        play({ type: 'spin' })
      } else if (
        e.key === 'Enter' &&
        (!e.target || !(e.target instanceof HTMLButtonElement) || !e.target.matches(':focus-visible'))
      ) {
        e.preventDefault()
        play({ type: 'attack' })
      } else if (/^[1-9]$/.test(e.key)) cast(Number(e.key) - 1)
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  })
  const len = s.hand.length
  const columns = len
  const copies = new Map<string, number>()
  const glow = motion.cue
  const listening = useMemo(() => (busy || initial ? null : suspenseKind(s)), [s, busy, initial])
  const focusedCard =
    !busy && !initial && target === null && !s.blot?.includes(hover) ? cards[s.hand[hover]] : undefined
  const hint = useMemo(() => focusedCard && forecast(s, hover), [s, hover, focusedCard])
  const surcharge = cardSurcharge(s) > 0
  const readout = useMemo(
    () => props.readout ?? motion.result ?? preview(s),
    [s, props.readout, motion.result],
  )
  const form = motion.result?.formation ?? evaluateFormation(s)
  const spirit = form.recipeId
  const cl = readout.clash
  const visible = !s.reels[0].blinded && !motion.rolling.length
  const lethal = visible && !initial && (cl.lethal || !!props.warning)
  const targetDead = readout.hpDamage >= s.enemyHp

  return (
    <div
      ref={host}
      onClickCapture={(e) => {
        // Pointer focus becomes :focus-visible as soon as Enter is pressed.
        // Preserve native Tab/Enter activation for keyboard-only navigation.
        const focused = document.activeElement
        if (
          e.detail &&
          focused instanceof HTMLButtonElement &&
          e.currentTarget.contains(focused) &&
          !focused.matches('.five')
        )
          focused.blur()
      }}
      style={{ '--pace': props.speed } as CSSProperties}
      className={
        'combat ' +
        (len > 6 ? 'packed ' : '') +
        (s.shadow.length ? 'mirrored ' : '') +
        (s.hp <= s.maxHp * 0.3 ? 'low-hp ' : '') +
        (props.goal ? 'has-goal ' : '') +
        (target !== null ? 'aiming ' : '') +
        (choosing ? 'axis-aim ' : '') +
        (busy ? 'animating ' : '') +
        (glow === 'pursuit' ? 'retaliation pursuit' : (glow ?? '')) +
        ' foe-' +
        s.enemyId +
        (s.daylight ? ' daylight' : '') +
        (spirit || form.kind === 'custom' ? ' manifest' : '')
      }
    >
      <Drama key={s.enemyId} state={s} motion={motion} simple={props.simple} />
      <div className="arena">
        <div className="world">
          <Landscape act={props.act ?? 1} className="hills" />
          <svg className="cranes" aria-hidden="true" viewBox="0 0 120 50" fill="currentColor">
            <path d="M29 24Q39 22 43 27Q49 20 59 19Q48 24 44 31Q38 26 29 24M76 11Q84 10 86 14Q91 10 96 11Q90 13 86 17Q82 13 76 11M6 36L12 37L19 34Q14 37 12 40Z" />
          </svg>
          <Atmosphere act={props.act ?? 1} quiet={!!props.simple} attack={s.intent.attack} />
          <div className="foe-ground" />
          {motion.cue === 'calamity' && <div className="storm-ring" />}
          <div className="dais" />
          <div
            className="animal"
            data-aura={
              !initial &&
              !s.reels.some((r) => r.blinded) &&
              !motion.rolling.length &&
              ['pure', 'cycle', 'spirit', 'custom'].includes(form.kind)
                ? form.kind
                : undefined
            }
            data-land={motion.contact == null ? undefined : s.reels[motion.contact]?.axis}
          >
            {!!motion.result?.shield && <i className="jade-shell" />}
            {!s.reels[0].blinded && (
              <>
                {s.spell.triple &&
                  [-1, 1].map((d) => (
                    <img
                      key={d}
                      alt=""
                      className="phantom-head"
                      style={{ '--side': d } as CSSProperties}
                      src={partArt(currentPart(s.reels[0]).id)}
                    />
                  ))}
                {s.reels[2]?.copiedEffectsFrom && (
                  <svg className="graft-line" viewBox="0 0 600 360" aria-hidden>
                    <path d="M452 138Q326 73 168 196" fill="none" stroke="#d7412a" strokeWidth="8" />
                    <path
                      d="M452 138Q326 73 168 196"
                      fill="none"
                      stroke="#ffdb66"
                      strokeWidth="4"
                      strokeDasharray="17 4"
                    />
                  </svg>
                )}
                {!!(s.crossTurn.storedMult || s.spell.hold) && (
                  <span className="stored-orb">
                    封气
                    <br />×{format(s.crossTurn.storedMult || readout.flow.stored)}
                  </span>
                )}
                {!!(s.spell.attack || s.spell.shield) && (
                  <span className={'gather-halo ' + (s.spell.shield ? 'green' : '')} />
                )}
              </>
            )}
            <Beast
              reels={s.reels}
              spirit={spirit}
              tier={props.tier}
              moodState={
                (s.hp <= s.maxHp * 0.3 ? 'danger ' : '') +
                (motion.suspense !== null || listening === 'recipe' ? 'watch' : '')
              }
            />
          </div>
          <Opponent {...props} />
        </div>
        <Receipt {...props} readout={readout} inspect={inspect} />
        <Enemy {...props} readout={readout} />
        <FiveButton />
        <Pearls chain={s.crossTurn.elementChain} />
        {motion.evolution && <Molt ids={motion.evolution} />}

        {motion.caption && (
          <div className="callout" key={motion.caption}>
            {motion.caption}
          </div>
        )}
        {motion.stamp && (
          <div className={'stamp' + (motion.stamp.length > 6 ? ' long' : '')}>{motion.stamp}</div>
        )}
      </div>
      <div className="console" />
      {props.goal && <div className="battle-goal">{props.goal}</div>}
      {pressureHint(s) && !busy && (
        <div className={'decree' + (visible && !initial && cl.recoil ? ' warning' : '')}>
          {visible && !initial && readout.lawMet ? '奉律 · 伤害翻倍，天罚中止' : pressureHint(s)}
        </div>
      )}
      {!busy && !initial && visible && target === null && (ledger || pinned) && (
        <Ledger state={s} type={(ledger || pinned)!} />
      )}
      <Resources {...props} />
      <Reels
        {...props}
        readout={readout}
        listening={listening}
        aim={aim}
        choosing={choosing}
        onAxis={(reel) => {
          if (aim == null) return
          setTarget(null)
          play({ type: 'card', index: aim, reel })
        }}
      />
      <div className="hand-area">
        {props.lesson == null && (
          <button
            className="rewind"
            disabled={busy || !s.undo || !!s.undoUsed}
            title="每战一次。还原上一次确定出牌，转动、抽牌或其他操作后失效。"
            onClick={() => play({ type: 'undo' })}
          >
            <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor">
              <path d="M2 9 11 1 10 6C24 4 27 23 9 22L8 19Q23 17 15 10L10 10 11 16Z" />
            </svg>
            回溯 {s.undoUsed ? '0' : '1'}/1
          </button>
        )}
        <Pile label="抽牌堆" count={s.drawPile.length} onClick={() => open('draw')} />
        <div
          className="hand"
          data-count={len}
          role="group"
          aria-label={'手牌，共' + len + '张'}
          style={{ '--columns': Math.max(1, columns) } as CSSProperties}
        >
          {s.hand.map((id, i) => {
            const copy = copies.get(id) ?? 0
            copies.set(id, copy + 1)
            const d = i - (len - 1) / 2
            const blot = s.blot?.includes(i)
            const cost = cardCost(s, i)
            return (
              <button
                className={blot ? 'grip blotted' : 'grip'}
                data-card={blot ? undefined : id}
                data-neighbor={hover < 0 || busy || hover === i ? undefined : i < hover ? 'left' : 'right'}
                aria-pressed={target === i}
                onMouseEnter={() => over(i)}
                onMouseLeave={() => over(-1)}
                onFocus={() => over(i)}
                onBlur={() => over(-1)}
                data-inspect={
                  blot
                    ? '泼墨糊牌 · 依图识符，出牌或回合结束后散去'
                    : cards[id].name +
                      '　' +
                      cost +
                      ' 灵气　' +
                      cards[id].description +
                      (surcharge ? '　连牌 +1 费' : '')
                }
                key={id + ':' + copy + ':' + s.turn}
                aria-description={blot ? undefined : cost + ' 灵气，' + cards[id].description}
                aria-label={blot ? '泼墨糊牌 ' + (i + 1) : cards[id].name}
                onClick={() => cast(i)}
                disabled={busy}
                style={
                  {
                    '--turn': (len < 7 ? d * 0.88 : 0) + 'deg',
                    '--lift': d * d * (len < 7 ? 1.5 : 0.49) + 'px',
                  } as CSSProperties
                }
              >
                <span
                  className={
                    'card ' + (cards[id].upgraded ? 'tempered ' : '') + (cost > s.energy ? 'tired' : '')
                  }
                >
                  <HandFace id={id} cost={cost} />
                  {blot && (
                    <svg className="ink-blot" viewBox="0 0 180 90" preserveAspectRatio="none">
                      <path
                        fill="#1a1714"
                        d="M0 13L27 9 23 4 91 10 143 0 134 8 179 4 180 80 138 75 120 89 57 80 6 85Z"
                      />
                      <path
                        fill="none"
                        stroke="#42372a"
                        strokeWidth="4"
                        d="M10 35L154 17M18 41L112 29M138 52L35 64M101 66L161 58"
                      />
                    </svg>
                  )}
                  {surcharge && !blot && <em className="tax-tag">{len > 6 ? '+1' : '连牌 +1 费'}</em>}
                </span>
              </button>
            )
          })}
          {hint && focusedCard && (
            <span className={'spell-note' + (hint.denied ? ' denied' : '')}>
              <b>
                {focusedCard.name}
                {focusedCard.exhaust ? '　·　本场耗尽' : ''}
              </b>
              {hint.text}
            </span>
          )}
          {!len && <span className="empty">本回合手牌已用尽</span>}
        </div>
        <Pile label="弃牌堆" count={s.discardPile.length} onClick={() => open('discard')} />
      </div>
      <div className="moves">
        <Crank
          state={s}
          busy={busy}
          motion={motion}
          simple={props.simple}
          spin={() => play({ type: 'spin' })}
        />
        <Button
          tone="Primary"
          ready={!!spirit || form.kind === 'custom'}
          aria-label="造化成形出击"
          className={'attack-btn' + (lethal ? ' danger' : '')}
          disabled={initial || busy}
          onClick={() => play({ type: 'attack' })}
        >
          <Swords size={30} />
          出击
        </Button>
        {visible && !initial && !busy && (
          <button
            className="check-hp"
            data-risk={lethal ? 'lethal' : cl.hpAfter < s.hp ? 'loss' : targetDead ? 'win' : 'safe'}
            onClick={() => inspect('cost', true)}
            onPointerEnter={(e) => {
              if (e.pointerType === 'mouse') inspect('cost')
            }}
            onPointerLeave={() => inspect(null)}
          >
            <small className={lethal || cl.hpAfter < s.hp ? 'red-ink' : 'defended'}>
              {props.warning
                ? '将判失败'
                : lethal
                  ? '气运将尽'
                  : cl.hpAfter < s.hp
                    ? '气运 −' + (s.hp - cl.hpAfter)
                    : targetDead
                      ? '可降伏'
                      : cl.loss
                        ? '反击 −' + cl.loss
                        : readout.stunned
                          ? '打断反击'
                          : '可抵御'}
            </small>

            <span>击后气运 {cl.hpAfter}</span>
          </button>
        )}
        <Button
          tone="Secondary"
          className="lookup"
          data-alert={listening === 'recipe' || listening === 'custom' || undefined}
          onClick={() => open('book')}
        >
          <BookOpen size={19} /> 真灵配方
        </Button>
      </div>
      {choosing && (
        <div className="target-tip" role="status">
          点选亮起的轮轴　·　点空白取消
        </div>
      )}
      {target !== null && !choosing && (
        <Target
          s={s}
          index={target}
          close={() => setTarget(null)}
          play={(a) => {
            setTarget(null)
            play(a)
          }}
        />
      )}
    </div>
  )
}
