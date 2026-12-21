import type {
  ReelSlotInstance,
  EnchantDefinition,
  MachineDefinition,
  RelicDefinition,
  TrialDefinition,
} from '../types/game'
import { byId } from './registry'
import { rules } from './rules'

export const enchants = {
  crimson_gold: {
    id: 'crimson_gold',
    name: '赤金漆',
    price: 80,
    description: '重演部位。游历中槽位强化与独立乘区只计一次。',
  },
  soul_jade: {
    id: 'soul_jade',
    name: '镇魂玉',
    price: 65,
    description: '转到此槽时自动锁定，不消耗锁魂钉。',
  },
  omni_pattern: {
    id: 'omni_pattern',
    name: '万象纹',
    price: 75,
    description: '可匹配任意五行。游历中百搭合计最多补一克。',
  },
  taichu_ink: {
    id: 'taichu_ink',
    name: '太初墨',
    price: 100,
    description: '随此槽出击后，永久攻 +2、盾 +1。重演不重复积墨。',
  },
  azure_plume: {
    id: 'azure_plume',
    name: '青冥羽',
    price: 95,
    description: '转动落在此槽，立即抽 1 张牌。所有青冥羽每回合共限一次。',
  },
  thunder_seal: {
    id: 'thunder_seal',
    name: '玄雷印',
    price: 110,
    description: '此槽出击附带 20 点穿盾雷伤。重演不重复落雷。',
  },
} satisfies Record<EnchantDefinition['id'], EnchantDefinition>

export const relics = byId<RelicDefinition>([
  {
    id: 'remnant',
    hookKey: 'remnant',
    name: '旧我残魂',
    rarity: 'event',
    description: '宿业拦路独有。与败于你的旧灵共用任一出击部位，伤害 ×1.35。',
  },
  {
    id: 'xuanyuan',
    hookKey: 'xuanyuan',
    name: '轩辕残片',
    rarity: 'elite',
    xMult: 1.3,
    description: '纯血大妖与真灵伤害 ×1.3。',
  },
  {
    id: 'taiji',
    hookKey: 'taiji',
    name: '太极阴阳鱼',
    rarity: 'common',
    description: '每重转一次，本回合各部位基础攻击 +5。',
  },
  {
    id: 'scroll',
    hookKey: 'scroll',
    name: '山海图残卷',
    rarity: 'boss',
    xMult: 1.5,
    description: '上古真灵与自创真灵伤害 ×1.5。',
  },
  {
    id: 'staff',
    hookKey: 'staff',
    name: '夸父手杖',
    rarity: 'event',
    description: '交出所有水系部位，每回合转动次数 +2。',
  },
  {
    id: 'stone',
    hookKey: 'stone',
    name: '女娲补天石',
    rarity: 'boss',
    description: '每场首次气运耗尽时，回复 30% 气运并免费重转全部滚轮。游历中触发后碎裂。',
  },
  {
    id: 'sundial',
    name: '羲和日晷',
    rarity: 'common',
    description: '每回合第 2 次重转后回 1 灵气，未锁轴再得 1 锁魂钉。',
    hookKey: 'sundial',
  },
  {
    id: 'shackle',
    name: '昆仑锁',
    rarity: 'common',
    description: '全场只锁首或只锁尾时，该轴额外重演一次。',
    hookKey: 'shackle',
  },
  {
    id: 'ash',
    name: '烬羽扇',
    rarity: 'common',
    description: '本回合首次弃置或耗尽时回 1 灵气，累计两张后穿盾 35。',
    hookKey: 'ash',
  },
  {
    id: 'cocoon',
    name: '春蚕茧',
    rarity: 'common',
    description: '每战首击，满足的进化条件额外推进 1 次。',
    hookKey: 'cocoon',
  },
  {
    id: 'mirror',
    name: '百相鉴',
    rarity: 'common',
    description: '杂交或自创异种出击，每种不同科属令伤害 ×1.09。',
    hookKey: 'mirror',
  },
  {
    id: 'thorn',
    name: '荆棘冠',
    rarity: 'common',
    description: '未满半血伤害 ×1.36，本击有部位自损则改为 ×1.6。',
    hookKey: 'thorn',
  },
  {
    id: 'jadeRing',
    name: '连环璧',
    rarity: 'common',
    description: '五行相生时，按连环之势重演尾轴，下回合多 1 转。',
    hookKey: 'jadeRing',
  },
  {
    id: 'shellDrum',
    name: '鼍皮鼓',
    rarity: 'common',
    description: '锁躯且留有转动时，将基础盾的 45% 加入攻击。',
    hookKey: 'shellDrum',
  },
  {
    id: 'featherKnife',
    name: '分水刃',
    rarity: 'common',
    description: '达成双克后击碎敌方护盾并造成 28 点穿盾真伤。',
    hookKey: 'featherKnife',
  },
  {
    id: 'inkPot',
    name: '河图砚',
    rarity: 'common',
    description: '不打牌出击，下回合多 1 灵气、2 张牌。',
    hookKey: 'inkPot',
  },
  {
    id: 'die',
    name: '六博骨骰',
    rarity: 'common',
    description: '零剩转、无免费转且未锁轴时穿透护盾，倍率 +0.8。',
    hookKey: 'die',
  },
  {
    id: 'bellTree',
    name: '招魂幡',
    rarity: 'common',
    description: '第 2 回合起，若上回合有未挡反击，手中最贵的牌减 2 费。',
    hookKey: 'bellTree',
  },
  ...(
    [
      ['cauldron', '聚气青铜鼎', '蛰伏或伤害被完全格挡时，额外封气 +1.2。'],
      ['gears', '鲁班连心轴', '首尾反向联拨，同五行或同科属伤害 ×1.2。'],
      ['hub', '三才镇枢', '锁躯后向首尾传导半数附魔。整次效果奇回传首，偶回传尾。'],
      ['oil', '寒铁油壶', '过载仍加倍率，免疫滑齿。'],
      ['mill', '炼妖石磨', '废槽落定时，本战倍率永久 +0.35。'],
      ['lotus', '秽土金莲', '废槽可百搭纯血和同源，不补古方。'],
      ['reliquary', '混沌百宝鉴', '熔宝为尊独有。每件熔宝独立乘 ×1.22。'],
    ] as const
  ).map(
    ([id, name, description]): RelicDefinition => ({
      id,
      name,
      description,
      hookKey: id,
      rarity: id === 'reliquary' ? 'event' : 'elite',
    }),
  ),
])
export const circulatingRelics = Object.keys(relics).filter((id) => id !== 'reliquary' && id !== 'remnant')

const standard = {
  hp: rules.hp,
  spins: rules.spins,
  locks: rules.locks,
  draw: rules.draw,
  slots: 6,
  evolutionDiscount: 0,
  promotionCount: 3,
}

export const machines = byId<MachineDefinition>([
  { ...standard, id: 'bronze', name: '青铜古轮', description: '每轴六槽，每回合三转一锁，抽四张牌。' },
  {
    ...standard,
    id: 'fox',
    name: '青丘灵盘',
    description: '每回合两转一锁，抽六张牌。进化所需次数减一。',
    spins: 2,
    draw: 6,
    evolutionDiscount: 1,
  },
  {
    ...standard,
    id: 'kunlun',
    name: '昆仑精铸',
    description: '每轴精简为四槽，初始气运降至 55。',
    hp: 55,
    slots: 4,
  },
  {
    ...standard,
    id: 'abyss',
    name: '归墟邪匣',
    description: '自带鬼面，同一异种出击两次即可晋升真灵。',
    promotionCount: 2,
  },
  { ...standard, id: 'sky', name: '无字天盘', description: '全局基础倍率 +1。战后自选一项变异。' },
])

export const trials: TrialDefinition[] = [
  { level: 1, name: '凶兆', description: '敌人攻击提高 10%。' },
  { level: 2, name: '铁衣', description: '敌人开战时获得 20 点护盾。' },
  { level: 3, name: '迷途', description: '首回合少抽一张牌。' },
  { level: 4, name: '石雨', description: '每轴额外塞入一格顽石。' },
  { level: 5, name: '血潮', description: '敌方气血提高 20%，精英与首领可泼墨糊牌。' },
  { level: 6, name: '灵枯', description: '首回合灵气减一。' },
  { level: 7, name: '失钉', description: '不再获得基础锁魂钉。' },
  { level: 8, name: '覆甲', description: '每回敌盾 +10，加入铁索连轴。' },
  { level: 9, name: '震怒', description: '精英和首领的攻击额外提高 20%。' },
  { level: 10, name: '蛰伏', description: '部位进化所需次数加一。' },
  { level: 11, name: '寸晷', description: '每回少一转，至少一转。加入借运对赌。' },
  { level: 12, name: '终劫', description: '混沌开启第三阶段。' },
]

export function slotEnchants(slot: ReelSlotInstance) {
  if (slot.enchant === 'none') return []
  return slot.extraEnchant ? [enchants[slot.enchant], enchants[slot.extraEnchant]] : [enchants[slot.enchant]]
}
export function hasEnchant(slot: ReelSlotInstance, id: string) {
  return slot.enchant === id || slot.extraEnchant === id
}
export function setPrimary(slot: ReelSlotInstance, id: EnchantDefinition['id']) {
  if (!hasEnchant(slot, id)) slot.enchant = id
}

export const resonances = [
  { key: 'atlas', pair: ['xuanyuan', 'scroll'], name: '轩辕定图', detail: '出击独立增幅 ×1.25。' },
  { key: 'fortune', pair: ['taiji', 'die'], name: '阴阳转运', detail: '每战首次重转，灵气 +1。' },
  { key: 'bastion', pair: ['shackle', 'shellDrum'], name: '昆仑镇海', detail: '锁躯出击，基础盾 +18。' },
  {
    key: 'cinder',
    pair: ['ash', 'featherKnife'],
    name: '焚羽分江',
    detail: '本回合曾弃置或耗尽，额外穿盾 30。',
  },
] as const
export function resonates(owned: readonly string[], key: (typeof resonances)[number]['key']) {
  return resonances.some((r) => r.key === key && r.pair.every((id) => owned.includes(id)))
}
export function activePair(owned: readonly string[], id: string) {
  return resonances.find((r) => r.pair.some((x) => x === id) && r.pair.every((x) => owned.includes(x)))
}
export function relicText(owned: string[], id: string) {
  const r = activePair(owned, id)
  return (
    relics[id].description +
    (r ? '　与' + relics[r.pair.find((x) => x !== id)!].name + '共鸣「' + r.name + '」' + r.detail : '')
  )
}
