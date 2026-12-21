import { markLine, owns, risk } from '../engine/journey'
import { CardFace } from './Battle'
import { EnemyPortrait } from './beastRegalia'
import { art as itemSource, wheelKey } from './artSource'
import { useState, type ReactNode } from 'react'
import { useEscape } from './escape'
import {
  ArrowRight,
  Bird,
  ChevronLeft,
  ChevronsRight,
  CloudLightning,
  Coins,
  Compass,
  Crown,
  Droplets,
  Feather,
  Flame,
  FlameKindling,
  Flower2,
  Gem,
  Hammer,
  Heart,
  PawPrint,
  Pickaxe,
  RefreshCw,
  ScrollText,
  Shield,
  Sparkles,
  Star,
  Stamp,
  Sun,
  Sword,
} from 'lucide-react'
import {
  axisNames,
  cards,
  elementNames,
  enchants,
  enemies,
  genusNames,
  machines,
  parts,
  relics,
  recipes,
  rules,
  tierNames,
  trials,
} from '../data'
import { challenges, challengeChapters, feats, targetText } from '../data/challenges'
import { patterns, weakness } from '../data/duels'
import { stairways, towerRules } from '../data/tower'
import { earned } from '../engine/challenges'
import { gates, guardian, towerHP, towerTrial } from '../engine/tower'
import {
  boonsFor,
  chapters,
  offerings,
  pathRules,
  prices,
  stories,
  trailNames,
  volumeNames,
} from '../data/journey'
import {
  currentNode,
  options,
  canChoose,
  priceOf,
  restAmount,
  type JourneyAction,
  type JourneyState,
  type Purchase,
  type RouteNode,
} from '../engine/journey'
import { evolutionGoal } from '../engine/progression'
import type { ReelAxisType, ReelSlotInstance } from '../types/game'
import { Totem, cardArt, partArt, Corners } from './Art'
import './journey.css'

interface Props {
  journey: JourneyState
  dispatch: (action: JourneyAction) => void
  onRestart: (mode?: JourneyState['mode']) => void
}

function Stage({
  overline,
  title,
  subtitle,
  children,
  footer,
}: {
  overline: ReactNode
  title: string
  subtitle?: ReactNode
  children?: ReactNode
  footer?: ReactNode
}) {
  return (
    <div className="j-scene">
      <div className="j-kicker">
        <i />
        {overline}
        <i />
      </div>
      <h1>{title}</h1>
      <div className="j-sub">{subtitle}</div>
      <div className="j-main">{children}</div>
      <div className="j-foot">{footer}</div>
    </div>
  )
}

function Back({ onClick, label = '返回重选' }: { onClick: () => void; label?: string }) {
  return (
    <button className="j-text" onClick={onClick}>
      <ChevronLeft size={19} />
      {label}
    </button>
  )
}

function PartData({ id, slot }: { id: string; slot?: ReelSlotInstance }) {
  const p = parts[id]
  const attack = p.baseAttack + (slot?.permAttackBonus ?? 0)
  const shield = p.baseShield + (slot?.permShieldBonus ?? 0)
  const mult = p.addMult + (slot?.permMultBonus ?? 0)
  return (
    <span className="j-values">
      {attack > 0 && (
        <span>
          <Sword size={18} />
          {attack}
        </span>
      )}
      {shield > 0 && (
        <span>
          <Shield size={18} />
          {shield}
        </span>
      )}
      {mult > 0 && (
        <span>
          <Sparkles size={16} />+{Number(mult.toFixed(2))}
        </span>
      )}
      {p.xMult && <span>×{p.xMult}</span>}
    </span>
  )
}

function PartText({ id }: { id: string }) {
  const p = parts[id]
  return (
    <>
      {axisNames[p.axis]}轴 · {elementNames[p.element]} · {genusNames[p.genus]}
    </>
  )
}

function PartArt({ id }: { id: string }) {
  return <img className={'j-beast art-' + id} alt="" src={partArt(id)} />
}

function ItemArt({ id, size }: { id: string; size: number }) {
  return <img className="j-item" alt="" height={size} width={size} src={itemSource('items/' + id)} />
}

function Prize({ id, kind, onSelect }: { id: string; kind: 'part' | 'card'; onSelect: () => void }) {
  const p = kind === 'part' ? parts[id] : undefined
  const c = cards[id]
  const rare = (p?.tier ?? c?.rarity) === 'rare'
  return (
    <button onClick={onSelect} className={'j-tile j-prize' + (rare ? ' j-rare' : '')}>
      <Corners />
      <span className="j-tag">{p ? tierNames[p.tier] : rare ? '珍稀' : '普通'}</span>
      {p ? <PartArt id={id} /> : <img className="j-card-art" src={cardArt(id)} alt="" />}
      <strong>{p?.name ?? c.name}</strong>
      <span className="j-type">{p ? <PartText id={id} /> : '天命 · ' + c.cost + ' 灵气'}</span>
      {p && <PartData id={id} />}
      <span className="j-info">
        {p
          ? (p.description ??
            (p.evolutions
              ? '可蜕变为' + p.evolutions.map((e) => parts[e.targetPartId].name).join('或')
              : p.loreFragment))
          : c.description}
      </span>
      <span className="j-call">
        {p ? '选择替换槽位' : '加入牌库'} <ArrowRight size={18} />
      </span>
    </button>
  )
}

function SlotPicker({
  journey,
  axis,
  allowed,
  select,
  label,
}: {
  journey: JourneyState
  axis?: ReelAxisType
  allowed: (slot: ReelSlotInstance) => boolean
  select: (slot: ReelSlotInstance) => void
  label: (slot: ReelSlotInstance) => string
}) {
  const { reels } = journey.battle
  const [view, setView] = useState(axis ?? reels.find((r) => r.slots.some(allowed))?.axis ?? reels[0].axis)
  const reel = reels.find((r) => r.axis === view)!
  return (
    <div className="j-slots">
      {!axis && (
        <div className="j-tabs">
          {reels.map((r) => (
            <button
              key={r.axis}
              onClick={() => setView(r.axis)}
              disabled={!r.slots.some(allowed)}
              aria-pressed={r === reel}
            >
              {axisNames[r.axis]}轴　{r.slots.length}
            </button>
          ))}
        </div>
      )}
      <div className="j-row">
        {reel.slots.map((s, i) => {
          const p = parts[s.partId]
          return (
            <button
              key={s.uid}
              className="j-tile j-slot"
              title={p.description ?? p.loreFragment}
              disabled={!allowed(s)}
              onClick={() => select(s)}
            >
              <Corners />
              <span className="j-no">
                {axisNames[reel.axis]} · {i + 1}
              </span>
              <PartArt id={p.id} />
              <strong>{p.name}</strong>
              <span className="j-type">
                {elementNames[p.element]} · {genusNames[p.genus]}
              </span>
              <PartData id={p.id} slot={s} />
              <span className="j-info">{s.enchant === 'none' ? '' : enchants[s.enchant].name}</span>
              <span className="j-call">
                {allowed(s) ? label(s) : p.tier === 'junk' ? '不可改造' : '不可选择'}
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}

function Rewards({ journey: j, dispatch }: Props) {
  const [id, setId] = useState('')
  const loot = j.loot!
  const getPart = loot.stage === 'part'
  if (getPart && id)
    return (
      <Stage
        overline="置换部位"
        title={parts[id].name}
        subtitle={
          <>
            <PartText id={id} />
            <PartData id={id} /> 保留槽位附魔与永久加成，重置进化进度
          </>
        }
        footer={<Back onClick={() => setId('')} />}
      >
        <SlotPicker
          journey={j}
          axis={parts[id].axis}
          allowed={(slot) => parts[slot.partId].tier !== 'junk' && slot.partId !== id}
          label={() => '替换此槽'}
          select={(s) => dispatch({ type: 'reward', id, uid: s.uid })}
        />
      </Stage>
    )
  const select = (id: string) => {
    if (getPart) setId(id)
    else dispatch({ type: 'reward', id })
  }
  return (
    <Stage
      overline={'击败' + enemies[j.battle.enemyId].name + ' · ' + (getPart ? '壹' : '贰') + ' / 贰'}
      title={getPart ? '择一部位' : '择一天命'}
      subtitle={
        <>
          <span>
            <ItemArt id="pearl" size={33} /> 妖丹 +{loot.gold}
          </span>
          {loot.favor && (
            <span>
              <Stamp size={20} /> 战功达成 · 额外择选
            </span>
          )}
          {loot.relic && (
            <span title={relics[loot.relic].description}>
              <ItemArt id={loot.relic} size={34} />
              {relics[loot.relic].name}
              {loot.reforged ? ' · 重铸倍率 +' + offerings.duplicateRelicMult : ' · 已收纳'}
            </span>
          )}
          {loot.mutation && <span>天盘异变　{loot.mutation}</span>}
          <span>
            <Flame size={18} />
            气运 {j.battle.hp} / {j.battle.maxHp}
          </span>
        </>
      }
      footer={
        <button className="j-text" onClick={() => dispatch({ type: 'reward' })}>
          跳过{getPart ? '部位' : '天命'}
          <ChevronsRight size={19} />
        </button>
      }
    >
      <div className="j-row" key={loot.stage}>
        {(getPart ? loot.parts : loot.cards).map((id) => (
          <Prize key={id} id={id} kind={loot.stage} onSelect={() => select(id)} />
        ))}
      </div>
    </Stage>
  )
}

function EnemyNote({ id }: { id: string }) {
  const element = patterns[id].elements[0]
  return (
    <span className="j-counter">
      首招属{elementNames[element]}　宜用{elementNames[weakness[element]]}克
    </span>
  )
}

function GoalSheet({ journey: j }: Pick<Props, 'journey'>) {
  const c = challenges[j.level - 1]
  const clear = j.stars > 0
  const m = j.metrics
  const flags = earned(c, m)
  const b = j.battle
  const bonus = c.bonus === 'hp' ? b.hp : (m[c.bonus] ?? 0)
  const marks = [Math.min(m[c.objective] ?? 0, c.target), m.turns ?? 0, bonus]
  return (
    <div className="j-ledger">
      <Corners />
      <div className="j-portrait">
        <EnemyPortrait id={b.enemyId} />
        <strong>{enemies[b.enemyId].name}</strong>
        <span>
          气血　{b.enemyHp} / {b.enemyMaxHp}
        </span>
      </div>
      <div className="j-record">
        <h3>
          {c.name}
          <span>{c.description}</span>
        </h3>
        {c.rating.map((text, i) => {
          const lit = flags[i] && clear
          return (
            <div className={'j-grade' + (lit ? ' lit' : '')} key={text}>
              <Star size={30} strokeWidth={1.4} fill={lit ? 'currentColor' : 'none'} />
              <span>{text}</span>
              <b>
                {i === 0 && c.objective === 'strike'
                  ? clear
                    ? '已击败'
                    : '未击败'
                  : marks[i] + ' / ' + [c.target, c.par, c.amount][i]}
              </b>
            </div>
          )
        })}
        <p>{c.tactic}</p>
      </div>
    </div>
  )
}

function TrialEnd({ journey: j, dispatch, onRestart }: Props) {
  const won = j.stars > 0
  const next = won && j.level < challenges.length
  return (
    <Stage
      overline={
        '问道三十关　·　' + challengeChapters[Math.floor((j.level - 1) / 5)] + '　·　第 ' + j.level + ' 关'
      }
      title={won ? (j.stars === 3 ? '三星圆满' : next ? '破境' : '大道已成') : '试炼未成'}
      subtitle={
        won
          ? next
            ? '已解锁第 ' + (j.level + 1) + ' 关 · ' + challenges[j.level].name
            : '三十境皆已踏破，仍可回溯旧关摘星。'
          : j.notice
      }
      footer={
        <>
          <button className="j-text" onClick={() => onRestart('challenge')}>
            <ChevronLeft size={19} />
            重选关卡
          </button>
          <button className={next ? 'j-text' : 'j-confirm'} onClick={() => dispatch({ type: 'retry' })}>
            <RefreshCw size={18} />
            再试此关
          </button>
          {next && (
            <button className="j-confirm" onClick={() => dispatch({ type: 'nextChallenge' })}>
              下一关 <ArrowRight size={20} />
            </button>
          )}
        </>
      }
    >
      <GoalSheet journey={j} />
    </Stage>
  )
}

function TowerRecord({ journey: j }: Pick<Props, 'journey'>) {
  const b = j.battle
  const next = Math.ceil((j.wins + 1) / towerRules.period) * towerRules.period
  const gift = towerRules.guardRelics[next / towerRules.period - 1]
  return (
    <div className="j-ledger">
      <Corners />
      <div className="j-portrait">
        <EnemyPortrait id={b.enemyId} />
        <strong>{enemies[b.enemyId].name}</strong>
        <EnemyNote id={b.enemyId} />
      </div>
      <div className="j-record">
        <h3>
          已破 {j.wins} 层<span>第 {next} 层守关</span>
        </h3>
        <div className="j-ascent">
          {Array.from({ length: towerRules.period }, (_, i) => {
            const n = next - towerRules.period + 1 + i
            return (
              <b key={i} className={n <= j.wins ? 'done' : n === j.floor ? 'here' : ''}>
                {guardian(n) ? <Crown size={26} /> : n}
              </b>
            )
          })}
        </div>
        {j.scene === 'ending' ? (
          <span>
            本战 {j.metrics.turns ?? 0} 回合　·　最高伤害 {j.metrics.damage ?? 0}　·　敌余气血 {b.enemyHp}
          </span>
        ) : (
          <span>
            胜守关者　回复 {towerRules.guardHeal} 气运{gift ? '　·　' + relics[gift].name : ''}
            {next === 4 ? '　·　展开翼轴' : next === 8 ? '　·　展开天象轴' : ''}
          </span>
        )}
        <p>
          {b.enemyId === 'chaos'
            ? '先积攒手牌。混沌会照搬破镜时的部位，转阶段时留一手，别让它借走你最强的攻势。'
            : enemies[b.enemyId].description}
        </p>
        <small>
          山海之种　{j.initialSeed}　·　{machines[b.machineId].name}　·　天劫 {b.trial} 重
        </small>
      </div>
    </div>
  )
}

function TowerEnd({ journey: j, dispatch, onRestart }: Props) {
  return (
    <Stage
      overline="无尽天梯"
      title={'止步第 ' + j.floor + ' 层'}
      subtitle="重走此路将沿用同一山海之种与机匣。"
      footer={
        <>
          <button className="j-text" onClick={() => onRestart('tower')}>
            <Compass size={20} />
            另辟新路
          </button>
          <button className="j-confirm" onClick={() => dispatch({ type: 'retry' })}>
            <RefreshCw size={19} />
            重走此路
          </button>
        </>
      }
    >
      <TowerRecord journey={j} />
    </Stage>
  )
}

function Stairway({ journey: j, dispatch }: Props) {
  const n = j.floor + 1
  const trial = towerTrial(n)
  const gateList = gates(j)
  return (
    <Stage
      overline={'无尽天梯　·　已破 ' + j.wins + ' 层' + (trial ? '　·　第 ' + trial + ' 重天劫' : '')}
      title={guardian(n) ? '第 ' + n + ' 层 · 守关' : '第 ' + n + ' 层 · 择路'}
      subtitle={j.notice ? '已获　' + j.notice : '气运与造物轮将带入下一战，每过四层可获补给。'}
      footer={
        <>
          <span>
            当前气运　{j.battle.hp} / {j.battle.maxHp}
          </span>
          <span>
            {trial ? '天劫叠加　·　' + trials[trial - 1].description : '择一路接受馈赠，也须承担相应代价。'}
          </span>
        </>
      }
    >
      <div className="j-row">
        {gateList.map(({ key, enemyId, detail, partId, cost }, index) => {
          const foe = enemies[enemyId]
          const oath = stairways[key]
          return (
            <button
              className={'j-tile j-gate ' + (guardian(n) ? 'j-rare' : '')}
              key={key}
              title={foe.description}
              onClick={() => dispatch({ type: 'choose', index })}
            >
              <Corners />
              <span className="j-tag">{oath.name}道</span>
              <EnemyPortrait className="j-gate-beast" id={foe.id} />
              <strong>{foe.name}</strong>
              <span className="j-gate-foe">
                气血 {towerHP(n, enemyId)}　·　
                <EnemyNote id={enemyId} />
              </span>
              <span className="j-gate-gift">
                {key === 'rain'
                  ? '回复 ' + Math.min(towerRules.gateHealing, j.battle.maxHp - j.battle.hp) + ' 气运'
                  : oath.gift}
              </span>
              <span className="j-details" title={partId ? parts[partId].description : undefined}>
                {detail || foe.title}
              </span>
              <span className="j-gate-cost">{stairways[cost].cost}</span>
              <span className="j-call">
                入{oath.name}道 <ArrowRight size={20} />
              </span>
            </button>
          )
        })}
      </div>
    </Stage>
  )
}

function Ending({ journey: j, onRestart, dispatch }: Props) {
  const { battle: b } = j
  const failed = b.phase === 'lost'
  const final = j.act === 4
  const gauntlet = j.mode === 'sandbox'
  const last = j.lastStrike?.enemyId === b.enemyId ? j.lastStrike : null
  // A level-up resets uses, but the spirit remains in the run's collection.
  const awakened = Object.keys(b.spirits)
  const hint = failed
    ? last?.pierce
      ? '锁尾可挡穿盾，仍需备足护盾。'
      : '凑齐两处克制，可打断对手反击。'
    : gauntlet
      ? '下次可入山海游历，集战、工、坛三印，开启大荒。'
      : ''
  const title = failed ? '气运已尽' : gauntlet ? '三战告捷' : final ? '天地初开' : '山海成卷'
  const story = failed
    ? '折戟于' + enemies[b.enemyId].name + '。残篇未尽，造化可重来。'
    : gauntlet
      ? '干戚落地，山门为你而开。'
      : final
        ? '混沌既破，清浊始分。山海有了名字，而你写下了第一笔。'
        : '三卷已成。来日集齐' + offerings.sealsRequired + '枚山海残印，可再访大荒。'
  return (
    <Stage
      title={title}
      overline={volumeNames[j.act - 1] + ' · ' + (j.mode === 'sandbox' ? '连战' : '游历')}
      subtitle={story}
      footer={
        <>
          <button className="j-text" onClick={() => dispatch({ type: 'retry' })}>
            <RefreshCw size={19} />
            同种再战
          </button>
          {gauntlet && !failed && (
            <button className="j-text" onClick={() => onRestart()}>
              更换机匣
            </button>
          )}
          <button
            className="j-confirm"
            onClick={() => (gauntlet && !failed ? onRestart('campaign') : onRestart())}
          >
            {gauntlet && !failed ? '山海游历' : '再入山海'} <ArrowRight size={20} />
          </button>
        </>
      }
    >
      <div className="j-finish">
        <div className={'j-procession' + (failed ? ' fallen' : '')}>
          <figure>
            {awakened.length ? (
              <Totem id={awakened[awakened.length - 1]} />
            ) : (
              <img src={itemSource(wheelKey(b.machineId))} alt="" />
            )}
            <figcaption>
              {awakened.length
                ? awakened.map((id) => recipes[id].name).join(' · ')
                : machines[b.machineId].name}
            </figcaption>
          </figure>
          <div className="j-seal">{failed ? '缘灭' : final ? '造化' : '大成'}</div>
          <figure>
            <EnemyPortrait id={b.enemyId} />
            <figcaption>
              {enemies[b.enemyId].name}　·　第 {b.turn} 回合
            </figcaption>
          </figure>
        </div>
        {last && (
          <div className="j-last-hit">
            {failed ? '最后一击' : '制胜一击'}　{last.formation}
            {last.devoured ? '　吞盾 ' + last.devoured : ''}
            {last.interrupted ? '　双克打断' : ''}　伤害 {last.damage}
          </div>
        )}
        <div>
          胜场　{j.wins}　　　气运　{b.hp} / {b.maxHp}　　　真灵　{awakened.length}　　　自创异种{'　'}
          {Object.values(b.customSpecies).filter((x) => x.isPromoted).length}
        </div>
        {hint && <small>{hint}</small>}
        <small>
          {j.mode === 'campaign' && '战功　' + j.feats + '　 · 　'}山海之种　{j.initialSeed}
        </small>
        {final && !failed && (
          <small>
            真结局 · 图鉴金框　
            {b.trial >= trials.length ? '十二重天劫已破' : '第 ' + (b.trial + 1) + ' 重天劫已开启'}
          </small>
        )}
      </div>
    </Stage>
  )
}

const nodeIcons = {
  blessing: Sun,
  normal: PawPrint,
  elite: CloudLightning,
  boss: Crown,
  event: ScrollText,
  altar: Flower2,
  forge: Hammer,
}
const stopName = (n: RouteNode) =>
  n.enemyId
    ? (n.sigil ? '劫印·' : '') + enemies[n.enemyId].name
    : n.story != null
      ? stories[n.story].name
      : trailNames[n.kind]
const pathInk = { fire: '#ad3e24', water: '#105d63' }
const chapterLabel = (j: JourneyState) =>
  (j.act === 4 ? '终卷' : '卷' + '一二三'[j.act - 1]) + '　·　' + volumeNames[j.act - 1]

export function RouteMap({
  journey: j,
  dispatch,
}: Pick<Props, 'journey'> & Partial<Pick<Props, 'dispatch'>>) {
  const [hover, inspect] = useState<RouteNode>()
  const [pinned, pin] = useState<RouteNode>()
  const spot = hover ?? pinned
  useEscape(dispatch ? 5 : 60, !!pinned, () => {
    inspect(undefined)
    pin(undefined)
  })
  if (j.mode === 'challenge') return <GoalSheet journey={j} />
  if (j.mode === 'tower') return <TowerRecord journey={j} />
  const describe = (n: RouteNode) => {
    if (!n.enemyId) return n.story != null ? stories[n.story].text : trailNames[n.kind]
    const feat = feats[n.enemyId]
    return (
      (n.sigil ? '劫印 · 首回转尽失 8 气运，双克可免。胜得战印。' : '') +
      enemies[n.enemyId].description +
      (j.mode === 'campaign'
        ? feat
          ? ' 战功 · ' + targetText(feat.objective, feat.target)
          : ' 本战无额外战功。'
        : '')
    )
  }
  const next = options(j)
  const span = j.map.length > 3 ? 1160 : 560
  const point = (i: number, n: RouteNode) => ({
    x: 680 + span * (i / (j.map.length - 1) - 0.5),
    y: n.path ? (n.path === 'fire' ? 116 : 278) : 196 + Math.sin(i * 1.69) * 36,
  })
  return (
    <div className="j-route">
      <svg className="j-trails" viewBox="0 0 1360 440" aria-hidden>
        {j.map.slice(1).map((step, i) =>
          j.map[i].map((from) =>
            step.map((to) => {
              if (from.path && to.path && from.path !== to.path) return null
              const a = point(i, from),
                b = point(i + 1, to),
                x = (a.x + b.x) / 2
              const path = from.path ?? to.path
              const blocked = path && j.battle.path && path !== j.battle.path
              const ink = path ? pathInk[path] : '#4d3119'
              const line =
                'M' + a.x + ' ' + a.y + ' C' + x + ' ' + a.y + ' ' + x + ' ' + b.y + ' ' + b.x + ' ' + b.y
              return (
                <g key={[i, from.path, to.path].join('-')} opacity={blocked ? 0.18 : 1}>
                  <path d={line} stroke={ink} fill="none" strokeWidth="8" opacity=".14" />
                  <path
                    d={line}
                    stroke={ink}
                    fill="none"
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeDasharray={i + 1 < j.step ? undefined : '2 8'}
                  />
                </g>
              )
            }),
          ),
        )}
      </svg>
      {j.map.map((step, i) =>
        step.map((n) => {
          const Icon = nodeIcons[n.kind]
          const { x, y } = point(i, n)
          const blocked = n.path && j.battle.path && n.path !== j.battle.path
          const current = !blocked && i + 1 === j.step
          const active = dispatch && next.includes(n)
          const classes = [
            'j-node',
            n.path,
            n.kind,
            blocked ? 'blocked' : current ? 'here' : active ? 'next' : i < j.step ? 'done' : '',
          ]
            .filter(Boolean)
            .join(' ')
          const label = stopName(n)
          const tooltip = describe(n)
          return (
            <button
              key={i + '-' + n.path}
              className={classes}
              style={{ left: x, top: y }}
              data-inspect={label + '　' + tooltip}
              aria-pressed={active ? undefined : pinned === n}
              aria-label={
                (active ? '前往' : '检视') +
                '第' +
                (i + 1) +
                '站 ' +
                (n.path ? pathRules[n.path].name : '') +
                label
              }
              onPointerEnter={(e) => {
                if (e.pointerType === 'mouse') inspect(n)
              }}
              onPointerLeave={() => inspect(undefined)}
              onFocus={(e) => {
                if (e.currentTarget.matches(':focus-visible')) inspect(n)
              }}
              onBlur={() => inspect(undefined)}
              onClick={() => {
                if (active) dispatch({ type: 'travel', branch: next.indexOf(n) })
                else {
                  inspect(undefined)
                  pin(pinned === n ? undefined : n)
                }
              }}
            >
              <span className="j-stone">
                <Icon size={28} />
              </span>
              <span className="j-caption">{label}</span>
              {current && <i>所在</i>}
            </button>
          )
        }),
      )}
      {spot ? (
        <div className="j-legend j-forecast" aria-live="polite">
          <strong>{stopName(spot)}</strong>
          {spot.enemyId && <EnemyNote id={spot.enemyId} />}
          <span>{describe(spot)}</span>
        </div>
      ) : (
        <div className="j-legend">
          {j.mode === 'campaign' && j.map.length > 3 && (
            <>
              <span style={{ color: pathInk.fire }}>
                <Flame size={21} />
                火脉道
              </span>
              <span style={{ color: pathInk.water }}>
                <Droplets size={21} />
                水脉道
              </span>
              <span>
                <Stamp size={19} />
                {markLine(j, true)}
              </span>
              <span>
                <Sword size={19} />
                战功　{j.feats}
              </span>
            </>
          )}
          <span>
            <Compass size={22} />
            {j.step} / {j.map.length}　{volumeNames[j.act - 1]}
          </span>
        </div>
      )}
    </div>
  )
}

function Travel({ journey: j, dispatch }: Props) {
  const next = options(j)
  const path = j.battle.path
  const foeId = next.length === 1 ? next[0].enemyId : undefined
  const feat = foeId && feats[foeId]
  const hint =
    next.length > 1
      ? '择一条地脉，效力持续至本卷终章。'
      : next[0].kind === 'elite'
        ? '劫云压境 · 首回合灵气 −' + offerings.eliteMist
        : path
          ? pathRules[path].description
          : chapters[j.act - 1].subheading
  return (
    <Stage
      overline={chapterLabel(j)}
      title="山海堪舆卷"
      subtitle={
        j.notice ||
        (foeId ? (
          <>
            <EnemyNote id={foeId} />
            {next[0].kind === 'elite' && <span>首回合灵气 −{offerings.eliteMist}</span>}
            <span>
              {feat
                ? '战功 · ' + targetText(feat.objective, feat.target) + '，可多看一份战利品'
                : enemies[foeId].description}
            </span>
          </>
        ) : (
          hint
        ))
      }
      footer={next.map((n, branch) => {
        const fork = next.length > 1 && n.path
        return (
          <button
            className={'j-confirm ' + (fork || '')}
            key={branch}
            onClick={() => dispatch({ type: 'travel', branch })}
          >
            {fork ? (
              <>
                {pathRules[fork].name} · {stopName(n)}
                <small>{pathRules[fork].description}</small>
              </>
            ) : (
              <>
                前往{stopName(n)} <ArrowRight size={20} />
              </>
            )}
          </button>
        )
      })}
    >
      <RouteMap journey={j} dispatch={dispatch} />
    </Stage>
  )
}

function Tablet({
  title,
  art,
  info,
  label,
  onClick,
  disabled,
}: {
  title: string
  art: ReactNode
  info: ReactNode
  label: ReactNode
  onClick: () => void
  disabled?: boolean
}) {
  return (
    <button className="j-tile j-tablet" onClick={onClick} disabled={disabled}>
      <Corners />
      <span className="j-icon">{art}</span>
      <strong>{title}</strong>
      <span className="j-info">{info}</span>
      <span className="j-call">{label}</span>
    </button>
  )
}

function Encounter({ journey: j, dispatch }: Props) {
  const event = j.scene === 'event' ? stories[currentNode(j).story!] : undefined
  const choices = event ? event.choices : boonsFor(j.act)
  const [seen, look] = useState('')
  // This preview lives in the page. Any open panel sits above it.
  useEscape(5, !!seen, () => look(''))
  const icons = {
    omen: Stamp,
    coin: Coins,
    life: Heart,
    staff: Sun,
    stone: Bird,
    rest: Flower2,
    card: ScrollText,
  }
  return (
    <Stage
      overline={chapterLabel(j)}
      title={event?.name ?? '起卦赐福'}
      footer={choices.map((c, i) =>
        'cardId' in c ? (
          <button
            key={i}
            className="j-text study-boon"
            aria-expanded={seen === c.cardId}
            onClick={() => look(seen === c.cardId ? '' : c.cardId)}
          >
            {seen === c.cardId ? '收起' : '检视'} · {cards[c.cardId].name}
          </button>
        ) : null,
      )}
      subtitle={event?.text ?? '卦象已成，择一福泽随身。'}
    >
      <div className="j-row">
        {choices.map((choice, index) => {
          const Icon = icons[choice.id]
          const enabled = canChoose(j, choice)
          const art =
            choice.id === 'coin' ? (
              <ItemArt id="pearl" size={85} />
            ) : choice.id === 'staff' ? (
              <ItemArt id="staff" size={89} />
            ) : 'cardId' in choice ? (
              <img className="j-boon-art" alt="" src={cardArt(choice.cardId)} />
            ) : (
              <Icon />
            )
          return (
            <Tablet
              key={index}
              title={choice.name}
              art={art}
              disabled={!enabled}
              info={
                'cardId' in choice ? (
                  <>
                    {choice.description}
                    <br />
                    {cards[choice.cardId].cost} 灵气 · {cards[choice.cardId].description}
                  </>
                ) : (
                  choice.description
                )
              }
              label={
                enabled ? (
                  <>
                    选择 <ArrowRight size={18} />
                  </>
                ) : choice.id === 'omen' ? (
                  risk(j, choice.effect)
                ) : 'price' in choice ? (
                  '妖丹不足'
                ) : choice.id === 'staff' ? (
                  '无可交换'
                ) : (
                  '气运不足'
                )
              }
              onClick={() => dispatch({ type: 'choose', index })}
            />
          )
        })}
        {seen && (
          <aside className="j-study-face">
            <div className="card">
              <CardFace id={seen} cost={cards[seen].cost} />
            </div>
          </aside>
        )}
      </div>
    </Stage>
  )
}

const mutable = (s: ReelSlotInstance) => parts[s.partId].tier !== 'junk'
const removable = (j: JourneyState, s: ReelSlotInstance) =>
  mutable(s) && j.battle.reels.some((r) => r.slots.length > rules.minSlots && r.slots.includes(s))

function Altar({ journey: j, dispatch }: Props) {
  const [mode, setMode] = useState<'remove' | 'evolve' | 'menu'>('menu')
  const [uid, setUid] = useState('')
  const b = j.battle
  const slots = b.reels.flatMap((r) => r.slots)
  const slot = slots.find((s) => s.uid === uid)
  const heal = restAmount(b)
  const potential = (s: ReelSlotInstance) => !!parts[s.partId].evolutions
  if (slot && mode === 'evolve') {
    const p = parts[slot.partId]
    return (
      <Stage
        title={p.name}
        overline="指引蜕变"
        subtitle="择一分支，推进一次。最先达成的分支决定蜕变形态。"
        footer={<Back onClick={() => setUid('')} />}
      >
        <div className="j-row">
          {p.evolutions?.map((branch) => {
            const target = branch.targetPartId
            const next = parts[target]
            const goal = evolutionGoal(b, branch)
            const count = slot.evolutionProgress[target] ?? 0
            return (
              <button
                key={target}
                className="j-tile j-prize j-rare"
                onClick={() => dispatch({ type: 'evolve', target, uid })}
              >
                <Corners />
                <PartArt id={target} />
                <strong>{next.name}</strong>
                <span className="j-type">
                  {branch.branchName}　{count}/{goal}
                </span>
                <PartData id={target} />
                <span className="j-info">{next.description ?? next.loreFragment}</span>
                <span className="j-call">
                  {count + 1 >= goal ? '立即蜕变' : '推进至 ' + (count + 1) + '/' + goal}
                </span>
              </button>
            )
          })}
        </div>
      </Stage>
    )
  }
  if (mode !== 'menu') {
    const cut = mode === 'remove'
    return (
      <Stage
        overline="女娲造物坛"
        title={cut ? '凿除一槽' : '选择部位'}
        subtitle={
          cut
            ? '凿槽将移除该部位及附魔。每轴至少保留 ' + rules.minSlots + ' 槽。'
            : '可蜕变的部位会亮起，点击后选择进化分支。'
        }
        footer={<Back onClick={() => setMode('menu')} />}
      >
        <SlotPicker
          journey={j}
          allowed={cut ? (s) => removable(j, s) : potential}
          label={() => (cut ? '凿除此槽' : '选择分支')}
          select={(s) => (cut ? dispatch({ type: 'remove', uid: s.uid }) : setUid(s.uid))}
        />
      </Stage>
    )
  }
  return (
    <Stage
      overline={chapterLabel(j)}
      title="女娲造物坛"
      subtitle="取泥、补天、造物。一坛仅可祭祀一次。"
      footer={
        <button className="j-text" onClick={() => dispatch({ type: 'continue' })}>
          离开祭坛 <ArrowRight size={18} />
        </button>
      }
    >
      <div className="j-row">
        <Tablet
          title="静心休整"
          art={<Heart />}
          info={'回复气运上限的 ' + offerings.restRatio * 100 + '%。'}
          label={heal ? '气运 +' + heal : '气运已满'}
          disabled={!heal}
          onClick={() => dispatch({ type: 'rest' })}
        />
        <Tablet
          title="凿槽"
          art={<Pickaxe />}
          info="除去一格部位及其附魔，缩小转动范围。"
          label="选择槽位"
          disabled={!slots.some((s) => removable(j, s))}
          onClick={() => setMode('remove')}
        />
        <Tablet
          title="蜕变"
          art={<Feather />}
          info="将一个部位的进化进度推进一次。"
          label="选择部位"
          disabled={!slots.some(potential)}
          onClick={() => setMode('evolve')}
        />
        {j.act === 4 ? (
          <Tablet
            title="燃照影灯"
            art={<FlameKindling />}
            info="混沌二阶初现时，获得零费偷天换日与一枚锁魂钉。锁同位同形可破镜。"
            label={offerings.lampPrice + ' 妖丹' + (j.gold < offerings.lampPrice ? ' · 不足' : '')}
            disabled={j.gold < offerings.lampPrice}
            onClick={() => dispatch({ type: 'lamp' })}
          />
        ) : (
          <Tablet
            title="铭刻坛印"
            art={<Stamp />}
            info="舍弃本次养成，得坛印。另两枚取自劫印精英与天工铸炉。"
            label={owns(j, 'altar') ? '已铭刻' : markLine(j)}
            disabled={owns(j, 'altar')}
            onClick={() => dispatch({ type: 'seal' })}
          />
        )}
      </div>
    </Stage>
  )
}

function Secret({ journey: j, dispatch }: Props) {
  const [melt, setMelt] = useState(false)
  const [keep, setKeep] = useState<ReelSlotInstance>()
  const canMelt = (s: ReelSlotInstance) => removable(j, s) && s.uid !== keep?.uid
  if (melt)
    return (
      <Stage
        overline="灵墟密室"
        title="熔妖鼎"
        subtitle={
          keep
            ? '为' + parts[keep.partId].name + '选择同轴祭品。祭品消失，仅空附魔位可继承其附魔。'
            : '选择保留的主槽，吸纳祭品的基础攻、盾与加算倍率。'
        }
        footer={<Back onClick={() => (keep ? setKeep(undefined) : setMelt(false))} />}
      >
        <SlotPicker
          key={keep?.uid ?? 'main'}
          journey={j}
          allowed={canMelt}
          axis={keep && parts[keep.partId].axis}
          label={() => (keep ? '献祭此槽' : '保留此槽')}
          select={(s) => (keep ? dispatch({ type: 'melt', uid: keep.uid, consumeUid: s.uid }) : setKeep(s))}
        />
      </Stage>
    )
  const { cauldronPrice: price, cauldronOdds: odds } = offerings
  return (
    <Stage
      title="灵墟密室"
      overline="歧途 · 卷中秘境"
      subtitle={j.notice || '石门只开一回。炉火尚温，匣中有声。'}
      footer={
        <button className="j-text" onClick={() => dispatch({ type: 'continue' })}>
          离开密室 <ArrowRight size={18} />
        </button>
      }
    >
      <div className="j-row">
        <Tablet
          title="熔妖鼎"
          art={<FlameKindling />}
          info="将同一轴的两槽合为一槽，保留主槽特效，合并攻、盾与加算倍率。"
          disabled={!j.battle.reels.some((r) => r.slots.some(canMelt))}
          label="选择主槽"
          onClick={() => setMelt(true)}
        />
        <Tablet
          title="玄金匣"
          art={<Gem />}
          info={'投入 ' + price + ' 妖丹，等概率开出 ' + odds.join('、') + ' 枚妖丹。'}
          disabled={j.gold < price}
          label={j.gold < price ? '妖丹不足' : '开匣'}
          onClick={() => dispatch({ type: 'wager' })}
        />
      </div>
    </Stage>
  )
}

type EnchantId = keyof typeof enchants
type Offer = { item: Purchase; id: string } | { item: 'enchant'; id: EnchantId }
function Forge({ journey: j, dispatch }: Props) {
  const [sac, give] = useState('')
  const [offer, setOffer] = useState<Offer>()
  const [tab, selectTab] = useState(0)
  const stock = j.stock!
  if (offer) {
    const { item, id } = offer
    const part = item === 'part' ? parts[id] : null
    const name = part?.name ?? enchants[id as EnchantId].name
    return (
      <Stage
        title={name}
        overline="天工铸炉"
        subtitle={
          part ? (
            <>
              <PartText id={part.id} />
              <PartData id={part.id} /> 保留槽位附魔与永久加成，重置进化进度
            </>
          ) : (
            '选择附魔槽位，将覆盖原有附魔。'
          )
        }
        footer={<Back onClick={() => setOffer(undefined)} />}
      >
        <SlotPicker
          journey={j}
          axis={part?.axis}
          allowed={(s) => mutable(s) && (part ? s.partId !== id : s.enchant !== id)}
          label={() =>
            (part ? '替换 · ' + priceOf('part', id) : '附魔 · ' + enchants[id as EnchantId].price) + ' 妖丹'
          }
          select={(s) => {
            if (offer.item === 'enchant') dispatch({ type: 'enchant', id: offer.id, uid: s.uid })
            else dispatch({ type: 'buy', item: offer.item, id: offer.id, uid: s.uid })
            setOffer(undefined)
          }}
        />
      </Stage>
    )
  }
  const goods: Offer[][] = [
    Object.values(enchants).map((e) => ({ item: 'enchant', id: e.id })),
    stock.parts.map((id) => ({ item: 'part', id })),
    stock.cards.map((id) => ({ item: 'card', id })),
    stock.relic ? [{ item: 'relic', id: stock.relic }] : [],
  ]
  const buy = (o: Offer) => {
    if (o.item === 'part' || o.item === 'enchant') setOffer(o)
    else dispatch({ type: 'buy', item: o.item, id: o.id })
  }
  return (
    <Stage
      title="天工铸炉"
      overline={chapterLabel(j)}
      subtitle={
        j.notice ||
        (tab === 3
          ? '购入即补货。携带超过两件后，每多一件法宝，购宝多花 15 妖丹。'
          : '附魔永久随槽。更换部位时，原有附魔与成长依然保留。')
      }
      footer={
        <>
          <button
            className="j-text"
            disabled={j.gold < prices.reroll}
            onClick={() => dispatch({ type: 'reroll' })}
          >
            <RefreshCw size={19} /> 刷新货架 · {prices.reroll} 妖丹
          </button>
          <button className="j-confirm" onClick={() => dispatch({ type: 'continue' })}>
            离开铸炉 <ArrowRight size={20} />
          </button>
        </>
      }
    >
      <div className="j-goods">
        <div className="j-tabs">
          {['附魔', '部位', '天命', '法宝', owns(j, 'craft') ? '◆ 工印已成' : '◇ 铸工印'].map((n, i) => (
            <button key={i} aria-pressed={i === tab} onClick={() => selectTab(i)}>
              {n}
            </button>
          ))}
        </div>
        <div className="j-row" key={tab}>
          {tab === 4 ? (
            <div className="craft-mark">
              <h3>{owns(j, 'craft') ? '天工印已成' : '两法择一 · 铸就工印'}</h3>
              <p>三印各一枚，北山尽处开启大荒。铸印后仍可购物。</p>
              {!owns(j, 'craft') && (
                <>
                  <button
                    disabled={j.gold < prices.craft}
                    className="j-confirm"
                    onClick={() => dispatch({ type: 'craft' })}
                  >
                    铸印 · {prices.craft} 妖丹
                  </button>
                  {j.battle.relics.length > 0 && (
                    <>
                      <select aria-label="选择献祭法宝" value={sac} onChange={(e) => give(e.target.value)}>
                        <option value="">选一件法宝</option>
                        {j.battle.relics.map((id) => (
                          <option key={id} value={id}>
                            {relics[id].name}
                          </option>
                        ))}
                      </select>
                      <button
                        className="j-text"
                        disabled={!sac}
                        onClick={() => dispatch({ type: 'craft', sacrifice: sac })}
                      >
                        献祭并铸印
                      </button>
                    </>
                  )}
                </>
              )}
            </div>
          ) : (
            !goods[tab].length && <span className="j-empty">此类宝物已售罄</span>
          )}
          {goods[tab]?.map((o) => {
            const { item, id } = o
            const price = item === 'enchant' ? enchants[o.id].price : priceOf(item, id, j)
            const p = item === 'part' ? parts[id] : undefined
            const itemData =
              item === 'enchant'
                ? enchants[o.id]
                : item === 'relic'
                  ? relics[id]
                  : item === 'card'
                    ? cards[id]
                    : p!
            const Icon = id === 'crimson_gold' ? Flame : id === 'soul_jade' ? Gem : Sparkles
            return (
              <button className="j-tile j-product" key={id} disabled={j.gold < price} onClick={() => buy(o)}>
                <Corners />
                {p ? (
                  <PartArt id={id} />
                ) : item === 'card' ? (
                  <img className="j-card-art" src={cardArt(id)} alt="" />
                ) : item === 'relic' ? (
                  <ItemArt id={id} size={130} />
                ) : (
                  <span className={'j-icon ' + id}>
                    <Icon />
                  </span>
                )}
                <strong>{itemData.name}</strong>
                {p ? (
                  <>
                    <span className="j-type">
                      <PartText id={id} />
                    </span>
                    <PartData id={id} />
                  </>
                ) : (
                  item === 'card' && <span className="j-type">{cards[id].cost} 灵气</span>
                )}
                <span className="j-info">{itemData.description ?? p?.loreFragment}</span>
                <span className="j-call">
                  <ItemArt id="pearl" size={26} />
                  {price} 妖丹 ·{' '}
                  {j.gold < price ? '不足' : item === 'card' || item === 'relic' ? '购买' : '选择槽位'}
                </span>
              </button>
            )
          })}
        </div>
      </div>
    </Stage>
  )
}

function Expansion({ journey: j, dispatch }: Props) {
  const r = j.battle.reels.at(-1)!
  if (j.act === 3) {
    const p = parts.genesis
    return (
      <Stage
        overline="北山尽处，混沌之门已开"
        title="三印归一"
        subtitle={
          <>
            获得终卷天象「{p.name}」 <PartData id={p.id} /> 下回合多得一枚锁魂钉。择一替换。
          </>
        }
        footer={
          <button className="j-text" onClick={() => dispatch({ type: 'continue' })}>
            保留原天象，进入大荒 <ArrowRight size={18} />
          </button>
        }
      >
        <SlotPicker
          journey={j}
          axis="aura"
          allowed={(s) => mutable(s) && s.partId !== p.id}
          label={() => '替换为辟地'}
          select={(s) => dispatch({ type: 'continue', uid: s.uid })}
        />
      </Stage>
    )
  }
  return (
    <Stage
      overline={volumeNames[j.act - 1] + ' · 卷成'}
      title={r.axis === 'wing' ? '羽翼初张' : '天象降临'}
      subtitle={j.notice}
      footer={
        <button className="j-confirm" onClick={() => dispatch({ type: 'continue' })}>
          前往{volumeNames[j.act]}
          <ArrowRight size={20} />
        </button>
      }
    >
      <div className="j-awaken">
        <div className="j-row j-axes">
          {j.battle.reels.map((reel) => (
            <span key={reel.axis}>{axisNames[reel.axis]}</span>
          ))}
        </div>
        <div className="j-row">
          {r.slots.map((slot) => {
            const p = parts[slot.partId]
            return (
              <div key={slot.uid} className="j-tile">
                <Corners />
                <PartArt id={p.id} />
                <strong>{p.name}</strong>
                <PartData id={p.id} />
                <span className="j-info">{p.description ?? p.loreFragment}</span>
              </div>
            )
          })}
        </div>
      </div>
    </Stage>
  )
}

export function Journey(props: Props) {
  switch (props.journey.scene) {
    case 'map':
      return <Travel {...props} />
    case 'reward':
      return <Rewards {...props} />
    case 'tower':
      return <Stairway {...props} />
    case 'ending':
      if (props.journey.mode === 'challenge') return <TrialEnd {...props} />
      if (props.journey.mode === 'tower') return <TowerEnd {...props} />
      return <Ending {...props} />
    case 'blessing':
    case 'event':
      return <Encounter {...props} />
    case 'altar':
      return <Altar {...props} />
    case 'forge':
      return <Forge {...props} />
    case 'secret':
      return <Secret {...props} />
    case 'expand':
      return <Expansion {...props} />
    default:
      return null
  }
}
