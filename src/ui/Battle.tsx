import { sound } from './audio'
import { reelPan } from './audioScore'
import { Atmosphere } from './Atmosphere'
import { Drama } from './Drama'
import { taxed, cardSurcharge, lawGuard, mirrored, offBeat, pressureHint } from '../engine/pressure'
import { following } from '../engine/mechanics'
import { cycle } from '../engine/evaluator'
import { freeFirstLock } from '../engine/controls'
import { art, wheelKey } from './artSource'
import { useState, useEffect, type CSSProperties } from 'react'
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
import { Embers, BeatLabel, fireGrade } from './Beats'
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
import { available, currentPart, suspenseAxis, suspenseKind, evaluateFormation } from '../engine/evaluator'
import { evolutionGoal, nearestBranch } from '../engine/progression'
import type { ReelState } from '../types/game'
import { Beast, EnemyBeast, Zodiac, Corners, partArt, cardArt, PartLore } from './Art'
import { Molt, MoltBadge } from './Molt'
import { Ledger, forecast } from './Forecast'
import { FiveButton } from './Compass'
import { Resonance } from './Resonance'
import { Impact } from './Impact'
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

export function Gauge({ hp, max, loss = 0 }: { hp: number; max: number; loss?: number }) {
  return (
    <div className="gauge">
      <div style={{ width: (hp / max) * 100 + '%' }} />
      <i style={{ width: (Math.max(hp - loss, 0) / max) * 100 + '%' }} />
    </div>
  )
}

function Receipt({ state: s, motion, open, inspect }: Controls) {
  const result = motion.result || preview(s)
  const { formation: f, baseAttack, mult, xMult, hpDamage, shield, healing, selfDamage, damage } = result
  const blind = s.reels[0].blinded && !motion.result
  const waiting = s.phase === 'initial' && !motion.result
  const obscure = blind || waiting || !!motion.rolling.length
  const fire = obscure || motion.result ? 0 : fireGrade(result, s)
  return (
    <button
      className={'receipt ' + f.kind}
      onClick={() => (obscure ? open('book') : inspect?.('attack', true))}
      aria-label="查看攻防与倍率明细"
      onPointerEnter={(e) => {
        if (e.pointerType === 'mouse' && !obscure) inspect?.('attack')
      }}
      onPointerLeave={() => inspect?.(null)}
    >
      <div className="cap"> {s.phase === 'initial' ? '本 命 兽 形' : '当 前 成 形'} </div>
      <div className="shape-name" style={{ fontSize: f.name.length > 5 ? 30 : 48 }}>
        {waiting ? '待唤醒' : blind ? '无相' : f.name}
        {!waiting && <i className="seal">{blind ? '隐' : badge[f.kind]}</i>}
      </div>
      <div className="effect">
        {waiting
          ? '转动轮盘，拼合本命兽'
          : blind
            ? '听声辨形'
            : s.enemyId === 'chaos' && f.recipeId
              ? s.stage === 1
                ? '古方倍率减半 · 终结技保留'
                : result.reflected
                  ? '旧方伤×0.2，双克免镜反'
                  : '古方未入镜 · 终结技保留'
              : f.recipeId
                ? s.campaign && f.recipeId === 'fuzhu'
                  ? '回复4气运，敌方下回合攻击减半。'
                  : recipes[f.recipeId].description
                : f.description}
      </div>
      <div className="divider" />
      <div
        className={
          'formula' +
          (Math.max(String(baseAttack).length, String(format(mult)).length, String(format(xMult)).length) > 4
            ? ' crowded'
            : '')
        }
        key={motion.strikeStep}
      >
        <b className={motion.strikeStep === 1 ? 'pop' : ''}>{obscure ? '–' : baseAttack}</b>
        <i>×</i>
        <b className={motion.strikeStep === 2 ? 'pop' : ''}>{obscure ? '–' : format(mult)}</b>
        <i>×</i>
        <b className={motion.strikeStep === 3 ? 'pop' : ''}>{obscure ? '–' : format(xMult)}</b>
      </div>
      <div className="formula-label">
        <span>基础攻</span>
        <span>倍率</span>
        <span>增幅</span>
      </div>
      <div className="divider" />
      <div className={'meter hit blaze' + fire}>
        {!!fire && <Embers grade={fire} />}
        <Swords />
        <span>
          {fire && result.hpDamage >= s.enemyHp
            ? '可斩杀'
            : result.attuned && !obscure
              ? '感应 ×1.15'
              : '预计伤害'}
        </span>
        <strong className={damage >= 10000 ? 'big-value' : ''}>{obscure ? '–' : damage}</strong>
      </div>
      <div className="meter guard">
        <Shield />
        <span>预计护盾</span>
        <strong className={shield >= 10000 ? 'big-value' : ''}>{obscure ? '–' : shield}</strong>
      </div>
      {!obscure && (
        <div className="extra">
          {damage !== hpDamage || hpDamage > s.enemyHp
            ? '实际损血 ' + Math.min(s.enemyHp, hpDamage) + '　'
            : ''}
          {healing ? '回复 ' + healing : ''}
          {selfDamage ? ' 自损 ' + selfDamage : ''}
        </div>
      )}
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
function Enemy({ state: s, motion, open, tier = 2 }: Controls) {
  const e = enemies[s.enemyId]
  const description = s.rival
    ? s.rival.name + ' · ' + s.intent.description
    : e.name + '　' + e.description + '　' + pressureHint(s)
  const p = motion.result ?? preview(s)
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
      <div className="foe-ground" />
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
      <div className="foe" data-inspect={description}>
        {s.rival ? (
          <Creature
            tier={4}
            ids={s.rival.partIds}
            moodState={foeHP <= s.enemyMaxHp * 0.35 ? 'cracked' : ''}
          />
        ) : (
          <EnemyBeast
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
      <button
        data-inspect={description}
        className="villain"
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
          {foeHP} <small>/ {s.enemyMaxHp}</small>
          {s.enemyShield > 0 && (
            <span className="guard">
              {' '}
              <Shield size={18} /> {s.enemyShield}
            </span>
          )}
        </div>
        <div className={'intent' + (s.intent.shield > 0 ? ' split' : '')}>
          <Sword size={27} />
          <span>{s.intent.name}</span>{' '}
          <strong>{reveal && p.stunned ? '已破' : c.volleys && reveal ? c.incoming : s.intent.attack}</strong>
          {s.intent.shield > 0 && (
            <b className="guard">
              <Shield size={18} />
              {s.intent.shield}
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
        {reveal && c.next && <div className="foretell">下招　{c.next}</div>}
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

function Pearls({ s }: { s: BattleState }) {
  const chain = s.crossTurn?.elementChain ?? []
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
}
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
function Reels({ state: s, play, motion, notify, busy, simple, warning }: Controls) {
  const suspense = suspenseAxis(s)
  const listening = suspense === null ? null : suspenseKind(s)
  const now = preview(s)
  const duel = matchup(s)
  // Charm checks 白泽 before moving the face. It may itself complete 白泽.
  const omen = s.enemyId === 'fox' && evaluateFormation(s).recipeId !== 'baize' ? foxMove(s) : null
  const hint = () => {
    if (motion.rolling.length) return motion.suspense !== null ? '一轴定局' : '造化流转'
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
    if (suspense !== null && canSpin(s))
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
  }
  const starter = s.phase === 'initial'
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
      className={'wheel-bed count' + s.reels.length + (s.reversed !== !!s.spell.invert ? ' tilted' : '')}
    >
      <div className="instruction">
        <span />
        <div>
          {s.overloadMult > 0
            ? '过载 +' + s.overloadMult + '　·　' + (s.relics.includes('oil') ? '寒铁免滑' : '滑齿险 25%')
            : s.rerollsThisTurn === 2 && canSpin(s)
              ? '再转过载 +0.8　·　' + (s.relics.includes('oil') ? '寒铁免滑' : '滑齿险 25%')
              : hint()}
        </div>
        <span />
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
                shift ? 'charmed' : '',
                motion.contact === i ? 'seated' : '',
                !starter && !hidden && !rolling && duel.advantage.includes(i) ? 'counter-axis' : '',
                !starter && !hidden && !rolling && !duel.advantage.length && duel.disadvantage.includes(i)
                  ? 'vulnerable'
                  : '',
                p.element,
                r.locked ? 'locked' : '',
                motion.beat?.reel === i ? 'beat-lit' : '',
                rolling ? 'rolling' : '',
                motion.suspense === i ? 'suspense' : '',
                hidden ? 'broken' : '',
              ].join(' ')}
              key={r.axis}
              onMouseEnter={listen}
              onFocus={listen}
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
              disabled={(!starter && !available(r)) || busy}
              onClick={() => lock(i)}
              aria-label={
                axisNames[r.axis] +
                '轴' +
                (r.locked ? '解锁' : '锁定') +
                (shift ? '，魅惑将偏至' + parts[shift].name : '')
              }
              aria-pressed={r.locked}
            >
              {motion.contact === i && (
                <div className="slag">
                  {Array.from({ length: 12 }, (_, k) => (
                    <i
                      key={k}
                      style={
                        {
                          '--dx': (k % 2 ? -1 : 1) * (k * 7 + 16) + 'px',
                          '--dy': -(15 + ((k * 27) % 62)) + 'px',
                          '--rot': (k % 2 ? -1 : 1) * (k * 5 + 8) + 'deg',
                        } as CSSProperties
                      }
                    />
                  ))}
                </div>
              )}
              {motion.suspense === i && (
                <div className="sparks">
                  {Array.from({ length: 25 }, (_, k) => (
                    <i key={k} style={{ left: k * 4 + '%', animationDelay: -(k * 0.136) + 's' }} />
                  ))}
                </div>
              )}
              {motion.beat?.reel === i && <BeatLabel key={motion.beat.pass} step={motion.beat} />}
              {r.locked && <SoulPin />}
              {r.blinded && !broken && !starter && <span className="blind-halo" />}
              <div className="axis">{axisNames[r.axis]}</div>
              <div className="window">
                {rolling && motion.drums?.[i] ? (
                  <Drum reel={r} run={motion.drums[i]} simple={!!simple} />
                ) : (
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
                    </span>
                  </div>
                )}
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
              {!busy && (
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
        <img src={art(wheelKey(s.machineId))} alt="" />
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
      <div className="vital">
        <Heart size={24} fill="currentColor" /> 气运{' '}
        <strong>
          {s.hp} <small>/ {s.maxHp}</small>
        </strong>
      </div>
      <Gauge
        hp={s.hp}
        max={s.maxHp}
        loss={s.phase === 'modify' && !s.reels[0].blinded ? Math.max(0, s.hp - preview(s).clash.hpAfter) : 0}
      />
      <div className="mana">
        <Flame fill="currentColor" />
        灵气{' '}
        <span>
          {Array.from({ length: Math.max(s.energy, rules.energy) }, (_, i) => (
            <i className={i < s.energy ? 'lit' : ''} key={i} />
          ))}
        </span>
        <strong>{s.energy}</strong>
      </div>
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

export function CardFace({ id, cost }: { id: string; cost: number }) {
  return (
    <>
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
        {cards[id].description}
      </div>
      <Corners />
    </>
  )
}

type CardAction = Extract<BattleAction, { type: 'card' }>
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
    const growth =
      axis && id === 'foxGuide' && !blind && after !== s
        ? nearestBranch(s, axis.slots[axis.currentIndex])
        : undefined
    return (
      <button
        disabled={after === s || (!!axis && !available(axis))}
        key={JSON.stringify(opts)}
        onClick={() => play(a)}
      >
        {partId && !blind && <img className={'art-' + partId} alt="" src={partArt(partId)} />}
        <strong>
          {label}
          {axis && id !== 'nudge' && id !== 'pick' && status(axis)}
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
      <div className="modal target" onClick={(e) => e.stopPropagation()} role="dialog">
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
  const [ledger, peek] = useState<'cost' | 'attack' | null>(null)
  const [pinned, pin] = useState<'cost' | 'attack' | null>(null)
  const [hover, over] = useState(-1)
  const [target, setTarget] = useState<number | null>(null)
  function closeLedger() {
    pin(null)
    peek(null)
  }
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
    if (cardCost(s, index) > s.energy) return notify('灵气不足')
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
  const spacing = Math.min(183, 598 / Math.max(1, len - 1))
  const glow = motion.cue
  const readout = motion.result || preview(s)
  const form = motion.result?.formation ?? evaluateFormation(s)
  const spirit = form.recipeId
  const cl = readout.clash
  const visible = !s.reels[0].blinded && !motion.rolling.length
  const lethal = visible && !initial && (cl.lethal || !!props.warning)
  const targetDead = readout.hpDamage >= s.enemyHp
  const fire = !busy && !initial && visible && !lethal ? fireGrade(readout, s) : 0
  return (
    <div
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
        (busy ? 'animating ' : '') +
        (glow === 'pursuit' ? 'retaliation pursuit' : (glow ?? '')) +
        ' foe-' +
        s.enemyId +
        (s.daylight ? ' daylight' : '') +
        (spirit || form.kind === 'custom' ? ' manifest' : '')
      }
    >
      <Drama key={s.enemyId} state={s} motion={motion} simple={props.simple} />
      <Atmosphere act={props.act ?? 1} quiet={!!props.simple} attack={s.intent.attack} />
      <div className="arena">
        <Zodiac />
        <FiveButton />
        <Pearls s={s} />
        {motion.cue === 'calamity' && <div className="storm-ring" />}
        <div className="dais" />
        <div className="animal">
          <Beast
            reels={s.reels}
            spirit={spirit}
            tier={props.tier}
            moodState={
              (s.hp <= s.maxHp * 0.3 ? 'danger ' : '') +
              (motion.suspense !== null ||
              (s.reels.filter((r) => r.locked).length >= 2 && suspenseKind(s) === 'recipe')
                ? 'watch'
                : '')
            }
          />
        </div>
        <Receipt {...props} inspect={inspect} />
        <Enemy {...props} />
        <Impact motion={motion} speed={props.speed} state={s} simple={props.simple} />
        {motion.evolution && <Molt ids={motion.evolution} />}
        {motion.skill && <div className="skill-banner">{motion.skill}</div>}
        {motion.caption && (
          <div className="callout" key={motion.caption}>
            {motion.caption}
          </div>
        )}
        {motion.stamp && (
          <div className={'stamp' + (motion.stamp.length > 6 ? ' long' : '')}>{motion.stamp}</div>
        )}
      </div>
      <Resonance
        items={motion.highlights}
        speed={props.speed}
        simple={props.simple}
        reset={!!motion.rolling.length || glow === 'striking' || glow === 'seal-hit'}
      />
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
      <Reels {...props} />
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
        <div className="hand">
          {s.hand.map((id, i) => {
            const d = i - (len - 1) / 2
            const blot = s.blot?.includes(i)
            const hint = !blot && !initial && !busy && hover === i ? forecast(s, i) : undefined
            const risk = cardSurcharge(s) > 0
            return (
              <button
                className={blot ? 'grip blotted' : 'grip'}
                onMouseEnter={() => over(i)}
                onMouseLeave={() => over(-1)}
                onFocus={() => over(i)}
                onBlur={() => over(-1)}
                data-inspect={
                  blot
                    ? '泼墨糊牌 · 依图识符，出牌或回合结束后散去'
                    : cards[id].name +
                      '　' +
                      cardCost(s, i) +
                      ' 灵气　' +
                      cards[id].description +
                      (risk ? '　连牌 +1 费' : '')
                }
                key={id + i + s.turn}
                aria-label={blot ? '泼墨糊牌 ' + (i + 1) : cards[id].name}
                onClick={() => cast(i)}
                disabled={busy}
                style={
                  {
                    '--offset': d * spacing + 'px',
                    '--grip': Math.min(170, spacing) + 'px',
                    '--dip': Math.min(9, d * d * 3) + 'px',
                    '--turn': Math.max(-7, Math.min(7, d * 2.7)) * Math.min(1, spacing / 115) + 'deg',
                  } as CSSProperties
                }
              >
                <span className={'card ' + (cardCost(s, i) > s.energy ? 'tired' : '')}>
                  <CardFace id={id} cost={cardCost(s, i)} />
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
                  {risk && <em className="tax-tag">连牌 +1 费</em>}
                  {hint && (
                    <span className={'spell-note' + (hint.denied ? ' denied' : '')}>
                      <b>
                        {cards[id].name}
                        {cards[id].exhaust ? '　·　本场耗尽' : ''}
                      </b>
                      {hint.text}
                    </span>
                  )}
                </span>
              </button>
            )
          })}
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
        <button
          aria-label="造化成形出击"
          onPointerEnter={(e) => {
            if (e.pointerType === 'mouse') inspect('cost')
          }}
          onPointerLeave={() => inspect(null)}
          className={'attack-btn blaze' + fire + (lethal ? ' danger' : '')}
          disabled={initial || busy}
          onClick={() => play({ type: 'attack' })}
        >
          {!!fire && <Embers grade={fire} />}
          <Swords size={30} />
          出击
        </button>
        {visible && !initial && !busy && (
          <button
            className="check-hp"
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

            <span>气运明细</span>
          </button>
        )}
        <button className="lookup" onClick={() => open('book')}>
          <BookOpen size={19} /> 真灵配方
        </button>
      </div>
      {target !== null && (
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
