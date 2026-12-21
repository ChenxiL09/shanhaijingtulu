import { blankLegacy, getLabel, type Gear } from './engine/legacy'
import { Orbit } from 'lucide-react'
import { Home, emptyArchive, type Archive, type Path } from './ui/Home'
import { challenges } from './data/challenges'
import { challengeGoal, restoreJourney } from './engine/journey'
import { art } from './ui/artSource'
import { useState, useEffect, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import { BookOpen, Map, Settings, ScrollText, Volume2, VolumeX } from 'lucide-react'
import {
  createJourney,
  journeyReducer,
  afterBattle,
  type JourneyState,
  type JourneyConfig,
} from './engine/journey'
import { combatReducer, type BattleAction, type BattleState } from './engine/combatReducer'
import { relics, trials, recipes } from './data'
import { volumeNames } from './data/journey'
import { Battle, type Panel } from './ui/Battle'
import { Motes, Corners, SpriteFilter } from './ui/Art'
import { mix, sound, unlockAudio } from './ui/audio'
import { animate, quiet, type Motion } from './ui/motion'
import { Panels, type Preferences } from './ui/Panels'
import { Promote } from './ui/Codex'
import { Journey } from './ui/Journey'
import './ui/base.css'
import './ui/battle.css'

function Header({
  j,
  open,
  mute,
  toggle,
  home,
  daily,
}: {
  j: JourneyState
  open: (t: Panel) => void
  mute: boolean
  toggle: () => void
  home: () => void
  daily: boolean
}) {
  const s = j.battle
  return (
    <header>
      <button className="logo" onClick={home} aria-label="保存并回到标题">
        山海造化轮<i className="seal">山海</i>
      </button>
      <button className="chapter" onClick={() => open('map')}>
        <Map size={25} />
        {j.mode === 'challenge'
          ? '问道 · ' + challenges[j.level - 1].name
          : j.mode === 'tower'
            ? '无尽天梯'
            : j.mode === 'sandbox'
              ? '三关试炼'
              : (daily ? '残卷' : '卷' + '一二三终'[j.act - 1]) + ' · ' + volumeNames[j.act - 1]}
        <small>
          {j.mode === 'challenge'
            ? j.level + ' / ' + challenges.length
            : j.mode === 'tower'
              ? '第 ' + j.floor + ' 层'
              : j.step + ' / ' + j.map.length}
        </small>
      </button>
      {j.legacy && (
        <button
          className={'root-button' + (j.points && j.scene !== 'battle' ? ' lit' : '')}
          onClick={() => open('roots')}
        >
          <Orbit size={24} />
          命星　{j.points ?? 0}
        </button>
      )}
      <div className="relics">
        {s.relics.map((id) => (
          <button key={id} onClick={() => open('reels')}>
            <img width="34" height="34" src={art('items/' + id)} alt={relics[id].name} />
            <div className="tip">
              {relics[id].name}
              <br />
              {relics[id].description}
            </div>
          </button>
        ))}
      </div>
      <div className="turn">
        {j.scene === 'battle' ? (
          <>
            第 <b>{s.turn}</b> 回合
          </>
        ) : (
          <>
            {s.hp} / {s.maxHp} 气运
          </>
        )}
      </div>
      <div className="topbar">
        <span className="cash">
          <img width="39" height="39" src={art('items/pearl')} alt="妖丹" />
          {j.gold}
          <div className="tip">妖丹 · 可在天工铸炉购买宝物</div>
        </span>
        <button onClick={() => open('deck')}>
          <ScrollText />
          牌库
        </button>
        <button onClick={() => open('book')}>
          <BookOpen />
          图鉴
        </button>
        <button onClick={toggle} aria-label={mute ? '开启声音' : '关闭声音'}>
          {mute ? <VolumeX /> : <Volume2 />}
        </button>
        <button onClick={() => open('settings')} aria-label="设置">
          <Settings />
        </button>
      </div>
    </header>
  )
}

const storageKey = 'shanhai.v1.run'
const archiveKey = 'shanhai.v2.journal'
type Slots = Partial<Record<Path, JourneyState>>
function read<T>(key: string, fallback: T): T {
  try {
    const value = localStorage.getItem(key)
    return value ? (JSON.parse(value) ?? fallback) : fallback
  } catch {
    return fallback
  }
}
function library() {
  const slots: Slots = {}
  const last = read<JourneyState | null>(storageKey, null)
  const active = read<Path>('shanhai.active', last?.mode || 'campaign')
  for (const name of ['campaign', 'sandbox', 'tower', 'daily', 'challenge'] as const) {
    const value = name === active && last ? last : read<JourneyState | null>('shanhai.slot.' + name, null)
    if (value?.battle?.reels?.length && value.map) slots[name] = restoreJourney(value)
  }
  return { slots, active }
}
function zoom() {
  const { innerWidth: w, innerHeight: h } = window
  document.documentElement.style.setProperty(
    '--scale',
    String(Math.min(Math.max(w, h) / 1600, Math.min(w, h) / 900)),
  )
}
zoom()
window.addEventListener('resize', zoom)

const readPrefs = (): Preferences => {
  try {
    const saved = localStorage.getItem('shanhai.settings')
    if (saved) return JSON.parse(saved)
  } catch {}
  return {
    mute: false,
    speed: 1,
    music: true,
    motion: !matchMedia('(prefers-reduced-motion: reduce)').matches,
  }
}
function maxTrial() {
  try {
    return Number(localStorage.getItem('shanhai.trial')) || 0
  } catch {
    return 0
  }
}

function App() {
  const [shelf] = useState(library)
  const [equipment, equip] = useState(() => read<Record<string, Gear>>('shanhai.v3.equip', {}))
  const [active, activate] = useState<Path>(shelf.active)
  const [route, select] = useState<Path>(shelf.active)
  const [onTitle, showTitle] = useState(true)
  const [stats, record] = useState<Archive>(() => read(archiveKey, emptyArchive))
  const [j, set] = useState(() => shelf.slots[active] ?? createJourney({ seed: 2026 }))
  const unfinished = (p: Path) => shelf.slots[p] && shelf.slots[p]?.scene !== 'ending'
  const recent = unfinished(active) ? active : (Object.keys(shelf.slots) as Path[]).find(unfinished)
  function resume(p: Path) {
    const slot = shelf.slots[p]
    if (!slot) return
    set(slot)
    activate(p)
    open(null)
    showTitle(false)
    sound('travel')
  }
  function launch(p: Path | 'resume') {
    if (p === 'resume') {
      if (recent) resume(recent)
      return
    }
    select(p)
    open(p === 'challenge' ? 'choose' : 'start')
  }
  function home() {
    if (running.current) return
    toast('')
    open(null)
    showTitle(true)
  }
  const [panel, open] = useState<Panel | null>(null)
  const [prefs, setPrefs] = useState(readPrefs)
  const [unlocked, unlock] = useState(maxTrial)
  const { mute, speed } = prefs
  function change(next: Partial<Preferences>) {
    const updated = { ...prefs, ...next }
    setPrefs(updated)
    mix(updated)
    try {
      localStorage.setItem('shanhai.settings', JSON.stringify(updated))
    } catch {}
  }
  const [msg, toast] = useState('')
  const [action, setAction] = useState<{ state: BattleState; motion: Motion } | null>(null)
  const timer = useRef(0)
  const running = useRef(false)
  const s = j.battle
  function objectivePreview() {
    if (
      onTitle ||
      action ||
      j.mode !== 'challenge' ||
      j.scene !== 'battle' ||
      s.phase !== 'modify' ||
      s.pendingSpecies ||
      s.reels[0].blinded
    )
      return
    const [battle, events] = combatReducer(s, { type: 'attack' })
    const outcome = afterBattle({ ...j, battle: { ...battle, pendingSpecies: null } }, events)
    if (outcome.scene === 'ending' && outcome.battle.phase === 'lost' && battle.hp > 0) {
      return { warning: battle.enemyHp <= 0 ? '尚未达标，击败会失败' : '最后一回合，需要斩杀' }
    }
    if (outcome.stars) return { progress: challengeGoal(j) + '　·　可获 ' + outcome.stars + ' 星' }
    if (challengeGoal(j) !== challengeGoal(outcome)) return { progress: '此击后 · ' + challengeGoal(outcome) }
  }
  const goalForecast = objectivePreview()
  useEffect(() => {
    try {
      if (onTitle) return
      shelf.slots[active] = j
      const saved = JSON.stringify(j)
      localStorage.setItem(storageKey, saved)
      localStorage.setItem('shanhai.active', JSON.stringify(active))
      localStorage.setItem('shanhai.slot.' + active, saved)
      localStorage.setItem(archiveKey, JSON.stringify(stats))
      if (j.scene === 'ending' && j.mode === 'campaign' && j.act === 4 && j.battle.phase === 'won') {
        const highest = Math.max(maxTrial(), Math.min(trials.length, j.battle.trial + 1))
        localStorage.setItem('shanhai.trial', String(highest))
        unlock(highest)
      }
    } catch {
      notify('浏览器未能保存进度')
    }
  }, [j, active, onTitle, stats])
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        if (panel) open(null)
        else if (!onTitle && !running.current && !s.pendingSpecies && !document.querySelector('.target'))
          open('settings')
      }
      if ([' ', 'Enter'].includes(e.key) || /^[1-9]$/.test(e.key)) unlockAudio(prefs)
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [prefs, panel, onTitle, s])
  function notify(message: string) {
    toast(message)
    clearTimeout(timer.current)
    timer.current = window.setTimeout(() => toast(''), 1900)
  }
  async function play(a: BattleAction) {
    if (running.current || panel) return
    const [after, events] = combatReducer(s, a)
    if (after === s) {
      notify(
        a.type === 'spin'
          ? '没有可重转的轴或次数'
          : s.phase === 'initial'
            ? '请先转动造化轮'
            : '当前无法这样使用',
      )
      return
    }
    running.current = true
    toast('')
    try {
      await animate(s, after, events, (motion, state) => setAction({ motion, state }), sound, speed)
    } finally {
      const next = afterBattle({ ...j, battle: after }, events)
      const strike = events.find((e) => e.type === 'strike')
      const ended = next.scene === 'ending' && next.battle.phase === 'won'
      if (strike || ended || next.wins > j.wins) {
        const appeared = strike?.result.formation.recipeId
        if (appeared && !stats.seals.includes(appeared))
          notify('守卷真灵「' + recipes[appeared].name + '」已解锁　·　标题战绩中可更换')
        record((old) => {
          const copy = { ...old, best: Math.max(old.best, strike?.result.hpDamage ?? 0) }
          const id = strike?.result.formation.recipeId
          if (id && !old.seals.includes(id)) copy.seals = [...old.seals, id]
          if (next.wins > j.wins && !old.slain.includes(s.enemyId)) copy.slain = [...old.slain, s.enemyId]
          if (ended && j.mode === 'challenge')
            copy.stars = { ...old.stars, [j.level]: Math.max(old.stars[j.level] || 0, next.stars) }
          if (j.mode === 'tower') copy.tower = Math.max(old.tower, next.wins)
          if (ended && active === 'campaign') copy.clears++
          if (ended && active === 'daily') copy.daily++
          return copy
        })
      }
      if (next.scene !== 'ending' && next.wins > j.wins && next.growth)
        notify(
          '悟点 +' +
            next.growth.gained +
            (next.growth.unlocks.length
              ? '　收录 ' +
                next.growth.unlocks.slice(0, 3).map(getLabel).join(' · ') +
                (next.growth.unlocks.length > 3 ? ' 等' + next.growth.unlocks.length + '件' : '')
              : ''),
        )
      set(next)
      setAction(null)
      running.current = false
    }
  }
  function restart(config: JourneyConfig) {
    activate(route)
    showTitle(false)
    sound('begin')
    set(createJourney(config))
    open(null)
  }
  const ask = (p: Panel) => {
    if (!action && !s.pendingSpecies && !document.querySelector('.target')) open(p)
  }
  return (
    <div
      className="screen"
      onPointerDownCapture={(e) => {
        unlockAudio(prefs)
        if ((e.target as Element).closest('button:not(:disabled)')) sound('select')
      }}
    >
      <div
        className={'game act' + j.act + (prefs.motion ? '' : ' simple') + (unlocked ? ' illuminated' : '')}
      >
        <SpriteFilter />
        <div className="sky" />
        {onTitle ? (
          <Home
            stats={stats}
            mode={recent || active}
            hasSave={!!recent}
            launch={launch}
            open={open}
            mute={mute}
            toggle={() => change({ mute: !mute })}
            simple={!prefs.motion}
            paused={!!panel}
          />
        ) : (
          <>
            <Motes />
            <Header
              j={j}
              home={home}
              daily={active === 'daily'}
              open={ask}
              mute={mute}
              toggle={() => change({ mute: !mute })}
            />
            <main>
              {j.scene !== 'battle' && j.scene !== 'ending' && (s.spell.bank?.energy ?? 0) < 0 && (
                <span className="due-next">下战偿还　灵气 {s.spell.bank?.energy}</span>
              )}
              {j.scene !== 'battle' && j.scene !== 'ending' && j.growth && (
                <button className="harvest" onClick={() => ask('roots')}>
                  悟点 +{j.growth.gained}　
                  {j.growth.unlocks.length ? '新收录 ' + j.growth.unlocks.length + ' 件　·　' : ''}前往参悟　›
                </button>
              )}
              {j.scene === 'battle' ? (
                <Battle
                  state={action?.state ?? s}
                  play={play}
                  open={ask}
                  notify={notify}
                  motion={action?.motion ?? quiet}
                  busy={!!action}
                  speed={speed}
                  tier={
                    j.mode === 'campaign'
                      ? Math.min(
                          4,
                          j.act === 1
                            ? j.wins < 3
                              ? 1
                              : 2
                            : j.act === 2
                              ? j.step < 7
                                ? 2
                                : 3
                              : j.act === 3
                                ? 3
                                : 4,
                        )
                      : j.mode === 'challenge'
                        ? Math.ceil(j.level / 8)
                        : j.mode === 'tower'
                          ? Math.min(4, 1 + Math.floor(j.wins / 4))
                          : j.step
                  }
                  warning={goalForecast?.warning}
                  goal={
                    goalForecast?.progress ||
                    challengeGoal(j) ||
                    (j.mode === 'campaign'
                      ? '山海残印　' +
                        j.seals +
                        ' / 3　·　' +
                        (j.act === 4
                          ? '重封混沌'
                          : j.seals >= 3
                            ? '三印已齐，降伏卷末神兽'
                            : '在造物坛铭刻残印')
                      : undefined)
                  }
                  simple={!prefs.motion}
                />
              ) : (
                <Journey
                  journey={j}
                  dispatch={(a) => {
                    const next = journeyReducer(j, a)
                    if (next.scene === 'battle') sound('travel')
                    else if (['enchant', 'evolve', 'buy', 'seal', 'melt'].includes(a.type)) sound('evolve')
                    set(next)
                  }}
                  onRestart={(mode?: JourneyConfig['mode']) =>
                    launch(active === 'daily' ? 'daily' : mode || active)
                  }
                />
              )}
            </main>
          </>
        )}
        {panel && (
          <Panels
            journey={j}
            legacy={shelf.slots.campaign?.legacy ?? blankLegacy()}
            equipment={equipment}
            equip={(id, g) => {
              const updated = { ...equipment, [id]: g }
              equip(updated)
              sound('evolve')
              try {
                localStorage.setItem('shanhai.v3.equip', JSON.stringify(updated))
              } catch {
                notify('整备无法保存')
              }
            }}
            dispatch={(a) => {
              const next = journeyReducer(j, a)
              if (next !== j) {
                sound('evolve')
                set(next)
              }
            }}
            panel={panel}
            open={open}
            restart={restart}
            prefs={prefs}
            change={change}
            unlocked={unlocked}
            stats={stats}
            appoint={(id) => {
              const updated = { ...stats, guardian: id }
              record(updated)
              sound('evolve')
              open(null)
              try {
                localStorage.setItem(archiveKey, JSON.stringify(updated))
              } catch {
                notify('浏览器未能保存守卷真灵')
              }
            }}
            route={route}
            home={home}
            onTitle={onTitle}
            resume={unfinished(route) ? () => resume(route) : undefined}
            targetLevel={!onTitle && j.mode === 'challenge' ? j.level : undefined}
          />
        )}
        {!onTitle && s.pendingSpecies && !action && (
          <div className="veil">
            <div className="modal promote" role="dialog">
              <Corners />
              <h2>自创真灵</h2>
              <Promote state={s} play={play} />
            </div>
          </div>
        )}
        {msg && !panel && (
          <div role="status" className="toast">
            {msg}
          </div>
        )}
      </div>
    </div>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
