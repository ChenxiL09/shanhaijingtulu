import type { SpellCardDefinition } from '../types/game'

/** Order is shared by unlock progression, the archive and the draft. */
function spell(
  id: string,
  name: string,
  cost: number,
  rarity: 'rare' | 'common',
  targetType: SpellCardDefinition['targetType'],
  description: string,
  params: Record<string, number> = {},
  exhaust = false,
): SpellCardDefinition {
  return { id, name, cost, rarity, targetType, description, params, exhaust, assetKey: id, scriptKey: id }
}

export const arcana = [
  spell(
    'marrow',
    '歃血封脉',
    1,
    'common',
    'single_reel',
    '献5气运锁一轴，此槽永久加4攻2盾。本场耗尽。',
    { blood: 5, attack: 4, shield: 2 },
    true,
  ),
  spell('ransom', '敲山夺甲', 1, 'common', 'enemy', '夺敌盾至多60，半数化为基础攻。可夺将得之盾。', {
    cap: 60,
  }),
  spell('furnace', '焚卷成契', 0, 'common', 'none', '耗尽最右侧另一张牌，获得其原费加1的灵气。', {
    bonus: 1,
  }),
  spell('escrow', '春种秋收', 0, 'common', 'none', '存下至多2转，每转下回合多1灵气、抽1张。', { limit: 2 }),
  spell('tempest', '九死狂轮', 0, 'rare', 'none', '强转3次，每次失5气运、倍率加1。下回合少1转。', {
    count: 3,
    blood: 5,
    mult: 1,
    debt: 1,
  }),
  spell('abdicate', '移祸东流', 0, 'common', 'enemy', '将敌本次反击的一半化为它的现有护盾。', {
    part: 1,
    total: 2,
  }),
  spell('spoil', '舍身取义', 1, 'rare', 'single_reel', '本回合断一轴，将此槽基础攻盾之和翻倍加到攻。', {
    factor: 2,
  }),
  spell('almanac', '窥星定轨', 1, 'rare', 'single_reel', '预见各路落点。锁一轴，免费重转其余未锁轴。'),
  spell(
    'ransomStone',
    '嚼石饲灵',
    1,
    'common',
    'single_reel',
    '吞一废槽，所选槽永久加6攻盾。无废槽则耗弃牌加2。',
    { full: 6, small: 2 },
    true,
  ),
  spell(
    'pledge',
    '寅支卯粮',
    0,
    'common',
    'none',
    '预支2灵气、抽2张。下回合还2，可跨战。本场耗尽。',
    { energy: 2, draw: 2, debt: 2 },
    true,
  ),
  spell('eclipse', '乾坤倒悬', 1, 'rare', 'enemy', '对调敌本回合的反击伤害与将得护盾。'),
  spell('gamble', '孤注一掷', 0, 'rare', 'none', '没转数时再转。纯血或真灵倍率加3，否则失12气运。', {
    mult: 3,
    blood: 12,
  }),
  spell('mirage', '照影还形', 1, 'rare', 'none', '拿回弃牌堆顶一张，费用归零。本场耗尽。', {}, true),
  spell('tide', '万锁归潮', 0, 'common', 'none', '解开全部锁轴，不退钉。每解一轴抽1张、加6基础盾。', {
    shield: 6,
  }),
  spell('hibernate', '蛰伏待机', 1, 'common', 'none', '本击只得护盾，封存七成倍率至下次出击。', {
    ratio: 0.7,
  }),
  spell('unseal', '启匣惊雷', 1, 'rare', 'none', '封气倍率 ×1.5，抽 1 张。须有封气。', { boost: 1.5 }),
  spell('alchemy', '化腐为奇', 1, 'common', 'none', '正面废槽本回合百搭，抽 1 张。', { draw: 1 }),
  spell('pebble', '投石问路', 0, 'common', 'none', '躯轴本战添顽石，得 2 气、1 次免费重转。', { energy: 2 }),
]
export const arcanaIds: string[] = arcana.map((c) => c.id)

export const arcanaTempering = {
  hibernate: {
    description: '本击只得护盾，封存全部倍率，下回合起始盾 +10。',
    params: { ratio: 1, guard: 10 },
  },
  unseal: { description: '封气倍率 ×2，抽 1 张。须有封气。', params: { boost: 2 } },
  alchemy: { description: '正面废槽本回合百搭，抽 2 张。', params: { draw: 2 } },
  pebble: { description: '躯轴本战添顽石，得 3 气、1 次免费重转。', params: { energy: 3 } },
  marrow: {
    description: '献3气运锁轴，当前槽永久加6攻3盾。本场耗尽。',
    params: { blood: 3, attack: 6, shield: 3 },
  },
  ransom: { description: '夺敌盾至多100，半数化基础攻。可夺将得之盾。', params: { cap: 100 } },
  furnace: { description: '耗尽最右侧另一张牌，获得其原费加2的灵气。', params: { bonus: 2 } },
  escrow: { description: '存下至多3转，每转下回合多1灵气、抽1张。', params: { limit: 3 } },
  tempest: { description: '强转3次，每次失4气运、倍率加1，免除欠转。', params: { blood: 4, debt: 0 } },
  abdicate: { description: '反击的三分之二转作敌方护盾，向上取整。', params: { part: 2, total: 3 } },
  spoil: { description: '本回合断一轴，此槽攻盾之和的3倍转为基础攻。', params: { factor: 3 } },
  almanac: { cost: 0, description: '零费预见落点，锁一轴并重转其余未锁轴。' },
  ransomStone: {
    description: '吞废槽使目标永久加8攻盾，或耗弃牌加4。本场耗尽。',
    params: { full: 8, small: 4 },
  },
  pledge: { description: '预支2灵气、抽3张，下回合只还1，可跨战。本场耗尽。', params: { debt: 1, draw: 3 } },
  eclipse: { cost: 0, description: '零费对调敌本次反击伤害与将得护盾。' },
  gamble: { description: '无转再转，纯血或真灵倍率加4，否则失6气运。', params: { mult: 4, blood: 6 } },
  mirage: { cost: 0, description: '零费取回弃牌堆顶一张，费用归零。本场耗尽。' },
  tide: { description: '解锁全部轴，不退钉。每轴抽1张、加10基础盾。', params: { shield: 10 } },
}
