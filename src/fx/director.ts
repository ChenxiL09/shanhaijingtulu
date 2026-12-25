import { attack, contact, capture, enemyUrl, freeze } from './recipes/attack'
import { beat } from './recipes/beats'
import { hostile } from './recipes/enemy'
import type { Preview } from '../engine/battleTypes'
import type { ResolutionStep } from '../engine/steps'
import type { AttackKind } from '../ui/impactTiming'
import { synthesis, storm, mend } from './recipes/synth'
import { sigil, rites } from './recipes/spirits'
import { preview } from '../engine/combatReducer'
import { art } from '../ui/artSource'
import { landing, spin, resonate } from './recipes/spin'
import { currentPart } from '../engine/evaluator'
import type { BattleAction, BattleState, VisualEvent } from '../engine/battleTypes'
import { fxRandom } from './ease'
import { FxStage } from './FxStage'
import { portrait } from './textures'
import { partArt } from '../ui/Art'
import type { FxPreferences } from './quality'

export class FxDirector {
  stage?: FxStage
  private live = false
  private base = 1
  private frenzy = 0
  private prefs: FxPreferences = {}
  private simple = false
  private fast = () => {
    if (this.live && this.stage) this.stage.time.rate(Math.max(3, this.base))
  }
  mount(root: HTMLElement) {
    const stage = (this.stage = new FxStage(root))
    stage.configure(this.prefs, this.simple)
    root.addEventListener('pointerdown', this.fast, true)
    return () => {
      root.removeEventListener('pointerdown', this.fast, true)
      stage.destroy()
      this.stage = undefined
      this.live = false
    }
  }
  settings(p: FxPreferences, simple: boolean) {
    this.prefs = p
    this.simple = simple
    this.stage?.configure(p, simple)
  }
  prepare(s: BattleState) {
    if (!this.stage) return
    portrait(enemyUrl(s))
    this.stage.anchors.refresh()
    for (const key of Object.keys(rites)) sigil(key)
    for (const id of ['taotie', 'yinglong', 'fox', 'fuzhu']) portrait(art('spirits/' + id))
    for (const r of s.reels) for (const slot of r.slots) portrait(partArt(slot.partId))
    this.stage.root.querySelectorAll<HTMLImageElement>('.foe img,.animal img').forEach((n) => {
      if (n.src) portrait(n.src)
    })
  }
  begin(s: BattleState, speed: number, action?: BattleAction) {
    this.frenzy = action?.type === 'card' && s.hand[action.index]?.startsWith('tempest') ? 1 : 0
    this.live = true
    this.base = speed
    const f = this.stage
    if (!f) return
    f.time.rate(speed)
    f.ink.random = fxRandom(s.seed ^ s.turn)
    f.ink.strength = action?.type === 'card' && s.hand[action.index]?.endsWith('+') ? 1.3 : 1
    return f.time
  }
  land(e: Extract<VisualEvent, { type: 'land' }>, s: BattleState, tense: boolean) {
    if (this.stage) landing(this.stage, e, s, tense)
    this.assemble(e.reel)
  }
  assemble(i: number) {
    const f = this.stage
    if (!f || f.simple) return
    f.rig.hero.pop(i)
    const a = f.anchors.get('hero')
    for (const d of [-1, 1])
      f.ink.spray(
        'cloud',
        'ink',
        { x: a.x + 50 * d, y: a.y + a.h * 0.46 },
        {
          size: 70,
          height: 21,
          alpha: 0.58,
          to: { x: a.x + 148 * d, y: a.y + a.h * 0.4 },
          life: 250,
          end: 1.6,
        },
      )
  }
  windup(duration: number) {
    const f = this.stage
    if (!f || f.simple) return
    f.time.later(Math.max(0, duration - 220), () => f.rig.hero.act('windup', f.time.now(), 245))
  }
  beat(s: BattleState, p: Preview, b: ResolutionStep) {
    if (this.stage) beat(this.stage, s, p, b)
  }
  contact(s: BattleState, p: Preview, e?: Extract<VisualEvent, { type: 'enemy' }>) {
    if (this.stage) contact(this.stage, s, p, e)
  }
  launch(s: BattleState, incoming: boolean, hit: number, p?: Preview, kind?: AttackKind) {
    const f = this.stage
    if (f) {
      if (incoming && kind) hostile(f, kind, hit)
      else if (p) attack(f, s, p, hit)
    }
    if (!f || f.simple) return
    const actor = incoming ? f.rig.enemy : f.rig.hero
    const melee = incoming || ['beast', 'bird'].includes(currentPart(s.reels[0]).genus)
    if (incoming) actor.act('windup', f.time.now(), hit)
    f.time.later(Math.max(0, hit - 96), () => actor.act(melee ? 'lunge' : 'cast', f.time.now(), 132))
  }
  hit(incoming: boolean, damage: boolean, grade: number) {
    const f = this.stage
    if (!f || f.simple) return
    const t = f.time.now(),
      stop = freeze[grade - 1]
    const target = incoming ? f.rig.hero : f.rig.enemy
    target.act(damage ? 'hit' : 'block', t, 180)
    const a = f.anchors.get(incoming ? 'hero' : 'foe')
    if (damage) f.ink.burst({ x: a.x, y: a.y + a.h * 0.45 }, 'ink', 'cloud', 8, 92)
    ;(incoming ? f.rig.enemy : f.rig.hero).freeze(t + stop)
    f.shake(a, grade, incoming)
  }
  async settle(before: BattleState, after: BattleState) {
    const f = this.stage
    if (!f) return
    if (before.reels[0].brokenTurns && !after.reels[0].brokenTurns) mend(f, before, true)
    if (!before.reels[0].brokenTurns && after.reels[0].brokenTurns) mend(f, before, false)
    if (!before.pendingSpecies && after.pendingSpecies) {
      const record = after.customSpecies[after.pendingSpecies]
      const duration = synthesis(
        f,
        { ...before, pendingSpecies: after.pendingSpecies, customSpecies: after.customSpecies },
        preview(before).formation,
        true,
      )
      await f.time.wait(duration)
    }
  }
  finish() {
    this.live = false
    this.stage?.time.rate(this.base)
  }
  play(e: VisualEvent, before: BattleState, after: BattleState, action?: BattleAction) {
    const f = this.stage
    if (!f) return
    spin(f, e, after, this.frenzy)
    if (e.type === 'spin' && this.frenzy) this.frenzy++
    if (e.type === 'card' && action?.type === 'card') {
      const a = f.anchors.get('card' + action.index)
      f.ink.burst(a, 'metal', 'star', 6, 50)
      return 235
    }
    if (e.type === 'won') return capture(f, before)
    if (e.type === 'evolve') {
      const b = f.anchors.get('axis' + e.reel)
      f.ink.burst(b, 'wood', 'leaf', 12, 126, 305)
      f.ink.burst(b, 'ink', 'drop', 6, 96, 305)
      f.time.later(323, () => f.rig.hero.pop(e.reel))
    }
    if (e.type === 'strike' && e.result.flow.storm) return storm(f)
    if (e.type === 'highlight') {
      const p = preview(after),
        form = p.formation
      if (form.kind === 'spirit' || form.kind === 'custom') {
        f.host.dataset.tier = form.kind === 'custom' ? '5' : '4'
        return synthesis(f, after, form)
      }
      return resonate(f, after, e.items)
    }
  }
}
export const director = new FxDirector()
