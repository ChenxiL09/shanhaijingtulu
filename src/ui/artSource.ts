// The ordinary web build streams the art. The portable HTML supplies the
// exact same paths from its embedded, self-contained WebP catalogue.
declare global {
  interface Window {
    shanhaiArt?: Record<string, string>
  }
}
import { treasureIcon } from './treasureIcon'
export function art(key: string) {
  if (key.startsWith('items/')) {
    const glyph = treasureIcon(key.slice(6))
    if (glyph) return glyph
    throw new Error('缺少法宝篆印 ' + key)
  }
  const ink = key === 'beast' || /^(parts|spirits|foes)\//.test(key)
  if (import.meta.env?.DEV && ink && new URLSearchParams(location.search).get('art') === 'raw')
    return '/art-backup/' + key + '.webp'
  return window.shanhaiArt?.[key] ?? './art/' + key + (ink ? '.webp?v=2' : '.webp')
}

export function wheelKey(machine: string) {
  return machine === 'bronze' ? 'wheel' : 'wheels/' + machine
}

import { parts } from '../data'
const fetched = new Set<string>()
export function preloadEdition(phase: 'title' | 'map' | 'none') {
  if (window.shanhaiArt || phase === 'none') return
  const early = ['tiger', 'deer', 'face', 'sheep', 'horse', 'fish', 'claw']
  const queue =
    phase === 'title'
      ? ['spirits/fuzhu', 'foes/xingxing', 'foes/fox', ...early.map((id) => 'parts/' + id)]
      : [
          ...Object.values(parts)
            .filter((p) => ['rare', 'evolved'].includes(p.tier))
            .map((p) => 'parts/' + p.assetKey),
        ]
  let idle = 0,
    timer = 0,
    cancel = false
  function next() {
    if (cancel) return
    const key = queue.shift()
    if (!key) return
    if (fetched.has(key)) return next()
    const img = new Image()
    img.fetchPriority = 'low'
    img.onload = () => {
      fetched.add(key)
      schedule()
    }
    img.onerror = schedule
    img.src = art(key)
  }
  function schedule() {
    if (cancel || !queue.length) return
    if (window.requestIdleCallback) idle = window.requestIdleCallback(next, { timeout: 1200 })
    else timer = window.setTimeout(next, 120)
  }
  schedule()
  return () => {
    cancel = true
    if (idle) window.cancelIdleCallback(idle)
    clearTimeout(timer)
  }
}
