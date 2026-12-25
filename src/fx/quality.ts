export const levels = [
  { name: '低', limit: 120, dpr: 1, shake: 3 },
  { name: '中', limit: 550, dpr: 1.5, shake: 10 },
  { name: '高', limit: 1200, dpr: 2, shake: 14 },
]
export interface FxPreferences {
  quality?: 'auto' | 'high' | 'medium' | 'low'
  shake?: number
  fullFx?: boolean
}
export function quality(p: FxPreferences, simple: boolean) {
  if (simple || p.quality === 'low') return 0
  if (p.quality === 'high') return 2
  if (p.quality === 'medium') return 1
  return matchMedia('(pointer:coarse)').matches ? 1 : 2
}
export class FrameBudget {
  private samples = new Float64Array(256)
  private count = 0
  private start = 0
  reset() {
    this.count = this.start = 0
  }
  sample(now: number) {
    const a = this.samples
    a[this.count++ % 256] = now
    this.start = Math.max(this.start, this.count - 256)
    while (this.count - this.start > 2 && now - a[(this.start + 1) % 256] >= 1000) this.start++
    const elapsed = now - a[this.start % 256]
    if (elapsed >= 1000 && elapsed / (this.count - this.start - 1) > 22) {
      this.reset()
      return true
    }
    return false
  }
}
