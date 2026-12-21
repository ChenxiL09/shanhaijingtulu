import type { BattleState, Formation, Preview } from './battleTypes'
import { parts } from '../data'

export const lines = ['司轮', '兽祖', '窃天']
export const nodes = [
  ['needle', '定星', '开战时多一枚锁魂钉。', 1],
  ['reserve', '留白', '不重转出击，下一回合多抽两张牌。', 2],
  ['carry', '藏锋', '每回合最左侧未打出的牌保留到下回合，费用减一。', 2],
  ['spring', '回机', '每次双克破招，下一回合获得一次转动与一枚锁魂钉。', 3],
  ['pivot', '星移斗转', '每场第二回合起，若当前没有免费重转，本回合第一次重转免费。', 5],
  ['molt', '蜕鳞', '所有部位进化所需次数减少一，最低一次。', 1],
  ['kin', '同源', '自创异种晋升所需出击次数减一，最低两次。', 2],
  ['pulse', '归脉', '每场首次带蜕变部位出击时，回复两点气运。', 2],
  ['inherit', '遗骨', '蜕变部位每有一件，此击获得独立乘区 ×1.15。', 3],
  ['echo', '万兽重鸣', '每场首个真灵或自创真灵引发回响，此击伤害翻倍，仍受换相限制。', 5],
  ['draft', '燃简', '开战多抽一张牌。', 1],
  ['barter', '散财', '每次在造物坛或炼化时凿去一格，得 30 妖丹。', 2],
  ['debt', '空城', '灵气耗尽时出击，下回合多一点灵气。', 2],
  ['incise', '刻骨', '每在造物坛或炼化中凿掉一槽，独立增幅 ×1.25，最多三次。', 3],
  ['abyss', '背水绝命', '出击时灵气与可用转数均耗尽，伤害 ×1.85。若未斩杀，下一回合多抽两张。', 5],
] as const
export type NodeId = (typeof nodes)[number][0]
export function canLearn(arts: string[], index: number) {
  if (!nodes[index] || arts.includes(nodes[index][0])) return false
  const t = index % 5,
    root = index - t
  return (
    !t ||
    (t <= 2
      ? arts.includes(nodes[root][0])
      : t === 3
        ? arts.includes(nodes[root + 1][0]) || arts.includes(nodes[root + 2][0])
        : arts.includes(nodes[root + 3][0]))
  )
}
export const charms = [
  ['ember', '燧人火种', '首回合的第一张手牌免灵气。'],
  ['shell', '洛书龟甲', '每场第二回合，若气运低于一半，多抽两张牌并得一点灵气。'],
  ['jaw', '饕餮牙', '对仍有护盾的敌人，伤害 ×1.3。'],
  ['bell', '东皇钟', '每场首次重转免费。'],
  ['scale', '应龙逆鳞', '相生与杂交异种出击，下一回合多两枚锁魂钉。'],
  ['eye', '烛龙瞳', '重转后仍未锁轴，伤害 ×1.45。'],
] as const
export function awakenTurn(s: BattleState, draw: (b: BattleState, n: number) => void) {
  const first = s.turn === 1
  if (first && s.arts?.includes('needle')) s.freeLocks++
  if (first && s.arts?.includes('draft')) draw(s, 1)
  if (first && s.charm === 'ember' && s.hand.length) s.costs[0] = 0
  if (first && s.charm === 'bell') s.openRecast = true
  if (!first && s.arts?.includes('pivot')) s.openRecast = true
  if (s.charm === 'shell' && s.turn === 2 && s.hp * 2 < s.maxHp) {
    draw(s, 2)
    s.energy++
  }
}
export function saveHand(s: BattleState) {
  const keep = s.arts?.includes('carry') && s.hand.length ? 1 : 0
  s.discardPile.push(...s.hand.slice(keep))
  s.hand = s.hand.slice(0, keep)
  s.costs = s.costs.slice(0, keep).map((c) => Math.max(0, c - 1))
}
const evolved = (s: BattleState) =>
  s.reels.filter(
    (r) =>
      !r.brokenTurns &&
      !r.slots[r.currentIndex].tempDisabledTurns &&
      parts[r.slots[r.currentIndex].partId].tier === 'evolved',
  ).length
const empty = (s: BattleState) => !s.energy && !s.spinsLeft && !s.spell.freeSpin
const spirit = (f: Formation) => f.kind === 'spirit' || f.kind === 'custom'
export function rootFactor(s: BattleState, f: Formation, apply?: (label: string, factor: number) => void) {
  if (!s.campaign) return 1
  let x = 1
  const factor = (label: string, n: number) => {
    x *= n
    if (n !== 1) apply?.(label, n)
  }
  if (s.charm === 'jaw' && s.enemyShield) factor('饕餮牙', 1.3)
  if (s.charm === 'eye' && s.spell.respins && !s.reels.some((r) => r.locked)) factor('烛龙瞳', 1.45)
  if (s.arts?.includes('incise')) factor('刻骨', 1.25 ** Math.min(3, s.severed ?? 0))
  if (s.arts?.includes('inherit')) factor('遗骨', 1.15 ** evolved(s))
  if (s.arts?.includes('echo') && spirit(f) && !s.echoed) factor('万兽重鸣', 2)
  if (s.arts?.includes('abyss') && empty(s)) factor('背水绝命', 1.85)
  return x
}
export function rootHealing(s: BattleState) {
  return s.arts?.includes('pulse') && !s.pulsed && evolved(s) ? 2 : 0
}
export function reapStrike(s: BattleState, r: Preview) {
  if (!s.campaign) return
  if (rootHealing(s)) s.pulsed = true
  if (s.arts?.includes('echo') && spirit(r.formation)) s.echoed = true
  if (s.arts?.includes('debt') && !s.energy) s.next.energy++
  if (s.arts?.includes('abyss') && empty(s)) s.next.draws += 2
  if (s.arts?.includes('reserve') && !s.spell.respins) s.next.draws += 2
  if (s.arts?.includes('spring') && r.clash.interrupted) {
    s.next.spins++
    s.next.locks++
  }
  if (s.charm === 'scale' && ['cycle', 'mixed'].includes(r.formation.kind)) s.next.locks += 2
}
