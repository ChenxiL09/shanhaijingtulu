export function fxRandom(seed: number) {
  let n = seed | 0 || 0x4b1e
  return () => {
    n ^= n << 13
    n ^= n >>> 17
    n ^= n << 5
    return (n >>> 0) / 4294967296
  }
}
export const outBack = (t: number) => 1 + 2.70158 * (t - 1) ** 3 + 1.70158 * (t - 1) ** 2
export const spring = (t: number, k = 7) => 1 - Math.exp(-k * t) * Math.cos(13 * t)
export const outElastic = (t: number) => (t >= 1 ? 1 : spring(t, 5))
export const inExpo = (t: number) => (t <= 0 ? 0 : 2 ** (10 * t - 10))
