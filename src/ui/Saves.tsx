import { arcanaArt } from './arcanaArt'
import { holdTime } from './kit'
import { dailyFor } from '../engine/daily'
import { stars } from '../engine/tower'
import { useEscape } from './escape'
import { useState, useEffect } from 'react'
import { cards, parts, machines, enemies, relics, recipes, enchants } from '../data'
import { stories, trailNames } from '../data/journey'
import { talents } from '../data/naming'
import { catalog, axes, goals, presetKey, type Schemes, type Legacy, gearError } from '../engine/legacy'
import type { SpeciesRecord } from '../engine/battleTypes'
import { validTrio, validMarks } from '../engine/shareCode'
import { restoreJourney, type JourneyState } from '../engine/journey'
import type { Archive } from './Home'
import { challenges } from '../data/challenges'
export const legacyKey = 'shanhai.v4.legacy'
const modes = ['campaign', 'daily', 'tower', 'sandbox', 'challenge']
const keys = [
  'shanhai.v1.run',
  'shanhai.v2.journal',
  'shanhai.active',
  'shanhai.trial',
  'shanhai.settings',
  'shanhai.tutorial',
  'shanhai.v3.equip',
  presetKey,
  legacyKey,
  ...modes.map((m) => 'shanhai.slot.' + m),
]
type Snapshot = Record<string, unknown>
function snapshot() {
  const data: Snapshot = {}
  for (const key of keys) {
    const text = localStorage.getItem(key)
    if (text !== null) data[key] = JSON.parse(text)
  }
  return data
}
function requireValid(ok: unknown): asserts ok {
  if (!ok) throw Error('无效存档')
}
function known(ids: string[], dict: object) {
  return Array.isArray(ids) && ids.every((id) => Object.hasOwn(dict, id))
}
function species(entry: SpeciesRecord) {
  requireValid(
    typeof entry.name === 'string' &&
      Number.isSafeInteger(entry.maxDamageDealt) &&
      entry.maxDamageDealt >= 0 &&
      entry.partIds.length === 3 &&
      known(entry.partIds, parts) &&
      known(entry.bosses ?? [], enemies) &&
      known(entry.originRelics ?? [], relics) &&
      (!entry.marks || validMarks(entry.marks)) &&
      Number.isSafeInteger(entry.originSeed ?? 0) &&
      (entry.originSeed ?? 0) >= 0 &&
      (!entry.casingId || Object.hasOwn(machines, entry.casingId)) &&
      Number.isSafeInteger(entry.originTrial ?? 0) &&
      (entry.originTrial ?? 0) >= 0 &&
      (entry.originTrial ?? 0) <= 12,
  )
  requireValid(validTrio(entry.partIds) && entry.partIds.join('|') === entry.signatureHash)
  requireValid(!entry.isPromoted || Object.hasOwn(talents, entry.bonusTalentId!))
  if (entry.ashAttack !== undefined)
    requireValid(Number.isSafeInteger(entry.ashAttack) && entry.ashAttack >= 0)
}
function verifyRun(j: JourneyState, legacy: Legacy) {
  const b = j.battle
  if (b.crossTurn)
    requireValid(
      [b.crossTurn.storedMult, b.crossTurn.storedShieldBonus, b.overloadMult ?? 0].every(
        (n) => Number.isFinite(n) && n >= 0,
      ) &&
        Array.isArray(b.crossTurn.elementChain) &&
        b.crossTurn.elementChain.length <= 4 &&
        b.crossTurn.elementChain.every((el) => ['wood', 'fire', 'earth', 'metal', 'water'].includes(el)),
    )
  if (b.chain)
    requireValid(
      Array.isArray(b.chain.pair) &&
        b.chain.pair.length === 2 &&
        b.chain.pair[1] === b.chain.pair[0] + 1 &&
        b.chain.pair.every((i) => Number.isInteger(i) && !!b.reels[i]) &&
        Number.isInteger(b.chain.until),
    )
  if (b.rival)
    requireValid(
      ['drought', 'invasion'].includes(b.rival.kind) &&
        validTrio(b.rival.partIds) &&
        validMarks(b.rival.enchants) &&
        (!b.rival.talentId || Object.hasOwn(talents, b.rival.talentId)),
    )
  if (b.undo) {
    const prior: typeof b = b.undo
    requireValid(
      j.scene === 'battle' &&
        !b.undoUsed &&
        !prior.undo &&
        prior.phase === b.phase &&
        prior.enemyId === b.enemyId &&
        prior.seed === b.seed &&
        prior.turn === b.turn &&
        prior.drawsMade === b.drawsMade,
    )
    verifyRun({ ...j, battle: prior }, legacy)
  }
  if (j.daily)
    requireValid(
      j.mode === 'campaign' && j.daily.day === j.initialSeed && dailyFor(j.daily.day).rule === j.daily.rule,
    )
  if (j.visitor) {
    const { memory, gift, act } = j.visitor
    species(memory)
    requireValid(
      memory.isPromoted &&
        typeof memory.lore === 'string' &&
        [1, 2, 3].includes(act) &&
        known([gift], parts) &&
        ['rare', 'evolved'].includes(parts[gift].tier) &&
        axes.slice(0, 3).some((a) => parts[gift].axis === a),
    )
  }
  if (j.scroll) {
    const { volumes, unlocks, turns } = j.scroll
    requireValid(
      Number.isSafeInteger(turns) && turns >= 0 && Array.isArray(unlocks) && Array.isArray(volumes),
    )
    const items = new Set(catalog())
    requireValid(
      unlocks.every(
        (id) =>
          typeof id === 'string' &&
          (items.has(id) ||
            (id.startsWith('spirit:') && known([id.slice(7)], recipes)) ||
            (id.startsWith('relic:') && known([id.slice(6)], relics))),
      ),
    )
    for (const best of [j.scroll.best, j.scroll.last])
      if (best)
        requireValid(
          best.ids.length >= 3 &&
            best.ids.length <= 5 &&
            Number.isSafeInteger(best.damage) &&
            best.damage >= 0 &&
            typeof best.name === 'string' &&
            validTrio(best.ids.slice(0, 3)) &&
            (!best.marks || validMarks(best.marks)) &&
            known(best.ids, parts) &&
            known(best.relics, relics) &&
            known([best.enemyId], enemies) &&
            (!best.spirit || known([best.spirit], recipes)),
        )
    for (const page of volumes)
      requireValid(
        Number.isInteger(page.act) &&
          page.act > 0 &&
          page.act <= 4 &&
          Array.isArray(page.stops) &&
          page.stops.every(
            (n) =>
              Object.hasOwn(trailNames, n.kind) &&
              (n.path == null || n.path === 'fire' || n.path === 'water') &&
              (!n.enemyId || known([n.enemyId], enemies)) &&
              (n.story == null || stories[n.story]),
          ),
      )
  }
  requireValid(
    [
      'battle',
      'map',
      'blessing',
      'ending',
      'altar',
      'forge',
      'secret',
      'tower',
      'reward',
      'event',
      'expand',
    ].includes(j.scene),
  )
  requireValid(
    modes.includes(j.mode) && Number.isInteger(j.act) && j.act > 0 && j.act <= 4 && Number.isInteger(j.step),
  )
  requireValid(j.mode !== 'challenge' || challenges[j.level - 1])
  requireValid(
    Array.isArray(j.map) &&
      j.map.every(
        (row) =>
          Array.isArray(row) &&
          row.length &&
          row.every(
            (n) =>
              (!n.reunion || (j.visitor && n.kind === 'event')) &&
              (!n.enemyId || Object.hasOwn(enemies, n.enemyId)) &&
              (n.story == null || stories[n.story]),
          ),
      ),
  )
  requireValid(
    j.initialSeed >= 0 &&
      Number.isSafeInteger(j.initialSeed) &&
      j.step > 0 &&
      j.step <= j.map.length &&
      Number.isFinite(j.gold) &&
      Number.isInteger(j.initialSeed),
  )
  requireValid(
    ['initial', 'modify', 'won', 'lost'].includes(b.phase) &&
      b.intent &&
      b.next &&
      Array.isArray(b.log) &&
      Array.isArray(b.pins),
  )
  requireValid(
    [
      b.hp,
      b.maxHp,
      b.turn,
      b.spinsLeft,
      b.energy,
      b.freeLocks,
      b.enemyHp,
      b.enemyMaxHp,
      b.intent.attack,
      b.seed,
      b.trial,
    ].every(Number.isFinite),
  )
  requireValid(
    known(Object.keys(b.spirits), recipes) &&
      (!b.pendingSpecies || Object.hasOwn(b.customSpecies, b.pendingSpecies)),
  )
  for (const record of Object.values(b.customSpecies)) species(record)
  if (b.pendingTalents !== undefined)
    requireValid(
      b.pendingSpecies &&
        known(b.pendingTalents, talents) &&
        b.pendingTalents.length === 3 &&
        new Set(b.pendingTalents).size === 3,
    )
  requireValid(
    known([b.enemyId], enemies) && known([b.machineId], machines) && known(b.relics, relics) && b.spell,
  )
  for (const deck of [b.deck, b.hand, b.drawPile, b.discardPile, b.exhaustPile])
    requireValid(known(deck, cards))
  requireValid(Array.isArray(b.costs) && b.costs.length === b.hand.length && b.costs.every(Number.isFinite))
  requireValid(
    Array.isArray(b.shadow) && Array.isArray(b.reels) && b.reels.length >= 3 && b.reels.length <= 5,
  )
  for (const row of [b.reels, b.shadow])
    requireValid(
      row.every(
        (r, i) =>
          r.axis === axes[i] &&
          Number.isInteger(r.currentIndex) &&
          r.slots[r.currentIndex] &&
          r.slots.every(
            (slot) =>
              slot.evolutionProgress &&
              typeof slot.uid === 'string' &&
              [slot.permAttackBonus, slot.permShieldBonus, slot.permMultBonus].every(Number.isFinite) &&
              (parts[slot.partId]?.axis === r.axis || parts[slot.partId]?.tier === 'junk') &&
              (slot.enchant === 'none' || Object.hasOwn(enchants, slot.enchant)) &&
              (slot.extraEnchant === undefined ||
                (slot.enchant !== 'none' &&
                  Object.hasOwn(enchants, slot.extraEnchant) &&
                  slot.extraEnchant !== slot.enchant)),
          ),
      ),
    )
  if (j.scene === 'reward') requireValid(j.loot && known(j.loot.parts, parts) && known(j.loot.cards, cards))
  if (j.scene === 'forge')
    requireValid(
      j.stock &&
        known(j.stock.parts, parts) &&
        known(j.stock.cards, cards) &&
        (!j.stock.relic || known([j.stock.relic], relics)) &&
        (!j.stock.secondRelic || known([j.stock.secondRelic], relics)),
    )
  if (j.scene === 'event') requireValid(j.map[j.step - 1]?.some((n) => n.story != null))
  if (j.starOffer)
    requireValid(
      j.mode === 'tower' &&
        j.scene === 'tower' &&
        j.starOffer.length === 3 &&
        j.starOffer.every((id) => stars.some((n) => n.id === id)),
    )
  if (j.trail)
    requireValid(Array.isArray(j.trail) && j.trail.every((i) => Number.isInteger(i) && i >= 0 && i <= 2))
  if (j.mutations)
    requireValid(
      Array.isArray(j.mutations) &&
        j.mutations.every(
          (x) =>
            b.reels.some((row) => row.slots.some((t) => t.uid === x.uid)) &&
            (!x.partId || known([x.partId], parts)) &&
            (!x.enchant || known([x.enchant], enchants)),
        ),
    )
  restoreJourney({ ...j, legacy: j.legacy ?? legacy })
}
function validate(input: string) {
  const { format, data } = JSON.parse(input, (key, value) => {
    requireValid(!['__proto__', 'constructor', 'prototype'].includes(key))
    return value
  }) as { format: string; data: Snapshot }
  requireValid(format === 'shanhai-4' && Object.keys(data).every((k) => keys.includes(k)))
  const legacy = data[legacyKey] as Legacy
  requireValid(
    goals.every((k) => Number.isSafeInteger(legacy[k]) && legacy[k] >= 0) &&
      Array.isArray(legacy.found) &&
      known(legacy.kills, enemies) &&
      known(legacy.treasures ?? [], relics) &&
      (!legacy.releasedBeasts ||
        (Array.isArray(legacy.releasedBeasts) &&
          legacy.releasedBeasts.length <= 12 &&
          legacy.releasedBeasts.every(
            (x) =>
              validTrio(x.partIds) &&
              validMarks(x.enchants) &&
              typeof x.name === 'string' &&
              typeof x.id === 'string' &&
              Number.isSafeInteger(x.defeatedCount),
          ))),
  )
  const stats = data['shanhai.v2.journal'] as Archive | undefined
  if (stats)
    requireValid(
      (stats.firstActCleared === undefined || typeof stats.firstActCleared === 'boolean') &&
        Number.isSafeInteger(stats.runsCompleted ?? 0) &&
        (stats.runsCompleted ?? 0) >= 0 &&
        stats.stars &&
        known(stats.slain, enemies) &&
        known(stats.seals, recipes) &&
        (!stats.guardian ||
          stats.seals.includes(stats.guardian) ||
          Object.hasOwn(stats.species ?? {}, stats.guardian)),
    )
  for (const [date, result] of Object.entries(stats?.dailyBook ?? {})) {
    requireValid(
      /^\d{8}$/.test(date) &&
        Number.isSafeInteger(result.best) &&
        result.best >= 0 &&
        (result.turns === undefined || (Number.isSafeInteger(result.turns) && result.turns > 0)),
    )
  }
  for (const r of Object.values(stats?.species ?? {})) {
    species(r)
    requireValid(r.isPromoted && typeof r.lore === 'string')
  }
  const prefs = data['shanhai.settings'] as
    | { veteran?: boolean; speed: number; master?: number; effects?: number }
    | undefined
  if (prefs)
    requireValid(
      (prefs.veteran === undefined || typeof prefs.veteran === 'boolean') &&
        [1, 1.5, 2, 4].includes(prefs.speed) &&
        [prefs.master ?? 100, prefs.effects ?? 100].every((n) => Number.isFinite(n) && n >= 0 && n <= 100),
    )
  if ('shanhai.active' in data) requireValid(modes.includes(String(data['shanhai.active'])))
  for (const [id, g] of Object.entries(data['shanhai.v3.equip'] ?? {}))
    requireValid(Object.hasOwn(machines, id) && !gearError(g, id, legacy))
  for (const [machine, row] of Object.entries((data[presetKey] ?? {}) as Schemes)) {
    requireValid(Object.hasOwn(machines, machine) && Array.isArray(row) && row.length === 3)
    for (const plan of row)
      if (plan !== null)
        requireValid(
          typeof plan.name === 'string' && plan.name.length <= 10 && !gearError(plan.gear, machine, legacy),
        )
  }
  for (const [machine, row] of Object.entries(stats?.ladders ?? {}))
    requireValid(
      Object.hasOwn(machines, machine) &&
        Number.isInteger(row.floor) &&
        Number.isFinite(row.damage) &&
        known(row.deck, cards) &&
        known(row.relics, relics) &&
        Array.isArray(row.stars) &&
        Array.isArray(row.axes) &&
        row.axes.every((axis) => Array.isArray(axis) && axis.every((id) => typeof id === 'string')),
    )
  for (const [k, j] of Object.entries(data))
    if (k.startsWith('shanhai.slot.') || k === 'shanhai.v1.run') verifyRun(j as JourneyState, legacy)
  return data
}
function write(data: Snapshot) {
  for (const k of keys)
    if (k in data) localStorage.setItem(k, JSON.stringify(data[k]))
    else localStorage.removeItem(k)
}
export function SaveTools() {
  const [warning, warn] = useState(false)
  useEscape(70, warning, () => warn(false))
  function reset() {
    try {
      const original = new Map(keys.map((k) => [k, localStorage.getItem(k)]))
      try {
        write({})
      } catch (error) {
        original.forEach((v, k) => {
          if (v !== null) localStorage.setItem(k, v)
        })
        throw error
      }
      location.reload()
    } catch {
      report('浏览器禁止修改本机存档，未重置。')
    }
  }
  const [message, report] = useState('自动保存在此浏览器，换设备前请导出。')
  function save() {
    try {
      const url = URL.createObjectURL(
        new Blob([JSON.stringify({ format: 'shanhai-4', data: snapshot() })], { type: 'application/json' }),
      )
      const a = document.createElement('a')
      a.href = url
      a.download = '山海造化轮-' + new Date().toISOString().slice(0, 10) + '.json'
      a.click()
      setTimeout(() => URL.revokeObjectURL(url), 10000)
      report('存档已导出，包含所有模式与传承。')
    } catch {
      report('无法读取本机存档')
    }
  }
  async function restore(file: File) {
    try {
      requireValid(file.size < 8 * 1024 * 1024)
      const data = validate(await file.text())
      if (!window.confirm('导入将覆盖此浏览器的所有游历、收藏和设置。确认替换？')) return
      const before = snapshot()
      try {
        write(data)
      } catch (err) {
        for (const k of keys) localStorage.removeItem(k)
        write(before)
        throw err
      }
      location.reload()
    } catch {
      report('存档格式有误或空间不足，未导入。')
    }
  }
  return (
    <>
      <div className="tabs">
        <button onClick={save}>导出存档 JSON</button>
        <button onClick={() => document.getElementById('import-save')?.click()}>导入存档 JSON</button>
        <button className="destructive" onClick={() => warn(true)}>
          重置本机进度
        </button>
        <input
          id="import-save"
          type="file"
          hidden
          accept=".json,application/json"
          onChange={(e) => {
            const file = e.target.files?.[0]
            e.target.value = ''
            if (file) void restore(file)
          }}
        />
      </div>
      <small role="status">{message}</small>
      {warning && (
        <section
          className="veil confirm-replace"
          role="alertdialog"
          aria-modal="true"
          aria-label="重置本机进度"
        >
          <section className="modal">
            <h2>清空山海记录？</h2>
            <p>所有模式进度、传承、战绩、机匣方案和设置将被清空。请先导出存档。</p>
            <div className="tabs">
              <button autoFocus onClick={() => warn(false)}>
                保留进度
              </button>
              <button className="destructive" onClick={reset}>
                确认清空
              </button>
            </div>
          </section>
        </section>
      )}
    </>
  )
}

export function Inspection() {
  const [note, display] = useState('')
  const [card, showCard] = useState('')
  useEscape(100, !!note, () => display(''))
  useEffect(() => {
    let id = 0,
      block = false,
      x = 0,
      y = 0
    function stop() {
      clearTimeout(id)
    }
    function down(e: PointerEvent) {
      stop()
      block = false
      if (!e.isPrimary) return
      const el = (e.target as HTMLElement).closest<HTMLElement>('[data-inspect]')
      if (!el?.dataset.inspect || el.closest('.teaching,.animating')) return
      if (document.documentElement.dataset.inspectMode === 'true') {
        block = true
        e.preventDefault()
        e.stopImmediatePropagation()
        showCard(el.dataset.card ?? '')
        display(el.dataset.inspect)
        return
      }
      if (e.pointerType === 'mouse') return
      x = e.clientX
      y = e.clientY
      id = window.setTimeout(() => {
        if (el.isConnected) {
          block = true
          showCard(el.dataset.card ?? '')
          display(el.dataset.inspect!)
        }
      }, holdTime)
    }
    function move(e: PointerEvent) {
      if (Math.hypot(x - e.clientX, y - e.clientY) > 12) stop()
    }
    function click(e: MouseEvent) {
      if (block) {
        e.preventDefault()
        e.stopImmediatePropagation()
        block = false
      }
    }
    function menu(e: MouseEvent) {
      if ((e.target as Element).closest('[data-inspect]')) e.preventDefault()
    }
    const ac = new AbortController(),
      opt = { signal: ac.signal, capture: true }
    document.addEventListener('pointerdown', down, opt)
    document.addEventListener('pointermove', move, opt)
    document.addEventListener('pointerup', stop, opt)
    document.addEventListener('pointercancel', stop, opt)
    document.addEventListener('click', click, opt)
    document.addEventListener('contextmenu', menu, opt)
    window.addEventListener(
      'keydown',
      (e) => {
        if (
          e.key !== 'Escape' &&
          document.querySelector('.inspection') &&
          !['Enter', 'Tab', ' '].includes(e.key)
        )
          e.stopImmediatePropagation()
      },
      opt,
    )
    return () => {
      stop()
      ac.abort()
    }
  }, [])
  return note ? (
    <div className="veil inspection" onClick={() => display('')}>
      <section className={'modal' + (card ? ' inspect-card' : '')}>
        <h2>{card ? cards[card].name : '鉴物'}</h2>
        {card && <img width="280" height="200" alt="" src={arcanaArt(card)} />}
        <p>{note}</p>
        <button onClick={() => display('')}>收起</button>
      </section>
    </div>
  ) : null
}
