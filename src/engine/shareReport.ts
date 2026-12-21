import type { JourneyState } from './journey'
import { machines, parts, enemies, relics, trials } from '../data'
import type { SpeciesRecord } from './battleTypes'
import { reportModel } from './report'
import { encodeGene, geneFor } from './shareCode'

export function shareReport(j: JourneyState, record?: SpeciesRecord, best = 0) {
  const model = reportModel(j, best)
  const g = geneFor(j, record)
  const ids = record?.partIds ?? model.ids
  const relicIds = (record ? (record.originRelics ?? []) : model.relicIds).slice(0, 5)
  const trial = record?.originTrial
  const defeated = record?.bosses?.at(-1)
  const name = g.beastName
  const lore =
    '又东三百里，有兽焉，' +
    g.partIds.map((id) => parts[id].loreFragment).join('，') +
    '，其名曰' +
    name +
    '。'
  const won = j.mode === 'challenge' ? j.stars > 0 : j.battle.phase === 'won'
  return {
    width: model.width,
    height: model.height,
    mode: record ? '自创异种名录' : j.battle.rival?.kind === 'duel' ? '以兽会友' : model.mode,
    ids,
    name,
    lore,
    gene: encodeGene(g),
    seed: String(g.seed),
    machine: machines[g.casingId].name,
    trial: record
      ? trial === undefined
        ? '天劫未载'
        : trial
          ? trial + ' 重 · ' + trials[trial - 1].name
          : '未入天劫'
      : model.trial,
    archived: !!record,
    broken: record ? false : model.broken,
    custom: !!record || model.custom,
    spirit: record ? undefined : model.spirit,
    tier: record ? 4 : model.tier,
    lineup: ids.map((id) => parts[id].name),
    relicIds,
    relics: relicIds.map((id) => relics[id].name),
    runBest: g.maxHit,
    outcome: record
      ? defeated
        ? '降伏 · ' + enemies[defeated].name
        : '初成真灵'
      : (won ? '降伏 · ' : j.mode === 'challenge' ? '未破 · ' : '止步 · ') + model.enemy,
    detail: record ? '同形出击 ' + record.strikeCount + ' 次' : model.chapter + ' · 历史最高 ' + model.record,
  }
}
export type ShareReport = ReturnType<typeof shareReport>
