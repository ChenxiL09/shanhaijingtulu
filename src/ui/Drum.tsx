import { sound } from './audio'
import { art, wheelKey } from './artSource'
import { canSpin, type BattleState } from '../engine/combatReducer'
import { memo, useLayoutEffect, useRef, type HTMLAttributes } from 'react'
import type { ReelState } from '../types/game'
import { parts, elementNames, genusNames } from '../data'
import { partArt } from './Art'
import { track, suspenseTrack, type DrumRun } from './motion'

// 12 engraved faces at 30 degrees, apothem = height / (2 tan(15°)).
// Data for a landing is sampled once by the engine. Animation is cosmetic.
export const Drum = memo(function Drum({
  reel,
  run,
  simple,
}: {
  reel: ReelState
  run: DrumRun
  simple: boolean
}) {
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const cylinder = ref.current
    if (!cylinder || simple || run.stop - run.start < 40) return
    const anim = cylinder.animate(
      (run.suspense ? suspenseTrack : track).map(([offset, distance]) => ({
        transform: 'translateZ(-186.6px) rotateX(' + -30 * run.steps * distance + 'deg)',
        offset,
      })),
      { duration: run.stop - run.start, fill: 'both' },
    )
    anim.currentTime = Math.max(0, performance.now() - run.start)
    return () => anim.cancel()
  }, [run, simple])
  const pool = reel.slots.filter((x) => !x.tempDisabledTurns)
  return (
    <div aria-hidden className="peep">
      <div ref={ref} className="cylinder">
        {Array.from({ length: 12 }, (_, k) => {
          const id =
            k === run.steps % 12
              ? run.to
              : k === 0
                ? reel.slots[reel.currentIndex].partId
                : pool[(reel.currentIndex + k) % pool.length].partId
          const p = parts[id]
          return (
            <div
              key={k}
              className={'face ' + p.element}
              style={{ transform: 'rotateX(' + 30 * k + 'deg) translateZ(186.6px)' }}
            >
              {reel.blinded ? (
                <span className="hidden-mark">？</span>
              ) : (
                <>
                  <img src={partArt(id)} alt="" />
                  <span className="part-label">
                    <b className={p.name.length >= 4 ? 'long' : ''}>{p.name}</b>
                    <small>
                      <i>{elementNames[p.element]}</i>
                      {genusNames[p.genus]}
                    </small>
                  </span>
                </>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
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
    <svg className="cast-bronze" aria-hidden viewBox="0 0 1050 174" fill="none">
      <defs>
        <linearGradient id="brass" x2="0%" y2="100%">
          {['#51311d', '#e4be78', '#805326', '#392410', '#b48039', '#f6cc7b', '#805828', '#1d130e'].map(
            (color, i) => (
              <stop key={i} offset={i / 7} stopColor={color} />
            ),
          )}
        </linearGradient>
        <linearGradient id="tempered">
          {[
            '#23180e',
            '#765230',
            '#b88b52',
            '#513118',
            '#111411',
            '#35504a',
            '#332916',
            '#c09d65',
            '#6e4524',
            '#151615',
          ].map((color, i) => (
            <stop key={i} offset={i / 9} stopColor={color} />
          ))}
        </linearGradient>
        <radialGradient id="rivet" cx=".34" cy=".27">
          <stop stopColor="#ffe7ad" />
          <stop offset=".46" stopColor="#b3874c" />
          <stop offset=".8" stopColor="#573720" />
          <stop offset="1" stopColor="#30210d" />
        </radialGradient>
        <pattern id="keyline" width="32" height="10" patternUnits="userSpaceOnUse">
          <path d="M0 8h11V2H4v3h3m25-3H20v6h7V5h-3M15 0v10" stroke="#c49c5c" strokeWidth="1.1" />
        </pattern>
      </defs>
      {[false, true].map((other, i) => (
        <g key={i} transform={other ? 'translate(0 174) scale(1 -1)' : ''}>
          <path d="M22 2H1028L1040 19H10Z" fill="url(#brass)" stroke="#241910" />
          <path d="M45 7H1005V15H45Z" fill="#201911" />
          <path d="M45 6H1005V15H45Z" fill="url(#keyline)" transform="translate(0 5)" />
          {Array.from({ length: 11 }, (_, i) => (
            <g key={i} transform={'translate(' + (55 + i * 94) + ' 10)'}>
              <path d="M-15 -7l6 -3h18l6 3v13l-7 4h-16l-7-4Z" fill="url(#tempered)" stroke="#1c140a" />
              <circle r="5.4" fill="url(#rivet)" stroke="#22170e" />
            </g>
          ))}
        </g>
      ))}
      {[false, true].map((other, i) => (
        <g key={i} transform={other ? 'translate(1050 0) scale(-1 1)' : ''}>
          <path
            fill="url(#tempered)"
            stroke="#d9a353"
            d="M40 2H18L3 33l8 14v23L1 87l10 17v23l-8 14 15 31h22l-9-19V21Z"
          />
          {[28, 146].map((y) => (
            <g key={y} transform={'translate(25 ' + y + ')'}>
              <circle r="16" fill="url(#brass)" stroke="#2b190c" />
              <circle r="11" stroke="#f1ce87" fill="#1b201e" />
              <path d="M0 -8L8 0 0 8 -8 0Z" fill="url(#rivet)" />
            </g>
          ))}
          <path stroke="#e9bd77" fill="#701d0d" d="M5 87L21 68 45 87 21 106Z" />
          <path stroke="url(#brass)" strokeWidth="3" d="M14 87l7-7 10 7 -10 7Z" />
        </g>
      ))}
    </svg>
  )
})

// A drag can end outside the button and touch browsers need not send click.
// Commit it on pointerup. Taps and keyboard activation still go through click.
export function usePull<T extends HTMLElement>(
  blocked: boolean,
  simple: boolean | undefined,
  spin: () => void,
): HTMLAttributes<T> {
  const grip = useRef<{ x: number; y: number; index: number; pointer: number }>()
  const dragged = useRef(false)
  function release(el: T) {
    grip.current = undefined
    el.classList.remove('dragging')
    for (const prop of ['--torque', '--pressure', '--draw']) el.style.removeProperty(prop)
  }
  return {
    onPointerDown(e) {
      if (!e.isPrimary || e.button !== 0 || blocked) return
      dragged.current = false
      const el = e.currentTarget
      el.setPointerCapture(e.pointerId)
      grip.current = { x: e.clientX, y: e.clientY, index: 0, pointer: e.pointerId }
      if (el.tagName === 'BUTTON') sound('wind')
    },
    onPointerMove(e) {
      const origin = grip.current
      if (!origin || e.pointerId !== origin.pointer || blocked || document.querySelector('.inspection'))
        return
      const el = e.currentTarget,
        r = el.getBoundingClientRect()
      const rotated = matchMedia('(orientation:portrait) and (pointer:coarse)').matches
      const delta = rotated ? origin.x - e.clientX : e.clientY - origin.y
      const pull = Math.min(1, Math.max(0, delta / Math.max((rotated ? r.width : r.height) * 0.56, 1)))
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
      el.style.setProperty('--draw', String(370 * (1 - weight)))
    },
    onPointerUp(e) {
      if (grip.current?.pointer !== e.pointerId) return
      release(e.currentTarget)
      if (!blocked && dragged.current && !document.querySelector('.inspection')) {
        if (
          document.activeElement instanceof HTMLButtonElement &&
          e.currentTarget.contains(document.activeElement)
        )
          document.activeElement.blur()
        spin()
      }
    },
    onLostPointerCapture(e) {
      if (e.currentTarget === e.target) release(e.currentTarget)
    },
    onPointerCancel(e) {
      release(e.currentTarget)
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
      className={'spin-btn ' + (initial ? 'pulse' : '')}
      aria-label="转动造化轮"
      disabled={blocked || busy}
      title={blocked ? (empty ? '本回合转动次数已尽' : '解除一个锁定再转动') : '点击或向下拖动蓄势，松开转轮'}
      {...pull}
    >
      <img className={motion.rolling.length ? 'whirl' : ''} src={art(wheelKey(s.machineId))} alt="" />
      <svg className="bronze-hub" viewBox="0 0 200 200" aria-hidden>
        <circle cx="100" cy="100" r="57" fill="#252a22" stroke="#C99E52" strokeWidth="3" />
        <circle cx="100" cy="100" r="50" fill="#161412" stroke="#806540" strokeWidth="2" />
        {Array.from({ length: 24 }, (_, i) => (
          <path
            key={i}
            transform={'rotate(' + i * 15 + ' 100 100)'}
            d="M94 49v-5h10v3h-6"
            fill="none"
            stroke="#C99E52"
            strokeWidth="1.4"
          />
        ))}
        <circle cx="100" cy="100" r="84" stroke="#53432c" strokeWidth="9" fill="none" />
        {Array.from({ length: 36 }, (_, i) => (
          <path
            key={i}
            transform={'rotate(' + i * 10 + ' 100 100)'}
            d="M93 20v-8h10v5h-6v-2h3M105 12v8"
            fill="none"
            stroke="#C99E52"
            strokeWidth="1.7"
          />
        ))}
      </svg>
      <svg className="ratchet-meter" viewBox="0 0 160 160" aria-hidden>
        <circle
          cx="80"
          cy="80"
          r="74"
          stroke="#e08c39"
          fill="none"
          strokeDasharray="1 6.26"
          strokeWidth="6"
        />
        <circle
          cx="80"
          cy="80"
          r="74"
          stroke="white"
          fill="none"
          strokeLinecap="round"
          strokeWidth="2"
          strokeDasharray="370 466"
          strokeDashoffset="var(--draw,370)"
        />
        {Array.from({ length: 8 }, (_, i) => (
          <path key={i} fill="#fff3cc" d="M80 0l2 6-2 8-2-8z" transform={'rotate(' + i * 45 + ' 80 80)'} />
        ))}
      </svg>
      {initial && <i className="pull-arrow">↓　空格</i>}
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
