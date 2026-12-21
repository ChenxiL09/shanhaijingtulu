import { reportModel } from '../engine/report'
import { exportReport } from './exportReport'
import { useRef, useId, useState, type CSSProperties } from 'react'
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  CloudLightning,
  Crown,
  Flower2,
  Hammer,
  PawPrint,
  RefreshCw,
  ScrollText,
  Sparkles,
  Sun,
  X,
} from './InkIcons'
import { recipes, cards, enemies, machines, parts, relics, trials } from '../data'
import { offerings, pathRules, stories, trailNames, volumeNames } from '../data/journey'
import { getLabel } from '../engine/legacy'
import { traversed, type StopRecord } from '../engine/scroll'
import type { JourneyState } from '../engine/journey'
import { Totem, Creature, cardArt, partArt, Corners } from './Art'
import { art } from './artSource'
import { sound } from './audio'
import { useEscape } from './escape'
import './scroll.css'

const glyphs = {
  blessing: Sun,
  normal: PawPrint,
  elite: CloudLightning,
  boss: Crown,
  event: ScrollText,
  altar: Flower2,
  forge: Hammer,
}
const lane = (n: StopRecord) => (n.lane === 1 ? 'ridge' : n.path)
function stop(n: StopRecord) {
  const line = lane(n)
  const name = n.reunion
    ? '旧灵重逢'
    : n.enemyId
      ? enemies[n.enemyId]?.name
      : n.story != null
        ? stories[n.story]?.name
        : null
  return [line && pathRules[line].name, n.sigil && '劫印', name ?? trailNames[n.kind]]
    .filter(Boolean)
    .join(' · ')
}
function Route({ j }: { j: JourneyState }) {
  const rows = traversed(j)
  const [picked, inspect] = useState<{ act: number; index: number }>()
  const row = rows.find((v) => v.act === picked?.act) ?? rows.at(-1)!
  const index = picked?.index ?? row.stops.length - 1
  const focused = row.stops[index]
  return (
    <div className="chronicle-track">
      <div className="chronicle-track-title">
        <strong>行迹</strong>
        <span aria-live="polite">
          {focused
            ? '卷' +
              '一二三四'[row.act - 1] +
              ' · 第 ' +
              (focused.step ?? index + 1) +
              ' 站　' +
              stop(focused)
            : '旧卷未记行迹'}
        </span>
      </div>
      <div className="chronicle-trail">
        {rows.map((v) => (
          <div key={v.act} className="chronicle-row">
            <span>{j.mode === 'sandbox' ? '三战连关' : volumeNames[v.act - 1]}</span>
            <div>
              {v.stops.map((n, i) => {
                const Icon = glyphs[n.kind]
                const label = volumeNames[v.act - 1] + ' 第 ' + (n.step ?? i + 1) + ' 站 · ' + stop(n)
                const select = () => inspect({ act: v.act, index: i })
                return (
                  <button
                    key={i}
                    className={(lane(n) ?? 'plain') + ' ' + n.kind}
                    title={label}
                    aria-label={label}
                    aria-pressed={v.act === row.act && i === index}
                    onClick={select}
                    onPointerEnter={select}
                    onFocus={select}
                  >
                    <Icon size={20} strokeWidth={2.1} />
                  </button>
                )
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

const sparks = Array.from({ length: 18 }, (_, i) => {
  const angle = (i * 2.9) / 17 + 0.12,
    distance = 36 + ((i * 41) % 72)
  return {
    '--spark-x': Math.cos(angle) * distance + 'px',
    '--spark-y': -Math.sin(angle) * distance + 'px',
    '--spark-dir': -angle + 'rad',
  } as CSSProperties
})
function Coffer() {
  const id = useId()
  return (
    <div className="chronicle-coffer" aria-hidden="true">
      <svg viewBox="0 0 160 136" overflow="visible">
        <defs>
          <linearGradient id={id} x2=".54" y2="1">
            {['#4a2616', '#e1aa50', '#ffe9ac', '#80542e', '#dfae5a', '#442217'].map((tone, i) => (
              <stop key={i} offset={i / 5} stopColor={tone} />
            ))}
          </linearGradient>
        </defs>
        <g stroke="#351c13" strokeWidth="2" fill={'url(#' + id + ')'}>
          <g className="coffer-lid" onAnimationEnd={() => sound('seal')}>
            <path d="M12 67V43L27 32H133L148 43V67Z" />
            <path d="M21 48H139V62H21Z" fill="#183d36" />
            <path d="M27 55H59L66 49H96L101 55H133M39 60L49 49M122 60L112 49" fill="none" stroke="#f4cf85" />
            <path d="M33 32H42V67H33ZM118 32H127V67H118Z" />
          </g>
          <path d="M12 69L23 56H137L148 69V117H12Z" />
          <path d="M20 68L29 60H131L140 68Z" fill="#180c08" />
          <path d="M13 72H147V113H13Z" fill="#20423a" />
          <path
            d="M26 74V109H47V100H38V89H51L63 98L52 110H110L97 98L109 89H122V100H113V109H134V74H111L95 83H65L49 74Z"
            fill="none"
            stroke="#bd9155"
            strokeWidth="3"
          />
          <path d="M12 72H22V114H12ZM138 72H148V114H138ZM15 113H145V122H15Z" />
          <path d="M80 61L105 86L80 112L55 86Z" />
          <path d="M80 71L94 86L80 100L66 86Z" fill="#9e311e" />
          <circle cx="80" cy="86" r="6" />
        </g>
      </svg>
      <span className="coffer-beam" />
      {sparks.map((style, i) => (
        <span className="coffer-spark" style={style} key={i} />
      ))}
    </div>
  )
}

const category = (id: string) =>
  id.startsWith('spirit:')
    ? '真灵'
    : id.startsWith('relic:')
      ? '法宝'
      : parts[id]
        ? '部位'
        : cards[id]
          ? '天命牌'
          : '信物'
function Find({ id }: { id: string }) {
  const key = id.startsWith('relic:') ? id.slice(6) : null
  const item = key ? relics[key] : null
  const spirit = id.startsWith('spirit:') ? id.slice(7) : undefined
  const name = spirit ? recipes[spirit].name : (item?.name ?? getLabel(id))
  const image = key ? art('items/' + key) : parts[id] ? partArt(id) : cards[id] ? cardArt(id) : null
  const kind = category(id)
  return (
    <div
      className="chronicle-find"
      title={item?.description ?? parts[id]?.description ?? cards[id]?.description}
    >
      {spirit ? <Totem id={spirit} /> : image ? <img alt="" src={image} /> : <Sparkles size={40} />}
      <span>
        <small>{kind}</small>
        {name}
      </span>
    </div>
  )
}
function Finds({ ids, daily }: { ids: string[]; daily: boolean }) {
  const [page, setPage] = useState(0)
  const [filter, select] = useState<string>()
  useEscape(80, !!filter, () => select(undefined))
  const size = 3,
    count = Math.ceil(ids.length / size)
  if (!ids.length)
    return (
      <div className="chronicle-finds empty-coffer">
        <Coffer />
        <span>本局新收录 · 青铜开匣</span>
        <span>此行所见，皆已入册</span>
      </div>
    )
  const heading = daily ? '每日残卷 · 本局收获' : '本局新收录 · 青铜开匣'
  return (
    <>
      <div className="chronicle-finds">
        <Coffer />
        <button className="chronicle-find-index" onClick={() => select('全部')}>
          <b>{heading}</b>
          <span>查看全部 {ids.length} 件 ›</span>
        </button>
        <button disabled={!page} aria-label="上一页新物" onClick={() => setPage(page - 1)}>
          <ChevronLeft />
        </button>
        <div className="chronicle-find-list" key={page} aria-live="polite">
          {ids.slice(page * size, (page + 1) * size).map((id) => (
            <Find key={id} id={id} />
          ))}
        </div>
        <button disabled={page + 1 >= count} aria-label="下一页新物" onClick={() => setPage(page + 1)}>
          <ChevronRight />
        </button>
        <span>
          {page + 1} / {count}
        </span>
      </div>
      {filter && (
        <div className="veil" onClick={() => select(undefined)}>
          <section
            role="dialog"
            aria-modal="true"
            aria-label={heading}
            className="chronicle-catalog"
            onClick={(e) => e.stopPropagation()}
          >
            <Corners />
            <button className="close" autoFocus aria-label="合上匣册" onClick={() => select(undefined)}>
              <X />
            </button>
            <h2>{heading}</h2>
            <div className="j-tabs">
              {['全部', '真灵', '天命牌', '部位', '信物', '法宝'].map((group) => {
                const amount = ids.filter((id) => group === '全部' || category(id) === group).length
                return (
                  amount > 0 && (
                    <button key={group} aria-pressed={filter === group} onClick={() => select(group)}>
                      {group} {amount}
                    </button>
                  )
                )
              })}
            </div>
            <div className="chronicle-index-list" key={filter} tabIndex={0}>
              {ids
                .filter((id) => filter === '全部' || category(id) === filter)
                .map((id) => (
                  <Find key={id} id={id} />
                ))}
            </div>
          </section>
        </div>
      )}
    </>
  )
}
function lossHint(j: JourneyState) {
  switch (j.battle.enemyId) {
    case 'taotie':
      return '下次交替锁定不同槽位，留一手拨轴应对吞槽。'
    case 'luwu':
      return '先读陆吾律令，留足灵气再出击。'
    case 'qitu':
      return '锁翼截断一段追击，双克可止三鸣。'
    case 'fei':
      return '赤瘴用水克，疫土用木克，别让腐骨入躯。'
    case 'zhujian':
      return '咆哮将至，避免同时锁死两轴。'
    case 'chaos':
      return '开镜后留意已经照见的古方，换阵或双克以避镜反。'
    default:
      return j.lastStrike?.pierce ? '锁尾可止穿盾，仍需备足护盾。' : '凑齐两处克制，可打断对手反击。'
  }
}

export function JourneyScroll({
  journey: j,
  historicalBest,
  retry,
  onNewSeed,
  chooseMachine,
  toCampaign,
}: {
  journey: JourneyState
  historicalBest?: number
  retry: () => void
  onNewSeed?: () => void
  chooseMachine: () => void
  toCampaign: () => void
}) {
  const b = j.battle
  const last = j.lastStrike?.enemyId === b.enemyId ? j.lastStrike : null
  const best = j.scroll?.best
  const failed = b.phase === 'lost'
  const gauntlet = j.mode === 'sandbox'
  const daily = !!j.daily
  const final = j.act === 4
  const title = failed ? '气运已尽' : gauntlet ? '三战告捷' : final ? '天地初开' : '山海成卷'
  const story = failed
    ? '折戟于' + enemies[b.enemyId].name + '。' + lossHint(j)
    : gauntlet
      ? '干戚落地，山门为你而开。下一程可入「山海游历」，集战、工、坛三印，重封大荒。'
      : final
        ? '混沌既破，清浊始分。山海有了名字，而你写下了第一笔。'
        : '三卷已成，残印尚缺 ' +
          Math.max(0, offerings.sealsRequired - j.seals) +
          ' 枚。来日三印归一，可再访大荒。'
  const lineup = best?.ids ?? b.reels.map((r) => r.slots[r.currentIndex].partId)
  const bestCustom = best && !best.spirit && b.customSpecies[best.ids.slice(0, 3).join('|')]
  const finds = (j.scroll?.unlocks ?? j.growth?.unlocks ?? []).slice().sort((a, b) => {
    const rank = (id: string) => ['真灵', '天命牌', '法宝', '部位', '信物'].indexOf(category(id))
    return rank(a) - rank(b)
  })
  const model = reportModel(j, historicalBest)
  const figure = useRef<HTMLDivElement>(null)
  const [exporting, status] = useState<'busy' | 'error'>()
  async function download() {
    status('busy')
    try {
      await exportReport(model, figure.current!.querySelector('svg')!)
      status(undefined)
    } catch {
      status('error')
    }
  }
  const relicNames = (best?.relics ?? b.relics).map((id) => relics[id]?.name).filter(Boolean)
  return (
    <div className={'j-scene chronicle' + (failed ? ' faded' : final ? ' complete' : '')}>
      <div className="j-kicker">
        <i />
        {daily ? '每日残卷' : gauntlet ? '连战' : '山海游历'}　·　{machines[b.machineId].name}　·　山海之种{' '}
        {j.initialSeed}
        <i />
      </div>
      <div className="j-finish">
        <div className="scroll-sheet">
          <section className="chronicle-beast">
            <Corners />
            <div className="chronicle-mark">{failed ? '残篇' : final ? '造化' : '大成'}</div>
            <span className="chronicle-best">{best ? '最强一击' : '本命成兽'}</span>
            <Creature
              ids={lineup}
              spirit={best?.spirit}
              broken={best?.broken}
              tier={best?.act === 4 ? 4 : 3}
            />
            <h2>
              {bestCustom && bestCustom.isPromoted
                ? bestCustom.name
                : (best?.name ?? last?.formation ?? machines[b.machineId].name)}
            </h2>
            {best && (
              <div className="chronicle-hit">
                伤害 <strong>{best.damage}</strong>
                <span>
                  {volumeNames[best.act - 1]} · {enemies[best.enemyId].name}
                </span>
              </div>
            )}
            <div className="chronicle-parts">{lineup.map((id) => parts[id].name).join(' · ')}</div>
            <div className="chronicle-relics" title={relicNames.join(' · ')}>
              {relicNames.length ? '法宝　' + relicNames.join(' · ') : '未携法宝'}
            </div>
          </section>
          <section className="chronicle-ink">
            <div className="chronicle-title">
              <h1>{title}</h1>
              <span>
                {final && !failed
                  ? '真结局 · 图鉴金框'
                  : volumeNames[j.act - 1] + ' · 第 ' + b.turn + ' 回合'}
              </span>
            </div>
            <p>{story}</p>
            <div className="chronicle-stats">
              <span>胜场 {j.wins}</span>
              <span>出击 {j.scroll?.turns ?? '—'}</span>
              <span>真灵 {Object.keys(b.spirits).length}</span>
              <span>自创异种 {Object.values(b.customSpecies).filter((x) => x.isPromoted).length}</span>
              <span>战功 {j.feats}</span>
              <span>
                气运 {b.hp} / {b.maxHp}
              </span>
            </div>
            <Route j={j} />
            <div className="chronicle-last">
              {last ? (
                <span>
                  {failed ? '最后一击' : '制胜一击'}　{last.formation} · 伤害 {last.damage}
                  {last.devoured ? ' · 吞盾 ' + last.devoured : ''}
                  {last.interrupted ? ' · 双克打断' : ''}
                </span>
              ) : (
                <span>未及出击</span>
              )}
              {final && !failed && (
                <span>
                  {b.trial >= trials.length ? '十二重天劫已破' : '第 ' + (b.trial + 1) + ' 重天劫已开启'}
                </span>
              )}
            </div>
          </section>
        </div>
        <Finds ids={finds} daily={daily} />
        <div hidden aria-hidden ref={figure}>
          <Creature ids={model.ids} broken={model.broken} tier={model.tier} spirit={model.spirit} />
        </div>
        <button className="report-png" onClick={download} disabled={exporting === 'busy'}>
          <ScrollText size={25} />
          {exporting === 'error'
            ? '导出失败 · 重试'
            : exporting === 'busy'
              ? '正在钤印…'
              : '导出战报图（PNG）'}
        </button>
      </div>
      <div className="j-foot">
        <button className="j-confirm" onClick={daily ? retry : (onNewSeed ?? chooseMachine)}>
          {daily ? '同日再战' : '新种子再来一局'} <ArrowRight size={24} />
        </button>
        {!daily && (
          <button className="j-text" onClick={retry}>
            <RefreshCw size={20} />
            同种再战
          </button>
        )}
        <button className="chronicle-choose" onClick={gauntlet && !failed ? toCampaign : chooseMachine}>
          {gauntlet && !failed ? '山海游历' : daily ? '返回残卷' : '更换机匣'}
        </button>
      </div>
    </div>
  )
}
