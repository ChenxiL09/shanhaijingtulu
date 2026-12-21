// Always work from the lossless originals, never from the previous render.
import { cpSync, existsSync, readdirSync, readFileSync, renameSync } from 'node:fs'
import { resolve, dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const original = join(root, 'art-backup')
const art = join(root, 'public/art')
const flag = process.argv[2]
if (flag === '--backup') {
  if (existsSync(original) || existsSync(join(art, 'fibres.webp')))
    throw Error('保留原备份。请从原版素材目录创建新备份。')
  cpSync(art, original, { recursive: true, preserveTimestamps: true })
  for (const name of readdirSync(art, { recursive: true }).filter((f) => f.endsWith('.webp')))
    if (!readFileSync(join(art, name)).equals(readFileSync(join(original, name)))) throw Error(name)
  console.log('原图逐字节核对完成')
  process.exit(0)
}
if (!existsSync(join(original, 'parts/sheep.webp')))
  throw Error('缺少 art-backup。仅可对未处理的原版执行 --backup。')
const files = readdirSync(original, { recursive: true })
  .filter((f) => /^(parts\/|spirits\/|foes\/|land[234]?\.|beast\.)/.test(f) && f.endsWith('.webp'))
  .sort()
if (flag === '--restore') {
  for (const f of files) cpSync(join(original, f), join(art, f))
  // fibres.webp is generated for the UI and has no original to restore.
  console.log('已还原', files.length, '张原图')
  process.exit(0)
}
const clamp = (n) => Math.min(1, Math.max(0, n))
const byte = (n) => Math.round(clamp(n / 255) * 255)
const mix = (x, y, w) => x + (y - x) * w
const smooth = (v, a, b) => {
  const x = clamp((v - a) / (b - a))
  return x * x * (3 - 2 * x)
}
const ink = [26, 23, 20],
  paper = [232, 222, 198]
const strength = Number(process.env.PRINT_STRENGTH ?? 0.84)
if (!(strength >= 0 && strength <= 1)) throw Error('PRINT_STRENGTH 范围为 0 至 1')
let seed = 1821
const grain = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296 - 0.5

// The open metal neck of the ram is visible even on the small slot icon.
// A carved tuft goes over the socket, below the assembled head.
const mane = Buffer.from(`<svg width="516" height="390" xmlns="http://www.w3.org/2000/svg">
<g fill="#ded0b3" stroke="#382b1d" stroke-linejoin="round" stroke-width="1.5">
<path d="M354 75Q392 59 389 23Q405 40 411 39Q433 27 425 10Q452 29 464 28Q489 35 479 57Q475 73 477 81 492 105Q469 102 456 79L470 112Q431 101 424 72L419 96Q401 88 402 60Q379 85 354 75Z"/>
<path d="M368 72Q417 51 401 17Q433 36 414 65Q438 51 435 26Q466 43 470 69L452 53Q452 89 484 111Q438 98 434 59Q416 84 418 93Q403 83 407 61Q396 76 368 72Z" fill="#caba9f"/>
<path d="M381 67Q412 57 408 33M444 39Q450 80 462 91M431 42L415 78M463 41L478 59M458 70L472 88M469 70L482 93" fill="none" stroke-width="1.45"/>
<path d="M383 59Q400 83 388 98L409 85Q416 115 431 119L433 97 468 113 446 87Q415 62 383 59Z" stroke="#806748" stroke-width=".8"/>
<path d="M396 63Q422 82 419 110M411 72Q442 85 455 103M405 72L402 90M417 81L427 106" stroke-width=".95" fill="none"/>
${Array.from({ length: 18 }, (_, i) => `<path stroke-width="${i % 3 ? 0.86 : 1.3}" stroke="${i % 4 ? '#82674d' : '#f5eace'}" fill="none" d="M${397 + 4 * i} ${32 + (i % 5) * 3}q${19 - i} 16 ${(i - 8) * 2} ${28 + i}t${(i - 8) * 2} ${12 + (i % 6)}"/>`).join('')}
</g></svg>`)

async function sprite(name) {
  const input = sharp(join(original, name)).ensureAlpha()
  const base =
    name === 'parts/sheep.webp'
      ? sharp(
          await input
            .composite([{ input: mane }])
            .png()
            .toBuffer(),
        )
      : input
  const {
    data,
    info: { width: w, height: h },
  } = await base.raw().toBuffer({ resolveWithObject: true })
  const raw = { width: w, height: h, channels: 4 }
  const filtered = await sharp(data, { raw }).median(3).raw().toBuffer()
  const out = Buffer.alloc(data.length)
  const luma = (p, i) => p[i] * 0.27 + p[i + 1] * 0.61 + p[i + 2] * 0.12
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = (x + y * w) * 4
      const a = data[i + 3]
      const nb = [i - 4, i + 4, i - w * 4, i + w * 4]
      const maxA = Math.max(a, ...nb.map((t) => data[t + 3] || 0))
      if (maxA < 32) continue
      const l = luma(data, i)
      const edge = Math.abs(l - luma(filtered, i))
      const blend = 0.42 * (1 - smooth(edge, 12, 58)) + 0.05
      const flat = mix(l, luma(filtered, i), blend)
      const contour =
        nb.reduce((sum, t) => sum + ((data[t + 3] ?? 0) > 145 ? luma(data, t) - flat : 0), 0) / 4
      const cut = Math.max(0, contour) * 0.48
      const tone = clamp((flat - 13 - cut) / 224)
      const level = mix(tone, Math.round(tone * 10) / 10, 0.44)
      const dr = data[i] - l,
        db = data[i + 2] - l
      const tint =
        dr > 32 && db < 0
          ? [184, 52, 35]
          : dr < -7
            ? db > 2
              ? [73, 118, 150]
              : [46, 89, 85]
            : db < -18
              ? [158, 99, 56]
              : paper
      const chroma = clamp(Math.max(Math.abs(dr), Math.abs(db)) / 85)
      const print = grain() * 5 + (level < 0.5 && (x + 2 * y) % 7 === 0 ? -6 : 0)
      for (let k = 0; k < 3; k++) {
        const v = mix(data[i + k], filtered[i + k], blend)
        const neutral = mix(ink[k], paper[k], level)
        const pigment = mix(neutral, tint[k], chroma * 0.31) + (v - flat) * 0.44
        const color = mix(v, pigment + print, strength)
        out[i + k] = byte(mix(ink[k], color, smooth(a, 55, 192)))
      }
      const foot =
        name === 'spirits/taotie.webp'
          ? 1 - smooth(y / h, 0.852, 0.961) * (0.62 + 0.38 * smooth(Math.abs(x / w - 0.5), 0.14, 0.44))
          : 1
      out[i + 3] = byte(Math.max(255 * smooth(a, 26, 248), maxA * 0.4) * foot)
    }
  return sharp(out, { raw })
}

// Two dry ridgelines. Only the lower banks retain the fine original hatching.
const landInks = [
  [
    [213, 215, 193],
    [72, 111, 95],
    [46, 72, 67],
  ],
  [
    [230, 204, 161],
    [158, 99, 56],
    [104, 58, 36],
  ],
  [
    [142, 158, 161],
    [60, 81, 94],
    [33, 43, 55],
  ],
  [
    [103, 80, 65],
    [107, 49, 36],
    [26, 23, 20],
  ],
]
async function landscape(name) {
  const idx = ['land.webp', 'land2.webp', 'land3.webp', 'land4.webp'].indexOf(name)
  const [sky, far, near] = landInks[idx]
  const {
    data,
    info: { width: w, height: h },
  } = await sharp(join(original, name)).removeAlpha().blur(0.75).raw().toBuffer({ resolveWithObject: true })
  const ridge = (u, n) =>
    0.32 +
    0.16 * n +
    0.07 * Math.sin(13 * u + idx + n) +
    0.061 * Math.sin(u * 27 - idx * 7 + n) +
    0.033 * Math.cos(74 * u + n * 3) +
    0.014 * Math.sin(211 * u) +
    0.007 * Math.sin(376 * u) +
    0.004 * Math.sin(963 * u)
  for (let x = 0; x < w; x++) {
    const u = x / w,
      a = ridge(u, 0),
      b = ridge(u, 1)
    for (let y = 0; y < h; y++) {
      const v = y / h,
        i = 3 * (x + y * w),
        l = (data[i] * 0.26 + data[i + 1] * 0.61 + data[i + 2] * 0.13) / 255
      const fog = clamp(0.29 + 0.6 * Math.sin(v * 3.5) + 0.07 * Math.cos(u * 14 + v * 45))
      const n = grain() * 8 + Math.sin(v * 113 + u * 15) * 1.8
      for (let k = 0; k < 3; k++) {
        let c = mix(near[k], sky[k], idx === 3 ? 0.19 + 0.56 * fog : 0.72 + 0.27 * fog)
        if (v > a) c = mix(c, far[k], (0.35 + 0.08 * l) * (1 - smooth(v, 0.32, 0.62)))
        if (v > b) c = mix(c, near[k], (0.29 + 0.29 * l) * (1 - smooth(v, 0.48, 0.74)))
        const detail = mix(near[k], sky[k], Math.round(9 * l) / 9)
        data[i + k] = byte(mix(c, detail, smooth(v, 0.55, 0.79) * 0.75) + n)
      }
    }
  }
  return sharp(data, { raw: { width: w, height: h, channels: 3 } })
}

for (const name of files) {
  const img = await (name.startsWith('land') ? landscape(name) : sprite(name))
  const target = join(art, name)
  await img.webp({ quality: 91, alphaQuality: 96, effort: 4 }).toFile(target + '.temp')
  renameSync(target + '.temp', target)
}
const noise = Buffer.alloc(512 * 512)
for (let i = 0; i < noise.length; i++) noise[i] = byte(138 + grain() * 138)
for (let i = 0; i < 4800; i++) {
  const x = Math.floor((grain() + 0.5) * 512),
    y = Math.floor((grain() + 0.5) * 512),
    d = grain(),
    v = grain() > 0 ? 230 : 24
  for (let k = 0; k < 22; k++) noise[((y + Math.round(k * d)) & 511) * 512 + ((x + k) & 511)] = v
}
await sharp(noise, { raw: { width: 512, height: 512, channels: 1 } })
  .webp({ quality: 84 })
  .toFile(join(art, 'fibres.webp'))
console.log('套印完成', files.length, '张原图及一张纤维纹理，强度', strength)
