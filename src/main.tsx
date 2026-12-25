import { Landscape } from './ui/theme/SceneLayers'
import { Button, Tooltip, Toast } from './ui/kit'
import { Roll } from './ui/Roll'
import { director } from './fx/director'
import { makeSurfaces } from './ui/theme/textures'
import { duel } from './engine/duels'
import { ReportButtons } from './ui/ReportButtons'
import { Release } from './ui/GeneBook'
import type { Legacy } from './engine/legacy'
import { inscribeNew } from './engine/scroll'
import { useEscape } from './ui/escape'
import { inviteVisitor } from './engine/reunion'
import { conditions, recordDay, ruleText } from './engine/daily'
import { advancedMenus, memorials, basicGear, blankLegacy, getLabel, type Gear } from './engine/legacy'
import { Tutorial } from './ui/Tutorial'
import { Orbit, ScanEye, Smartphone, X } from './ui/InkIcons'
import { Home, emptyArchive, type Archive, type Path } from './ui/Home'
import { challenges } from './data/challenges'
import { markLine, challengeGoal, restoreJourney } from './engine/journey'
import { art } from './ui/artSource'
import { useMemo, useState, useEffect, useRef, useLayoutEffect } from 'react'
import { createRoot } from 'react-dom/client'
import { BookOpen, Map, Settings, ScrollText, Volume2, VolumeX } from './ui/InkIcons'
import {
  createJourney,
  journeyReducer,
  afterBattle,
  type JourneyState,
  type JourneyConfig,
} from './engine/journey'
import {
  combatReducer,
  confirmAttack,
  type AttackWarning,
  preview,
  type BattleAction,
  type BattleState,
} from './engine/combatReducer'
import {
  baseCardId,
  slotEnchants,
  activePair,
  resonances,
  relicText,
  parts,
  enemies,
  relics,
  trials,
  recipes,
} from './data'
import { volumeNames } from './data/journey'
import { Battle, type Panel } from './ui/Battle'
import { preloadEdition } from './ui/artSource'
import { Motes, Corners, SpriteFilter } from './ui/Art'
import { musicFor } from './ui/audioScore'
import { mix, sound, unlockAudio, setMusic } from './ui/audio'
import { animate, quiet, type Motion } from './ui/motion'
import { Panels, type Preferences } from './ui/Panels'
import { Promote } from './ui/Codex'
import { Opening } from './ui/Drama'
import { Journey } from './ui/Journey'
import './ui/base.css'
import './ui/battle.css'
import { Inspection, legacyKey } from './ui/Saves'
import './ui/details.css'
import './ui/table.css'
import { fitViewport } from './ui/viewport'

function RelicLinks({ ids }: { ids: string[] }) {
  // Motion snapshots clone the array even when its contents have not changed.
  const layout = ids.join('|')
  const svg = useRef<SVGSVGElement>(null)
  const [path, setPath] = useState('')
  useLayoutEffect(() => {
    const box = svg.current!.parentElement!
    function align() {
      const pairPaths = resonances.flatMap(({ pair }) => {
        const [a, b] = pair.map((id) => box.querySelector<HTMLButtonElement>('[data-relic="' + id + '"]'))
        if (!a || !b) return []
        const x = a.offsetLeft + a.offsetWidth / 2,
          y = a.offsetTop + a.offsetHeight / 2
        const u = b.offsetLeft + b.offsetWidth / 2,
          v = b.offsetTop + b.offsetHeight / 2
        const top = Math.min(y, v) - a.offsetHeight / 2 - 4
        return ['M' + x + ' ' + y + ' Q' + x + ' ' + top + ' ' + (x + u) / 2 + ' ' + top + ' T' + u + ' ' + v]
      })
      setPath(pairPaths.join(' '))
    }
    const observer = new ResizeObserver(align)
    observer.observe(box)
    box.querySelectorAll('[data-relic]').forEach((button) => observer.observe(button))
    document.fonts.addEventListener('loadingdone', align)
    return () => {
      observer.disconnect()
      document.fonts.removeEventListener('loadingdone', align)
    }
  }, [layout])
  return (
    <svg className="resonance" ref={svg} aria-hidden>
      <path d={path} />
    </svg>
  )
}
function Header({
  advanced,
  j,
  open,
  mute,
  toggle,
  home,
  daily,
  inspect,
  toggleInspect,
  motion,
  readout,
}: {
  readout?: ReturnType<typeof preview>
  advanced: boolean
  j: JourneyState
  open: (t: Panel) => void
  mute: boolean
  toggle: () => void
  home: () => void
  inspect: boolean
  toggleInspect: () => void
  motion?: Motion
  daily: boolean
}) {
  const s = j.battle
  const beats =
    motion?.result?.steps ??
    (s.relics.length &&
    j.scene === 'battle' &&
    s.phase === 'modify' &&
    !s.reels[0].blinded &&
    !motion?.rolling.length
      ? (readout?.steps ?? [])
      : [])
  return (
    <header className="hud">
      <div className="hud-left">
        <button className="logo" onClick={home} aria-label="保存并回到标题">
          <i className="seal">山海</i>山海轮
        </button>
        <button
          className="chapter"
          onClick={() => open(s.rival?.kind === 'duel' ? 'log' : j.daily ? 'laws' : 'map')}
          data-inspect={j.daily && ruleText(j.daily)}
        >
          <Map size={25} />
          {j.daily && <Tooltip>{ruleText(j.daily)}</Tooltip>}
          {s.rival?.kind === 'duel'
            ? '以兽会友 · 演武场'
            : j.mode === 'challenge'
              ? '问道 · ' + challenges[j.level - 1].name
              : j.mode === 'tower'
                ? '无尽天梯'
                : j.mode === 'sandbox'
                  ? '三关试炼'
                  : daily && j.daily
                    ? '残卷 · ' + conditions[j.daily.rule][0]
                    : (daily ? '残卷' : '卷' + '一二三终'[j.act - 1]) + ' · ' + volumeNames[j.act - 1]}
          {j.mode === 'campaign' && (
            <span className="milestones" aria-hidden>
              {j.map.map((_, i) => (
                <i key={i} data-lit={i < j.step} />
              ))}
            </span>
          )}
          <small>
            {s.rival?.kind === 'duel'
              ? '一对一'
              : j.mode === 'challenge'
                ? j.level + ' / ' + challenges.length
                : j.mode === 'tower'
                  ? '第 ' + j.floor + ' 层'
                  : j.step + ' / ' + j.map.length}
          </small>
        </button>
        {advanced && j.legacy && (
          <button className={'root-button' + (j.points ? ' lit' : '')} onClick={() => open('roots')}>
            <Orbit size={24} />
            命星 {j.points ?? 0}
          </button>
        )}
      </div>
      <div className="hud-middle">
        {' '}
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
        {j.mode === 'campaign' && (
          <button
            aria-label={'游历法则 ' + markLine(j)}
            title="游历法则"
            className="laws"
            onClick={() => open('laws')}
          >
            <small>{markLine(j)}</small>
          </button>
        )}
      </div>
      <div className="hud-right">
        <div className="relics">
          {s.relics.slice(0, 5).map((id) => (
            <button
              key={id}
              data-pair={activePair(s.relics, id)?.key}
              data-relic={id}
              aria-label={relics[id].name + ' · ' + relicText(s.relics, id)}
              className={
                (beats.some((step) => step.relic === id) ? 'relic-live' : '') +
                (motion?.beat?.relic === id ? ' relic-chime' : '')
              }
              data-inspect={relics[id].name + '　' + relicText(s.relics, id)}
              onClick={() => open('reels')}
            >
              <img width="34" height="34" src={art('items/' + id)} alt={relics[id].name} />
              <div className="tip">
                {relics[id].name}
                <br />
                {relicText(s.relics, id)}
              </div>
            </button>
          ))}
          <RelicLinks ids={s.relics.slice(0, 5)} />
          {s.relics.length > 5 && (
            <Button tone="Icon" onClick={() => open('reels')} aria-label="其余法宝">
              +{s.relics.length - 5}
            </Button>
          )}
        </div>
        <div className="topbar">
          <span className="cash">
            <img width="39" height="39" src={art('items/pearl')} alt="妖丹" />
            <Roll value={j.gold} />
            <Tooltip>妖丹 · 可在天工铸炉购买宝物</Tooltip>
          </span>
          <Button
            tone="Icon"
            className="quick-look"
            aria-label="鉴物模式"
            aria-pressed={inspect}
            onClick={(event) => {
              if (event.detail) event.currentTarget.blur()
              toggleInspect()
            }}
          >
            <ScanEye size={32} />
          </Button>
          <Button tone="Icon" aria-label="牌库" title="牌库" onClick={() => open('deck')}>
            <ScrollText />
          </Button>
          <Button tone="Icon" aria-label="图鉴" title="图鉴" onClick={() => open('book')}>
            <BookOpen />
          </Button>
          <Button tone="Icon" onClick={toggle} aria-label={mute ? '开启声音' : '关闭声音'}>
            {mute ? <VolumeX /> : <Volume2 />}
          </Button>
          <Button tone="Icon" onClick={() => open('settings')} aria-label="设置">
            <Settings />
          </Button>
        </div>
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
  const saved = read<JourneyState['legacy']>(legacyKey, undefined)
  const last = read<JourneyState | null>(storageKey, null)
  const active = read<Path>('shanhai.active', last?.mode || 'campaign')
  for (const name of ['campaign', 'sandbox', 'tower', 'daily', 'challenge'] as const) {
    const value = name === active && last ? last : read<JourneyState | null>('shanhai.slot.' + name, null)
    if (value?.battle?.reels?.length && value.map)
      slots[name] = restoreJourney(name === 'campaign' && saved ? { ...value, legacy: saved } : value)
  }
  const legacy = slots.campaign?.legacy ?? saved ?? blankLegacy()
  legacy.treasures = Array.from(
    new Set([...(legacy.treasures ?? []), ...Object.values(slots).flatMap((j) => j.battle.relics)]),
  )
  return { slots, active, legacy }
}
fitViewport()
window.addEventListener('resize', fitViewport)
makeSurfaces()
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
  const [legacy, remember] = useState(shelf.legacy)
  useEffect(() => {
    try {
      // Commit the shared record before removing the old inline copy.
      localStorage.setItem(legacyKey, JSON.stringify(shelf.legacy))
      if (shelf.slots.campaign) {
        const saved = JSON.stringify({ ...shelf.slots.campaign, legacy: undefined })
        localStorage.setItem('shanhai.slot.campaign', saved)
        if (shelf.active === 'campaign') localStorage.setItem(storageKey, saved)
      }
    } catch {
      notify('传承未能保存，请导出存档')
    }
  }, [shelf])
  const [equipment, equip] = useState(() => read<Record<string, Gear>>('shanhai.v3.equip', {}))
  const [active, activate] = useState<Path>(shelf.active)
  const [route, select] = useState<Path>(shelf.active)
  const [onTitle, showTitle] = useState(true)
  const [stats, record] = useState<Archive>(() => {
    const found = read(archiveKey, emptyArchive)
    for (const j of Object.values(shelf.slots)) {
      if (j.scene === 'ending' && found.runsCompleted === undefined) found.runsCompleted = 1
      found.species = memorials(
        found.species,
        Object.fromEntries(
          Object.entries(j.battle.customSpecies ?? {}).map(([k, r]) => [
            k,
            { ...r, originSeed: j.initialSeed },
          ]),
        ),
      )
    }
    return found
  })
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
    acknowledge()
    select(p)
    open(p === 'challenge' ? 'choose' : 'start')
  }
  function home() {
    if (running.current) return
    toast('')
    if (j.battle.rival?.kind === 'duel') set(shelf.slots[active] ?? createJourney({ seed: 2026 }))
    inspectMode(false)
    open(null)
    showTitle(true)
  }
  const [lesson, teach] = useState(false)
  const [invite, offer] = useState(() => !read('shanhai.tutorial', false))
  function acknowledge() {
    offer(false)
    try {
      localStorage.setItem('shanhai.tutorial', 'true')
    } catch {
      offer(false)
    }
  }
  function tutorial() {
    acknowledge()
    open(null)
    teach(true)
  }
  const [panel, open] = useState<Panel | null>(null)
  const [prefs, setPrefs] = useState(readPrefs)
  const [unlocked, unlock] = useState(maxTrial)
  const advanced = advancedMenus(stats, legacy, prefs.veteran)
  const previousAccess = useRef(advanced)
  const [reveal, showSeals] = useState(false)
  useEffect(() => {
    const gained = advanced && !previousAccess.current
    previousAccess.current = advanced
    showSeals(gained)
    if (gained) {
      const id = window.setTimeout(() => showSeals(false), 3100)
      return () => clearTimeout(id)
    }
  }, [advanced])
  const { mute, speed } = prefs
  const [reduced, reduce] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches)
  useEffect(() => {
    const q = matchMedia('(prefers-reduced-motion: reduce)')
    const update = () => reduce(q.matches)
    q.addEventListener('change', update)
    return () => q.removeEventListener('change', update)
  }, [])
  const simple = reduced || prefs.motion === false
  useLayoutEffect(() => director.settings(prefs, simple), [prefs, simple])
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
  const fighting = !onTitle && !lesson && j.scene === 'battle'
  const shown = action?.state ?? s
  const result = action?.motion.result
  const readout = useMemo(
    () => (fighting ? (result ?? preview(shown)) : undefined),
    [shown, result, fighting],
  )
  useEffect(() => preloadEdition(onTitle ? 'title' : j.scene === 'map' ? 'map' : 'none'), [onTitle, j.scene])
  const theme = lesson
    ? 'battle'
    : onTitle || j.scene !== 'battle'
      ? 'scroll'
      : s.hp * 10 < s.maxHp * 3 || (s.enemyId === 'chaos' && s.stage > 1) || action?.motion.suspense != null
        ? 'climax'
        : enemies[s.enemyId].rank === 'normal'
          ? 'battle'
          : 'boss'
  const score =
    theme === 'scroll' || lesson ? 'south' : musicFor(j.act, s.enemyId, action?.motion.stage ?? s.stage)
  useEffect(() => setMusic(theme, score), [theme, score])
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
      if (s.rival?.kind === 'duel') {
        localStorage.setItem(archiveKey, JSON.stringify(stats))
        return
      }
      shelf.slots[active] = j
      const l = active === 'campaign' && j.legacy ? j.legacy : legacy
      const treasures = Array.from(new Set([...(legacy.treasures ?? []), ...j.battle.relics]))
      if (l !== legacy || treasures.length !== (legacy.treasures?.length ?? 0)) {
        const update = { ...l, treasures }
        localStorage.setItem(legacyKey, JSON.stringify(update))
        remember(update)
      }
      const saved = JSON.stringify(active === 'campaign' ? { ...j, legacy: undefined } : j)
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
  const [inspect, inspectMode] = useState(false)
  const [rotateTip, hint] = useState(() => !read('shanhai.rotateDismissed', false))
  const quick = inspect && !onTitle && !lesson
  useEffect(() => {
    document.documentElement.dataset.inspectMode = String(quick)
  }, [quick])
  useEscape(50, lesson, () => teach(false))
  useEscape(panel === 'settings' ? 10 : 40, !!panel, () => open(null))
  useEscape(20, quick && !panel, () => inspectMode(false))
  useEscape(0, !onTitle && !lesson && !s.pendingSpecies && !action, () => open('settings'))
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if ([' ', 'Enter'].includes(e.key) || /^[1-9]$/.test(e.key)) unlockAudio(prefs)
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [prefs])
  function notify(message: string) {
    toast(message)
    clearTimeout(timer.current)
    timer.current = window.setTimeout(() => toast(''), 1900)
  }
  const warning = useRef<AttackWarning | null>(null)
  useEffect(() => {
    warning.current = null
  }, [panel, onTitle])
  async function play(a: BattleAction) {
    if (running.current || panel) return
    warning.current = a.type === 'attack' ? confirmAttack(s, warning.current, performance.now()) : null
    if (warning.current) return notify('此击将耗尽气运，再按一次确认出击')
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
      await animate(s, after, events, (motion, state) => setAction({ motion, state }), sound, speed, {
        fx: director,
        action: a,
      })
    } finally {
      const next = afterBattle({ ...j, battle: after }, events, stats.seals)
      const strike = events.find((e) => e.type === 'strike')
      const ended = next.scene === 'ending' && next.battle.phase === 'won'
      if (s.rival?.kind === 'duel') {
        if (next.scene === 'ending')
          record((old) => ({
            ...old,
            duels: { played: (old.duels?.played ?? 0) + 1, won: (old.duels?.won ?? 0) + Number(ended) },
          }))
      } else if (strike || next.scene === 'ending' || next.wins > j.wins || a.type === 'promote') {
        const appeared = strike?.result.formation.recipeId
        if (appeared && !stats.seals.includes(appeared)) {
          notify('守卷真灵「' + recipes[appeared].name + '」已解锁　·　标题战绩中可更换')
        }
        record((old) => {
          const copy = {
            ...old,
            species: memorials(
              old.species,
              Object.fromEntries(
                Object.entries(after.customSpecies).map(([k, r]) => [k, { ...r, originSeed: j.initialSeed }]),
              ),
            ),
            best: Math.max(old.best, strike?.result.hpDamage ?? 0),
          }
          if (next.scene === 'ending') copy.runsCompleted = (old.runsCompleted ?? 0) + 1
          if (next.wins > j.wins && j.act === 1 && enemies[s.enemyId].rank === 'boss')
            copy.firstActCleared = true
          const id = strike?.result.formation.recipeId
          if (id && !old.seals.includes(id)) copy.seals = [...old.seals, id]
          if (next.wins > j.wins && !old.slain.includes(s.enemyId)) copy.slain = [...old.slain, s.enemyId]
          if (ended && j.mode === 'challenge')
            copy.stars = { ...old.stars, [j.level]: Math.max(old.stars[j.level] || 0, next.stars) }
          const machine = after.machineId
          if (j.mode === 'tower') {
            copy.tower = Math.max(old.tower, next.wins)
            const history = old.ladders?.[machine]
            const damage = Math.max(history?.damage ?? 0, strike?.result.hpDamage ?? 0)
            const snapshot =
              history && history.floor >= next.wins
                ? history
                : {
                    floor: next.wins,
                    seed: j.initialSeed,
                    deck: after.deck,
                    relics: after.relics,
                    stars: after.arts ?? [],
                    axes: after.reels.map((r) =>
                      r.slots.map(
                        (t) =>
                          parts[t.partId].name +
                          slotEnchants(t)
                            .map((e) => '·' + e.name)
                            .join('') +
                          (t.permAttackBonus || t.permShieldBonus
                            ? '［' + t.permAttackBonus + '/' + t.permShieldBonus + '］'
                            : ''),
                      ),
                    ),
                  }
            copy.ladders = { ...old.ladders, [machine]: { ...snapshot, damage } }
          }
          if (ended && active === 'campaign' && j.act === 4)
            copy.trials = { ...old.trials, [machine]: Math.max(after.trial, old.trials?.[machine] ?? 0) }
          if (ended && active === 'campaign') copy.clears++
          if (active === 'daily' && j.daily) {
            copy.dailyBook = recordDay(
              old.dailyBook,
              j.daily.day,
              next.scroll?.best?.damage ?? 0,
              ended ? next.scroll?.turns : undefined,
            )
          }
          if (ended && active === 'daily') copy.daily++
          return copy
        })
      }
      if (next.mode === 'sandbox' && next !== j)
        inscribeNew(
          next,
          next.battle.relics.filter((id) => !legacy.treasures?.includes(id)).map((id) => 'relic:' + id),
        )
      if (advanced && next.scene !== 'ending' && next.wins > j.wins && next.growth)
        notify(
          '悟点 +' +
            next.growth.gained +
            (next.growth.unlocks.length
              ? ' · 新收录 ' +
                next.growth.unlocks.slice(0, 3).map(getLabel).join(' · ') +
                (next.growth.unlocks.length > 3 ? ' 等' + next.growth.unlocks.length + '件' : '')
              : ''),
        )
      set(next)
      setAction(null)
      running.current = false
    }
  }
  function updateLegacy(value: Legacy) {
    try {
      localStorage.setItem(legacyKey, JSON.stringify(value))
      remember(value)
      if (shelf.slots.campaign) shelf.slots.campaign = { ...shelf.slots.campaign, legacy: value }
      if (j.legacy && s.rival?.kind !== 'duel') set({ ...j, legacy: value })
    } catch {
      notify('传承未能写入，请检查浏览器存储空间')
    }
  }
  function restart(config: JourneyConfig, path = route) {
    if (path === 'campaign') config = { ...config, visitor: inviteVisitor(config.seed, stats.species) }
    activate(path)
    select(path)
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
        data-scene={lesson ? 'tutorial' : onTitle ? 'home' : j.scene}
        className={
          'game act' +
          j.act +
          (fighting || lesson ? ' at-table' : '') +
          (panel ? ' panel-open' : '') +
          (simple ? ' simple' : '') +
          (unlocked ? ' illuminated' : '')
        }
      >
        <SpriteFilter />
        <Inspection />
        {!lesson && !fighting && !onTitle && <Landscape act={j.act} className="sky" />}
        {!simple && (
          <div key={lesson ? 'lesson' : onTitle ? 'home' : j.scene} className="unroll" aria-hidden />
        )}
        {reveal && !onTitle && (
          <aside className="unseal-list" role="status">
            古卷开封
            {['整备机匣', '命星天赋', '自创冠名', '问道关卡', '无尽天梯', '高重天劫'].map((title, i) => (
              <b key={title} style={{ animationDelay: i * 150 + 'ms' }}>
                {title}
              </b>
            ))}
          </aside>
        )}
        {!onTitle &&
          !lesson &&
          j.mode === 'campaign' &&
          (j.scene === 'blessing' || (j.act === 4 && j.scene === 'altar')) && (
            <Opening act={j.act} key={j.act} speed={speed} />
          )}
        {lesson ? (
          <Tutorial speed={speed} simple={simple} exit={() => teach(false)} />
        ) : onTitle ? (
          <Home
            advanced={advanced}
            key={Number(advanced)}
            stats={stats}
            invite={invite}
            tutorial={tutorial}
            dismiss={acknowledge}
            mode={recent || active}
            hasSave={!!recent}
            launch={launch}
            open={open}
            mute={mute}
            toggle={() => change({ mute: !mute })}
            simple={simple}
            paused={!!panel}
          />
        ) : (
          <>
            {j.scene !== 'battle' && <Motes />}
            <Header
              advanced={advanced}
              j={action ? { ...j, battle: action.state } : j}
              home={home}
              motion={action?.motion}
              readout={readout}
              inspect={quick}
              toggleInspect={() => {
                inspectMode(!quick)
                const first = !read('shanhai.inspected', false)
                notify(
                  quick
                    ? '鉴物已收起'
                    : '鉴物中 · 轻触查看，点亮的眼睛可退出' + (first ? ' · 平时也可长按 350 ms' : ''),
                )
                try {
                  localStorage.setItem('shanhai.inspected', 'true')
                } catch {}
              }}
              daily={active === 'daily'}
              open={ask}
              mute={mute}
              toggle={() => change({ mute: !mute })}
            />
            <main>
              {j.scene !== 'battle' && j.scene !== 'ending' && (s.spell.bank?.energy ?? 0) < 0 && (
                <span className="due-next">下战偿还　灵气 {s.spell.bank?.energy}</span>
              )}
              {advanced && j.scene !== 'battle' && j.scene !== 'ending' && j.growth && (
                <button className="harvest" onClick={() => ask('roots')}>
                  {j.growth.gained ? '悟点 +' + j.growth.gained + ' · ' : ''}
                  {j.growth.unlocks.length ? '新收录 ' + j.growth.unlocks.length + ' 件　·　' : ''}前往参悟　›
                </button>
              )}
              <Release j={j} legacy={legacy} update={updateLegacy} />
              {s.rival?.kind === 'duel' && j.scene === 'ending' ? (
                <div className="duel-end">
                  <h1>{s.phase === 'won' ? '演武告捷' : '惜败一招'}</h1>
                  <p>
                    {s.rival.name} · {s.turn} 回合 · 最高一击 {j.scroll?.best?.damage ?? 0}
                  </p>
                  <ReportButtons j={j} />
                  <button className="j-confirm" onClick={home}>
                    返回山海
                  </button>
                </div>
              ) : j.scene === 'battle' ? (
                <Battle
                  act={j.act}
                  state={shown}
                  readout={readout}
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
                      ? j.act === 4
                        ? '重封混沌'
                        : j.seals >= 3
                          ? '三印已齐，降伏卷末神兽'
                          : undefined
                      : undefined)
                  }
                  simple={simple}
                />
              ) : (
                <Journey
                  journey={j}
                  historicalBest={stats.best}
                  dispatch={(a) => {
                    const next = journeyReducer(j, a)
                    if (next.mode === 'sandbox' && next !== j && a.type === 'reward') {
                      const fresh = next.battle.deck
                        .map(baseCardId)
                        .filter((id) => !s.deck.map(baseCardId).includes(id) && !legacy.found.includes(id))
                      inscribeNew(next, [
                        ...fresh,
                        ...next.battle.relics
                          .filter((id) => !legacy.treasures?.includes(id))
                          .map((id) => 'relic:' + id),
                      ])
                    }
                    if (next.scene === 'battle') sound('travel')
                    else if (['enchant', 'evolve', 'buy', 'seal', 'melt', 'imprint'].includes(a.type))
                      sound('evolve')
                    set(next)
                  }}
                  onNewSeed={
                    active === 'daily' || active === 'challenge'
                      ? undefined
                      : () => {
                          const seed = crypto.getRandomValues(new Uint32Array(1))[0]
                          restart(
                            {
                              mode: j.mode,
                              seed: seed === j.initialSeed ? (seed + 1) >>> 0 : seed,
                              trial: s.trial,
                              machineId: s.machineId,
                              ...(j.mode === 'campaign' ? { legacy: j.legacy, gear: j.gear } : {}),
                            },
                            active,
                          )
                        }
                  }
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
            advanced={advanced}
            journey={j}
            legacy={legacy}
            updateLegacy={updateLegacy}
            unfinishedCampaign={!!unfinished('campaign')}
            acceptGene={(g, own) => {
              acknowledge()
              if (!own) {
                restart(
                  {
                    seed: g.seed,
                    machineId: g.casingId,
                    legacy,
                    gear: equipment[g.casingId],
                    mode: 'campaign',
                  },
                  'campaign',
                )
                return
              }
              set(duel(g, own, equipment[own], legacy))
              showTitle(false)
              open(null)
              sound('begin')
            }}
            equipment={equipment}
            equip={(id, g) => {
              const updated = { ...equipment, [id]: g }
              if (JSON.stringify(basicGear(id)) === JSON.stringify(g)) delete updated[id]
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
            inspect={inspect}
            toggleInspect={() => inspectMode(!inspect)}
            panel={panel}
            tutorial={tutorial}
            open={open}
            restart={restart}
            prefs={prefs}
            change={change}
            unlocked={prefs.veteran ? trials.length : unlocked}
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
            previous={shelf.slots[route]}
            resume={unfinished(route) ? () => resume(route) : undefined}
            targetLevel={!onTitle && j.mode === 'challenge' ? j.level : undefined}
          />
        )}
        {!onTitle && s.pendingSpecies && !action && (
          <div className="veil">
            <div className="modal promote" role="dialog">
              <Corners />
              <h2>自创真灵</h2>
              <Promote advanced={advanced} state={s} play={play} />
            </div>
          </div>
        )}
        {msg && !panel && <Toast>{msg}</Toast>}
      </div>
      {rotateTip && !lesson && (
        <button
          className="rotate-tip"
          aria-label="关闭横屏提示"
          onClick={() => {
            hint(false)
            try {
              localStorage.setItem('shanhai.rotateDismissed', 'true')
            } catch {}
          }}
        >
          <Smartphone size={18} />
          {fighting ? '横屏更佳' : '建议横屏游玩以获最佳视野'}
          <X size={18} />
        </button>
      )}
    </div>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
import './ui/mechanism.css'
import './ui/cardMotion.css'
import './ui/kit/buttons.css'
import './ui/layout.css'
import './ui/scrollwork.css'
