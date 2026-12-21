import type { ElementType, GenusType, PartDefinition, PartEffect, ReelAxisType } from '../types/game'

export function effect(
  action: PartEffect['action'],
  value: number,
  trigger: PartEffect['trigger'] = 'on_resolve',
): PartEffect {
  return { trigger, action, value }
}

// All repeated slots reference the same definition. Growth and enchantments live only on instances.
export function part(
  id: string,
  name: string,
  axis: ReelAxisType,
  element: ElementType,
  genus: GenusType,
  baseAttack: number,
  baseShield: number,
  addMult: number,
  loreFragment: string,
  options: Partial<PartDefinition> = {},
): PartDefinition {
  return {
    id,
    name,
    axis,
    element,
    genus,
    baseAttack,
    baseShield,
    addMult,
    loreFragment,
    tier: options.parentId ? 'evolved' : 'common',
    effects: [],
    assetKey: id,
    ...(options.tier === 'rare' && !options.effects?.length && !options.xMult && !options.description
      ? { description: '高额基础攻防，无额外词条。' }
      : {}),
    ...options,
  }
}
