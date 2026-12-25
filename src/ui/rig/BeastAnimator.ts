import type { Timeline } from '../../fx/timeline'
import type { BattleState } from '../../engine/battleTypes'
import type { Motion } from '../motion'
import { currentPart } from '../../engine/evaluator'

class Spring {
  pos = 0
  vel = 0
  target = 0
  constructor(
    readonly stiffness = 320,
    readonly damping = 26,
  ) {}
  step(dt: number, target = 0) {
    this.target = target
    // Semi-implicit Euler with bounded substeps keeps the impulse stable at 4×.
    while (dt > 0) {
      const h = Math.min(0.008, dt)
      this.vel += ((this.target - this.pos) * this.stiffness - this.vel * this.damping) * h
      this.pos += this.vel * h
      dt -= h
    }
    return this.pos
  }
  snap(x: number, v = 0) {
    this.pos = x
    this.vel = v
  }
}
type Bone = SVGGraphicsElement | HTMLElement
type Move = 'idle' | 'windup' | 'lunge' | 'cast' | 'hit' | 'block' | 'roar' | 'jump' | 'bow'
const sockets = ['neck', 'body', 'tail', 'wing', 'aura']
class Actor {
  private bones: (Bone | null)[] = []
  private joints = sockets.map(() => new Spring(810, 16))
  private trunk: Bone | null = null
  private shadow: Bone | null = null
  private x = new Spring(480, 34)
  private y = new Spring(500, 31)
  private wide = new Spring()
  private tall = new Spring()
  private nod = new Spring(240, 18)
  private tilt = new Spring(260, 20)
  private mode: Move = 'idle'
  private until = 0
  private frozen = 0
  private phase = 0
  watch = false
  hurt = false
  constructor(
    private box: HTMLElement,
    private direction: number,
  ) {
    this.phase = direction < 0 ? 2 : 0
  }
  bind() {
    this.trunk = this.box.querySelector('.woodcut,.enemy-effigy')
    this.shadow =
      this.box.querySelector('.ground-ink') ?? this.box.parentElement!.querySelector('.foe-ground')
    for (let i = 0; i < 5; i++) this.bones[i] = this.box.querySelector('[data-socket="' + sockets[i] + '"]')
  }
  shrink(i: number) {
    this.joints[i]?.snap(0, -15)
  }
  pop(i: number) {
    this.joints[i]?.snap(-0.42, 1.3)
    this.y.snap(6, i === 1 ? 45 : 4)
    if (i === 1) {
      this.nod.snap(2, 34)
      this.wide.snap(0.054)
      this.tall.snap(-0.12)
    }
  }
  act(m: Move, now: number, ms: number) {
    this.mode = m
    this.until = now + ms
    switch (m) {
      case 'lunge':
        this.x.snap(92, 950)
        this.wide.snap(0.18)
        this.tall.snap(-0.1)
        this.nod.snap(9)
        break
      case 'cast':
        this.x.snap(-15, -350)
        this.nod.snap(-12)
        this.tall.snap(0.12)
        break
      case 'block':
        this.x.snap(-5)
        this.tilt.snap(-0.8)
        break
      case 'hit':
        this.x.snap(-42, -225)
        this.wide.snap(-0.18)
        this.tall.snap(0.15)
        this.tilt.snap(-9)
        this.nod.snap(-24, -70)
        break
      case 'roar':
        this.tall.snap(0.17)
        this.nod.snap(-13)
        this.x.snap(15)
        break
      case 'jump':
        this.y.snap(-ms / 10)
        this.tall.snap(0.11)
        this.nod.snap(-13)
        break
      case 'bow':
        this.nod.snap(12)
        this.tall.snap(-0.08)
        break
    }
  }
  freeze(t: number) {
    this.frozen = t
  }
  tick(now: number, dt: number) {
    if (!this.trunk || now < this.frozen) return
    if (now > this.until) this.mode = 'idle'
    const wind = this.mode === 'windup',
      rush = this.mode === 'lunge'
    const side = this.direction
    const p = (this.phase += dt * (this.hurt ? 3.25 : 1.62))
    const breath = Math.sin(p) * 0.022
    const x = this.x.step(dt, wind ? -22 : rush ? 117 : this.watch ? 7 : 0)
    const y = this.y.step(dt, this.hurt ? 3 : 0)
    const w = this.wide.step(dt, wind ? 0.1 : rush ? 0.18 : breath)
    const h = this.tall.step(dt, wind ? -0.13 : rush ? -0.1 : -breath - (this.hurt ? 0.035 : 0))
    const a = this.tilt.step(dt, wind ? -4 : this.watch ? 1.8 : 0)
    const nod = this.nod.step(dt, wind ? -14 : this.watch ? 6 : Math.sin(p - 0.18 * 1.62) * 2)
    this.trunk.style.transform =
      'translate(' +
      x * side +
      'px,' +
      y +
      'px) rotate(' +
      a * side +
      'deg) scale(' +
      (1 + w) +
      ',' +
      (1 + h) +
      ')'
    if (this.shadow) {
      const k = Math.min(1, -Math.min(0, y) / 38)
      this.shadow.style.transform = 'scale(' + (1 - 0.38 * k) + ',' + (1 - 0.2 * k) + ')'
      this.shadow.style.opacity = String(1 - k * 0.65)
    }
    for (let i = 0; i < 5; i++) {
      const bone = this.bones[i],
        k = 1 + this.joints[i].step(dt)
      if (!bone) continue
      const angle =
        i === 0
          ? nod
          : i === 2
            ? wind
              ? -12
              : 7 * Math.sin(p - 0.32 * 1.62) + 1.8 * Math.sin(p * 2)
            : i === 3
              ? wind
                ? 13
                : Math.sin(p + 0.4) * 3
              : 0
      bone.style.transform = 'rotate(' + angle + 'deg) scale(' + k + ')'
    }
  }
}
export class BeastAnimator {
  readonly hero: Actor
  readonly enemy: Actor
  private frame = 0
  private last = 0
  private frozen = false
  private cue?: string
  constructor(
    root: HTMLElement,
    readonly time: Timeline,
  ) {
    this.hero = new Actor(root.querySelector('.animal')!, 1)
    this.enemy = new Actor(root.querySelector('.foe')!, -1)
    this.hero.bind()
    this.enemy.bind()
  }
  configure(simple: boolean) {
    this.frozen = simple
    if (simple) {
      this.destroy()
      return
    }
    if (!this.frame) {
      this.last = this.time.now()
      this.frame = requestAnimationFrame(this.tick)
    }
  }
  update(s: BattleState, m: Motion) {
    const h = this.hero,
      f = this.enemy
    h.bind()
    f.bind()
    h.hurt = s.hp <= s.maxHp * 0.3
    f.hurt = (m.foeHP ?? s.enemyHp) <= s.enemyMaxHp * 0.3
    h.watch = f.watch = m.suspense !== null || !!document.querySelector('.animal [data-mood~="watch"]')
    if (this.cue === m.cue || this.frozen) return
    this.cue = m.cue
    if (m.cue === 'stage') f.act('roar', this.time.now(), 420)
    if (m.cue === 'striking' && currentPart(s.reels[0]).genus === 'bird') h.act('jump', this.time.now(), 340)
  }
  private tick = (wall: number) => {
    const now = this.time.now(wall),
      dt = Math.max(0, Math.min(0.082, (now - this.last) / 1000))
    this.last = now
    if (!document.hidden) {
      this.hero.tick(now, dt)
      this.enemy.tick(now, dt)
    }
    this.frame = requestAnimationFrame(this.tick)
  }
  destroy() {
    cancelAnimationFrame(this.frame)
    this.frame = 0
  }
}
