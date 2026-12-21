import { parts } from '../data'
export const voicePrints = {
  jade: '玉磬清鸣',
  drum: '战鼓雷音',
  flute: '幽埙低吟',
  crane: '鸾鹤清唳',
  water: '水钟沉响',
  bolt: '紫电撕裂',
  string: '古琴滑弦',
  bells: '金石编钟',
} as const
export type VoicePrint = keyof typeof voicePrints
const signatures: Record<string, VoicePrint> = {
  baize: 'jade',
  fuzhu: 'jade',
  xingtian: 'drum',
  taotie: 'drum',
  xiangliu: 'flute',
  qiongqi: 'flute',
  fenghuang: 'crane',
  bifang: 'crane',
  xuanwu: 'water',
  yinglong: 'bolt',
  fox: 'string',
  qilin: 'bells',
  thunder: 'bolt',
  phoenix: 'crane',
  brush: 'string',
  dragon: 'bolt',
  dragonHead: 'bolt',
  axe: 'drum',
}
export function soundOf(id: string): VoicePrint {
  const p = parts[id]
  if (signatures[id]) return signatures[id]
  if (p?.parentId && signatures[p.parentId]) return signatures[p.parentId]
  if (p?.genus === 'bird') return 'crane'
  if (p?.genus === 'eldritch') return 'flute'
  if (p?.element === 'water' || p?.genus === 'scale') return 'water'
  return p?.genus === 'beast' ? 'drum' : 'jade'
}
export const stopScale = [523.251, 587.33, 659.255, 783.991, 880]
export function stopNote(ids: string[], index: number) {
  let degree = 0
  for (let i = index; i > 0 && degree < 4; i--) {
    const a = parts[ids[i - 1]],
      b = parts[ids[i]]
    if (
      !a ||
      !b ||
      a.tier === 'junk' ||
      b.tier === 'junk' ||
      (a.element !== b.element && a.genus !== b.genus && a.extraGenus !== b.genus && a.genus !== b.extraGenus)
    )
      break
    degree++
  }
  return stopScale[degree]
}
