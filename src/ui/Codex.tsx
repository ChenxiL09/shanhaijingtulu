import { useState } from 'react'
import {
  BookOpen,
  Check,
  ChevronRight,
  Feather,
  Flame,
  PenLine,
  Shield,
  Waves,
  Repeat2,
  Sword,
  Sprout,
  ScrollText,
  Anchor,
  Wind,
} from './InkIcons'
import { machines, parts, recipes } from '../data'
import { RecipeScan } from './Lineage'
import { talentBonus } from '../data/naming'
import type { BattleAction, BattleState, SpeciesRecord } from '../engine/battleTypes'
import {
  currentPart,
  matchesRecipe,
  valid,
  spiritMultiplier,
  pureTraits,
  recipePool,
  evaluateFormation,
} from '../engine/evaluator'
import { offeredTalents, speciesLore, spiritGoal, talents, speciesNameLimit } from '../engine/progression'
import type { TrueSpiritRecipe } from '../types/game'
import { Corners, Creature, Zodiac, partArt } from './Art'
import './codex.css'

type Talent = keyof typeof talents
const marks = {
  soul: Waves,
  blood: Flame,
  armor: Shield,
  tail: Repeat2,
  pierce: Sword,
  spring: Sprout,
  ash: ScrollText,
  anchor: Anchor,
  gale: Wind,
}
const axes = ['head', 'body', 'tail'] as const

function Recipe({ state, recipe }: { state: BattleState; recipe: TrueSpiritRecipe }) {
  const [reading, read] = useState(false)
  const spirit = state.spirits[recipe.id]
  const mult = spiritMultiplier(recipe, spirit?.level ?? 1)
  const visible = state.phase === 'modify' && !state.reels.some((r) => r.blinded)
  const complete = visible && matchesRecipe(state.reels, recipe.id)
  const sealed = state.enemyId === 'chaos' && state.stage === 1
  const pieces = axes.map((axis, i) => {
    const ids = recipe.requiredPartIds[axis]
    const r = state.reels[i]
    const p = visible && valid(r) ? currentPart(r) : null
    const matched = p && ids.some((id) => id === p.id || id === p.parentId)
    return { ids, matched, wild: complete && !matched && r.tempWildThisTurn }
  })

  return (
    <article className={'cx-recipe cx-' + recipe.id + (spirit ? ' awakened' : '')}>
      <button
        className="cx-plate"
        aria-pressed={reading}
        aria-label={recipe.name + '志异'}
        onClick={() => read(!reading)}
      >
        <Zodiac />
        <Creature ids={pieces.map((p) => p.ids[0])} spirit={recipe.id} tier={3} />
        {!spirit && !reading && <span className="ink-unknown">?</span>}
        {reading && <span className="cx-verse">{recipe.loreText.replace('。', '。\n')}</span>}
        <BookOpen size={19} />
      </button>
      <div className="cx-heading">
        {recipe.name}
        <b>×{sealed ? +(mult * 0.5).toFixed(2) : mult.toFixed(1)}</b>
      </div>
      <div className="cx-parts" aria-label="三件部位合成真灵">
        {pieces.map(({ ids, matched, wild }) => (
          <div key={ids[0]} className={matched || wild ? 'fits' : ''}>
            <div className="cx-icon" title={wild ? '百变画皮替代' : undefined}>
              <span className={'art-' + ids[0]}>
                <img src={partArt(ids[0])} alt="" />
              </span>
              {(matched || wild) && <Check aria-label={wild ? '画皮替代' : '已匹配'} size={18} />}
            </div>
            {parts[ids[0]].name}
            {ids.slice(1).map((id) => (
              <small key={id}>或{parts[id].name}</small>
            ))}
          </div>
        ))}
      </div>
      <p>
        {(state.campaign && recipe.id === 'fuzhu'
          ? '回复 4 点气运，敌方下回合攻击减半。'
          : recipe.description
        )
          .split(/(?<=，)/)
          .map((sentence) => (
            <span key={sentence}>{sentence}</span>
          ))}
      </p>
      <div className="cx-status">
        {spirit ? <strong>已觉醒 · {spirit.level} 阶</strong> : '未觉醒'}
        <span aria-label={'升阶进度 ' + (spirit?.uses ?? 0) + '/' + spiritGoal}>
          {Array.from({ length: spiritGoal }, (_, i) => (
            <i className={i < (spirit?.uses ?? 0) ? 'filled' : ''} key={i} />
          ))}
        </span>
      </div>
      {complete && (
        <div className="cx-stamp">
          {sealed
            ? '折半'
            : state.enemyId === 'chaos' && state.memorized?.includes(recipe.id)
              ? '镜反'
              : '相合'}
        </div>
      )}
      <Corners />
    </article>
  )
}

function Species({ state, entries }: { state: BattleState; entries: SpeciesRecord[] }) {
  const [signature, select] = useState('')
  const record = entries.find((entry) => entry.signatureHash === signature) ?? entries[0]
  const goal = Math.max(
    2,
    machines[state.machineId].promotionCount - Number(state.arts?.includes('kin') ?? false),
  )
  if (!record)
    return (
      <div className="cx-empty">
        <Feather size={68} strokeWidth={1.2} />
        <strong>此卷尚待落笔</strong>
        <span>以同一组首、躯、尾出击 {goal} 次，即可为异种赐名，选取天赋。</span>
        <small>上古真灵、断首与废槽不计入异种。</small>
      </div>
    )

  const talent = talents[record.bonusTalentId as Talent]
  return (
    <div className="cx-entries">
      <div className="cx-index">
        {entries.map((entry) => (
          <button
            key={entry.signatureHash}
            aria-pressed={entry === record}
            onClick={() => select(entry.signatureHash)}
          >
            <Creature ids={entry.partIds} />
            <span>
              {entry.name}
              <small>{entry.isPromoted ? '自创真灵' : '出击 ' + entry.strikeCount + ' / ' + goal}</small>
            </span>
            <ChevronRight size={20} />
          </button>
        ))}
      </div>
      <article key={record.signatureHash} className="cx-folio">
        <div className="cx-portrait">
          <Zodiac />
          <Creature ids={record.partIds} />
        </div>
        <div className="cx-manuscript">
          <div className="cx-inscription">
            <i className="seal">{record.isPromoted ? '真灵' : '异种'}</i>
            {record.name}
          </div>
          <div className="cx-origin">{record.partIds.map((id) => parts[id].name).join('　·　')}</div>
          <p>{speciesLore(record)}</p>
          <div className="cx-history">
            出击 <b>{record.strikeCount}</b> 次　 最高伤害 <b>{record.maxDamageDealt}</b>
          </div>
          <div className="cx-gift">
            {talent ? (
              <>
                <strong>
                  {talent.name}　×{(talentBonus.mult + (record.growth ?? 0)).toFixed(1)}
                  {record.ashAttack ? '　永久攻 +' + record.ashAttack : ''}
                </strong>
                {talent.description}
              </>
            ) : (
              <>再以此形出击 {goal - record.strikeCount} 次，即可晋升真灵。</>
            )}
          </div>
        </div>
        <Corners />
      </article>
    </div>
  )
}

export function Codex({ state }: { state: BattleState }) {
  const [page, turn] = useState(0)
  const [custom, showCustom] = useState(false)
  const [pure, open] = useState(false)
  const current =
    state.phase === 'modify' && !state.reels.some((r) => r.blinded)
      ? evaluateFormation(state).pure
      : undefined
  const entries = Object.values(state.customSpecies).sort(
    (a, b) =>
      Number(b.isPromoted) - Number(a.isPromoted) ||
      b.strikeCount - a.strikeCount ||
      b.maxDamageDealt - a.maxDamageDealt,
  )
  return (
    <div className="cx-book">
      <nav className="cx-nav" aria-label="图鉴分卷">
        <button
          aria-pressed={!custom && !pure}
          onClick={() => {
            showCustom(false)
            open(false)
          }}
        >
          <BookOpen /> 上古真灵
        </button>
        <button
          aria-pressed={custom}
          onClick={() => {
            showCustom(true)
            open(false)
          }}
        >
          <Feather /> 自创异种 <small>{entries.length}</small>
        </button>
        <button
          aria-pressed={pure}
          onClick={() => {
            showCustom(false)
            open(true)
          }}
        >
          <Flame />
          纯血十脉
        </button>
        {!custom &&
          !pure &&
          ['卷一', '卷二', '卷三'].map((t, i) => (
            <button key={i} aria-pressed={i === page} onClick={() => turn(i)}>
              {t}
            </button>
          ))}
      </nav>
      <RecipeScan pool={recipePool(state)} />
      {pure ? (
        <>
          <div className="blood-scroll">
            {Object.entries(pureTraits).map(([id, t], i) => (
              <article key={id} className={current?.some((key) => key === id) ? 'resonant' : ''}>
                <i>{'金木水火土兽鳞羽神诡'[i]}</i>
                <span>
                  <b>{t.name}</b>
                  {t.description}
                </span>
              </article>
            ))}
          </div>
          <div className="cx-legend">
            首、躯、尾同五行或同科属成纯血，两脉可并发　·　天象与三轴主行相合或相生，天人感应 ×1.15
          </div>
        </>
      ) : custom ? (
        <Species state={state} entries={entries} />
      ) : (
        <>
          <div className="cx-scrolls">
            {Object.values(recipes)
              .slice(page * 4, page * 4 + 4)
              .map((recipe) => (
                <Recipe key={recipe.id} recipe={recipe} state={state} />
              ))}
          </div>
          <div className="cx-legend">
            <span>
              <Check size={19} /> 当前相合的部位，进化后仍可用
            </span>
            <span>以真灵击败敌人或累计出击 {spiritGoal} 次，即可升阶。</span>
            <span>
              <BookOpen size={19} /> 点兽影读志异
            </span>
          </div>
        </>
      )}
    </div>
  )
}

export function Promote({
  advanced,
  state,
  play,
}: {
  advanced: boolean
  state: BattleState
  play: (action: BattleAction) => void
}) {
  const record = state.pendingSpecies ? state.customSpecies[state.pendingSpecies] : null
  const [name, rename] = useState(record?.name ?? '')
  if (!record) return null
  return (
    <div className="cx-promote">
      <div className="cx-birth">
        <div className="cx-portrait">
          <Zodiac />
          <Creature ids={record.partIds} />
        </div>
        <div>
          <div className="cx-witness">同形出击 {record.strikeCount} 次　·　真灵初成</div>
          {advanced ? (
            <label>
              <PenLine size={23} />
              <input
                value={name}
                onChange={(e) => rename(e.target.value)}
                aria-label="真灵名"
                maxLength={speciesNameLimit}
                placeholder={record.name}
                onFocus={(e) => e.currentTarget.select()}
              />
            </label>
          ) : (
            <h2>{record.name}</h2>
          )}
          <div className="cx-origin">{record.partIds.map((id) => parts[id].name).join('　·　')}</div>
        </div>
      </div>
      <div className="cx-invite">
        {advanced ? '冠名天赋共九项　·　从本次出现的三项中择一' : '为真灵选一项天赋　·　首卷过后可自取灵名'}
      </div>
      <div className="cx-talents">
        {offeredTalents(state).map((id) => {
          const Mark = marks[id]
          return (
            <button
              key={id}
              className={'cx-' + id}
              onClick={() => play({ type: 'promote', name: name.trim() || record.name, talent: id })}
            >
              <Corners />
              <strong>
                <Mark size={32} />
                {talents[id].name}
              </strong>
              <span>{talents[id].description}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
