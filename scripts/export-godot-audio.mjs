import { mkdirSync, writeFileSync } from 'node:fs'
import { resolve, dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'
import { createServer } from 'vite'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const outDir = join(root, 'godot/assets/audio')
const musicDir = join(outDir, 'music')
const sfxDir = join(outDir, 'sfx')
mkdirSync(musicDir, { recursive: true })
mkdirSync(sfxDir, { recursive: true })

// Start ephemeral Vite server so we can import the live TS audio synthesizer in Chrome.
const server = await createServer({ root, server: { port: 0, strictPort: false }, logLevel: 'error' })
await server.listen()
const addr = server.httpServer.address()
const url = `http://127.0.0.1:${addr.port}/`

const browser = await chromium.launch(
  process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' },
)

function encodeWav(channels, sampleRate) {
  const numChannels = channels.length
  const frames = channels[0].length
  const buffer = Buffer.alloc(44 + frames * numChannels * 2)
  buffer.write('RIFF', 0)
  buffer.writeUInt32LE(36 + frames * numChannels * 2, 4)
  buffer.write('WAVE', 8)
  buffer.write('fmt ', 12)
  buffer.writeUInt32LE(16, 16)
  buffer.writeUInt16LE(1, 20)
  buffer.writeUInt16LE(numChannels, 22)
  buffer.writeUInt32LE(sampleRate, 24)
  buffer.writeUInt32LE(sampleRate * numChannels * 2, 28)
  buffer.writeUInt16LE(numChannels * 2, 32)
  buffer.writeUInt16LE(16, 34)
  buffer.write('data', 36)
  buffer.writeUInt32LE(frames * numChannels * 2, 40)
  let off = 44
  for (let i = 0; i < frames; i++) {
    for (let c = 0; c < numChannels; c++) {
      const s = Math.max(-1, Math.min(1, channels[c][i]))
      buffer.writeInt16LE(s < 0 ? s * 0x8000 : s * 0x7fff, off)
      off += 2
    }
  }
  return buffer
}

try {
  const page = await browser.newPage()
  await page.goto(url)
  await page.waitForTimeout(300)

  const sfxList = [
    { name: 'spin', fn: 'play', args: ['spin', null, 3], dur: 0.7 },
    { name: 'wind', fn: 'play', args: ['wind'], dur: 0.35 },
    { name: 'tooth', fn: 'play', args: ['tooth', null, 2], dur: 0.25 },
    { name: 'land', fn: 'play', args: ['land', 'tiger', 1.0], dur: 0.45 },
    { name: 'land_heavy', fn: 'play', args: ['land', 'dragon', 1.25], dur: 0.5 },
    { name: 'lock', fn: 'play', args: ['lock'], dur: 0.35 },
    { name: 'unlock', fn: 'play', args: ['unlock'], dur: 0.3 },
    { name: 'card', fn: 'play', args: ['card', 'nudge'], dur: 0.4 },
    { name: 'suspense', fn: 'play', args: ['suspense', null, 1.15], dur: 1.3 },
    { name: 'reveal', fn: 'play', args: ['reveal'], dur: 0.8 },
    { name: 'revelation', fn: 'play', args: ['revelation'], dur: 1.4 },
    { name: 'harmony', fn: 'play', args: ['harmony', null, 3], dur: 0.9 },
    { name: 'seal', fn: 'play', args: ['seal'], dur: 0.7 },
    { name: 'devour', fn: 'play', args: ['devour'], dur: 0.9 },
    { name: 'evolve', fn: 'play', args: ['evolve'], dur: 1.0 },
    { name: 'slip', fn: 'play', args: ['slip'], dur: 0.5 },
    { name: 'gear', fn: 'play', args: ['gear'], dur: 0.4 },
    { name: 'select', fn: 'play', args: ['select'], dur: 0.18 },
    { name: 'hover', fn: 'play', args: ['hover'], dur: 0.15 },
    { name: 'begin', fn: 'play', args: ['begin'], dur: 0.9 },
    { name: 'travel', fn: 'play', args: ['travel'], dur: 0.5 },
    { name: 'won', fn: 'play', args: ['won'], dur: 1.8 },
    { name: 'lost', fn: 'play', args: ['lost'], dur: 1.5 },
    { name: 'stage', fn: 'play', args: ['stage'], dur: 1.2 },
    { name: 'revive', fn: 'play', args: ['revive'], dur: 1.2 },
    { name: 'chain', fn: 'play', args: ['chain'], dur: 0.8 },
    { name: 'beat_part', fn: 'play', args: ['beat', 'part', 0], dur: 0.45 },
    { name: 'beat_relic', fn: 'play', args: ['beat', 'relic', 2], dur: 0.5 },
    { name: 'beat_seal', fn: 'play', args: ['beat', 'seal', 4], dur: 0.8 },
    { name: 'beat_counter', fn: 'play', args: ['beat', 'counter', 3], dur: 0.6 },
    { name: 'beat_sky', fn: 'play', args: ['beat', 'sky', 5], dur: 0.8 },
    { name: 'repel', fn: 'play', args: ['repel', 'metal', 0.9], dur: 0.55 },
    { name: 'impact_claw', fn: 'play', args: ['impact', 'claw', 1.0], dur: 0.65 },
    { name: 'impact_fire', fn: 'play', args: ['impact', 'fire', 1.1], dur: 0.8 },
    { name: 'impact_water', fn: 'play', args: ['impact', 'water', 1.1], dur: 0.85 },
    { name: 'impact_wood', fn: 'play', args: ['impact', 'wood', 1.0], dur: 0.75 },
    { name: 'impact_metal', fn: 'play', args: ['impact', 'metal', 1.1], dur: 0.8 },
    { name: 'impact_earth', fn: 'play', args: ['impact', 'earth', 1.15], dur: 0.85 },
    { name: 'impact_yinglong', fn: 'play', args: ['impact', 'yinglong', 1.25], dur: 1.1 },
    { name: 'impact_fuzhu', fn: 'play', args: ['impact', 'fuzhu', 1.2], dur: 1.1 },
    { name: 'impact_taotie', fn: 'play', args: ['impact', 'taotie', 1.25], dur: 1.1 },
    { name: 'impact_fox', fn: 'play', args: ['impact', 'fox', 1.2], dur: 1.1 },
    { name: 'cast_fire', fn: 'play', args: ['cast', 'fire', 1.0], dur: 0.65 },
    { name: 'cast_water', fn: 'play', args: ['cast', 'water', 1.0], dur: 0.7 },
    { name: 'cast_wood', fn: 'play', args: ['cast', 'wood', 1.0], dur: 0.6 },
    { name: 'cast_metal', fn: 'play', args: ['cast', 'metal', 1.0], dur: 0.65 },
    { name: 'cast_earth', fn: 'play', args: ['cast', 'earth', 1.0], dur: 0.65 },
    { name: 'cast_taotie', fn: 'play', args: ['cast', 'taotie', 1.0], dur: 0.85 },
    { name: 'cast_fuzhu', fn: 'play', args: ['cast', 'fuzhu', 1.0], dur: 0.85 },
    { name: 'cast_yinglong', fn: 'play', args: ['cast', 'yinglong', 1.0], dur: 0.9 },
    { name: 'cast_fox', fn: 'play', args: ['cast', 'fox', 1.0], dur: 0.85 },
    { name: 'synth_1', fn: 'synthTier', args: [1], dur: 0.7 },
    { name: 'synth_2', fn: 'synthTier', args: [2], dur: 0.95 },
    { name: 'synth_3', fn: 'synthTier', args: [3], dur: 1.2 },
    { name: 'synth_4', fn: 'synthTier', args: [4], dur: 1.6 },
    { name: 'synth_5', fn: 'synthTier', args: [5], dur: 2.0 },
  ]

  const rate = 22050 // Compact, crisp offline SFX & music stems (keep repo tidy!)
  if (process.env.MUSIC_ONLY !== '1') {
  for (const s of sfxList) {
    const data = await page.evaluate(
      async ({ item, sr }) => {
        const { Instruments } = await import('/src/ui/audio.ts')
        const ctx = new OfflineAudioContext(1, Math.ceil(sr * item.dur), sr)
        const inst = new Instruments(ctx)
        inst.mix({ mute: false, music: false, speed: 1, master: 100, effects: 100 })
        if (item.fn === 'synthTier') {
          if (typeof inst.harmonyTier === 'function') inst.harmonyTier(item.args[0])
          else inst.play('revelation', undefined, item.args[0])
        } else {
          inst.play(item.args[0], item.args[1] ?? undefined, item.args[2] ?? 1)
        }
        const buf = await ctx.startRendering()
        const arr = buf.getChannelData(0)
        return Array.from(arr)
      },
      { item: s, sr: rate },
    )
    writeFileSync(join(sfxDir, `${s.name}.wav`), encodeWav([Float32Array.from(data)], rate))
  }
  console.log(`Rendered ${sfxList.length} SFX WAVs`)
  }

  // Render 5 music suites (3 synchronized intensity scenes per suite)
  const suiteIds = ['south', 'west', 'north', 'wilds', 'mirror']
  const sceneList = ['scroll', 'battle', 'climax']
  const musicRate = 22050
  for (const suiteId of suiteIds) {
    for (const scene of sceneList) {
      const wavData = await page.evaluate(
        async ({ sid, sc, sr }) => {
          const { Instruments } = await import('/src/ui/audio.ts')
          const { suites } = await import('/src/ui/audioScore.ts')
          const suite = suites[sid]
          const seconds = (16 * 60) / suite.bpm
          const ctx = new OfflineAudioContext(2, Math.ceil(sr * seconds), sr)
          const inst = new Instruments(ctx)
          inst.mix({ mute: false, music: true, speed: 1, master: 100, effects: 0 })
          inst.setMusic(sc, sid)
          // Schedule beats across the loop
          const step = 60 / suite.bpm / 2
          for (let t = 0; t < seconds; t += step) {
            ctx.suspend(t).then(() => {
              inst.ambience()
              ctx.resume()
            })
          }
          const buf = await ctx.startRendering()
          return [Array.from(buf.getChannelData(0)), Array.from(buf.getChannelData(1))]
        },
        { sid: suiteId, sc: scene, sr: musicRate },
      )
      writeFileSync(
        join(musicDir, `${suiteId}_${scene}.wav`),
        encodeWav([Float32Array.from(wavData[0]), Float32Array.from(wavData[1])], musicRate),
      )
    }
  }
  console.log(`Rendered ${suiteIds.length * sceneList.length} music loop WAVs`)
} finally {
  await browser.close()
  await server.close()
}
