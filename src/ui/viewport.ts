export function rotatedScreen() {
  return matchMedia('(orientation: portrait) and (max-width: 600px) and (pointer: coarse)').matches
}

// Insets are CSS pixels before the logical table is rotated and scaled.
// Read the four edges together, only at startup or when the viewport changes.
export function fitViewport() {
  const root = document.documentElement
  const css = getComputedStyle(root)
  const inset = (edge: string) => parseFloat(css.getPropertyValue('--safe-' + edge)) || 0
  const sideways = rotatedScreen()
  const w = Math.max(1, window.innerWidth - inset('left') - inset('right'))
  const h = Math.max(1, window.innerHeight - inset('top') - inset('bottom'))
  const width = sideways ? h : w,
    height = sideways ? w : h
  const scale = Math.min(width / 1600, height / 900)
  root.style.setProperty('--table-width', Math.min(2010, width / scale) + 'px')
  root.style.setProperty('--scale', String(scale))
  root.classList.toggle('short-screen', height <= 550 || width <= 970)
  root.classList.toggle('sideways', sideways)
}
