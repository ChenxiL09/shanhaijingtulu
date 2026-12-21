import type { SpellCardDefinition } from '../types/game'
import { byId } from './registry'
import { arcana, arcanaTempering } from './arcana'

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

// Each physical copy keeps its id through every pile and battle. Legacy
// decks are unchanged strings; tempering upgrades only the chosen index.
const signatures: Record<string, string> = {
  bronze: 'bellCast',
  fox: 'foxGuide',
  kunlun: 'etch',
  abyss: 'kinVow',
  sky: 'starMap',
}
export const machineCard = (machineId: string) => signatures[machineId]
export const baseCardId = (id: string) => (id.endsWith('+') ? id.slice(0, -1) : id)

const originals: SpellCardDefinition[] = [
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
  card('bellCast', '铜钟回响', 1, 'special', 'single_reel', '敲响已锁一轴，出击时额外结算该部位一次。'),
  {
    ...card('foxGuide', '青丘灵引', 0, 'special', 'single_reel', '抽2张，令所选部位蜕变进度+1。本场耗尽。', {
      draw: 2,
      steps: 1,
    }),
    exhaust: true,
  },
  card('etch', '昆仑留影', 1, 'special', 'single_reel', '锁住一轴，下回合开局仍锁住该槽。'),
  {
    ...card('kinVow', '同生异契', 1, 'special', 'none', '献3气运，首躯尾当前有效槽永久加2攻。本场耗尽。', {
      blood: 3,
      attack: 2,
    }),
    exhaust: true,
  },
  card('starMap', '逆转星图', 0, 'special', 'none', '颠倒本回合出击的部位结算顺序，获得1枚锁魂钉。', {
    locks: 1,
  }),
]

type Refinement = Pick<SpellCardDefinition, 'description'> &
  Partial<Pick<SpellCardDefinition, 'params' | 'cost' | 'exhaust'>>
const tempering: Record<string, Refinement> = {
  nudge: { description: '前拨或后拨一格或两格，预览四处落点。' },
  lock: { description: '锁定一轴，不消耗锁魂钉，立即抽1张。', params: { draw: 1 } },
  gather: { description: '基础攻击或基础护盾增加20点。', params: { bonus: 20 } },
  respin: { params: { spins: 2 }, description: '增加2次转动，立即抽1张牌。' },
  wild: { cost: 0, description: '零费百搭补真灵，游历中本场耗尽。' },
  pick: { cost: 1, description: '仅需1灵气，从一轴任选一格停下。' },
  bind: { description: '获得3枚锁魂钉，已锁轴基础攻防提高50%。', params: { locks: 3 } },
  triple: { cost: 1, description: '仅需1灵气，首部额外结算2次。' },
  graft: { cost: 1, description: '仅需1灵气，将首部特效附加到尾部，持续本回合。' },
  remake: { description: '弃掉其余手牌并免费重转，每弃1张倍率+0.8。', params: { perCard: 0.8 } },
  blood: { description: '损失3气运，获得2灵气，抽2张牌。', params: { damage: 3, draw: 2 } },
  ...arcanaTempering,
  bellCast: { cost: 0, description: '零费敲响已锁一轴，出击时重演该部位一次。' },
  foxGuide: { description: '抽2张，令所选部位蜕变进度+2。本场耗尽。', params: { steps: 2 } },
  etch: { cost: 0, description: '零费锁一轴，次回合仍锁住该槽。' },
  kinVow: { description: '首躯尾当前有效槽永久加3攻，不损气运。本场耗尽。', params: { blood: 0, attack: 3 } },
  starMap: { description: '颠倒本回合出击的结算顺序，获得2枚锁魂钉。', params: { locks: 2 } },
}

const tempered = originals.flatMap((card): SpellCardDefinition[] => {
  const upgrade = tempering[card.id]
  if (!upgrade) return []
  return [
    {
      ...card,
      ...upgrade,
      params: { ...card.params, ...upgrade.params },
      upgraded: true,
      id: card.id + '+',
      name: card.name + '+',
    },
  ]
})
export const cards = byId([...originals, ...tempered])
export const isUpgradeable = (id: string) => Object.hasOwn(cards, id + '+')
export const upgradeId = (id: string) => (isUpgradeable(id) ? id + '+' : id)
