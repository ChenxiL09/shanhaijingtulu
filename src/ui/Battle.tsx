import { taxed, taxRate, bloodCost, mirrored, pressureHint } from '../engine/pressure'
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
} from 'lucide-react'
import {
  cards,
  parts,
  axisNames,
  elementNames,
  genusNames,
  enchants,
  enemies,
  recipes,
  machines,
  rules,
} from '../data'
import { Drum, Rail, Crank } from './Drum'
import { matchup, foxMove } from '../engine/clash'
import './relic.css'
import { arcanaHint } from './arcanaPreview'
import { arcanaIds } from '../data/arcana'
import './arcana.css'
import {
  canSpin,
  cardCost,
  combatReducer,
  preview,
  type BattleState,
  type BattleAction,
} from '../engine/combatReducer'
import { available, currentPart, suspenseAxis, evaluateFormation } from '../engine/evaluator'
import { evolutionGoal } from '../engine/progression'
import type { ReelState } from '../types/game'
import { Beast, EnemyBeast, Zodiac, Corners, partArt, cardArt } from './Art'
import { Impact } from './Impact'
import type { Motion } from './motion'

export type Panel =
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
  state: BattleState
  play: (action: BattleAction) => void
  open: (panel: Panel) => void
  notify: (text: string) => void
  motion: Motion
  busy: boolean
  speed: number
  simple?: boolean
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

function Receipt({ state: s, motion, open }: Controls) {
  const result = motion.result || preview(s)
  const { formation: f, baseAttack, mult, xMult, hpDamage, shield, healing, selfDamage, damage } = result
  const blind = s.reels[0].blinded && !motion.result
  const waiting = s.phase === 'initial' && !motion.result
  const obscure = blind || waiting || !!motion.rolling.length
  return (
    <button className={'receipt ' + f.kind} onClick={() => open('book')} aria-label="查看真灵配方">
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
          (Math.max(String(format(mult)).length, String(format(xMult)).length) > 4 ? ' crowded' : '')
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
      <div className="meter hit">
        <Swords />
        <span>预计伤害</span>
        <strong className={damage >= 10000 ? 'big-value' : ''}>{obscure ? '–' : damage}</strong>
      </div>
      <div className="meter guard">
        <Shield />
        <span>预计护盾</span>
        <strong>{obscure ? '–' : shield}</strong>
      </div>
      {!obscure && (
        <div className="extra">
          {damage !== hpDamage ? '实际损血 ' + Math.min(s.enemyHp, hpDamage) + '　' : ''}
          {healing ? '回复 ' + healing : ''}
          {selfDamage ? ' 自损 ' + selfDamage : ''}
        </div>
      )}
    </button>
  )
}

function Enemy({ state: s, motion, open, tier = 2 }: Controls) {
  const e = enemies[s.enemyId]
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
      <div className="foe">
        <EnemyBeast
          id={s.enemyId}
          intent={s.intent.name}
          tier={
            e.rank === 'boss'
              ? Math.min(4, tier + 1)
              : e.rank === 'elite'
                ? Math.min(4, Math.max(2, tier + 1))
                : tier
          }
        />
      </div>
      <button className="villain" onClick={() => open('log')} aria-label="敌方意图与交战记录">
        <div className="cap">
          {e.rank === 'boss' ? '镇卷之神' : e.rank === 'elite' ? '劫云精英' : '凡兽拦路'}
          {stage}
        </div>
        <div className="foe-name">
          {e.name}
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
            : '弱点 · ' + elementNames[c.weakTo] + '　双克可破招'}
        </div>
        {alert && <div className="alert">{alert}</div>}
        {reveal && c.next && <div className="foretell">下招　{c.next}</div>}
        {!reveal && !alert && <div className="enemy-skill">{e.description}</div>}
        <div className="tip">
          {e.description}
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
      {p.description && <div>{p.description}</div>}
      {p.tier !== 'junk' && (
        <div className="guard">
          {
            {
              head: '锁首 · 破除轻招护体',
              body: '锁躯 · 解除护盾倍率上限',
              tail: '锁尾 · 阻止敌招穿盾，仍须备盾',
              wing: '',
              aura: '',
            }[r.axis]
          }
        </div>
      )}
      {slot.enchant !== 'none' && (
        <div className="guard">
          {enchants[slot.enchant].name} · {enchants[slot.enchant].description}
        </div>
      )}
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

function Reels({ state: s, play, motion, notify, busy, simple, warning }: Controls) {
  const suspense = suspenseAxis(s)
  const now = preview(s)
  const duel = matchup(s)
  const hint = () => {
    if (motion.rolling.length) return motion.suspense !== null ? '静候真灵' : '造化流转'
    if (starter)
      return s.turn === 1
        ? actions[0]
        : '迎战' + s.intent.name + '　·　留意' + elementNames[duel.weakTo] + '系部位'
    if (s.reels[0].blinded) return '帝江盲转 · 听声辨形'
    if (warning) return warning
    if (s.enemyId === 'fox' && !foxMove(s).prevented)
      return '锁住' + axisNames[s.reels[foxMove(s).reel].axis] + '轴可防魅惑　·　预览已计入干扰'
    if (now.clash.lethal) return '此击后气运将尽　·　可用双克破招或补盾'
    if (now.formation.kind === 'spirit' || now.formation.kind === 'custom')
      return '真灵已成 · ' + now.formation.name
    if (now.hpDamage >= s.enemyHp && s.enemyId !== 'chaos') return '此击可降伏' + enemies[s.enemyId].name
    if (now.clash.interrupted) return '双克破招 · 敌人本回合无法反击'
    if (now.clash.pierce) return '敌招穿盾　·　锁尾或拼入' + elementNames[duel.weakTo] + '系消解'
    if (now.clash.guarded)
      return (available(s.reels[0]) ? '锁首或用' : '用') + elementNames[duel.weakTo] + '系可破护体'
    if (now.clash.shieldCap && now.mult > now.clash.shieldCap && now.clash.loss > 0)
      return '护盾倍率受限　·　锁躯可解除限制'
    if (suspense !== null && canSpin(s)) return '真灵听牌 · 重转有望唤出真灵'
    const nudge = s.hand.indexOf('nudge')
    if (nudge !== -1 && cardCost(s, nudge) <= s.energy) {
      for (const [i, r] of s.reels.slice(0, 3).entries()) {
        if (!available(r)) continue
        for (const direction of [-1, 1] as const) {
          const [variant] = combatReducer(s, { type: 'card', index: nudge, reel: i, direction })
          const f = preview(variant).formation
          if (f.kind === 'spirit')
            return (
              '拨云见日 · ' +
              axisNames[r.axis] +
              '轴' +
              (direction === 1 ? '后拨' : '前拨') +
              '一格可成' +
              f.name
            )
        }
      }
    }
    if (now.clash.loss && canSpin(s)) return '反击将损失 ' + now.clash.loss + ' 气运　·　可锁轴重转或补盾'
    return actions[canSpin(s) ? 1 : 2]
  }
  const starter = s.phase === 'initial'
  const lock = (i: number) => {
    if (starter) return notify('先转动造化轮，再选要保留的部位')
    if (!s.freeLocks && !s.reels[i].locked) return notify('锁魂钉已用尽，试试「镇魂锁」或解开一轴')
    play({ type: 'lock', reel: i })
  }
  return (
    <div className={'wheel-bed count' + s.reels.length + (s.reversed ? ' tilted' : '')}>
      <div className="instruction">
        <span />
        <div>{hint()}</div>
        <span />
      </div>
      <div className="reels">
        <Rail />
        {s.reels.map((r, i) => {
          const p = currentPart(r),
            slot = r.slots[r.currentIndex]
          const rolling = motion.rolling.includes(i)
          const broken = r.brokenTurns > 0
          const hidden = broken || r.blinded
          const special = r.tempWildThisTurn || slot.enchant === 'omni_pattern'
          return (
            <button
              className={[
                'reel',
                motion.contact === i ? 'seated' : '',
                !starter && !hidden && !rolling && duel.advantage.includes(i) ? 'counter-axis' : '',
                !starter && !hidden && !rolling && !duel.advantage.length && duel.disadvantage.includes(i)
                  ? 'vulnerable'
                  : '',
                p.element,
                r.locked ? 'locked' : '',
                rolling ? 'rolling' : '',
                motion.suspense === i ? 'suspense' : '',
                hidden ? 'broken' : '',
              ].join(' ')}
              key={r.axis}
              disabled={!available(r) || busy}
              onClick={() => lock(i)}
              aria-label={axisNames[r.axis] + '轴' + (r.locked ? '解锁' : '锁定')}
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
              <div className="lock-row">
                {!hidden && !starter && !busy && duel.advantage.includes(i) && (
                  <b className="counter-tag">克</b>
                )}
                {r.locked ? <LockKeyhole size={17} /> : <LockKeyholeOpen size={17} />}
                {broken ? '损坏' : r.locked ? '已锁' : '锁定'}
                {!hidden &&
                  i < 3 &&
                  !slot.tempDisabledTurns &&
                  slot.enchant === 'none' &&
                  (s.enemyId !== 'taotie' || s.previousLocks?.[i] !== slot.uid) && (
                    <small>{['破护体', '保全盾', '防穿盾'][i]}</small>
                  )}
                {s.enemyId === 'taotie' && s.previousLocks?.[i] === slot.uid && <small>再锁将吞</small>}
                {!hidden && slot.enchant !== 'none' && <small>{enchants[slot.enchant].name}</small>}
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
          className={'oath ' + ((s.spell.casts ?? 0) >= 2 ? 'hot' : '')}
          title="精英和首领每回合前两张牌免反噬，第三张起每张在出击时损失气运。"
        >
          {(s.spell.casts ?? 0) < 2
            ? '免反噬 ' + (2 - (s.spell.casts ?? 0)) + ' 张 · 随后每张 −' + taxRate
            : bloodCost(s)
              ? '已反噬 ' + bloodCost(s) + ' · 再出牌 −' + taxRate
              : '再出牌将反噬 ' + taxRate + ' 气运'}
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
        锁魂钉 <strong>{s.freeLocks}</strong>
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
      <div
        className={'card-image' + (arcanaIds.includes(id) ? ' engraved' : '')}
        style={{ backgroundImage: 'url(' + cardArt(id) + ')' }}
      />
      <div className="card-title">{cards[id].name}</div>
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
  const id = s.hand[index]
  const card = cards[id]
  const note = arcanaHint(s, index)
  const [tab, select] = useState(s.reels.findIndex(available))
  function option(opts: Partial<CardAction>, label: string, partId?: string) {
    const a: CardAction = { type: 'card', index, ...opts }
    const [after] = combatReducer(s, a)
    const res = preview(after)
    const blind = s.reels[0].blinded
    return (
      <button disabled={after === s} key={JSON.stringify(opts)} onClick={() => play(a)}>
        {partId && !blind && <img className={'art-' + partId} alt="" src={partArt(partId)} />}
        <strong>{label}</strong>
        <span>{partId && !blind ? parts[partId].name : blind ? '无相' : null}</span>
        {!blind && id === 'almanac' && after !== s && (
          <span className="arcana-roll">
            {after.reels.map((r) => (r.brokenTurns ? '断' : currentPart(r).name)).join(' · ')}
          </span>
        )}
        {!blind && after !== s && (
          <p>
            {res.formation.name}
            <br />
            <Swords size={17} /> {res.hpDamage}　<Shield size={17} /> {res.shield}
            <br />
            <span className={res.clash.lethal || res.clash.hpAfter < s.hp ? 'hit' : 'guard'}>
              {res.clash.lethal
                ? '气运耗尽'
                : res.clash.hpAfter < s.hp
                  ? '气运 −' + (s.hp - res.clash.hpAfter)
                  : res.hpDamage >= s.enemyHp
                    ? '击破敌人'
                    : res.stunned
                      ? '打断反击'
                      : res.clash.loss
                        ? '反击 −' + res.clash.loss + ' 气运'
                        : '全额抵御'}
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
                {axisNames[r.axis]}轴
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
                    <div className="nudge-col" key={i}>
                      <div>
                        {label} · {r.blinded ? '无相' : currentPart(r).name}
                      </div>
                      {([-1, 1] as const).map((direction) =>
                        option(
                          { reel: i, direction },
                          direction === 1 ? '后拨' : '前拨',
                          r.slots[(r.currentIndex + r.slots.length + direction) % r.slots.length].partId,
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
  const [target, setTarget] = useState<number | null>(null)
  const initial = s.phase === 'initial'
  function cast(index: number) {
    const id = s.hand[index]
    if (!id || busy) return
    if (initial) return notify('先转动造化轮，再用手牌改命')
    if (cardCost(s, index) > s.energy) return notify('灵气不足')
    const note = arcanaHint(s, index)
    if (note?.denied) return notify(note.text)
    if (cards[id].targetType === 'single_reel' || id === 'gather') setTarget(index)
    else play({ type: 'card', index })
  }
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (busy || e.repeat || e.ctrlKey || e.altKey || e.metaKey || s.pendingSpecies) return
      if (e.key === 'Escape') setTarget(null)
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
  const spirit = (motion.result?.formation ?? evaluateFormation(s)).recipeId
  const cl = readout.clash
  const visible = !s.reels[0].blinded && !motion.rolling.length
  const lethal = visible && !initial && (cl.lethal || !!props.warning)
  const targetDead = readout.hpDamage >= s.enemyHp
  return (
    <div
      style={{ '--pace': props.speed } as CSSProperties}
      className={
        'combat ' +
        (busy ? 'animating ' : '') +
        (glow === 'pursuit' ? 'retaliation pursuit' : (glow ?? '')) +
        ' foe-' +
        s.enemyId +
        (s.daylight ? ' daylight' : '') +
        (spirit ? ' manifest' : '')
      }
    >
      <div className="arena">
        <Zodiac />
        <div className="dais" />
        <div className="animal">
          <Beast reels={s.reels} spirit={spirit} tier={props.tier} />
        </div>
        <Receipt {...props} />
        <Enemy {...props} />
        <Impact motion={motion} speed={props.speed} state={s} simple={props.simple} />
        {motion.skill && <div className="skill-banner">{motion.skill}</div>}
        {motion.caption && (
          <div className="callout" key={motion.cue === 'striking' ? 'impact' : motion.caption}>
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
      <Resources {...props} />
      <Reels {...props} />
      <div className="hand-area">
        <Pile label="抽牌堆" count={s.drawPile.length} onClick={() => open('draw')} />
        <div className="hand">
          {s.hand.map((id, i) => {
            const d = i - (len - 1) / 2
            const hint = !initial && !busy ? arcanaHint(s, i) : undefined
            return (
              <button
                className="grip"
                key={id + i + s.turn}
                aria-label={cards[id].name}
                onClick={() => cast(i)}
                disabled={busy}
                style={
                  {
                    '--offset': d * spacing + 'px',
                    '--grip': Math.min(170, spacing) + 'px',
                    '--dip': Math.min(9, d * d * 3) + 'px',
                    '--turn': Math.max(-7, Math.min(7, d * 2.7)) + 'deg',
                  } as CSSProperties
                }
              >
                <span className={'card ' + (cardCost(s, i) > s.energy ? 'tired' : '')}>
                  <CardFace id={id} cost={cardCost(s, i)} />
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
          className={'attack-btn' + (lethal ? ' danger' : '')}
          disabled={initial || busy}
          onClick={() => play({ type: 'attack' })}
        >
          <Swords size={30} />
          出击
          {!initial && visible && !busy && (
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
          )}
        </button>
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
