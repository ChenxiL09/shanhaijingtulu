import { useLayoutEffect, useRef } from 'react'

// Only the visible top layer consumes Escape. Holding the key cannot dismiss the layer below.
type Layer = { priority: number; dismiss: () => void }
const stack: Layer[] = []
function escape(e: KeyboardEvent) {
  if (e.key !== 'Escape' || e.isComposing || e.defaultPrevented || !stack.length) return
  e.preventDefault()
  e.stopImmediatePropagation()
  if (!e.repeat) stack.reduce((a, b) => (a.priority > b.priority ? a : b)).dismiss()
}
export function useEscape(priority: number, enabled: boolean, close: () => void) {
  const latest = useRef(close)
  useLayoutEffect(() => {
    latest.current = close
  })
  useLayoutEffect(() => {
    if (!enabled) return
    const layer = { priority, dismiss: () => latest.current() }
    if (!stack.length) window.addEventListener('keydown', escape, true)
    stack.push(layer)
    return () => {
      stack.splice(stack.indexOf(layer), 1)
      if (!stack.length) window.removeEventListener('keydown', escape, true)
    }
  }, [priority, enabled])
}
