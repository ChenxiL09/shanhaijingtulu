import { parts } from '../data'
import type { Sound } from './motion'

// Original pentatonic phrases. A note is onset in beats, scale index and
// relative attack strength. Phrases run against a quiet open fifth.
const scale = [98, 110, 130.813, 146.832, 164.814, 196, 220, 261.626, 293.665, 329.628, 392, 440, 523.251]
const score = [
  [
    [0, 0, 0.8],
    [1, 5, 0.6],
    [2, 8, 0.75],
    [3.5, 7, 0.62],
    [4, 6, 0.45],
    [6, 3, 0.5],
    [7.5, 5, 0.4],
  ],
  [
    [0, 2, 0.8],
    [1.5, 6, 0.5],
    [2, 7, 0.6],
    [3, 10, 0.7],
    [4, 9, 0.6],
    [4.5, 8, 0.3],
    [6, 7, 0.45],
  ],
  [
    [0, 3, 0.7],
    [1, 8, 0.6],
    [2, 11, 0.45],
    [3.5, 10, 0.6],
    [5, 8, 0.5],
    [6.5, 7, 0.6],
    [7, 6, 0.45],
  ],
  [
    [0, 0, 0.78],
    [1.5, 3, 0.5],
    [2, 5, 0.64],
    [3, 6, 0.3],
    [4.5, 3, 0.5],
    [5, 5, 0.4],
  ],
]
interface Options {
  master?: number
  effects?: number
  mute: boolean
  music: boolean
  speed: number
}
const timbre = [1, 2.06, 2.72, 4.11, 5.42]

export class Instruments {
  private readonly output: GainNode
  private readonly effects: GainNode
  private readonly strings: GainNode
  private readonly air: AudioBuffer
  private bar = 0
  private barAt = 0
  private pace = 1
  private silent = false
  private background = true
  constructor(readonly context: BaseAudioContext) {
    const gain = context.createGain()
    gain.gain.value = 0.58
    const limiter = context.createDynamicsCompressor()
    gain.connect(limiter).connect(context.destination)
    this.output = gain
    this.effects = context.createGain()
    this.effects.connect(gain)
    this.strings = context.createGain()
    this.strings.connect(gain)
    const reflection = context.createDelay(0.5)
    reflection.delayTime.value = 0.34
    const feedback = context.createGain()
    feedback.gain.value = 0.26
    this.strings.connect(reflection).connect(feedback)
    feedback.connect(reflection)
    feedback.connect(gain)
    this.air = context.createBuffer(1, context.sampleRate, context.sampleRate)
    const values = this.air.getChannelData(0)
    let seed = 17
    for (let i = 0; i < values.length; i++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
      values[i] = seed / 0x80000000 - 1
    }
  }
  mix({ mute, music, speed, master = 100, effects = 100 }: Options) {
    const t = this.context.currentTime
    this.pace = speed
    this.silent = mute
    this.background = music
    this.output.gain.setTargetAtTime(mute ? 0 : (0.58 * master) / 100, t, 0.025)
    this.effects.gain.setTargetAtTime(effects / 100, t, 0.025)
    this.strings.gain.setTargetAtTime(music ? 0.28 : 0, t, 0.04)
  }
  private tone(
    hz: number,
    peak: number,
    length: number,
    dt = 0,
    finish = hz,
    attack = 0.004,
    channel = this.effects,
  ) {
    const ctx = this.context
    const t = ctx.currentTime + dt
    const osc = ctx.createOscillator(),
      env = ctx.createGain()
    osc.frequency.setValueAtTime(hz, t)
    if (finish !== hz) osc.frequency.exponentialRampToValueAtTime(finish, t + length * 0.48)
    env.gain.setValueAtTime(0, t)
    env.gain.linearRampToValueAtTime(peak, t + attack)
    env.gain.exponentialRampToValueAtTime(0.00001, t + length)
    osc.connect(env).connect(channel)
    osc.start(t)
    osc.stop(t + length + 0.02)
  }
  private breath(hz: number, peak: number, duration: number, dt = 0) {
    const ctx = this.context,
      t = ctx.currentTime + dt
    const noise = ctx.createBufferSource(),
      filter = ctx.createBiquadFilter(),
      env = ctx.createGain()
    noise.buffer = this.air
    filter.type = 'bandpass'
    filter.frequency.setValueAtTime(hz, t)
    filter.frequency.exponentialRampToValueAtTime(hz * 0.23, t + duration)
    filter.Q.value = 1.6
    env.gain.setValueAtTime(peak, t)
    env.gain.exponentialRampToValueAtTime(0.0001, t + duration)
    noise.connect(filter).connect(env).connect(this.effects)
    noise.start(t)
    noise.stop(t + duration)
  }
  private drum(dt = 0, power = 1) {
    this.tone(143, 0.52 * power, 0.62, dt, 36)
    this.tone(69, 0.36 * power, 1, dt, 41)
    this.breath(540, 0.5 * power, 0.24, dt)
  }
  private bronze(hz: number, dt = 0, power = 1) {
    timbre.forEach((ratio, i) =>
      this.tone(hz * ratio, (0.123 * power) / (1 + i * 0.75), 2.6 / (1 + 0.8 * i), dt),
    )
  }
  private wood(hz: number, dt = 0, power = 1) {
    this.tone(hz, 0.38 * power, 0.18, dt, hz * 0.87)
    this.tone(hz * 2.54, 0.17 * power, 0.083, dt, hz * 2.26)
    this.tone(hz * 4.37, 0.06 * power, 0.075, dt)
    this.breath(1900, 0.35 * power, 0.062, dt)
  }
  ambience() {
    if (this.silent || !this.background) return
    const t = this.context.currentTime
    if (t + 0.35 < this.barAt) return
    const delay = Math.max(0, this.barAt - t)
    const beat = 0.81
    const root = scale[score[this.bar][0][1]]
    for (const f of [root / 2, root * 0.75, root * 1.002])
      this.tone(f, 0.12, 8, delay, f * 0.997, 1.25, this.strings)
    for (const [time, index, amplitude] of score[this.bar]) {
      const hz = scale[index],
        start = delay + time * beat
      for (let h = 1; h <= 7; h++) {
        const f = hz * h * (1 + 0.00016 * h * h)
        this.tone(f * 1.006, (amplitude * 0.4) / (h * h), 4 / Math.sqrt(h), start, f, 0.012, this.strings)
      }
      this.tone(hz * 0.995, 0.045, 2.8, start + 0.02, hz * 1.012, 0.14, this.strings)
    }
    this.bar = (this.bar + 1) % score.length
    this.barAt = t + delay + 8 * beat
  }
  // Bowed bronze and stone under load. Pitch and spectral centroid move
  // independently, so winding up a drum never sounds like a pitched click.
  private scrape(from: number, to: number, peak: number, duration: number, dt = 0, q = 2) {
    const ctx = this.context,
      t = ctx.currentTime + dt
    const source = ctx.createBufferSource(),
      filter = ctx.createBiquadFilter(),
      volume = ctx.createGain()
    source.buffer = this.air
    source.loop = true
    filter.type = 'bandpass'
    filter.Q.value = q
    filter.frequency.setValueAtTime(from, t)
    filter.frequency.exponentialRampToValueAtTime(to, t + duration * 0.8)
    volume.gain.setValueAtTime(0.00001, t)
    volume.gain.linearRampToValueAtTime(peak, t + duration * 0.57)
    volume.gain.exponentialRampToValueAtTime(0.0001, t + duration)
    source.connect(filter).connect(volume).connect(this.effects)
    source.start(t, 0.07 + (from % 57) * 0.01)
    source.stop(t + duration + 0.01)
  }
  private launch(kind: string, power: number) {
    const seconds = (['yinglong', 'taotie', 'fox', 'fuzhu'].includes(kind) ? 0.49 : 0.348) / this.pace
    this.scrape(130, 1050, 0.59 * power, seconds * 1.1)
    if (['wood', 'spike', 'claw'].includes(kind)) {
      for (let i = 0; i < 4; i++) this.wood(165 + i * 40, i * seconds * 0.17, 0.53 * power)
    } else if (['earth', 'taotie', 'void', 'pulse'].includes(kind)) {
      for (const f of [49, 74, 100, 202])
        this.tone(f, 0.18 * power, seconds * 1.22, 0, f * 1.85, seconds * 0.54)
      this.scrape(140, 340, 1.5 * power, seconds, 0, 1)
    } else if (['water', 'fuzhu', 'fox'].includes(kind)) {
      this.scrape(4100, 900, 0.55 * power, seconds * 1.1)
      for (let i = 0; i < 4; i++)
        this.tone(
          scale[7 + i],
          0.08 * power,
          seconds * 0.82,
          i * seconds * 0.14,
          scale[8 + i],
          seconds * 0.18,
        )
    } else if (['metal', 'axe'].includes(kind)) {
      this.bronze(698.45, 0.012, 0.55 * power)
      this.scrape(1300, 6900, 0.38 * power, seconds, 0, 5)
    } else {
      this.scrape(260, 3300, 0.67 * power, seconds)
      this.tone(84, 0.29 * power, seconds, 0, 183, seconds * 0.3)
    }
  }
  private strike(kind: string, power: number) {
    const dt = 1 / this.pace
    this.drum(0, power)
    this.tone(190, 0.36 * power, 0.24, 0, 55)
    this.breath(2900, 0.6 * power, 0.18)
    this.scrape(275, 67, 1.1 * power, 0.42, 0.025, 0.65)
    if (['metal', 'axe', 'claw'].includes(kind)) {
      this.bronze(kind === 'axe' ? 132 : 391, 0.016, 0.76 * power)
      for (let j = 0; j < 3; j++) this.breath(6300 - 900 * j, 0.5 * power, 0.23, 0.055 * dt * j)
    } else if (['storm', 'yinglong', 'fire'].includes(kind)) {
      for (let i = 0; i < 7; i++)
        this.breath(4600 / (i * 0.9 + 1), power * (1 - i * 0.1), 0.32, dt * i * i * 0.008)
      this.drum(0.155 * dt, 0.68 * power)
    } else if (['water', 'fuzhu', 'fox'].includes(kind)) {
      this.scrape(900, 4500, 0.45 * power, 0.45, 0.02, 1.2)
      this.bronze(kind === 'fox' ? 523 : 294, 0.047, 0.79 * power)
      this.breath(940, 0.9 * power, 0.78, 0.085)
    } else if (['taotie', 'void', 'pulse'].includes(kind)) {
      this.tone(121, 0.41 * power, 0.91, 0, 32)
      this.tone(244, 0.24 * power, 0.56, 0, 47)
      this.scrape(580, 115, 1.26 * power, 0.55, 0, 1.2)
      this.drum(0.086 * dt, 0.8 * power)
    } else {
      for (let n = 1; n <= 5; n++)
        this.wood(110 + 42 * (n % 3), dt * n * n * 0.012, (power * 0.58) / n ** 0.42)
      this.breath(395, 0.79 * power, 0.7)
    }
  }
  play: Sound = (name, id, power = 1) => {
    if (this.silent) return
    const speed = this.pace
    switch (name) {
      case 'wind':
        this.wood(135, 0, 0.53)
        this.breath(340, 0.45, 0.2)
        break
      case 'tooth':
        this.wood(115 + power * 16, 0, 0.45)
        this.breath(1400, 0.26, 0.071)
        break
      case 'hover':
        this.wood(430, 0, 0.12)
        break
      case 'begin':
        this.drum(0, 1.1)
        this.bronze(130.8, 0.06, 0.79)
        this.bronze(196, 0.22, 0.68)
        this.scrape(560, 115, 0.65, 0.95)
        break
      case 'spin': {
        const run = (power === 1 ? 0.525 : 0.58 + (power - 1) * 0.145) / speed
        this.drum(0.004, 0.92)
        this.wood(151, 0, 1.15)
        this.wood(333, 0.04 / speed, 0.46)
        this.tone(38, 0.27, run * 1.08, 0, 82, run * 0.2)
        this.scrape(140, 480, 0.87, run * 0.67, 0, 1.45)
        this.scrape(760, 142, 0.75, run * 0.71, run * 0.35)
        const pawl = [0.108, 0.177, 0.235, 0.284, 0.331, 0.378, 0.428, 0.48, 0.538, 0.604, 0.68, 0.769, 0.902]
        pawl.forEach((t, i) =>
          this.wood((i % 2 ? 164 : 207) + Math.sin(t * 3.14) * 91, run * t, 0.24 + (i % 3) * 0.052),
        )
        break
      }
      case 'land': {
        const p = parts[id!]
        const hz = { metal: 330, wood: 196, fire: 294, earth: 146, water: 220, wild: 392 }[p.element]
        this.wood(hz * 0.72, 0, power)
        this.tone(174, 0.56 * power, 0.28, 0, 44)
        this.tone(84, 0.37 * power, 0.54, 0.004, 36)
        this.breath(630, 0.62 * power, 0.22)
        this.wood(152, 0.039 / speed, 0.49 * power)
        this.breath(3400, 0.29 * power, 0.085, 0.011)
        const note = Array.from(id!).reduce((x, c) => x + c.charCodeAt(0), 0) % scale.length
        this.bronze(scale[note] * 1.5, 0.023, 0.38)
        break
      }
      case 'revelation':
        this.drum(0.12 / speed, 1.16)
        this.bronze(130.8, 0.13 / speed, 0.9)
        for (let i = 0; i < 7; i++)
          this.tone(scale[5 + i] * 2, 0.13, 0.26, (i * 0.018) / speed, scale[5 + i] * 2.015)
        // Chimes follow the ascending axes.
        for (let i = 0; i < Math.max(2, power); i++) this.bronze(scale[6 + i], (i * 0.067) / speed, 0.39)
        break
      case 'harmony':
        for (let i = 0; i < power; i++) this.bronze(scale[7 + i], (i * 0.063) / speed, 0.3)
        break
      case 'suspense':
        for (let i = 0; i < 5; i++) {
          this.drum([0, 0.32, 0.565, 0.759, 0.901][i] / speed, 0.43 + 0.09 * i)
          this.bronze(scale[5 + i], (i * 0.17) / speed, 0.53)
        }
        break
      case 'count1':
      case 'count2':
      case 'count3':
        this.wood(340 + Number(name.at(-1)) * 103, 0, 0.43)
        break
      case 'seal':
      case 'evolve':
        this.drum()
        this.bronze(196)
        this.bronze(392, 0.1)
        break
      case 'unlock':
        this.wood(297, 0, 0.55)
        this.wood(490, 0.026, 0.38)
        break
      case 'lock':
        this.drum(0.015, 0.45)
        this.wood(375)
        this.wood(269, 0.046)
        this.bronze(660, 0.014, 0.35)
        break
      case 'card':
        this.breath(3700, 0.48, 0.27)
        this.bronze(440, 0, 0.4)
        break
      case 'cast':
        this.launch(id ?? 'metal', power)
        break
      case 'impact':
        this.strike(id ?? 'earth', power)
        break
      case 'repel':
        this.drum(0, 0.66)
        this.bronze(523, 0.006, 0.85)
        this.bronze(261.6, 0.048, 0.65)
        this.breath(4700, 0.3, 0.16)
        break
      case 'won':
      case 'revive':
      case 'expand':
        ;[5, 7, 8, 10].forEach((n, i) => this.bronze(scale[n], (i * 0.11) / speed, 0.85))
        break
      case 'lost':
      case 'stage':
      case 'devour':
        this.drum()
        this.tone(260, 0.16, 1.2, 0, 68)
        break
      case 'select':
        this.wood(360, 0, 0.32)
        break
      case 'travel':
        this.bronze(261, 0, 0.58)
        this.bronze(392, 0.14, 0.48)
        break
    }
  }
}

// No audio is created until a user gesture. Losing focus suspends both the
// instrument clock and the scheduler, so it cannot accumulate missed bars.
let context: AudioContext | undefined
let audio: Instruments | undefined
export function unlockAudio(options: Options) {
  if (!window.AudioContext) return
  if (!context) {
    context = new AudioContext()
    audio = new Instruments(context)
    audio.mix(options)
    window.setInterval(() => {
      if (context?.state === 'running') audio?.ambience()
    }, 160)
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) void context?.suspend()
      else void context?.resume()
    })
  }
  if (context.state === 'suspended') void context.resume()
}
export const sound: Sound = (...args) => audio?.play(...args)
export const mix = (prefs: Options) => audio?.mix(prefs)
