import { useLayoutEffect, useRef } from 'react'
import type { BattleState } from '../engine/battleTypes'
import { currentPart, valid } from '../engine/evaluator'
import type { Motion } from './motion'
import { attackKind, impactTiming, type AttackKind } from './impactTiming'
import { Ink, clamp, pigment } from './impactInk'
import { burst, gather, guard, channelParts } from './impactContact'
import { grade } from '../engine/highlights'
import { signatureMove, invocation, apparition } from './impactMoves'
import { HeavenLight } from './HeavenLight'
import './impact.css'

const themes: Record<AttackKind, keyof typeof pigment> = {
  metal: 'metal',
  wood: 'wood',
  water: 'water',
  fire: 'fire',
  earth: 'earth',
  taotie: 'blood',
  fuzhu: 'jade',
  yinglong: 'thunder',
  fox: 'rose',
  claw: 'blood',
  axe: 'metal',
  void: 'void',
  storm: 'thunder',
  spike: 'earth',
  pulse: 'rose',
}

type Props = { motion: Motion; speed: number; state: BattleState; simple?: boolean; intensity?: number }

// The camera, bodies and socket joints share the contact and release poses.
function choreograph(
  arena: HTMLElement,
  ink: Ink,
  hit: number,
  total: number,
  speed: number,
  stop: number,
  level: number,
) {
  const source = arena.querySelector(ink.incoming ? '.foe' : '.animal')
  const target = arena.querySelector(ink.incoming ? '.animal' : '.foe')
  const d = ink.incoming ? -1 : 1
  const contact = hit / total,
    release = (hit + stop) / total
  const k = ink.power * ink.intensity
  const slam = ['earth', 'axe', 'spike'].includes(ink.style)
  const cast = ['fire', 'water', 'storm', 'fox', 'fuzhu', 'yinglong', 'void'].includes(ink.style)
  const block = ink.blocked && !ink.amount
  const force = (block ? 0.41 : 1) * k
  const frame = (offset: number, x = 0, y = 0, rotation = 0, scale = 1) => ({
    offset,
    transform:
      'translate3d(' + x * d + 'px,' + y + 'px,0) rotate(' + rotation * d + 'deg) scale(' + scale + ')',
  })
  const timing = { duration: total / speed, fill: 'both' as const }
  const freeze = frame(
    contact,
    (level === 1 ? 129 : level === 2 ? 84 : cast ? -7 : 27) * k,
    slam ? 6 : -6,
    (slam ? 5 : 1.3) * k,
    1 + 0.025 * k,
  )
  const hitPose = frame(contact + 0.012, 18 * force, -4 * force, 3 * force)
  const impact = frame(contact + 0.012, -5 * k, 4 * k, 0, 1 + 0.022 * k)
  const camera = [
    frame(0),
    frame(contact - 0.012, 0, 0, 0, 1 + 0.009 * k),
    impact,
    { ...impact, offset: release },
    frame(release + 0.03, 8 * k, -4 * k, 0.28 * k, 1 + 0.019 * k),
    frame(release + 0.06, -6 * k, 3.1 * k, -0.21 * k, 1 + 0.015 * k),
    frame(release + 0.1, 3 * k, -2 * k, 0.13 * k, 1 + 0.01 * k),
    frame(release + 0.15, -2 * k, 1.5 * k, 0, 1 + 0.006 * k),
    frame(0.86),
    frame(1),
  ]
  return [
    source
      ?.querySelector('.joint-neck')
      ?.animate(
        [
          { transform: 'rotate(0)' },
          { offset: contact * 0.65, transform: 'rotate(-14deg)' },
          { offset: contact, transform: 'rotate(9deg)' },
          { offset: release, transform: 'rotate(9deg)' },
          { transform: 'rotate(0)' },
        ],
        timing,
      ),
    source?.animate(
      [
        frame(0),
        frame(contact * 0.48, -17 * k, 5, -3 * k),
        { ...frame(contact * 0.7, -20 * k, slam ? -21 : 1, -4 * k), easing: 'cubic-bezier(.7,0,.9,.4)' },
        freeze,
        { ...freeze, offset: release },
        frame(0.71, -9 * k, 2, -1.6 * k),
        frame(0.91),
        frame(1),
      ],
      timing,
    ),
    target?.animate(
      [
        frame(0),
        frame(contact),
        hitPose,
        { ...hitPose, offset: release, easing: 'cubic-bezier(.16,.78,.25,1)' },
        frame(release + 0.074, 46 * force, slam ? 5 : -12 * force, 5 * force),
        frame(0.73, -8 * force, 3, -1.4 * force),
        frame(0.88, 3 * force),
        frame(1),
      ],
      timing,
    ),
    source
      ?.querySelector('.joint-tail')
      ?.animate(
        [
          { transform: 'rotate(0deg)' },
          { offset: contact * 0.85, transform: 'rotate(12deg)' },
          { offset: release, transform: 'rotate(-8deg)' },
          { transform: 'rotate(0deg)' },
        ],
        timing,
      ),
    source
      ?.querySelector('.joint-wing')
      ?.animate(
        [
          { transform: 'rotate(0deg)' },
          { offset: contact * 0.65, transform: 'rotate(12deg)' },
          { offset: contact, transform: 'rotate(-18deg)' },
          { offset: release, transform: 'rotate(-18deg)' },
          { transform: 'rotate(0deg)' },
        ],
        timing,
      ),
    arena.animate(camera, timing),
  ]
}

export function Impact({ motion, state, speed, simple = false, intensity = 1 }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null)

  const { cue, result, incoming: counter } = motion
  // Scale the ink backing store independently of the DOM and the actors.
  const compact = window.matchMedia('(pointer:coarse)').matches
  const width = compact ? 960 : 1440
  useLayoutEffect(() => {
    const el = canvas.current
    const seal = cue === 'seal-hit',
      incoming = cue === 'retaliation' || cue === 'pursuit'
    if (!el || !(seal || incoming || cue === 'striking')) return
    const arena = el.parentElement
    const ctx = el.getContext('2d')
    if (!ctx || !arena) return
    ctx.setTransform(width / 1600, 0, 0, width / 1600, 0, 0)
    const { hit, total } = impactTiming(cue, result, state)
    const level = incoming || seal ? 0 : grade(state, result)
    const kind = level === 1 ? 'claw' : attackKind(state, incoming, result)
    const simpleMode = simple || intensity <= 0 || matchMedia('(prefers-reduced-motion: reduce)').matches
    const heavy =
      level >= 3 ||
      !!(incoming
        ? result?.clash.heavy
        : result?.formation.kind === 'spirit' ||
          result?.formation.kind === 'custom' ||
          result?.clash.interrupted ||
          (result && result.hpDamage >= state.enemyHp))
    const blocked = incoming
      ? (counter?.blocked ?? 0)
      : result
        ? result.damage - result.hpDamage + result.devoured
        : 0
    const amount = incoming ? (counter?.damage ?? 0) : (result?.hpDamage ?? 0)
    const shattered = blocked > 0 && (incoming ? blocked >= (result?.shield ?? 0) : !result?.enemyShieldAfter)
    const parts = state.reels.filter(valid).map(currentPart)
    const beast = incoming ? state.enemyId : (parts[0]?.id ?? '')
    const rite = incoming ? undefined : result?.formation.recipeId
    const theme =
      incoming && result
        ? result.clash.element
        : rite === 'bifang'
          ? 'blood'
          : rite === 'baize'
            ? 'jade'
            : themes[kind]
    const ink = new Ink(ctx, {
      style: kind,
      colors: pigment[theme],
      beast,
      seed: state.seed ^ state.turn,
      incoming,
      heavy,
      amount,
      blocked,
      shattered,
      interrupted: !incoming && !!result?.clash.interrupted,
      intensity: clamp(intensity),
    })
    const stop = cue === 'pursuit' ? 39 : level === 4 ? 131 : level === 3 ? 108 : heavy ? 96 : 62
    const actors = seal || simpleMode ? [] : choreograph(arena, ink, hit, total, speed, stop, level)
    const start = motion.startedAt ?? performance.now()
    const elapsed = Math.max(0, performance.now() - start)
    for (const actor of actors) if (actor) actor.currentTime = elapsed
    let handle = 0
    const paint = (now: number) => {
      const ms = Math.max(0, (now - start) * speed)
      ctx.clearRect(0, 0, 1600, 460)
      if (ms >= total) return
      ink.pre = clamp(ms / hit)
      ink.post = clamp((ms - hit - stop) / (total - hit - stop))
      ctx.save()
      if (incoming) {
        ctx.translate(1680, 0)
        ctx.scale(-1, 1)
      }
      if (!seal && !simpleMode) {
        if (!incoming) channelParts(ink, parts)
        gather(ink)
        if (level >= 3) invocation(ink, Math.min(hit, ms), hit)
        if (level === 2) {
          for (let i = 0; i < 5; i++)
            ink.brush(
              (u) => [425 + u * 495 * ink.pre, 174 + i * 26 + 32 * Math.sin((i + u) * 2.6)],
              10,
              1 - ink.post,
              i,
            )
        }
        if (ink.pre > 0.15 && (level < 3 || ms >= 180)) {
          // Avoid a pop as the first body of water, flame or stone materializes.
          const pre = ink.pre
          ink.pre = level >= 3 ? clamp((ms - 180) / (hit - 180)) : clamp((pre - 0.15) / 0.85)
          if (rite !== 'bifang') signatureMove(ink)
          if (rite) apparition(ink, rite)
          ink.pre = pre
        }
        guard(ink)
      }
      if (ms >= hit) burst(ink, seal, simpleMode)
      ctx.restore()
      handle = requestAnimationFrame(paint)
    }
    handle = requestAnimationFrame(paint)
    return () => {
      cancelAnimationFrame(handle)
      actors.forEach((actor) => actor?.cancel())
      ctx.clearRect(0, 0, 1600, 460)
    }
    // A caption or HP update replaces the visible battle during hit stop.
    // Keep the original pose and clock until the cue itself changes.
  }, [cue, speed, result, counter, simple, intensity, width])
  const counterBeat =
    motion.beat?.kind === 'counter' || motion.beat?.kind === 'strike'
      ? result?.steps.find((step) => step.kind === 'counter')
      : undefined
  return (
    <>
      <canvas ref={canvas} className="impact" width={width} height={(width * 460) / 1600} aria-hidden />

      {motion.sun && <HeavenLight state={state} speed={speed} simple={simple || intensity <= 0} />}
      {counterBeat && (
        <div className={'element-sever' + (result?.clash.interrupted ? ' interrupt' : '')}>
          {counterBeat.label}　×{counterBeat.value}
        </div>
      )}
    </>
  )
}
