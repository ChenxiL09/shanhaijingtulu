import { useState } from 'react'
import { cards, parts, machines, relics, machineCard } from '../data'
import {
  scanRecipes,
  presetKey,
  storePlan,
  type Gear,
  type Schemes,
  type Legacy,
  gearError,
} from '../engine/legacy'
import { nodes } from '../engine/roots'
import { art, wheelKey } from './artSource'
import type { Archive } from './Home'
import './lineage.css'

export function RecipeScan({ pool }: { pool: Parameters<typeof scanRecipes>[0] }) {
  const { complete, close } = scanRecipes(pool)
  return (
    <div className="recipe-scan" aria-live="polite">
      <span>
        本盘可直出　<b>{complete.join('、') || '尚无'}</b>
      </span>
      <span>
        差一件　
        {close.length
          ? close.map((line, i) => (
              <em key={line}>
                {i ? '　' : ''}
                {line}
              </em>
            ))
          : '尚无'}
      </span>
    </div>
  )
}

export function SchemesBar({
  machine,
  draft,
  legacy,
  apply,
  warn,
}: {
  machine: string
  draft: Gear
  legacy: Legacy
  apply: (g: Gear) => void
  warn: (s: string) => void
}) {
  const [book, change] = useState<Schemes>(() => {
    try {
      return JSON.parse(localStorage.getItem(presetKey) ?? '{}') ?? {}
    } catch {
      return {}
    }
  })
  const [index, select] = useState(0)
  const [label, rename] = useState(book[machine]?.[0]?.name ?? '')
  const get = (i: number) => book[machine]?.[i]
  function choose(i: number) {
    const plan = get(i)
    select(i)
    rename(plan?.name ?? '')
    if (!plan) return warn('空白方案 · 输入名字后点「存入」')
    const msg = gearError(plan.gear, machine, legacy)
    if (msg) return warn(msg)
    apply(structuredClone(plan.gear))
    warn('已调入「' + plan.name + '」· 保存整备后用于开局')
  }
  function save() {
    const next = storePlan(book, machine, index, label, draft, legacy)
    if (next === book) return warn('无法保存 · ' + gearError(draft, machine, legacy))
    try {
      localStorage.setItem(presetKey, JSON.stringify(next))
      change(next)
      rename(next[machine][index]!.name)
      warn('已存入预设 · ' + next[machine][index]!.name)
    } catch {
      warn('浏览器未能写入，原方案已保留')
    }
  }
  return (
    <div className="schemes">
      {[0, 1, 2].map((i) => (
        <button
          key={i}
          className={get(i) ? 'written' : ''}
          title={get(i)?.name}
          aria-label={'方案' + (get(i)?.name || '壹贰叁'[i])}
          aria-pressed={index === i}
          onClick={() => choose(i)}
        >
          {get(i)?.name.slice(0, 4) || '壹贰叁'[i]}
        </button>
      ))}
      <input
        aria-label="方案名"
        placeholder="命名方案"
        value={label}
        maxLength={10}
        onChange={(e) => rename(e.target.value)}
      />
      <button onClick={save}>{get(index) ? '更新' : '存入'}</button>
    </div>
  )
}

const arts: Record<string, string> = {
  bronze: '每战首回首次手动锁轴免用锁魂钉',
  fox: '连牌不加费 · 进化门槛降低一次',
  kunlun: '每战首度成古方或纯血，参战一槽永久加 3 攻、2 盾',
  abyss: '同形两击晋升 · 永久攻盾折入自创倍率',
  sky: '战后从三枚变异中选一 · 稀有部位或附魔',
}
export function Career({ id }: { id: string }) {
  const card = cards[machineCard(id)]
  return (
    <div className="calling" data-inspect={arts[id] + '　' + card.name + ' · ' + card.description}>
      <b>机巧</b> {arts[id]}　{' '}
      <b>
        {card.name} · {card.cost} 费
      </b>{' '}
      {card.description}
    </div>
  )
}

export function Ladder({ stats }: { stats: Archive }) {
  const [id, select] = useState(Object.keys(stats.ladders ?? {})[0] ?? 'bronze')
  const current = stats.ladders?.[id]
  return (
    <div className="ladder-book">
      <aside>
        {Object.values(machines).map((m) => {
          const t = stats.ladders?.[m.id]
          return (
            <button
              key={m.id}
              className={stats.trials?.[m.id] != null ? 'gilt' : ''}
              onClick={() => select(m.id)}
              aria-pressed={m.id === id}
            >
              <img src={art(wheelKey(m.id))} alt="" />
              <span>
                {m.name}
                <small>{t ? '已破 ' + t.floor + ' 层　峰值 ' + t.damage : '未登梯'}</small>
              </span>
              {stats.trials?.[m.id] != null && <em>劫 {stats.trials[m.id]}</em>}
            </button>
          )
        })}
      </aside>
      <article>
        <h3>{machines[id].name} · 登顶留影</h3>
        <p>{stats.trials?.[id] == null ? '游历未破大荒' : '游历最高 · 第 ' + stats.trials[id] + ' 重天劫'}</p>
        {current ? (
          <>
            <p>
              第 {current.floor} 层　·　山海之种 {current.seed}　·　历代最强一击 {current.damage}
            </p>
            <div>
              <b>机轴</b>
              {current.axes.map((row, i) => (
                <p key={i}>{row.join('　')}</p>
              ))}
            </div>
            <div>
              <b>牌库</b>
              {current.deck.map((k) => cards[k].name).join(' · ')}
            </div>
            <div>
              <b>命星</b>
              {current.stars.map((k) => nodes.find((n) => n[0] === k)?.[1]).join('、') || '未领悟'}
            </div>
            <div>
              <b>法宝</b>
              {current.relics.map((k) => relics[k].name).join('、') || '无'}
            </div>
          </>
        ) : (
          <p>以此机匣踏上无尽天梯，卷中将留下最高层的构筑。</p>
        )}
      </article>
    </div>
  )
}
