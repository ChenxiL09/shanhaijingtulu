// Mulberry32. The only mutable input is the seed on the reducer's private copy.
export type RandomSource = { seed: number }

export function random(source: RandomSource): number {
  let t = (source.seed = (source.seed + 0x6d2b79f5) >>> 0)
  t = Math.imul(t ^ (t >>> 15), t | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

export function randInt(source: RandomSource, maxExclusive: number): number {
  if (!Number.isSafeInteger(maxExclusive) || maxExclusive < 1) throw new RangeError('随机范围必须是正整数')
  return Math.floor(random(source) * maxExclusive)
}

export function pick<T>(source: RandomSource, values: readonly T[]): T {
  return values[randInt(source, values.length)]
}

export function shuffle<T>(source: RandomSource, values: readonly T[]): T[] {
  const result = values.slice()
  for (let i = result.length - 1; i >= 1; i--) {
    const j = randInt(source, i + 1)
    ;[result[i], result[j]] = [result[j], result[i]]
  }
  return result
}
