import { soundOf, stopScale } from './voicePrint'
import { parts } from '../data'
import type { Sound } from './motion'

import { suites, voices, hallSeconds, stringSamples, type SuiteId } from './audioScore'
const scale = [98, 110, 130.813, 146.832, 164.814, 196, 220, 261.626, 293.665, 329.628, 392, 440, 523.251]
interface Options {
  master?: number
  effects?: number
  mute: boolean
  music: boolean
  speed: number
}
const timbre = [1, 2.06, 2.72, 4.11, 5.42]
// A shared clock keeps the guqin's phrase intact when percussion enters.
// The fourth bus pulses twice per beat, not twice per render frame.
const layers = {
  scroll: [1, 0, 0, 0],
  battle: [0.93, 1, 0, 0],
  boss: [0.86, 0.84, 1, 0],
  climax: [0.78, 0.64, 0.94, 1],
}
export type MusicScene = keyof typeof layers

// Ascend into the next octave instead of resetting on a long relic chain.
export function stepFrequency(index: number) {
  const note = Math.max(0, Math.floor(index))
  return scale[note % 5] * 2 ** (1 + Math.floor(note / 5))
}

export class Instruments {
  private readonly output: GainNode
  private readonly effects: GainNode
  private readonly music: GainNode
  private readonly veil: BiquadFilterNode
  private buses: GainNode[]
  private suite: SuiteId = 'south'
  private channel: AudioNode
  private strings = new Map<number, AudioBuffer>()
  private readonly air: AudioBuffer
  private beat = 0
  private beatAt = 0
  private scene: MusicScene = 'scroll'
  private pace = 1
  private silent = false
  private background = true
  constructor(readonly context: BaseAudioContext) {
    const gain = context.createGain()
    gain.gain.value = 0.58
    const limiter = context.createDynamicsCompressor()
    limiter.threshold.value = -10
    limiter.knee.value = 9
    limiter.ratio.value = 9
    limiter.attack.value = 0.003
    limiter.release.value = 0.17
    gain.connect(limiter).connect(context.destination)
    this.output = gain
    this.effects = context.createGain()
    this.channel = this.effects
    this.effects.connect(gain)
    this.music = context.createGain()
    this.music.gain.value = 0.28
    this.veil = context.createBiquadFilter()
    this.veil.type = 'lowpass'
    this.veil.Q.value = -3
    this.veil.frequency.value = Math.min(20000, context.sampleRate * 0.45)
    this.music.connect(this.veil).connect(gain)
    this.buses = layers.scroll.map((volume) => {
      const bus = context.createGain()
      bus.gain.value = volume
      bus.connect(this.music)
      return bus
    })
    const hall = context.createConvolver(),
      wet = context.createGain()
    const response = context.createBuffer(2, Math.round(context.sampleRate * hallSeconds), context.sampleRate)
    for (let c = 0; c < 2; c++) {
      let seed = 241 + c,
        lp = 0
      const a = response.getChannelData(c)
      for (let i = 0; i < a.length; i++) {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
        lp = 0.71 * lp + 0.29 * (seed / 2147483648 - 1)
        if (i > context.sampleRate * 0.017) a[i] = lp * (1 - i / a.length) ** 3.8
      }
      for (const t of [0.026, 0.042, 0.081, 0.125]) a[Math.round((t + c * 0.003) * context.sampleRate)] += 0.9
    }
    hall.buffer = response
    wet.gain.value = 0.15
    this.effects.connect(hall)
    this.veil.connect(hall)
    hall.connect(wet).connect(gain)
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
    this.music.gain.setTargetAtTime(music ? 0.28 : 0, t, 0.04)
  }
  setMusic(scene: MusicScene, suite: SuiteId = 'south') {
    if (scene === this.scene && this.suite === suite) return
    if (suite !== this.suite) {
      // Old notes keep their release into the hall while the new ensemble enters.
      const now = this.context.currentTime
      this.buses = this.buses.map((old) => {
        old.gain.setTargetAtTime(0, now, 0.21)
        const bus = this.context.createGain()
        bus.gain.value = 0
        bus.connect(this.music)
        return bus
      })
      this.suite = suite
      this.beat = 0
      this.beatAt = now + 0.025
    }
    this.scene = scene
    const now = this.context.currentTime
    this.buses.forEach(({ gain }, i) => {
      gain.cancelScheduledValues(now)
      gain.setTargetAtTime(layers[scene][i], now, scene === 'climax' ? 0.065 : 0.19)
    })
  }
  private tone(
    hz: number,
    peak: number,
    length: number,
    dt = 0,
    finish = hz,
    attack = 0.004,
    channel: AudioNode = this.channel,
    wave: OscillatorType = 'sine',
  ) {
    const ctx = this.context
    const t = ctx.currentTime + dt
    const osc = ctx.createOscillator(),
      env = ctx.createGain()
    osc.type = wave
    osc.frequency.setValueAtTime(hz, t)
    if (finish !== hz) osc.frequency.exponentialRampToValueAtTime(finish, t + length * 0.48)
    env.gain.setValueAtTime(0, t)
    env.gain.linearRampToValueAtTime(peak, t + Math.min(attack, length * 0.69))
    env.gain.exponentialRampToValueAtTime(0.00001, t + length)
    osc.connect(env).connect(channel)
    osc.start(t)
    osc.stop(t + length + 0.02)
  }
  private breath(hz: number, peak: number, duration: number, dt = 0, channel: AudioNode = this.channel) {
    const ctx = this.context,
      t = ctx.currentTime + dt
    const noise = ctx.createBufferSource(),
      filter = ctx.createBiquadFilter(),
      env = ctx.createGain()
    noise.buffer = this.air
    noise.loop = true
    filter.type = 'bandpass'
    filter.frequency.setValueAtTime(hz, t)
    filter.frequency.exponentialRampToValueAtTime(hz * 0.23, t + duration)
    filter.Q.value = 1.6
    env.gain.setValueAtTime(0, t)
    env.gain.linearRampToValueAtTime(peak, t + Math.min(0.003, duration / 4))
    env.gain.exponentialRampToValueAtTime(0.0001, t + duration)
    noise.connect(filter).connect(env).connect(channel)
    noise.start(t)
    noise.stop(t + duration)
  }
  private drum(dt = 0, power = 1, channel: AudioNode = this.channel) {
    this.tone(143, 0.52 * power, 0.62, dt, 36, 0.004, channel)
    this.tone(69, 0.36 * power, 1, dt, 41, 0.004, channel)
    this.breath(540, 0.5 * power, 0.24, dt, channel)
  }
  private bronze(hz: number, dt = 0, power = 1, channel: AudioNode = this.channel) {
    timbre.forEach((ratio, i) => {
      const f = hz * ratio
      if (f < this.context.sampleRate * 0.46)
        this.tone(f, (0.123 * power) / (1 + i * 0.75), 2.6 / (1 + 0.8 * i), dt, f, 0.004, channel)
    })
  }
  private wood(hz: number, dt = 0, power = 1, channel: AudioNode = this.channel) {
    this.tone(hz, 0.38 * power, 0.18, dt, hz * 0.87, 0.004, channel)
    this.tone(hz * 2.54, 0.17 * power, 0.083, dt, hz * 2.26, 0.004, channel)
    this.tone(hz * 4.37, 0.06 * power, 0.075, dt, hz * 4.37, 0.004, channel)
    this.breath(1900, 0.35 * power, 0.062, dt, channel)
  }
  private pan(dest: AudioNode, from: number, to = from, length = 0.14) {
    const p = this.context.createStereoPanner()
    const now = this.context.currentTime
    p.pan.setValueAtTime(from, now)
    if (to !== from) p.pan.linearRampToValueAtTime(to, now + length)
    p.connect(dest)
    return p
  }
  private pluck(hz: number, peak: number, delay: number, channel: AudioNode, slide = 1, duration = 2.15) {
    const ctx = this.context,
      t = ctx.currentTime + delay
    let buffer = this.strings.get(hz)
    if (!buffer) {
      const samples = stringSamples(ctx.sampleRate, hz)
      buffer = ctx.createBuffer(1, samples.length, ctx.sampleRate)
      buffer.getChannelData(0).set(samples)
      this.strings.set(hz, buffer)
    }
    const source = ctx.createBufferSource(),
      wood = ctx.createBiquadFilter(),
      env = ctx.createGain()
    source.buffer = buffer
    source.playbackRate.setValueAtTime(1, t)
    source.playbackRate.exponentialRampToValueAtTime(slide, t + Math.min(0.29, duration * 0.6))
    wood.type = 'peaking'
    wood.frequency.value = 238
    wood.Q.value = 1.6
    wood.gain.value = 4.2
    env.gain.setValueAtTime(0, t)
    env.gain.linearRampToValueAtTime(peak, t + 0.003)
    env.gain.setTargetAtTime(0, t + duration * 0.47, duration * 0.092)
    source.connect(wood).connect(env).connect(channel)
    source.start(t)
    source.stop(t + duration)
    this.breath(3600, peak * 0.13, 0.035, delay, channel)
  }
  ambience() {
    if (this.silent || !this.background) return
    const t = this.context.currentTime
    if (t + 0.16 < this.beatAt) return
    const dt = Math.max(0, this.beatAt - t)
    const suite = suites[this.suite],
      beat = 60 / suite.bpm
    const bar = Math.floor(this.beat / 8) % 8,
      step = this.beat % 8
    const [strings, wood, boss, pulse] = this.buses
    const north = this.suite === 'north',
      west = this.suite === 'west',
      war = this.suite === 'wilds' || this.suite === 'mirror'
    const f = (n: number) => 130.8128 * 2 ** (n / 12)
    const root = f(suite.bars[bar][0][1])
    if (!step) {
      const wind = this.pan(strings, -0.25, 0.42, beat * 4)
      this.tone(root / 2, north ? 0.155 : 0.084, 4.6 * beat, dt, root * 0.496, 0.58, wind)
      this.tone(
        root * (north ? 1 : 2),
        north ? 0.12 : 0.043,
        4 * beat,
        dt,
        root * (north ? 0.988 : 2.012),
        0.48,
        wind,
      )
      this.breath(north ? 336 : 1300, north ? 0.49 : 0.068, beat * 4.5, dt, wind)
    }
    for (const [start, n] of suite.bars[bar]) {
      if (start !== step) continue
      const hz = f(n)
      const right = this.pan(strings, (bar % 2 ? 1 : -1) * 0.23)
      this.pluck(
        hz,
        (west ? 0.62 : north ? 0.32 : 0.47) * (step % 2 ? 0.76 : 1),
        dt,
        right,
        step === 5 ? 1.044 : 1,
      )
      if (west && !(step % 2)) this.bronze(hz * 1.5, dt, 0.64, this.pan(strings, 0.32))
      if (!west && !war && !step) this.tone(hz * 3, 0.072, 2.8, dt, hz * 3.018, 0.18, strings)
      if (war && n % 12 === 6) this.tone(f(7), 0.11, beat * 1.75, dt, f(7), 0.04, strings, 'triangle')
    }
    if (layers[this.scene][1]) {
      if (step % 4 === 0) this.drum(dt, war ? 0.48 : 0.21, wood)
      else if (step % 2 === 0 || (west && step === 7))
        this.wood(step === 6 ? 322 : 245, dt, 0.28, this.pan(wood, step === 2 ? 0.33 : -0.33))
    }
    if (layers[this.scene][2]) {
      if ((war ? [0, 2, 3, 5, 6] : [0, 3, 6]).includes(step)) this.drum(dt, step % 4 ? 0.35 : 0.56, boss)
      if (!step) this.bronze(root, dt, 0.84, boss)
    }
    if (war || layers[this.scene][3]) {
      const ch = this.pan(war ? wood : pulse, step % 2 ? 0.28 : -0.28)
      this.wood(740 + step * 42, dt, war ? 0.15 : 0.22, ch)
      if (this.suite === 'mirror') this.wood(926, dt + beat * 0.25, 0.1, ch)
      this.tone(106, 0.31, 0.25, dt, 47, 0.015, pulse)
      this.tone(143, 0.18, 0.16, dt + 0.13, 53, 0.01, pulse)
    }
    this.beat = (this.beat + 1) % 64
    this.beatAt = t + dt + beat * 0.5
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
    source.connect(filter).connect(volume).connect(this.channel)
    source.start(t, 0.07 + (from % 57) * 0.01)
    source.stop(t + duration + 0.01)
  }
  private call(id: keyof typeof voices, power: number) {
    const [duration, hz] = voices[id],
      t = duration / Math.min(4, this.pace)
    const note = (f: number, start: number, len: number, g: number, end = f, type: OscillatorType = 'sine') =>
      this.tone(f, g * power, t * len, t * start, end, 0.008, this.channel, type)
    switch (id) {
      case 'taotie':
        this.scrape(1700, 64, 0.92 * power, t, 0, 0.8)
        for (const k of [1, 1.96, 3.08, 4.18]) note(hz * k, 0, 1, 0.33 / k, hz * k * 0.72)
        break
      case 'fuzhu':
        for (const [i, k] of [1, 1.125, 1.5, 2, 2.25].entries())
          note(hz * k, i * 0.12, 0.51, 0.12, hz * k * 1.02)
        this.breath(1800, 0.14 * power, t)
        break
      case 'yinglong':
        note(hz, 0, 1, 0.35, 32, 'triangle')
        for (let i = 0; i < 6; i++) this.breath(7200 / (i + 1), 0.79 * power, t * 0.18, i * i * t * 0.031)
        this.scrape(250, 54, 1.1 * power, t)
        break
      case 'fox':
        this.pluck(hz, 0.51 * power, 0, this.channel, 1.48, t)
        note(hz * 3, 0.2, 0.8, 0.12, hz * 3.75)
        note(hz * 4, 0.26, 0.7, 0.073, hz * 3.72)
        break
      case 'fenghuang':
        for (const [i, k] of [1, 1.125, 1.25, 1.5, 1.667].entries()) {
          note(hz * k, i * 0.12, 0.52, 0.119, hz * k * 1.14)
          note(hz * k * 2, i * 0.12, 0.42, 0.039, hz * k * 2.28)
        }
        this.scrape(540, 2200, 0.43 * power, t)
        break
      case 'bifang':
        for (const n of [0, 0.045, 0.32, 0.49, 0.67, 0.85])
          this.breath(3600 + n * 1700, 0.87 * power, t * 0.12, n * t)
        note(hz, 0.07, 0.86, 0.43, 49, 'triangle')
        break
      case 'xuanwu':
        for (const k of [1, 2.05, 3.9]) note(hz * k, 0, 1, 0.42 / k, hz * k * 0.96)
        this.scrape(330, 93, 0.65 * power, t)
        break
      case 'qiongqi':
        note(hz, 0, 0.94, 0.19, 41, 'sawtooth')
        note(hz * 1.04, 0.12, 0.88, 0.14, 55, 'sawtooth')
        this.scrape(903, 4800, 0.68 * power, t, 0, 6)
        break
      case 'baize':
        for (const [i, k] of [1, 1.25, 1.5].entries()) {
          note(hz * k, 0.29 * i, 0.42, 0.19)
          note(hz * k * 2.72, 0.29 * i, 0.31, 0.046)
        }
        break
      case 'qilin':
        for (const k of [1, 1.25, 1.5, 2]) {
          note(hz * k, 0, 1, 0.15 / k)
          note(hz * k * 2.06, 0, 0.84, 0.044)
        }
    }
  }
  private print(id: string, power: number) {
    switch (soundOf(id)) {
      case 'jade':
        this.bronze(987, 0, 0.75 * power)
        this.bronze(1481, 0.108, 0.52 * power)
        break
      case 'drum':
        this.drum(0, 0.81 * power)
        this.drum(0.135, 0.54 * power)
        this.wood(137, 0.008, 0.32 * power)
        break
      case 'flute':
        this.breath(456, 0.48 * power, 0.5)
        this.tone(168, 0.34 * power, 0.58, 0, 145, 0.064, this.channel, 'triangle')
        this.tone(342, 0.11 * power, 0.51, 0.03, 293, 0.068)
        break
      case 'crane':
        this.scrape(1100, 2820, 0.25 * power, 0.27)
        this.tone(709, 0.17 * power, 0.32, 0, 1156, 0.021)
        this.tone(1280, 0.11 * power, 0.26, 0.17, 870)
        break
      case 'water':
        this.call('xuanwu', power * 0.85)
        this.bronze(120, 0.08, 0.57 * power)
        break
      case 'bolt':
        this.call('yinglong', power * 0.86)
        break
      case 'string':
        this.call('fox', power)
        break
      case 'bells':
        this.call('qilin', power)
        this.bronze(523, 0.045, power * 0.51)
        break
    }
  }
  private launch(kind: string, power: number) {
    if (Object.hasOwn(voices, kind)) return this.call(kind as keyof typeof voices, power)
    const seconds = 0.348 / this.pace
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
    if (Object.hasOwn(voices, kind)) {
      const f = voices[kind as keyof typeof voices][1]
      this.pluck(f, 0.47 * power, 0.01, this.channel, 0.94, 0.55)
      if (kind === 'qilin' || kind === 'baize' || kind === 'xuanwu') this.bronze(f, 0, 0.72 * power)
      if (kind === 'bifang' || kind === 'fenghuang') kind = 'fire'
      if (kind === 'qiongqi') kind = 'claw'
    }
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
  // A reversed noise envelope ends at the actual impact, regardless of speed.
  private inhale(hit: number) {
    const ctx = this.context
    const end = ctx.currentTime + hit
    const begin = end - Math.min(hit, 0.18 / this.pace)
    const noise = ctx.createBufferSource(),
      sweep = ctx.createBiquadFilter(),
      env = ctx.createGain()
    noise.buffer = this.air
    sweep.type = 'bandpass'
    sweep.frequency.setValueAtTime(270, begin)
    sweep.frequency.exponentialRampToValueAtTime(2800, end)
    sweep.Q.value = 0.9
    env.gain.setValueAtTime(0.001, begin)
    env.gain.exponentialRampToValueAtTime(0.35, end - 0.004)
    env.gain.linearRampToValueAtTime(0, end)
    noise.connect(sweep).connect(env).connect(this.channel)
    noise.start(begin)
    noise.stop(end)
  }
  private formation(tier: number, flash: number) {
    if (!tier) return
    const dt = 1 / this.pace
    // Reuse the existing room impulse. Even the fifth tier schedules fewer
    // partials than the previous revelation and its five separate chimes.
    for (const hz of [196, 293.665, 392]) this.tone(hz, 0.094, 0.52 * dt, 0, hz, 0.013)
    if (tier >= 2) this.drum(0.045 * dt, 0.61)
    if (tier >= 3)
      for (let i = 0; i < 5; i++) this.pluck(stopScale[i], 0.16, i * 0.045 * dt, this.channel, 1.014, 0.54)
    if (tier >= 4) {
      const strike = flash * dt
      this.inhale(strike)
      this.bronze(261.626, strike, 0.85)
      this.bronze(392, strike + 0.036 * dt, 0.49)
    }
    if (tier >= 5) {
      this.tone(48, 0.17, 1.74 * dt, 0, 49, 0.122)
      this.tone(73, 0.083, 1.28 * dt, 0.02, 73.5, 0.105)
    }
  }
  play: Sound = (name, id, power = 1, position) => {
    if (this.silent) return
    const speed = this.pace
    this.channel = this.pan(
      this.effects,
      position?.from ?? 0,
      position?.to,
      (position?.seconds ?? 0.18) / speed,
    )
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
      case 'listen':
        this.print(id!, power)
        break
      case 'reveal': {
        const f = this.veil.frequency,
          t = this.context.currentTime
        f.cancelScheduledValues(t)
        f.setTargetAtTime(Math.min(20000, this.context.sampleRate * 0.45), t, 0.009)
        stopScale.forEach((hz, i) => this.pluck(hz, 0.28, (i * 0.024) / speed, this.channel, 1.015, 0.58))
        for (const hz of [261.6, 392, 523.3]) this.bronze(hz, 0.06, 0.48)
        break
      }
      case 'spin': {
        const run = (power === 1 ? 0.525 : 0.58 + (power - 1) * 0.145) / speed
        this.bronze(149, 0.014, 0.46)
        this.breath(2700, 0.36, 0.07)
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
      case 'gear':
        this.bronze(490, 0, 0.36)
        this.wood(312, 0.045)
        this.bronze(735, 0.078, 0.25)
        break
      case 'slip':
        this.breath(4100, 0.55, 0.2)
        this.tone(1420, 0.13, 0.16, 0, 290)
        this.wood(140, 0.11)
        break
      case 'land': {
        const p = parts[id!]
        const hz = { metal: 330, wood: 196, fire: 294, earth: 146, water: 220, wild: 392 }[p.element]
        this.wood(hz * 0.72, 0, power)
        this.tone(174, 0.56 * power, 0.28, 0, 44)
        this.tone(84, 0.37 * power, 0.54, 0.004, 36)
        this.breath(630, 0.62 * power, 0.22)
        this.wood(152, 0.039 / speed, 0.49 * power)
        this.breath(3400, 0.29 * power, 0.085, 0.011)
        this.bronze(position?.note ?? stopScale[0], 0.023, 0.47)
        break
      }
      case 'formation':
        this.formation(power, position?.seconds ?? 0.762)
        break
      case 'inhale':
        this.inhale((position?.seconds ?? 0.3) / speed)
        break
      case 'suspense': {
        const span = power / speed
        const t = this.context.currentTime + Math.max(0, span - 0.68 / speed)
        const f = this.veil.frequency,
          open = Math.min(20000, this.context.sampleRate * 0.45)
        f.cancelScheduledValues(t)
        f.setValueAtTime(open, t)
        f.exponentialRampToValueAtTime(320, t + 0.18 / speed)
        f.setValueAtTime(320, t + 0.68 / speed)
        // Fallback release also covers an interrupted animation queue.
        f.exponentialRampToValueAtTime(open, t + 0.74 / speed)
        for (const [i, offset] of [0, 0.19, 0.34, 0.465, 0.57].entries())
          this.drum(Math.max(0, span - (0.68 - offset) / speed), 0.34 + 0.115 * i)
        break
      }
      case 'beat': {
        const hz = Math.min(6000, stepFrequency(power))
        const strength = id === 'part' ? 0.78 : 1
        this.tone(hz * 1.007, 0.22 * strength, 0.4 / Math.max(1, speed), 0, hz)
        this.tone(hz * 2.002, 0.061 * strength, 0.22, 0.003, hz * 2)
        if (id === 'part' || id === 'repeat') this.wood(190 + 33 * power, 0, 0.36)
        if (id === 'repeat') this.wood(219 + 33 * power, 0.032 / speed, 0.27)
        if (id === 'sky' || id === 'relic') this.bronze(hz, 0.008 / speed, 0.69)
        if (id === 'sky') this.scrape(3700, 240, 0.4, 0.48 / speed, 0, 2)
        if (id === 'counter' || id === 'strike') this.drum(0, 0.46)
        break
      }
      case 'seal':
      case 'evolve':
        this.drum()
        this.bronze(196)
        this.bronze(392, 0.1)
        break
      case 'chain':
        this.scrape(4800, 160, 0.53, 0.24 / speed, 0.04, 2)
        this.drum(0.16 / speed, 0.92)
        for (const [i, hz] of [810, 1210, 990, 1570].entries())
          this.bronze(hz, (0.14 + i * 0.042) / speed, 0.43)
        break
      case 'dusk':
        this.scrape(180, 3600, 0.32, 0.42 / speed, 0, 3)
        this.bronze(293, 0.19 / speed, 0.44)
        break
      case 'unlock':
        this.wood(297, 0, 0.55)
        this.wood(490, 0.026, 0.38)
        break
      case 'lock':
        this.drum(0.015, 0.45)
        this.wood(375)
        this.wood(269, 0.046)
        this.bronze(660, 0.014, 0.52)
        this.breath(5600, 0.52, 0.055)
        this.tone(1398, 0.2, 0.19, 0.005, 1120)
        break
      case 'draw':
        this.scrape(540, 3450, 0.29, 0.106 / speed, 0.008, 1.4)
        this.breath(1300, 0.18, 0.16 / speed, 0.027 / speed)
        break
      case 'card':
        this.wood(243, 0, 0.63)
        this.breath(3700, 0.34, 0.075)
        for (let i = 0; i < 3; i++) this.breath(2900 + i * 1030, 0.15, 0.045, (0.104 + i * 0.046) / speed)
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
        for (let i = 0; i < 5; i++)
          this.pluck(stopScale[i], 0.41, (i * 0.078) / speed, this.channel, 1.01, 0.92)
        this.scrape(4600, 305, 0.45, 0.34 / speed, 0.245 / speed, 1)
        this.wood(277, 0.57 / speed, 0.32)
        break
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
let scene: MusicScene = 'scroll'
let suite: SuiteId = 'south'
export function setMusic(next: MusicScene, score: SuiteId = 'south') {
  scene = next
  suite = score
  audio?.setMusic(next, score)
}
export function unlockAudio(options: Options) {
  if (!window.AudioContext) return
  if (!context) {
    context = new AudioContext()
    audio = new Instruments(context)
    audio.mix(options)
    audio.setMusic(scene, suite)
    audio.ambience()
    window.setInterval(() => {
      if (context?.state === 'running') audio?.ambience()
    }, 93)
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) void context?.suspend()
      else void context?.resume()
    })
  }
  if (context.state === 'suspended') void context.resume()
}
export const sound: Sound = (...args) => audio?.play(...args)
export const mix = (prefs: Options) => audio?.mix(prefs)
