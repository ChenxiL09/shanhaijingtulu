import { RecipeScan, SchemesBar } from './Lineage'
import { useState } from 'react'
import {
  CircleDot,
  Coins,
  Feather,
  Compass,
  HeartPulse,
  Split,
  Leaf,
  Zap,
  Link,
  Flame,
  Orbit,
  Infinity,
  Hand,
  Star,
  LockKeyhole,
  Sparkles,
  ScrollText,
  X,
} from 'lucide-react'
import { baseCardId, cards, elementNames, parts, machines } from '../data'
import {
  axes,
  basicGear,
  gearError,
  heirloomPoints,
  reason,
  getLabel,
  cardCap,
  catalog,
  maxSlots,
  minSlots,
  type Gear,
  type Legacy,
} from '../engine/legacy'
import { benefit, lines, nodes, charms, canLearn } from '../engine/roots'
import type { JourneyAction, JourneyState } from '../engine/journey'
import { PartLore, partArt, cardArt, Corners, Totem } from './Art'
import { sound } from './audio'
import './roots.css'
const icons = [
  Compass,
  Feather,
  Hand,
  Split,
  Orbit,
  Leaf,
  Link,
  HeartPulse,
  Star,
  Infinity,
  ScrollText,
  Coins,
  Flame,
  CircleDot,
  Zap,
]
const groups = ['手牌', '兽首', '兽身', '足尾', '翼饰', '天象', '信物']
const charmIcons = [Flame, HeartPulse, Split, Orbit, Feather, Star]
function mark(id: string) {
  if (cards[id] || parts[id]) return <img src={cards[id] ? cardArt(id) : partArt(id)} alt="" />
  const Icon = charmIcons[charms.findIndex((c) => c[0] === id)] ?? Sparkles
  return <Icon size={38} />
}
function info(id: string) {
  const p = parts[id]
  return p
    ? elementNames[p.element] +
        '　攻 ' +
        p.baseAttack +
        '　盾 ' +
        p.baseShield +
        (p.addMult ? '　+' + p.addMult + ' 倍' : '') +
        '　' +
        (p.description || p.loreFragment)
    : cards[id]
      ? cards[id].cost + ' 灵气　' + cards[id].description
      : charms.find((c) => c[0] === id)?.[2]
}
function library(i: number) {
  return catalog().filter((id) =>
    i === 0 ? !!cards[id] : i === 6 ? charms.some((c) => c[0] === id) : parts[id]?.axis === axes[i - 1],
  )
}
export function Workshop({
  machine,
  legacy: l,
  gear,
  save,
  close,
}: {
  machine: string
  legacy: Legacy
  gear?: Gear
  save: (g: Gear) => void
  close: () => void
}) {
  const [draft, update] = useState<Gear>(() => structuredClone(gear ?? basicGear(machine)))
  const [tab, group] = useState(0),
    [at, slot] = useState(0),
    [tip, show] = useState(''),
    [error, warn] = useState('')
  const a = axes[tab - 1],
    list = tab === 0 ? draft.deck : tab === 6 ? (draft.charm ? [draft.charm] : []) : draft.axes[a]
  const base = basicGear(machine)
  const limit = tab === 0 ? 12 : tab === 6 ? 1 : maxSlots(a, machine)
  const min = tab === 0 ? 7 : tab === 6 ? 0 : minSlots(a, machine)
  const locked = (id: string) => (a && base.axes[a].includes(id) ? '' : reason(id, l))
  const pool = library(tab).sort((x, y) => Number(!!locked(x)) - Number(!!locked(y)))
  const focus = tip || list[at] || pool[0]
  function swap(step: number) {
    if (!a || at >= list.length) return
    const next = structuredClone(draft)
    const row = next.axes[a]
    const to = (at + step + row.length) % row.length
    const id = row[at]
    row[at] = row[to]
    row[to] = id
    update(next)
    slot(to)
    show(id)
    warn('')
    sound('land', id)
  }
  function edit(id?: string) {
    if (id && locked(id)) {
      show(id)
      warn(locked(id))
      return
    }
    const next = structuredClone(draft)
    const row = tab === 0 ? next.deck : next.axes[a]
    if (tab === 6) next.charm = id ?? ''
    else if (id) row[at] = id
    else row.splice(at, 1)
    const why = gearError(next, machine, l)
    warn(why)
    if (why) return
    update(next)
    slot(id ? at : Math.max(at - 1, 0))
    show(id || '')
    sound('lock')
  }
  return (
    <div className="veil studio-screen" onClick={(e) => e.stopPropagation()}>
      <section className="workshop modal" role="dialog" aria-label="整备机匣">
        <Corners />
        <button aria-label="取消整备" className="close" onClick={close}>
          <X />
        </button>
        <div className="artisan">
          <h2>整备机匣</h2>
          <strong>{machines[machine].name}</strong>游历 {l.wins} 胜　·　首领 {l.bosses}　·　初始悟点{' '}
          {heirloomPoints(l)}
          <SchemesBar
            machine={machine}
            legacy={l}
            draft={draft}
            apply={(g) => {
              update(g)
              slot(0)
              show('')
            }}
            warn={warn}
          />
        </div>
        <div className="gear-tabs">
          {groups.map((n, i) => (
            <button
              key={n}
              className={i === tab ? 'on' : ''}
              onClick={() => {
                group(i)
                slot(0)
                warn('')
                show('')
              }}
            >
              {n}
              <small>
                {library(i).filter((id) => !reason(id, l)).length}/{library(i).length}
              </small>
            </button>
          ))}
        </div>
        <div className="gear-layout">
          <aside>
            <h3>
              已装入　{list.length} / {limit}
            </h3>
            <p>
              {tab === 0
                ? '7 至 12 张，珍稀牌至多三张。'
                : tab === 6
                  ? '只可携带一种信物，整局有效。'
                  : (tab === 4 ? '通关南山后展开。' : tab === 5 ? '通关西山后展开。' : '') +
                    '至少 ' +
                    min +
                    ' 槽。'}
            </p>
            <div className="gear-current">
              {list.map((id, i) => (
                <button
                  className={at === i ? 'on' : ''}
                  key={i}
                  onClick={() => {
                    slot(i)
                    show(id)
                    warn('')
                  }}
                >
                  {a && <small className="numbered">#{i + 1}</small>}
                  {mark(id)}
                  {getLabel(id)}
                </button>
              ))}
              {list.length < limit && (
                <button
                  className={at === list.length ? 'on' : ''}
                  onClick={() => {
                    slot(list.length)
                    show('')
                    warn('')
                  }}
                >
                  ＋ 添入
                </button>
              )}
            </div>
            <div>
              {a && (
                <>
                  <button
                    className="disrobe"
                    title="与上一槽交换"
                    disabled={at >= list.length}
                    onClick={() => swap(-1)}
                  >
                    前移
                  </button>
                  <button
                    className="disrobe"
                    title="与下一槽交换"
                    disabled={at >= list.length}
                    onClick={() => swap(1)}
                  >
                    后移
                  </button>
                </>
              )}
              <button
                className="disrobe"
                disabled={at >= list.length || list.length <= min}
                onClick={() => edit()}
              >
                卸下所选
              </button>
              <button
                className="disrobe"
                onClick={() => {
                  update(basicGear(machine))
                  slot(0)
                  show('')
                  warn('')
                }}
              >
                恢复初始
              </button>
            </div>
            <p>
              先点左侧槽位，再从右侧换入。
              {tab > 0 && tab < 6 ? '前拨 ← #1 ⇄ #' + list.length + ' → 后拨，首尾相邻。' : ''}
            </p>
          </aside>
          <article>
            <div className="engrams">
              {pool.map((id) => (
                <button
                  key={id}
                  className={(locked(id) ? 'sealed ' : '') + (id === focus ? 'bright' : '')}
                  title={info(id)}
                  onMouseEnter={() => show(id)}
                  onFocus={() => show(id)}
                  onClick={() => edit(id)}
                >
                  {mark(id)}
                  <b>{getLabel(id)}</b>
                  <small>
                    {locked(id) ? (
                      <>
                        <LockKeyhole size={12} />
                        {locked(id)}
                      </>
                    ) : cards[id] ? (
                      cards[id].cost + ' 灵气 · 限 ' + cardCap(id) + ' 张'
                    ) : parts[id] ? (
                      elementNames[parts[id].element] +
                      '　攻 ' +
                      parts[id].baseAttack +
                      ' 盾 ' +
                      parts[id].baseShield
                    ) : (
                      '可佩戴'
                    )}
                  </small>
                </button>
              ))}
            </div>
            <div className="gear-detail">
              {mark(focus)}
              <span>
                <b>{getLabel(focus)}</b>　
                {parts[focus] ? (
                  <>
                    <span>
                      攻 {parts[focus].baseAttack}　盾 {parts[focus].baseShield}　
                    </span>
                    <PartLore id={focus} />
                  </>
                ) : (
                  info(focus)
                )}
              </span>
            </div>
          </article>
        </div>
        <footer>
          <RecipeScan pool={draft.axes} />
          <span>{error || '保存后用于新局'}</span>
          <button className="confirm" onClick={() => save(draft)}>
            保存整备
          </button>
        </footer>
      </section>
    </div>
  )
}

export function Talents({ j, dispatch }: { j: JourneyState; dispatch: (a: JourneyAction) => void }) {
  const [refund, ask] = useState(false)
  const [focus, view] = useState('')
  const [mode, tab] = useState(0),
    [at, select] = useState(0),
    [drop, pick] = useState(0)
  const b = j.battle,
    l = j.legacy!,
    arts = b.arts ?? [],
    points = j.points ?? 0
  const unlocked = mode === 1 ? library(0).filter((id) => !reason(id, l)) : []
  const allowed = j.scene !== 'battle' && j.scene !== 'ending'
  const [active, name, desc, cost] = nodes[at],
    learned = arts.includes(active),
    ready = canLearn(arts, at)
  const news = j.growth?.unlocks ?? []
  const bank = catalog().filter((id) => !reason(id, l))
  const reading = focus || (mode === 1 ? b.deck[drop] : '')
  return (
    <section className="constellations">
      <div className="root-tabs gear-tabs">
        {['天赋树', '改编牌库', '解锁图鉴'].map((name, i) => (
          <button
            key={name}
            className={i === mode ? 'on' : ''}
            onClick={() => {
              tab(i)
              view('')
            }}
          >
            {name}
          </button>
        ))}
        <b>
          悟点　{points}　　 妖丹　{j.gold}
        </b>
      </div>
      {mode === 0 ? (
        <>
          <div className="grove">
            {lines.map((name, line) => (
              <div className={'grove-row line-' + line} key={name}>
                <strong>{name}</strong>
                <svg viewBox="0 0 900 138">
                  <path
                    d="M58 69 H123 C182 69 155 26 236 26 H316 Q397 26 460 69 M123 69 C182 69 155 112 236 112 H316 Q397 112 460 69 H758"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="3"
                    strokeDasharray="2 5"
                  />
                </svg>
                {nodes.map(([id, title, ex, n], i) => {
                  if (Math.floor(i / 5) !== line) return null
                  const got = arts.includes(id),
                    can = canLearn(arts, i)
                  const Icon = icons[i]
                  return (
                    <button
                      key={id}
                      data-node={i}
                      title={ex}
                      className={
                        'star-node n' +
                        (i % 5) +
                        (at === i ? ' on' : '') +
                        (got ? ' learnt' : can ? ' lit' : '')
                      }
                      onClick={() => select(i)}
                    >
                      <i>
                        <Icon size={28} />
                      </i>
                      <span>
                        {title}
                        <small>{got ? '已悟' : can ? n + ' 点' : '未启'}</small>
                      </span>
                    </button>
                  )
                })}
              </div>
            ))}
          </div>
          <div className="vow">
            <b>{name}</b>
            <span>
              {desc}
              <small className="gain">{benefit(active, b)}</small>
            </span>
            <button
              className="redistribute"
              disabled={!allowed || j.gold < 40 || j.retrained || !arts.length}
              onClick={() => {
                if (refund) dispatch({ type: 'retrain' })
                ask(!refund)
              }}
            >
              {j.retrained
                ? '已洗点'
                : refund
                  ? '确认返还 ' +
                    nodes.filter(([id]) => arts.includes(id)).reduce((a, n) => a + n[3], 0) +
                    ' 点？'
                  : '洗点 · 40 妖丹'}
            </button>
            <button
              className="confirm"
              disabled={!allowed || !ready || points < cost}
              onClick={() => dispatch({ type: 'learn', index: at })}
            >
              {learned
                ? '已领悟'
                : !allowed
                  ? '战间领悟'
                  : !ready
                    ? '需前置'
                    : points < cost
                      ? '尚缺 ' + (cost - points) + ' 点'
                      : '领悟 · ' + cost + ' 点'}
            </button>
          </div>
          <p>
            从左至右点亮，分岔任选一路即可汇合。天赋仅本局有效，每累计击败两位首领，新局多 1 悟点，至多 4 点。
          </p>
        </>
      ) : mode === 1 ? (
        <div className="study">
          <div className="study-deck">
            {b.deck.map((id, i) => (
              <button
                className={i === drop ? 'on' : ''}
                onClick={() => {
                  pick(i)
                  view(id)
                }}
                onMouseEnter={() => view(id)}
                data-inspect={getLabel(id) + '　' + info(id)}
                key={i}
              >
                {mark(id)}
                {getLabel(id)}
              </button>
            ))}
          </div>
          <div className="vow">
            <b>{getLabel(b.deck[drop])}</b>
            <span>
              {!allowed
                ? '战斗结束后才可改编。'
                : '选中上方手牌，点击下方牌替换，或删至最少六张。每次 25 妖丹。'}
            </span>
            <button
              className="confirm"
              disabled={!allowed || j.gold < 25 || b.deck.length <= 6}
              onClick={() => {
                dispatch({ type: 'edit', drop })
                pick(0)
                view('')
              }}
            >
              删去此牌
            </button>
          </div>
          <div className="engrams">
            {unlocked.map((id) => (
              <button
                disabled={
                  !allowed ||
                  j.gold < 25 ||
                  baseCardId(b.deck[drop]) === id ||
                  b.deck.filter((x) => baseCardId(x) === id).length >= (cards[id].rarity === 'rare' ? 1 : 3)
                }
                key={id}
                data-inspect={getLabel(id) + '　' + info(id)}
                onMouseEnter={() => view(id)}
                onFocus={() => view(id)}
                onClick={() => dispatch({ type: 'edit', drop, id })}
              >
                {mark(id)}
                <b>{getLabel(id)}</b>
                <small>
                  {cards[id].cost} 灵气 · {cards[id].description}
                </small>
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="register">
          <p>
            {[
              `已收录 ${bank.length} / ${catalog().length}`,
              `${l.wins} 胜`,
              `精英 ${l.elites}`,
              `首领 ${l.bosses}`,
              `战功 ${l.feats}`,
              `信物 ${getLabel(b.charm || '无')}`,
            ].join(' · ')}
          </p>
          <div className="engrams">
            {catalog()
              .sort(
                (x, y) =>
                  Number(news.includes(y)) - Number(news.includes(x)) ||
                  Number(!!reason(y, l)) - Number(!!reason(x, l)),
              )
              .map((id) => (
                <button
                  key={id}
                  onClick={() => view(id)}
                  onMouseEnter={() => view(id)}
                  onFocus={() => view(id)}
                  aria-pressed={focus === id}
                  className={reason(id, l) ? 'sealed' : ''}
                >
                  {mark(id)}
                  <b>{getLabel(id)}</b>
                  <small>{reason(id, l) || (news.includes(id) ? '新收录' : '已获得')}</small>
                </button>
              ))}
          </div>
        </div>
      )}
      {mode > 0 && (
        <div className="reading" aria-live="polite">
          {reading ? (
            <>
              {getLabel(reading)}　·　
              {parts[reading] ? (
                <>
                  <b>
                    攻 {parts[reading].baseAttack}　盾 {parts[reading].baseShield}　
                  </b>
                  <PartLore id={reading} />
                </>
              ) : (
                info(reading)
              )}
              {mode === 2 && '　·　' + (reason(reading, l) || '已收录')}
            </>
          ) : (
            '点选上方条目查看详情与解锁条件'
          )}
        </div>
      )}
      <div className="root-caption">
        {news.length
          ? '新收录　' +
            news.slice(0, 6).map(getLabel).join('　·　') +
            (news.length > 6 ? ' 等' + news.length + '件' : '')
          : '解锁与信物永久保留，可在游历开局时整备。'}
      </div>
    </section>
  )
}

import { recipes, relics } from '../data'
import { art } from './artSource'
export function Collection({ legacy: l, seals }: { legacy: Legacy; seals: string[] }) {
  const [tab, group] = useState(0)
  const pool = tab === 7 ? Object.keys(recipes) : tab === 8 ? Object.keys(relics) : library(tab)
  return (
    <section className="collection">
      <div className="tabs">
        {[...groups, '真灵', '法宝'].map((label, i) => (
          <button className={tab === i ? 'chosen' : ''} key={label} onClick={() => group(i)}>
            {label}
          </button>
        ))}
      </div>
      <div className="register" key={tab}>
        {pool.map((id) => {
          const recipe = tab === 7 ? recipes[id] : null,
            item = tab === 8 ? relics[id] : null
          const locked = recipe
            ? seals.includes(id)
              ? ''
              : '以此真灵出击'
            : item
              ? l.treasures?.includes(id)
                ? ''
                : id === 'staff'
                  ? '奇遇 · 夸父易杖'
                  : id === 'scroll' || id === 'stone'
                    ? '击败卷末首领'
                    : id === 'xuanyuan'
                      ? '击败精英'
                      : '天工铸炉购得'
              : reason(id, l)
          const summary = recipe
            ? Object.values(recipe.requiredPartIds)
                .map((row) => row.map(getLabel).join('/'))
                .join(' · ') +
              '。' +
              (id === 'fuzhu' ? '游历回复 4 气运，其他玩法回复 8。下回合敌攻减半。' : recipe.description)
            : item
              ? item.description
              : info(id)
          const label = recipe?.name ?? item?.name ?? getLabel(id)
          return (
            <article
              key={id}
              className={locked ? 'sealed' : ''}
              data-inspect={label + '　' + (locked || '已收录') + '　' + summary}
            >
              {recipe ? <Totem id={id} /> : item ? <img src={art('items/' + id)} alt="" /> : mark(id)}
              <div>
                <b>{label}</b>　<small>{locked || '已收录'}</small>
                <div>{summary}</div>
              </div>
            </article>
          )
        })}
      </div>
    </section>
  )
}
