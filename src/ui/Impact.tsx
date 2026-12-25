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
    const actors = [] as Animation[]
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
