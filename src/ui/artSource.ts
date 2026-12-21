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
  }
  return window.shanhaiArt?.[key] ?? './art/' + key + '.webp'
}

export function wheelKey(machine: string) {
  return machine === 'bronze' ? 'wheel' : 'wheels/' + machine
}
