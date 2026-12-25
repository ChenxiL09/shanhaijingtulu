import { Landscape } from './theme/SceneLayers'
import { Dial } from './Mechanism'
import { conditions, dailyFor, dayKey, resultLine, type Almanac } from '../engine/daily'
import { ReportButtons } from './ReportButtons'
import { EnemyPortrait } from './beastRegalia'
import { memo, useEffect, useRef, useState } from 'react'
import { BookOpen, ChevronRight, LockKeyhole, Settings, Star, Volume2, VolumeX, ScrollText } from './InkIcons'
import type { JourneyState } from '../engine/journey'
import {
  canEnterChallenge,
  challengeChapter,
  challengeChapters,
  challenges,
  challengeTitle,
  outerRules,
} from '../data/challenges'
import { enemies, machines, recipes } from '../data'
import { art } from './artSource'
import { talents } from '../data/naming'
import type { Memorial } from '../engine/legacy'
import { parts } from '../data'
import { Creature, Totem, Zodiac } from './Art'
import { sound } from './audio'
import type { Panel } from './Battle'
import './home.css'

export type Path = JourneyState['mode'] | 'daily'
export const modes: Record<Path, string> = {
  campaign: '山海游历',
  challenge: challengeTitle,
  tower: '无尽天梯',
  daily: '每日残卷',
  sandbox: '三关试炼',
}
const notes: Record<Path, string> = {
  campaign: '收集三印，闯入大荒',
  challenge: '七章定局，逐境摘星',
  tower: '孤身连战，层层取舍',
  daily: '一日一卷，同种异途',
  sandbox: '三战定胜负，直面刑天',
}
export type Archive = import('../engine/legacy').Milestones & {
  duels?: { played: number; won: number }
  trials?: Record<string, number>
  ladders?: Record<
    string,
    {
      floor: number
      seed: number
      damage: number
      deck: string[]
      relics: string[]
      stars: string[]
      axes: string[][]
    }
  >
  stars: Record<number, number>
  tower: number
  best: number
  slain: string[]
  seals: string[]
  guardian?: string
  species?: Record<string, Memorial>
  clears: number
  dailyBook?: Almanac
  daily: number
}
export const emptyArchive: Archive = {
  stars: {},
  tower: 0,
  best: 0,
  slain: [],
  seals: [],
  clears: 0,
  daily: 0,
}
export function levelOf(archive: Archive) {
  const at = challenges.findIndex((c) => !archive.stars[c.level])
  return at === -1 ? challenges.length : at + 1
}
const countStars = (stats: Archive) => Object.values(stats.stars).reduce((a, b) => a + b, 0)

// Render the wind into one surface. Leaves follow individual gusts, with a white
// incandescent edge, a warm trail and a small travelling cloud of glowing dust.
const Wind = memo(function Wind({ simple }: { simple: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const ctx = ref.current?.getContext('2d')
    if (!ctx || simple) return
    const field = document.createElement('canvas')
    field.width = field.height = 72
    const c = field.getContext('2d')!
    const halo = c.createRadialGradient(36, 36, 0, 36, 36, 35)
    halo.addColorStop(0, '#fffffc')
    halo.addColorStop(0.072, '#fff3b9')
    halo.addColorStop(0.19, '#ffac43c0')
    halo.addColorStop(0.5, '#f7592921')
    halo.addColorStop(1, '#de450000')
    c.fillStyle = halo
    c.fillRect(0, 0, 72, 72)
    let frame = 0
    let last = 0
    function paint(t: number) {
      frame = requestAnimationFrame(paint)
      if (t - last < 30 || !ctx) return
      last = t
      ctx.clearRect(0, 0, 1600, 900)
      const seconds = t / 1000
      for (let i = 0; i < 126; i++) {
        const u = (seconds / (5 + (i % 13)) + i * 0.78131) % 1
        const a = i * 13.19 + u * 8
        const x = ((i * 423) % 1930) - 190 * u + Math.sin(a) * 32
        const y = 865 - 780 * u * (0.55 + 0.45 * u) + Math.sin(i * 0.422) * 192 + 16 * Math.sin(a * 1.5)
        const life = Math.sin(Math.PI * u)
        const size = [8, 16, 35, 11, 22][i % 5] * Math.pow(life, 0.4)
        ctx.save()
        ctx.translate(x, y)
        ctx.rotate(Math.sin(a) + 0.42)
        if (i % 9 === 1) {
          ctx.globalAlpha = 0.74 * life
          ctx.fillStyle = i % 2 ? '#ba3216' : '#d88032'
          ctx.scale(1.8, Math.cos(a * 2))
          ctx.beginPath()
          ctx.moveTo(-6, 0)
          ctx.quadraticCurveTo(-3, -7, 9, -2)
          ctx.quadraticCurveTo(1, 5, -6, 0)
          ctx.fill()
        }
        ctx.globalCompositeOperation = 'lighter'
        ctx.globalAlpha = life * (0.58 + 0.35 * Math.sin(a * 6))
        ctx.drawImage(field, -size / 2, -size * 0.63, size, size * 1.26)
        ctx.restore()
      }
    }
    frame = requestAnimationFrame(paint)
    return () => cancelAnimationFrame(frame)
  }, [simple])
  return <canvas ref={ref} width="1600" height="900" aria-hidden />
})

export function Home({
  advanced,
  stats,
  mode,
  hasSave,
  launch,
  open,
  mute,
  simple,
  toggle,
  paused,
  invite,
  tutorial,
  dismiss,
}: {
  advanced: boolean
  invite: boolean
  tutorial: () => void
  dismiss: () => void
  stats: Archive
  mode: Path
  hasSave: boolean
  launch: (p: Path | 'resume') => void
  open: (p: Panel) => void
  mute: boolean
  simple: boolean
  toggle: () => void
  paused: boolean
}) {
  const items: (Path | 'resume')[] = !advanced
    ? hasSave
      ? ['resume', 'sandbox', 'campaign']
      : ['sandbox', 'campaign']
    : hasSave
      ? ['resume', 'campaign', 'challenge', 'tower', 'daily', 'sandbox']
      : ['campaign', 'challenge', 'tower', 'daily', 'sandbox']
  const [index, setIndex] = useState(0)
  const select = (i: number) => {
    if (i !== index) sound('hover')
    setIndex(i)
  }
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (paused || e.altKey || e.metaKey || e.ctrlKey) return
      if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        e.preventDefault()
        select((index + (e.key === 'ArrowUp' ? -1 : 1) + items.length) % items.length)
      } else if (
        (e.key === 'Enter' || e.code === 'Space') &&
        !e.repeat &&
        !(e.target instanceof HTMLButtonElement && e.target.matches(':focus-visible'))
      ) {
        e.preventDefault()
        launch(items[index])
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  })
  const [turn, turnWheel] = useState(0)
  useEffect(() => {
    if (paused || simple) return
    const timer = window.setInterval(() => {
      if (!document.hidden) turnWheel((n) => n + 1)
    }, 6000)
    return () => clearInterval(timer)
  }, [paused, simple])
  const guardian = stats.guardian
  const list = Object.keys(recipes).filter((id) => id !== guardian)
  if (guardian && (recipes[guardian] || stats.species?.[guardian])) list.unshift(guardian)
  const guest = list[turn % list.length]
  const sentinel = stats.species?.[guest]
  return (
    <div className="home">
      <Landscape act={1} className="landscape" />
      <div className="spirit-wheel" aria-hidden>
        <Dial />
        <Zodiac />
        <div className={'mountain-soul companion guardian ' + guest} key={guest}>
          {sentinel ? <Creature tier={4} ids={sentinel.partIds} /> : <Totem id={guest} />}
          <b>{sentinel?.name ?? recipes[guest].name}</b>
        </div>
      </div>
      <div className="tide" />
      <div className="title-shadow" />
      <Wind simple={simple || paused} />
      <section className="inscription">
        <h1 aria-label="山海造化轮">
          {Array.from('山海造化轮').map((x) => (
            <b key={x}>{x}</b>
          ))}
          <i>
            山海
            <br />
            异闻
          </i>
        </h1>
        <p>执造化之轮，借万兽之形，重封混沌。</p>
      </section>
      <nav className={'title-menu ' + (advanced ? 'unsealed' : 'novice')} aria-label="选择游戏模式">
        {items.map((id, i) => (
          <button
            className={'path-' + id + (i === index ? ' traced' : '')}
            key={id}
            onMouseEnter={() => select(i)}
            onFocus={() => select(i)}
            onClick={() => launch(id)}
          >
            <svg viewBox="0 0 520 62" aria-hidden>
              <path
                fill="currentColor"
                d="M4 28Q52 10 166 10L484 6 408 13 513 14 426 19 482 20 418 27 492 28 461 31 510 36 452 37 504 42 405 45 452 50 235 49 392 54 176 51 31 53 70 50 4 45 47 40 16 37 36 32Z"
              />
              <path stroke="#e79e62" fill="none" d="M32 22 Q220 1 473 10M38 47Q230 56 395 50" />
            </svg>
            <span className="scribe">✦</span>
            <b>{id === 'resume' ? '继续上局' : !advanced && id === 'sandbox' ? '新手试炼' : modes[id]}</b>
            {id === 'sandbox' ? (
              <em className="recommend">新手推荐</em>
            ) : (
              <small>
                {id === 'resume'
                  ? modes[mode]
                  : id === 'daily'
                    ? '今日 · ' + conditions[dailyFor().rule][0]
                    : !advanced && id === 'campaign'
                      ? '青铜古轮'
                      : notes[id]}
              </small>
            )}
          </button>
        ))}
      </nav>
      {invite && (
        <aside className="invite">
          <strong>初入山海</strong>
          <button onClick={tutorial}>五步学会造化轮</button>
          <button onClick={dismiss}>跳过</button>
        </aside>
      )}
      <div className="footnotes">
        <button onClick={tutorial}>新手引导</button>
        <button onClick={() => open('help')}>
          <BookOpen size={22} />
          玩法指引
        </button>
        {advanced && (
          <button className="gene-open" onClick={() => open('gene')}>
            奇书共赏 · 基因签
          </button>
        )}
        <button onClick={() => open('record')}>
          <ScrollText size={22} />
          战绩
        </button>
        <button onClick={() => open('settings')}>
          <Settings size={22} />
          设置
        </button>
        <button aria-label={mute ? '开启声音' : '关闭声音'} onClick={toggle}>
          {mute ? <VolumeX /> : <Volume2 />}
        </button>
      </div>
      {advanced ? (
        <div className="keepsake">
          问道　{countStars(stats)} 星<i />
          天梯　{stats.tower} 层
        </div>
      ) : (
        !invite && <div className="keepsake">过首卷或完成一局，开启余卷</div>
      )}
    </div>
  )
}

export function SelectTrial({
  veteran,
  stats,
  start,
  level,
}: {
  stats: Archive
  veteran?: boolean
  start: (n: number) => void
  level?: number
}) {
  const unlocked = levelOf(stats)
  const accessible = (level: number) => veteran || canEnterChallenge(stats.stars, level)
  const [selected, choose] = useState(level || unlocked)
  const c = challenges[selected - 1]
  const chapter = challengeChapter(selected)
  const slate = challenges.filter((q) => challengeChapter(q.level) === chapter)
  const outer = c.bonus === 'changes'
  const legend = outer ? recipes[c.objective] : undefined
  const required =
    legend &&
    Object.values(legend.requiredPartIds).map((choices, i) => c.reels[i].find((id) => choices.includes(id))!)
  const foe = enemies[c.enemyId]
  return (
    <div className="select-trial">
      <div className="bookmarks">
        {challengeChapters.map((x, i) => (
          <button
            key={x}
            className={chapter === i ? 'here' : ''}
            aria-pressed={chapter === i}
            onClick={() => {
              const levels = challenges.filter((q) => challengeChapter(q.level) === i)
              choose(Math.max(levels[0].level, Math.min(unlocked, levels.at(-1)!.level)))
            }}
          >
            <b>{'壹贰叁肆伍陆柒'[i]}</b>
            {i === 6 && accessible(31) ? <span className="training-open">十灵特训·已开放</span> : x}
          </button>
        ))}
      </div>
      <div className={outer ? 'trial-path outer-trial' : 'trial-path'}>
        <div className="task-nodes">
          {slate.map((q) => (
            <button
              key={q.level}
              aria-label={'第' + q.level + '关 ' + q.name + (!accessible(q.level) ? ' 未解锁' : '')}
              aria-pressed={selected === q.level}
              onClick={() => choose(q.level)}
              className={selected === q.level ? 'here' : ''}
            >
              <i>{!accessible(q.level) ? <LockKeyhole size={23} /> : String(q.level).padStart(2, '0')}</i>
              {q.name}
              {q.level === 1 && <em className="recommend">新手推荐</em>}
              <span>
                {[1, 2, 3].map((x) => (
                  <Star key={x} size={16} fill={(stats.stars[q.level] ?? 0) >= x ? 'currentColor' : 'none'} />
                ))}
              </span>
            </button>
          ))}
        </div>
        <div className="challenge-sheet">
          <figure>
            {legend && required ? (
              <>
                <div className="trial-emblem" key={legend.id}>
                  <Creature spirit={legend.id} ids={required} tier={3} />
                  <b>{legend.sealText}</b>
                </div>
                <span className="trial-ingredients">{required.map((id) => parts[id].name).join(' · ')}</span>
              </>
            ) : (
              <EnemyPortrait id={foe.id} alt={foe.name} />
            )}
            <figcaption>
              {legend ? '对阵 · ' : ''}
              {foe.name}　气血 {c.hp}
              {c.shield > 0 ? '　护盾 ' + c.shield : ''}
            </figcaption>
          </figure>
          <div>
            <small>
              第 {c.level} 关　·　{machines[c.machineId].name}
            </small>
            <h3>{c.description}</h3>
            {c.rating.map((t, i) => (
              <div key={i}>
                <Star size={17} fill="currentColor" /> {t}
              </div>
            ))}
            <p>{c.tactic}</p>
            {outer && <small className="trial-rule">{outerRules}</small>}
          </div>
        </div>
        <button className="confirm" disabled={!accessible(selected)} onClick={() => start(c.level)}>
          {!accessible(selected) ? (outer ? '先通关初识造化' : '先过第 ' + (selected - 1) + ' 关') : '入境'}{' '}
          <ChevronRight size={21} />
        </button>
      </div>
    </div>
  )
}

export function RecordBook({ stats, appoint }: { stats: Archive; appoint: (id: string) => void }) {
  return (
    <div className="archive">
      <p>
        问道 {Object.keys(stats.stars).length} / {challenges.length} 关　·　{countStars(stats)} /{' '}
        {challenges.length * 3} 星　　 天梯最高 {stats.tower} 层
      </p>
      <p>
        最高伤害 {stats.best}　　 主线通关 {stats.clears} 次　　 每日残卷 {stats.daily} 胜　　演武{' '}
        {stats.duels?.won ?? 0} 胜 / {stats.duels?.played ?? 0} 场
      </p>
      <details className="almanac">
        <summary>
          今日残卷　{conditions[dailyFor().rule][0]}　·　{resultLine(stats.dailyBook?.[dayKey()])}
        </summary>
        {Object.keys(stats.dailyBook ?? {})
          .sort()
          .reverse()
          .map((key) => (
            <p key={key}>
              {key.slice(0, 4)} 年 {key.slice(4, 6)} 月 {key.slice(6)} 日　
              {conditions[dailyFor(Number(key)).rule][0]}　{resultLine(stats.dailyBook?.[Number(key)])}
            </p>
          ))}
        {!stats.dailyBook && <p>在每日残卷中出击，便可留下今日战绩。</p>}
      </details>
      <p className="kept-spirits">守卷真灵　·　以真灵出击一次，即可将其请到标题画面</p>
      <div className="keepers">
        {['', ...Object.keys(recipes)].map((id) => {
          const unlocked = !id || stats.seals.includes(id)
          return (
            <button
              key={id}
              disabled={!unlocked}
              className={(stats.guardian ?? '') === id ? 'marked' : ''}
              onClick={() => appoint(id)}
            >
              {id ? <Totem id={id} /> : <img src={art('beast')} alt="" />}
              {id ? recipes[id].name : '白虎'} {!unlocked && <LockKeyhole size={15} />}
            </button>
          )
        })}
      </div>
      <div className="portraits">
        {Object.values(enemies)
          .filter((e) => e.id !== 'gudiaoElite')
          .map((e) => {
            const seen =
              stats.slain.includes(e.id) || (e.id === 'gudiao' && stats.slain.includes('gudiaoElite'))
            return (
              <figure key={e.id} className={seen ? 'seen' : ''}>
                <EnemyPortrait id={e.id} />
                <figcaption>{seen ? e.name : '未降伏'}</figcaption>
              </figure>
            )
          })}
      </div>
    </div>
  )
}

export function Bestiary({
  j,
  stats,
  appoint,
}: {
  j: JourneyState
  stats: Archive
  appoint: (id: string) => void
}) {
  const entries = Object.entries(stats.species ?? {}).reverse()
  const [key, select] = useState(entries[0]?.[0])
  const r = stats.species?.[key]
  if (!r)
    return (
      <div className="cx-empty">
        <ScrollText size={63} />
        <strong>此卷静候赐名</strong>
        <p>以同一组首、躯、尾出击三次，赐名后收入此卷。归墟邪匣仅需两次。</p>
      </div>
    )
  const talent = talents[r.bonusTalentId as keyof typeof talents]
  return (
    <section className="heirlooms">
      <aside>
        {entries.map(([k, entry]) => (
          <button key={k} aria-pressed={key === k} onClick={() => select(k)}>
            {entry.name}
            <small>{talents[entry.bonusTalentId as keyof typeof talents].name}</small>
          </button>
        ))}
      </aside>
      <div className="ancestor">
        <Zodiac />
        <Creature key={key} ids={r.partIds} tier={4} />
        <strong>{r.name}</strong>
        <p>{r.partIds.map((id) => parts[id].name).join(' · ')}</p>
      </div>
      <article>
        <h3>{talent.name}</h3>
        <p>{talent.description}</p>
        <strong>单击最高　{r.maxDamageDealt}</strong>
        <p>斩将　{r.bosses?.map((id) => enemies[id].name).join('、') || '尚未斩杀首领'}</p>
        <p>{r.lore}</p>
        <button className="j-confirm" onClick={() => appoint(key)}>
          {stats.guardian === key ? '已在守卷' : '设为守卷灵兽'}
        </button>
        <ReportButtons key={key} j={j} record={r} />
        {r.originSeed === undefined && <small>旧卷未记种子，赴约从零号种子开局。</small>}
      </article>
    </section>
  )
}
