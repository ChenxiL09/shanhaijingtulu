import { parts, machines, relics } from '../data'
import type { BattleState } from './battleTypes'
import type { Trade } from '../data/journey'
import { pick } from './rng'

export type Contract = { type: 'trade'; slots: string[]; targets?: string[] }
export function offers(b: BattleState, deal: Trade) {
  return b.reels.flatMap((r) =>
    r.slots.flatMap((slot, i) => {
      const part = parts[slot.partId]
      if (
        part.tier === 'junk' ||
        deal === 'melt' ||
        (deal === 'pin' && slot.extraEnchant) ||
        (deal === 'blood' && r.slots.length <= 2)
      )
        return []
      return (deal === 'life' ? (part.evolutions?.map((e) => e.targetPartId) ?? []) : ['']).map((target) => ({
        axis: r.axis,
        slot,
        i,
        target,
      }))
    }),
  )
}
export const offeringsForMirror = (b: BattleState) => b.relics.filter((id) => relics[id].rarity === 'common')
export function costReason(b: BattleState, deal: Trade) {
  if (deal === 'pin' && (b.trial >= 7 || machines[b.machineId].locks <= (b.pinDebt ?? 0)))
    return '已无常备锁魂钉'
  if (deal === 'life' && (b.maxHp <= 15 || !rarePool(b).length)) return '寿元或法宝不足'
  if (deal === 'melt' && (offeringsForMirror(b).length < 2 || b.relics.includes('reliquary')))
    return '须持两件普通法宝且未熔铸'
  if (deal !== 'melt' && new Set(offers(b, deal).map((x) => x.slot.uid)).size < (deal === 'pin' ? 1 : 2))
    return '符合条件的部位不足'
  return ''
}
const rarePool = (b: BattleState) =>
  Object.keys(relics).filter((id) => ['boss', 'elite'].includes(relics[id].rarity) && !b.relics.includes(id))
export function signDeal(b: BattleState, deal: Trade, a: Contract) {
  if (
    costReason(b, deal) ||
    a.slots.length !== { pin: 1, blood: 2, life: 2, melt: 0 }[deal] ||
    new Set(a.slots).size !== a.slots.length
  )
    return
  const choices = offers(b, deal)
  const selection = a.slots.map((id, i) =>
    choices.find((x) => x.slot.uid === id && x.target === (a.targets?.[i] ?? '')),
  )
  if (!selection.every((x) => !!x)) return
  switch (deal) {
    case 'pin': {
      const { slot } = selection[0]
      if (slot.enchant === 'none') slot.enchant = 'crimson_gold'
      slot.extraEnchant = slot.enchant === 'taichu_ink' ? 'crimson_gold' : 'taichu_ink'
      b.pinDebt = (b.pinDebt ?? 0) + 1
      return '双金已成 · 每回合少一钉'
    }
    case 'blood': {
      if (selection[0].axis !== selection[1].axis) return
      const reel = b.reels.find((r) => r.axis === selection[0].axis)!
      reel.slots = reel.slots.filter((x) => a.slots.includes(x.uid))
      reel.currentIndex = 0
      b.bloodPrice = (b.bloodPrice ?? 0) + 8
      return '血祭两槽 · 入战损运 ' + b.bloodPrice
    }
    case 'life': {
      b.maxHp -= 15
      b.hp = Math.min(b.hp, b.maxHp)
      for (const { slot, target } of selection) {
        slot.partId = target
        slot.evolutionProgress = {}
      }
      const id = pick(b, rarePool(b))
      b.relics.push(id)
      return '二神催成 · 得' + relics[id].name
    }
    case 'melt':
      b.melted = offeringsForMirror(b).length
      b.relics = [...b.relics.filter((id) => relics[id].rarity !== 'common'), 'reliquary']
      return '混沌百宝鉴 · 伤害 ×' + (1.22 ** b.melted).toFixed(2)
  }
}
