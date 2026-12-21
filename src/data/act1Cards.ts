import type { SpellCardDefinition } from '../types/game'
import { byId } from './registry'
import { arcana } from './arcana'

function card(
  id: string,
  name: string,
  cost: number,
  rarity: SpellCardDefinition['rarity'],
  targetType: SpellCardDefinition['targetType'],
  description: string,
  params?: SpellCardDefinition['params'],
): SpellCardDefinition {
  return { id, assetKey: id, name, cost, rarity, targetType, description, scriptKey: id, params }
}

export const initialDeck = ['nudge', 'nudge', 'nudge', 'lock', 'lock', 'gather', 'gather', 'respin']

export const cards = byId<SpellCardDefinition>([
  card('nudge', '拨云见日', 1, 'starter', 'single_reel', '预览相邻部位，任选一轴前拨或后拨一格。'),
  card('lock', '镇魂锁', 0, 'starter', 'single_reel', '锁定一轴，不消耗锁魂钉。'),
  card('gather', '聚灵诀', 1, 'starter', 'none', '基础攻击或基础护盾增加 12 点。', { bonus: 12 }),
  card('respin', '借运重转', 1, 'starter', 'none', '增加 1 次转动，抽 1 张牌。', { spins: 1, draw: 1 }),
  card('wild', '百变画皮', 1, 'rare', 'single_reel', '一轴百搭补真灵。游历中本场耗尽。'),
  card('pick', '偷天换日', 2, 'rare', 'single_reel', '从一轴的全部槽位中任选一格停下。'),
  card('bind', '九幽锁魂', 1, 'common', 'none', '增加 2 枚锁魂钉，已锁轴基础攻防提高 50%。', {
    locks: 2,
    factor: 1.5,
  }),
  card('triple', '三头六臂', 2, 'rare', 'none', '首部额外结算 2 次。', { extra: 2 }),
  card('graft', '嫁接共生', 2, 'rare', 'two_reels', '将首部特效附加到尾部，持续本回合。', {
    source: 'head',
    target: 'tail',
  }),
  card('remake', '再造乾坤', 0, 'common', 'none', '弃掉其余手牌，免费重转未锁轴。每弃 1 张，倍率 +0.5。', {
    perCard: 0.5,
  }),
  card('blood', '祭血吞灵', 0, 'common', 'none', '损失 5 点气运，获得 2 点灵气，抽 1 张牌。', {
    damage: 5,
    energy: 2,
    draw: 1,
  }),
  { ...card('repair', '缝首还魂', 0, 'special', 'none', '立即修复断首，本场消耗。'), exhaust: true },
  ...arcana,
])
