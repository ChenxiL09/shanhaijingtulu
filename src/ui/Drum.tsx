import { director } from '../fx/director'
import { rotatedScreen } from './viewport'
import { sound } from './audio'
import { Dial } from './Mechanism'
import { canSpin, type BattleState } from '../engine/combatReducer'
import { memo, useEffect, useLayoutEffect, useRef, type HTMLAttributes } from 'react'
import type { ReelState } from '../types/game'
import { parts, elementNames, genusNames } from '../data'
import { partArt } from './Art'
import { jewel } from './beastRegalia'
import { track, suspenseTrack, type DrumRun } from './motion'

// Positions are measured in notches. The engine has already chosen the stop.
// Keep the original easing (including the catch before a suspense landing).
function position(run: DrumRun, now: number) {
  const t = Math.min(1, Math.max(0, (now - run.start) / (run.stop - run.start)))
  const keys = run.suspense ? suspenseTrack : track
  for (let i = 1; i < keys.length; i++) {
    const [end, b] = keys[i]
    if (t > end) continue
    const [start, a] = keys[i - 1]
    return run.steps * (a + ((b - a) * (t - start)) / (end - start))
  }
  return run.steps
}

// Project only the visible faces of a 12-sided drum. Adjacent faces share the
// same projected edge, including during the small rebound behind the start.
const turn = Math.PI / 6
const radius = 50 / Math.sin(turn / 2)
const edge = (i: number) => 75 + radius * Math.sin(turn * i)
function drawFace(ctx: CanvasRenderingContext2D, width: number, id: string, image?: HTMLImageElement) {
  if (!id) {
    ctx.fillStyle = '#513c23'
    ctx.font = 'bold 50px serif'
    ctx.textAlign = 'center'
    ctx.fillText('？', width / 2, 66)
    return
  }
  const part = parts[id]
  const compact = width < 260
  const nameSize = compact ? 24 : width < 330 ? 28 : 32
  const labelWidth = Math.min(width * 0.51, Math.max(74, part.name.length * nameSize))
  const picWidth = width * (compact ? 0.39 : 0.44)
  const x = (width - labelWidth + picWidth + 8) / 2
  if (image?.naturalWidth) {
    const ratio = Math.min(picWidth / image.naturalWidth, 94 / image.naturalHeight)
    const w = ratio * image.naturalWidth,
      h = ratio * image.naturalHeight
    ctx.drawImage(image, x - 8 - (picWidth + w) / 2, 50 - h / 2, w, h)
  }
  ctx.textAlign = 'left'
  ctx.fillStyle = '#1a1714'
  ctx.font = 'bold ' + nameSize + 'px "Noto Sans SC",serif'
  ctx.fillText(part.name, x, 46, labelWidth)
  ctx.fillStyle = jewel[part.element]
  ctx.beginPath()
  ctx.arc(x + 12, 70, 12, 0, Math.PI * 2)
  ctx.fill()
  ctx.font = '18px "Noto Sans SC",serif'
  ctx.fillStyle = '#fff9e9'
  ctx.fillText(elementNames[part.element], x + 3, 76)
  ctx.fillStyle = '#493e2d'
  ctx.fillText(genusNames[part.genus], x + 32, 76)
}
// Keep font shaping, image decode and canvas initialisation off the first
// pull. Each reel retains only its own engraved faces, never the whole deck.
function preparePlates(node: HTMLCanvasElement, pool: string, plates: Map<string, HTMLCanvasElement>) {
  const names = new Set(pool.split('|'))
  for (const key of plates.keys()) if (!names.has(key)) plates.delete(key)
  let alive = true
  const queue = Array.from(names).filter((id) => !plates.has(id))
  let task = 0
  const next = () => {
    if (!alive || !queue.length) return
    const id = queue.shift()!
    const picture = new Image()
    picture.decoding = 'async'
    if (id) picture.src = partArt(id)
    void Promise.all([id ? picture.decode().catch(() => undefined) : undefined, document.fonts.ready]).then(
      () => {
        if (!alive) return
        task = requestAnimationFrame(() => {
          const plate = document.createElement('canvas')
          plate.width = node.width
          plate.height = 100
          const ctx = plate.getContext('2d', { alpha: false })
          if (!ctx) return
          ctx.fillStyle = '#ece0c8'
          ctx.fillRect(0, 0, plate.width, 100)
          ctx.fillStyle = '#bdab8b'
          ctx.fillRect(0, 0, plate.width, 1)
          drawFace(ctx, plate.width, id, picture)
          plates.set(id, plate)
          if (!node.classList.contains('turning'))
            node.getContext('2d', { alpha: false })?.drawImage(plate, 0, 25)
          next()
        })
      },
    )
  }
  next()
  return () => {
    alive = false
    cancelAnimationFrame(task)
  }
}
export const Drum = memo(function Drum({
  reel,
  run,
  simple,
}: {
  reel: ReelState
  run?: DrumRun
  simple: boolean
}) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const plates = useRef(new Map<string, HTMLCanvasElement>())
  const pool = reel.blinded
    ? ''
    : reel.slots
        .filter((s) => !s.tempDisabledTurns)
        .map((s) => s.partId)
        .join('|')
  const current = reel.blinded ? '' : reel.slots[reel.currentIndex].partId
  useEffect(() => {
    const node = canvas.current!
    const cache = plates.current
    if (simple || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let stop: (() => void) | undefined
    const resize = new ResizeObserver(([entry]) => {
      const w = Math.round(entry.contentRect.width)
      if (!w) return
      if (node.width !== w) {
        node.width = w
        cache.clear()
      }
      stop?.()
      stop = preparePlates(node, pool, cache)
    })
    resize.observe(node)
    return () => {
      resize.disconnect()
      stop?.()
    }
  }, [pool, simple])
  useLayoutEffect(() => {
    if (!run || simple || run.stop - run.start < 40 || matchMedia('(prefers-reduced-motion: reduce)').matches)
      return
    const node = canvas.current!
    const ctx = node.getContext('2d', { alpha: false })
    if (!ctx) return
    const ids = pool.split('|')
    const first = Math.max(ids.indexOf(current), 0)
    let frame = 0
    const paint = (now: number) => {
      now = run.clock?.now(now) ?? now
      const n = position(run, now)
      const w = node.width
      ctx.fillStyle = '#ece0c8'
      ctx.fillRect(0, 0, w, 150)
      const center = Math.round(n)
      const v = Math.min(1, Math.abs(n - position(run, now - 16)) / 0.32)
      for (let k = center - 1; k <= center + 1; k++) {
        const top = edge(n - k - 0.5),
          bottom = edge(n - k + 0.5)
        if (top >= 150 || bottom <= 0) continue
        const id = !pool
          ? ''
          : k === run.steps
            ? run.to
            : k === 0
              ? current
              : ids[(first + k + ids.length * 12) % ids.length]
        const plate = plates.current.get(id)
        if (plate)
          ctx.drawImage(plate, 0, top - (bottom - top) * v * 0.11, w, (bottom - top) * (1 + 0.22 * v))
        else {
          // Immediate spin on a cold connection. Still show the name.
          ctx.save()
          ctx.translate(0, top)
          ctx.scale(1, (bottom - top) / 100)
          drawFace(ctx, w, id)
          ctx.restore()
        }
      }
      if (v > 0.15) {
        ctx.fillStyle = '#ffffffad'
        for (let i = 0; i < 4; i++) {
          const x = i < 2 ? 12 + i * 16 : w - 16 - (i - 2) * 19
          const y = (n * 63 + i * 31) % 148
          ctx.fillRect(x, y, 2 + v, 55 * v)
          ctx.fillRect(x + 6, y - 12, 1, 40 * v)
        }
      }
      if (!node.classList.contains('turning')) node.classList.add('turning')
      if (now < run.stop) frame = requestAnimationFrame(paint)
    }
    frame = requestAnimationFrame(paint)
    return () => {
      cancelAnimationFrame(frame)
      node.classList.remove('turning')
    }
  }, [pool, current, run, simple])
  return <canvas aria-hidden className="peep" width={360} height={150} ref={canvas} />
})

export function FoxOmen({ id, direction }: { id: string; direction: number }) {
  return (
    <span className="fox-omen">
      <img alt="" src={partArt(id)} />
      将偏 <b>{direction === 1 ? '→' : '←'}</b> {parts[id].name}
    </span>
  )
}

export const Rail = memo(function Rail() {
  return (
    <div className="rail" aria-hidden>
      <i />
      <i />
    </div>
  )
})

function Lever() {
  return (
    <svg className="lever" viewBox="0 0 200 212" fill="none" aria-hidden>
      <defs>
        <linearGradient id="lathe">
          <stop stopColor="#21180f" />
          <stop offset=".16" stopColor="#aa7e49" />
          <stop offset=".32" stopColor="#f6d394" />
          <stop offset=".52" stopColor="#a47a48" />
          <stop offset=".82" stopColor="#392a1b" />
          <stop offset="1" stopColor="#bd9a62" />
        </linearGradient>
      </defs>
      <path d="M166 59Q214 111 169 174" stroke="#af9766" strokeWidth="3" strokeDasharray="2 6" />
      <path d="M186 89Q197 116 185 145M176 132l8 17 15-10" stroke="#bea674" strokeWidth="2" />
      <g className="arm">
        <g transform="translate(86 118) rotate(40)">
          <path d="M-11 19L-7-93H7L11 19Z" fill="url(#lathe)" stroke="#17120b" strokeWidth="2" />
          <path
            d="M-12-85H12L10-77H-10ZM-13-59H13L11-54H-11Z"
            fill="url(#lathe)"
            stroke="#2b2516"
            strokeWidth="1.3"
          />
          <g stroke="#141418" strokeWidth="4" strokeLinejoin="round">
            <path d="M-12 -118L0 -128 12 -118 10 -69 0 -62 -10 -69Z" fill="#db4931" />
            <path d="M-14 -116H14V-106H-14ZM-12 -89H12V-82H-12ZM-12 -68H12V-60H-12Z" fill="#86ac88" />
            <path d="M-5 -102V-92M-5 -80V-71" stroke="#ffad66" strokeWidth="3" />
          </g>
        </g>
      </g>
    </svg>
  )
}
// A drag can end outside the button and touch browsers need not send click.
// Commit it on pointerup. Taps and keyboard activation still go through click.
export function usePull<T extends HTMLElement>(
  blocked: boolean,
  simple: boolean | undefined,
  spin: () => void,
): HTMLAttributes<T> {
  const grip = useRef<{
    x: number
    y: number
    index: number
    pointer: number
    sideways: boolean
    length: number
  }>()
  const dragged = useRef(false)
  function release(el: T) {
    grip.current = undefined
    el.classList.remove('dragging')
    for (const prop of ['--torque', '--pressure']) el.style.removeProperty(prop)
  }
  return {
    onPointerDown(e) {
      if (!e.isPrimary || e.button !== 0 || blocked || grip.current) return
      dragged.current = false
      const el = e.currentTarget
      el.setPointerCapture(e.pointerId)
      const bounds = director.stage?.anchors.get('wheel')
      const sideways = rotatedScreen()
      grip.current = {
        x: e.clientX,
        y: e.clientY,
        index: 0,
        pointer: e.pointerId,
        sideways,
        length: Math.max(1, (bounds?.h ?? 200) * (director.stage?.anchors.scale ?? 1) * 0.56),
      }
      if (el.tagName === 'BUTTON') sound('wind')
    },
    onPointerMove(e) {
      const origin = grip.current
      if (!origin || e.pointerId !== origin.pointer || blocked || document.querySelector('.inspection'))
        return
      const el = e.currentTarget
      const delta = origin.sideways ? origin.x - e.clientX : e.clientY - origin.y
      const pull = Math.min(1, Math.max(0, delta / origin.length))
      const notch = Math.floor(pull * 8)
      if (delta > 12) dragged.current = true
      if (notch !== origin.index) {
        sound('tooth', undefined, notch)
        origin.index = notch
      }
      if (simple) return
      el.classList.add('dragging')
      const weight = 1 - (1 - pull) ** 2
      el.style.setProperty('--torque', -14 - 67 * weight + 1.85 * Math.sin(16 * Math.PI * pull) + 'deg')
      el.style.setProperty('--pressure', String(pull))
    },
    onPointerUp(e) {
      if (grip.current?.pointer !== e.pointerId) return
      const { x, y, sideways } = grip.current
      const accepted = (sideways ? x - e.clientX : e.clientY - y) > 12 && sideways === rotatedScreen()
      release(e.currentTarget)
      if (!blocked && accepted && dragged.current && !document.querySelector('.inspection')) {
        if (
          document.activeElement instanceof HTMLButtonElement &&
          e.currentTarget.contains(document.activeElement)
        )
          document.activeElement.blur()
        spin()
      }
    },
    onLostPointerCapture(e) {
      if (grip.current?.pointer === e.pointerId) release(e.currentTarget)
    },
    onPointerCancel(e) {
      if (grip.current?.pointer === e.pointerId) release(e.currentTarget)
    },
    onClick(e) {
      if (!blocked && (!e.detail || !dragged.current)) spin()
    },
  }
}

export function Crank({
  state: s,
  busy,
  motion,
  simple,
  spin,
}: {
  state: BattleState
  busy: boolean
  motion: { rolling: number[] }
  simple?: boolean
  spin: () => void
}) {
  const initial = s.phase === 'initial'
  const blocked = !canSpin(s)
  const empty = !s.spinsLeft && !s.spell.freeSpin
  const pull = usePull<HTMLButtonElement>(blocked || busy, simple, spin)
  return (
    <button
      className={'spin-btn' + (motion.rolling.length ? ' winding' : '')}
      aria-label="转动造化轮"
      disabled={blocked || busy}
      title={blocked ? (empty ? '本回合转动次数已尽' : '解除一个锁定再转动') : '点击或向下拖动蓄势，松开转轮'}
      {...pull}
    >
      <Lever />
      <div className="wheel-hub">
        <Dial />
        <span>{initial ? '转动' : '重转'}</span>
        <small>
          {blocked && !busy
            ? empty
              ? '次数已尽'
              : '请先解锁'
            : s.spell.freeSpin
              ? s.spell.crownSpin
                ? '免费两次'
                : '本次免费'
              : '剩 ' + s.spinsLeft + ' 次'}
        </small>
      </div>
      <div className="abacus" aria-hidden>
        {Array.from({ length: Math.max(3, Math.min(s.spinsLeft, 6)) }, (_, i) => (
          <i key={i} className={i < s.spinsLeft ? 'lit' : ''} />
        ))}
      </div>
    </button>
  )
}

export function SoulPin() {
  return (
    <svg className="soul-pin" viewBox="0 0 48 64" aria-hidden>
      <path d="M17 20h14l-3 34-4 8-5-8Z" fill="#776345" stroke="#1a1714" strokeWidth="2" />
      <path d="M21 31l3 27 2-27" fill="#C99E52" />
      <path d="M4 13L14 3h20l10 10v21L34 44H14L4 34Z" stroke="#1a1714" strokeWidth="3" fill="#9E6338" />
      <path d="M6 12L15 3h18l9 9v17l-9 9H15l-9-9Z" stroke="#C99E52" strokeWidth="2.5" fill="#B83423" />
      <path
        d="M12 16l7-5 6 5M14 21h9M13 26h11m-6-9v14l5-2M28 11v5m6-4-2 4m-5 13V19h8v10m-4-7v6l-5 5m6-5 4 4"
        stroke="#E8DEC6"
        strokeWidth="2.35"
        fill="none"
      />
    </svg>
  )
}
