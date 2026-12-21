import { enchants, machines, parts } from '../data'
import { talents } from '../data/naming'
import type { SlotEnchantType } from '../types/game'
import type { JourneyState } from './journey'
import type { SpeciesRecord } from './battleTypes'
import { reportModel } from './report'

export type Trio<T> = [T, T, T]
export type Gene = {
  v: 1
  seed: number
  casingId: string
  beastName: string
  partIds: Trio<string>
  enchants: Trio<SlotEnchantType>
  talentId: string
  maxHit: number
}
const words = Array.from('天地玄黄宇宙洪荒日月盈昃辰宿列张寒来暑往秋收冬藏闰余成岁律吕调阳')
const axes = ['head', 'body', 'tail'] as const
export function validTrio(ids: unknown): ids is Trio<string> {
  return (
    Array.isArray(ids) &&
    ids.length === 3 &&
    ids.every(
      (id, i) =>
        typeof id === 'string' &&
        Object.hasOwn(parts, id) &&
        (parts[id].axis === axes[i] || parts[id].tier === 'junk'),
    )
  )
}
export const validMarks = (a: unknown): a is Trio<SlotEnchantType> =>
  Array.isArray(a) &&
  a.length === 3 &&
  a.every((id) => typeof id === 'string' && (id === 'none' || Object.hasOwn(enchants, id)))
function valid(g: Gene) {
  return (
    g.v === 1 &&
    Number.isSafeInteger(g.seed) &&
    g.seed >= 0 &&
    g.seed <= Number.MAX_SAFE_INTEGER &&
    typeof g.casingId === 'string' &&
    Object.hasOwn(machines, g.casingId) &&
    typeof g.beastName === 'string' &&
    g.beastName.trim().length > 0 &&
    Array.from(g.beastName).length <= 18 &&
    !/[\p{Cc}\p{Cf}]/u.test(g.beastName) &&
    validTrio(g.partIds) &&
    validMarks(g.enchants) &&
    typeof g.talentId === 'string' &&
    (!g.talentId || Object.hasOwn(talents, g.talentId)) &&
    Number.isSafeInteger(g.maxHit) &&
    g.maxHit >= 0
  )
}
// CRC-16/CCITT detects copy errors. It does not authenticate the author.
function checksum(bytes: Uint8Array) {
  let n = 65535
  for (const b of bytes) {
    n ^= b << 8
    for (let j = 0; j < 8; j++) n = ((n << 1) ^ (n & 32768 ? 0x1021 : 0)) & 65535
  }
  return n.toString(16).padStart(4, '0').toUpperCase()
}
export function encodeGene(g: Gene) {
  if (!valid(g)) throw new Error('山海基因签无效')
  const bytes = new TextEncoder().encode(
    JSON.stringify([g.v, g.seed, g.casingId, g.beastName, g.partIds, g.enchants, g.talentId, g.maxHit]),
  )
  const crc = checksum(bytes)
  const data = btoa(String.fromCharCode(...bytes))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replace(/=+$/, '')
  let hash = (g.seed ^ parseInt(crc, 16)) >>> 0,
    seal = ''
  for (let i = 0; i < 8; i++) {
    hash = Math.imul(hash ^ bytes[(i * 7) % bytes.length], 16777619) >>> 0
    seal += words[(hash >>> 16) % words.length]
  }
  return 'SHJ1-' + seal + '-' + data + crc
}
export function decodeGene(raw: string): Gene | null {
  if (typeof raw !== 'string' || raw.length > 1024) return null
  const text = raw.replace(/\s/g, '')
  const match = /^SHJ1-[\u3400-\u9fff]{8}-([\w-]+)([0-9A-F]{4})$/.exec(text)
  if (!match) return null
  try {
    const bytes = Uint8Array.from(atob(match[1].replaceAll('-', '+').replaceAll('_', '/')), (c) =>
      c.charCodeAt(0),
    )
    if (checksum(bytes) !== match[2]) return null
    const [v, seed, casingId, beastName, partIds, enchants, talentId, maxHit] = JSON.parse(
      new TextDecoder('utf-8', { fatal: true }).decode(bytes),
    )
    const g = { v, seed, casingId, beastName, partIds, enchants, talentId, maxHit }
    return valid(g) && encodeGene(g) === text ? g : null
  } catch {
    return null
  }
}
export function geneFor(j: JourneyState, record?: SpeciesRecord): Gene {
  const b = j.battle,
    m = reportModel(j)
  const partIds = (record?.partIds ?? m.ids.slice(0, 3)) as Trio<string>
  const beast = record ?? b.customSpecies[partIds.join('|')]
  const marks = record
    ? (record.marks ?? ['none', 'none', 'none'])
    : (j.scroll?.last?.marks ??
      partIds.map((id, i) => b.reels[i]?.slots.find((x) => x.partId === id)?.enchant ?? 'none'))
  return {
    v: 1,
    seed: record ? (record.originSeed ?? 0) : j.initialSeed,
    casingId: record ? (record.casingId ?? 'bronze') : b.machineId,
    beastName:
      Array.from((record?.name ?? m.name).replace(/[\p{Cc}\p{Cf}]/gu, '').trim())
        .slice(0, 18)
        .join('') || '本命兽',
    partIds,
    enchants: marks as Trio<SlotEnchantType>,
    talentId: beast?.bonusTalentId ?? '',
    maxHit: record?.maxDamageDealt ?? m.runBest,
  }
}
