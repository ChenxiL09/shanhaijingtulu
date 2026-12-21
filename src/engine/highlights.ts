import { elementNames } from '../data'
import type { BattleState, Preview } from './battleTypes'
import type { ElementType } from '../types/game'
import { currentPart, valid } from './evaluator'

type Element = Exclude<ElementType, 'wild'>
export type SpinHighlightEvent = {
  kind: 'counter' | 'break' | 'element' | 'genus' | 'cycle' | 'rare' | 'reveal'
  axes: number[]
  element: Element
  text?: string
}
export function resonances(s: BattleState) {
  const elements = new Map<Element, number[]>(),
    genera = new Map<string, number[]>()
  for (const [i, r] of s.reels.entries()) {
    if (!valid(r) || r.blinded) continue
    const p = currentPart(r)
    if (p.element !== 'wild') elements.set(p.element, [...(elements.get(p.element) ?? []), i])
    for (const g of [p.genus, p.extraGenus])
      if (g && g !== 'wild') genera.set(g, [...(genera.get(g) ?? []), i])
  }
  const matches: SpinHighlightEvent[] = []
  for (const [element, axes] of elements)
    if (axes.length > 1) matches.push({ kind: 'element', axes, element })
  for (const axes of genera.values())
    if (axes.length > 1 && !matches.some((m) => axes.every((a) => m.axes.includes(a))))
      matches.push({ kind: 'genus', axes, element: 'metal' })
  return matches.sort((a, b) => b.axes.length - a.axes.length)
}
export function spinHighlights(s: BattleState, p: Preview, landed: number[]) {
  const list: SpinHighlightEvent[] = []
  if (s.reels.some((r) => r.blinded)) return list
  const { formation: f, clash: c } = p
  const shared = resonances(s)
  list.push(...shared)
  const pure = shared.find((m) => m.kind === 'element' && m.axes.length >= 3)
  if (c.advantage.length)
    list.push({ kind: c.interrupted ? 'break' : 'counter', axes: c.advantage, element: c.weakTo })
  if (f.kind === 'cycle') list.push({ kind: 'cycle', axes: f.matched, element: 'wood' })
  for (const i of new Set(landed))
    if (valid(s.reels[i]) && ['rare', 'evolved'].includes(currentPart(s.reels[i]).tier))
      list.push({ kind: 'rare', axes: [i], element: 'metal' })
  const text =
    f.kind === 'spirit'
      ? '真灵降世·' + f.name
      : f.kind === 'custom'
        ? '造化新种·' + f.name
        : c.interrupted
          ? '双克破招'
          : pure
            ? '纯血·' + elementNames[pure.element]
            : f.kind === 'pure' || f.kind === 'cycle'
              ? f.name
              : ''
  if (text)
    list.push({
      kind: 'reveal',
      text,
      axes: f.matched,
      element: pure?.element ?? shared[0]?.element ?? c.weakTo,
    })
  return list
}
export function grade(s: BattleState, p?: Preview) {
  if (!p) return 1
  const k = p.formation.kind
  if (k === 'spirit' || k === 'custom') return 4
  if (k === 'pure' || k === 'cycle' || resonances(s).some((m) => m.kind === 'element' && m.axes.length >= 3))
    return 3
  return k === 'pair' || p.clash.advantage.length || resonances(s).some((m) => m.kind === 'element') ? 2 : 1
}
