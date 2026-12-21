import type { ElementType } from '../types/game'

export type Phase = Exclude<ElementType, 'wild'>

// 金克木、木克土、土克水、水克火、火克金。按同一对照表反查弱点。
export const conquers: Record<Phase, Phase> = {
  metal: 'wood',
  wood: 'earth',
  earth: 'water',
  water: 'fire',
  fire: 'metal',
}
export const weakness = Object.fromEntries(Object.entries(conquers).map(([a, b]) => [b, a])) as Record<
  Phase,
  Phase
>
export const tactics = {
  counter: 1.4,
  interrupt: 2,
  exposed: 0.35,
  exposedHeavy: 0.5,
  fullGrowth: 3,
  lateGrowth: 0.5,
  firstWard: 0.5,
  guard: 0.4,
  shieldCap: 1.5,
  heavyPierce: 0.25,
}

export const campaignRules = {
  neutralHeavyPierce: 0.45,
  exposedHeavyPierce: 0.7,
  followUp: 12,
  maxFollowUps: 3,
  reflection: 0.05,
  maxReflection: 22,
  bossGuard: 0.5,
} as const

type Pattern = { elements: Phase[]; strong?: number[] }
// Zero-based intent indexes. Enemy action and element are visible before the spin.
export const patterns: Record<string, Pattern> = {
  xingxing: { elements: ['fire'] },
  lushu: { elements: ['metal', 'earth', 'metal'], strong: [2] },
  yulu: { elements: ['water', 'wood'], strong: [1] },
  cangfeng: { elements: ['metal', 'fire'], strong: [1] },
  gudiao: { elements: ['wood', 'water'], strong: [1] },
  gudiaoElite: { elements: ['wood', 'water'], strong: [1] },
  fox: { elements: ['wood', 'fire'], strong: [1] },
  xingtian: { elements: ['metal', 'water', 'wood', 'metal'], strong: [2, 3] },
  qiongqi: { elements: ['metal', 'earth'], strong: [1] },
  baihu: { elements: ['earth', 'metal'], strong: [1] },
  zheng: { elements: ['fire', 'wood'], strong: [1] },
  dijiang: { elements: ['fire', 'earth'], strong: [0] },
  taotie: { elements: ['earth', 'metal'], strong: [1] },
  luwu: { elements: ['wood'], strong: [0] },
  xuanwu: { elements: ['water', 'earth'], strong: [1] },
  zhuyan: { elements: ['metal', 'fire'], strong: [1] },
  zhujian: { elements: ['metal', 'wood'], strong: [0] },
  fei: { elements: ['fire', 'earth'], strong: [1] },
  qitu: { elements: ['wood', 'water', 'metal'], strong: [2] },
  xiangliu: { elements: ['earth', 'water'], strong: [1] },
  gonggong: { elements: ['metal', 'earth', 'water'], strong: [1] },
  zhuyin: { elements: ['earth', 'metal'], strong: [1] },
  chaos: { elements: ['earth', 'metal'], strong: [0] },
}

// A turn-one floor is reserved for encounters that change phase or order.
export const wardedEnemies = new Set(['xingtian', 'gonggong', 'chaos'])

// Campaign-only opening shields can be stolen, shattered or pierced. They
// never refresh. The first scroll teaches counters without another HP bar.
export const openingArmor: Record<string, number> = {
  xingxing: 36,
  lushu: 35,
  yulu: 24,
  gudiao: 24,
  baihu: 64,
  zheng: 60,
  dijiang: 120,
  taotie: 156,
  luwu: 140,
  xuanwu: 130,
  zhuyan: 98,
  zhujian: 78,
  fei: 94,
  qitu: 64,
  xiangliu: 212,
  zhuyin: 280,
}

// West and North encounters still strain energy and pierce on heavy hits.
// This rule is intentionally independent of the three mandatory transitions.
export const highlandEnemies = new Set([
  'baihu',
  'zheng',
  'dijiang',
  'taotie',
  'luwu',
  'xuanwu',
  'zhuyan',
  'zhujian',
  'fei',
  'qitu',
  'xiangliu',
  'gonggong',
  'zhuyin',
])
