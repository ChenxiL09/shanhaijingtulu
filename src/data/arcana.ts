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
  spell('abdicate', '移祸东流', 0, 'common', 'enemy', '将敌本次反击的一半化为它的现有护盾。'),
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
    { energy: 2, draw: 2 },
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
]
export const arcanaIds: string[] = arcana.map((c) => c.id)
