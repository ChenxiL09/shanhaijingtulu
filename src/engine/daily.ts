import { circulatingRelics } from '../data/equipment'
import { cards, slotEnchants, enchants, relics, upgradeId } from '../data'
import type { BattleState } from './battleTypes'
import { pick, shuffle } from './rng'

export const conditions = {
  carve: ['四象精铸', '首、躯、尾各取四个不同部位，翼与象亦各四槽。'],
  hoard: ['山神遗赠', '青铜古轮开局自带一件法宝。'],
  cycle: ['生生不息', '五行相生的基础倍率由 ×2.5 提升至 ×5。'],
  ink: ['天工点墨', '首、躯、尾每个起始槽都带一道随机附魔。'],
  scroll: ['太乙金书', '每种起始手牌各有一张已淬炼，包含铜钟回响。'],
} as const
export type DailyRule = keyof typeof conditions
export type Daily = { day: number; rule: DailyRule }
export type DayResult = { best: number; turns?: number }
export type Almanac = Record<number, DayResult>
export const dayKey = (d = new Date()) => d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate()
// A separate stream keeps the day's rule independent of draws, shops and inspection.
export function dailyFor(day = dayKey()): Daily {
  return { day, rule: pick({ seed: day ^ 0x734521 }, Object.keys(conditions) as DailyRule[]) }
}
const legacyGift = (d: Daily) => pick({ seed: d.day ^ 0x8f3cd }, circulatingRelics)
export function ruleText(d: Daily) {
  const [title, text] = conditions[d.rule]
  return title + '　·　' + (d.rule === 'hoard' ? '开局携「' + relics[legacyGift(d)].name + '」入山。' : text)
}
export function dailyStatus(d: Daily, b: BattleState) {
  switch (d.rule) {
    case 'cycle':
      return '生效 ×' + (b.doubleCycle ? '5' : '2.5')
    case 'carve':
      return '各轴现有 ' + b.reels.map((r) => r.slots.length).join(' / ') + ' 槽'
    case 'ink':
      return '全盘现有 ' + b.reels.flatMap((r) => r.slots.flatMap(slotEnchants)).length + ' 道附魔'
    case 'scroll':
      return '牌库现有 ' + b.deck.filter((id) => cards[id].upgraded).length + ' 张淬炼牌'
    case 'hoard':
      return b.relics.includes(legacyGift(d)) ? '仍在身侧' : '已离身'
  }
}
export function grantDaily(b: BattleState, d: Daily) {
  const rng = { seed: d.day ^ 0xfcd51 }
  switch (d.rule) {
    case 'hoard':
      b.relics.push(legacyGift(d))
      break
    case 'cycle':
      b.doubleCycle = true
      break
    case 'carve':
      for (const r of b.reels) {
        const unique = Array.from(new Map(r.slots.map((s) => [s.partId, s])).values())
        r.slots = shuffle(rng, unique).slice(0, 4)
        r.currentIndex = 0
      }
      break
    case 'ink':
      for (const slot of b.reels.flatMap((r) => r.slots))
        slot.enchant = pick(rng, Object.keys(enchants) as (keyof typeof enchants)[])
      break
    case 'scroll': {
      // Replace the same multiset in the preview hand and the draw pile.
      const gild = () => {
        const seen = new Set<string>()
        return (id: string) => {
          if (seen.has(id)) return id
          seen.add(id)
          return upgradeId(id)
        }
      }
      b.deck = b.deck.map(gild())
      const face = gild()
      b.hand = b.hand.map(face)
      b.drawPile = b.drawPile.map(face)
    }
  }
}

export function recordDay(book: Almanac = {}, day: number, hit: number, winningTurns?: number): Almanac {
  const old = book[day]
  const best = Math.max(old?.best ?? 0, hit)
  const turns = winningTurns && winningTurns > 0 ? Math.min(old?.turns ?? Infinity, winningTurns) : old?.turns
  if (old && old.best === best && old.turns === turns) return book
  return { ...book, [day]: { best, ...(turns ? { turns } : {}) } }
}
export const resultLine = (result?: DayResult) =>
  result
    ? (result.turns ? '最速 ' + result.turns + ' 回合' : '尚未通卷') + '　·　最高一击 ' + result.best
    : '未留战绩'
