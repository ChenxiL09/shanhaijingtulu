// The ordinary web build streams the art. The portable HTML supplies the
// exact same paths from its embedded, self-contained WebP catalogue.
declare global {
  interface Window {
    shanhaiArt?: Record<string, string>
  }
}
export function art(key: string) {
  return window.shanhaiArt?.[key] ?? './art/' + key + '.webp'
}

export function wheelKey(machine: string) {
  return machine === 'bronze' ? 'wheel' : 'wheels/' + machine
}
