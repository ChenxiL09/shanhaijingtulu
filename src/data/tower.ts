import { circulatingRelics } from './equipment'
// Each fourth landing opens a larger arena. Beyond the twelfth, an elder
// spirit stands guard on every fourth landing. There is no final floor.
export const terraces = [
  { foes: ['xingxing', 'lushu', 'gudiao'], guards: ['fox', 'gudiaoElite'] },
  { foes: ['baihu', 'zheng', 'gudiaoElite', 'fox'], guards: ['xingtian', 'qiongqi'] },
  { foes: ['xuanwu', 'zhuyan', 'zhujian', 'fei', 'qitu', 'dijiang', 'qiongqi'], guards: ['taotie', 'luwu'] },
  { foes: ['taotie', 'luwu', 'xiangliu', 'gonggong', 'zhuyin'], guards: ['chaos'] },
]
export const towerRules = {
  period: 4,
  guardHeal: 12,
  postPeakScale: 0.12,
  guardRelics: circulatingRelics,
  gateHealing: 22,
  gateWound: 6,
  sealPrice: 55,
  attack: 3,
  shell: 4,
  cost: 1,
  spirit: 1,
  trialInterval: 2,
  deckLimit: 17,
}

export const stairways = {
  rain: { name: '甘霖', gift: '回复 22 气运', cost: '首回合少 1 灵气' },
  ash: { name: '燎原', gift: '首轴全槽永久加 3 攻', cost: '献出 6 气运' },
  spring: { name: '玄泉', gift: '躯轴全槽永久加 4 盾', cost: '对手起手加 55 盾' },
  fog: { name: '雾隐', gift: '收录一张秘术', cost: '首回合少转一次' },
  moon: { name: '月影', gift: '淬炼一张手牌', cost: '首回合无免费锁魂钉' },
  fuse: { name: '熔妖', gift: '二合一 · 保留攻盾与加算倍率', cost: '对手起手加 55 盾' },
  sun: { name: '赤日', gift: '获得永久附魔', cost: '首回合无免费锁魂钉' },
  river: { name: '回澜', gift: '换入一件稀有部位', cost: '首回合少转一次' },
  snow: { name: '落雪', gift: '首回合多 1 灵气', cost: '对手起手加 55 盾' },
} as const
export type Stairway = keyof typeof stairways
