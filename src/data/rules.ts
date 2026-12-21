import type { ElementType, GenusType, PartDefinition, ReelAxisType } from '../types/game'

export const rules = {
  hp: 75,
  coins: 50,
  energy: 3,
  spins: 3,
  locks: 1,
  draw: 4,
  minSlots: 3,
} as const

export const elementNames: Record<ElementType, string> = {
  metal: '金',
  wood: '木',
  water: '水',
  fire: '火',
  earth: '土',
  wild: '万象',
}

export const genusNames: Record<GenusType, string> = {
  beast: '走兽',
  scale: '鳞虫',
  bird: '羽禽',
  deity: '人神',
  eldritch: '诡异',
  wild: '百变',
}

export const axisNames: Record<ReelAxisType, string> = {
  head: '首',
  body: '躯',
  tail: '尾',
  wing: '翼',
  aura: '象',
}

export const tierNames: Record<PartDefinition['tier'], string> = {
  common: '凡品',
  rare: '珍稀',
  evolved: '蜕变',
  cursed: '凶煞',
  junk: '废槽',
}
