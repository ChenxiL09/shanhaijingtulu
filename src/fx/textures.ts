import { inkDraw, paths, pigments, type Mark, type Hue } from './inkDraw'
export const atlas = new Map<string, HTMLCanvasElement>()
export function tile(w = 128, h = w) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return c
}
export function stamp(key: Mark, hue: Hue) {
  const name = key + hue
  let c = atlas.get(name)
  if (!c) {
    c = tile()
    inkDraw(c.getContext('2d')!, key, hue)
    atlas.set(name, c)
  }
  return c
}
export function bake() {
  for (const hue of Object.keys(pigments) as Hue[])
    for (const key of [...Object.keys(paths), 'ring', 'glow'] as Mark[]) stamp(key, hue)
  stamp('impact', 'ink')
}
export function portrait(url: string) {
  if (atlas.has(url)) return
  const img = new Image()
  img.src = url
  void img
    .decode()
    .then(() => {
      const k = Math.min(1, 420 / Math.max(img.naturalWidth, img.naturalHeight))
      for (const color of ['', 'white', 'black']) {
        const c = tile(Math.ceil(img.naturalWidth * k), Math.ceil(img.naturalHeight * k))
        const g = c.getContext('2d')!
        g.drawImage(img, 0, 0, c.width, c.height)
        if (color) {
          g.globalCompositeOperation = 'source-in'
          g.fillStyle = color
          g.fillRect(0, 0, c.width, c.height)
        }
        atlas.set(color + url, c)
      }
    })
    .catch(() => {})
}
