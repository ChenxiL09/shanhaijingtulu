import { enemies, machines, parts, recipes, relics, resonances, slotEnchants, trials } from '../data'
import { volumeNames } from '../data/journey'
import type { JourneyState } from './journey'

// Never substitute the record-setting formation for the final one. The latter
// can have been promoted, eaten or evolved after the damage was resolved.
export function reportModel(j: JourneyState, historicalBest = 0) {
  const b = j.battle,
    last = j.scroll?.last?.enemyId === b.enemyId ? j.scroll.last : undefined,
    recorded = j.lastStrike?.enemyId === b.enemyId ? j.lastStrike.formation : undefined
  const ids = last?.ids ?? b.reels.map((r) => r.slots[r.currentIndex].partId)
  const custom = b.customSpecies[ids.slice(0, 3).join('|')]
  const spirit = last?.spirit
  const owned = last?.relics ?? b.relics
  const runBest = j.scroll?.best?.damage ?? j.lastStrike?.damage ?? 0
  const name = spirit
    ? recipes[spirit].name
    : custom?.isPromoted
      ? custom.name
      : (last?.name ?? recorded ?? '本命兽')
  const mode =
    j.mode === 'tower'
      ? '无尽天梯'
      : j.mode === 'challenge'
        ? '问道'
        : j.daily
          ? '每日残卷'
          : j.mode === 'sandbox'
            ? '三关试炼'
            : '山海游历'
  return {
    width: 1080,
    height: 1620,
    seed: String(j.initialSeed),
    mode,
    chapter:
      j.mode === 'tower'
        ? '第' + j.floor + '层'
        : j.mode === 'challenge'
          ? '第' + j.level + '关'
          : volumeNames[j.act - 1],
    enemy: b.rival?.name ?? enemies[b.enemyId].name,
    wins: j.wins,
    title:
      b.phase === 'lost'
        ? '气运已尽'
        : j.mode === 'sandbox'
          ? '三战告捷'
          : j.act === 4
            ? '天地初开'
            : '山海成卷',
    machine: machines[b.machineId].name,
    trial: b.trial ? b.trial + ' 重 · ' + trials[b.trial - 1].name : '未入天劫',
    record: Math.max(historicalBest, runBest),
    runBest,
    ids,
    spirit,
    name,
    broken: last?.broken ?? b.reels[0].brokenTurns > 0,
    custom: !!custom?.isPromoted && !spirit,
    tier: j.act === 4 ? 4 : 3,
    lineup: ids.map((id) => parts[id].name),
    relicIds: owned,
    relics: owned.map((id) => relics[id].name),
    pairs: resonances.filter((r) => r.pair.every((id) => owned.includes(id))).map((r) => r.name),
    enchants: b.reels.flatMap((r) => r.slots.flatMap((s) => slotEnchants(s).map((e) => e.name))),
    turns: j.scroll?.turns ?? 0,
  }
}
export type BattleReport = ReturnType<typeof reportModel>
