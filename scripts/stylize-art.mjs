// Always work from the lossless originals, never from the previous render.
import { cpSync, mkdirSync, existsSync, readdirSync, readFileSync, renameSync } from 'node:fs'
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
  .filter((f) => /^(parts\/|spirits\/|foes\/|beast\.)/.test(f) && f.endsWith('.webp'))
  .sort()
if (flag === '--restore') {
  for (const f of files) cpSync(join(original, f), join(art, f))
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
  // Preserve registration and the transparent source. Leave room inside the
  // existing frame for the lower outline on tightly cropped originals.
  const pad = 5
  const {
    data,
    info: { width: w, height: h },
  } = await base.raw().toBuffer({ resolveWithObject: true })
  const raw = { width: w, height: h, channels: 4 }
  const luma = (p, i) => p[i] * 0.26 + p[i + 1] * 0.62 + p[i + 2] * 0.12
  let color = data
  for (let n = 0; n < 2; n++) {
    const median = await sharp(color, { raw }).median(3).raw().toBuffer()
    const smoothColor = Buffer.from(color)
    for (let y = 1; y < h - 1; y++)
      for (let x = 1; x < w - 1; x++) {
        const i = (y * w + x) * 4
        if (color[i + 3] < 32) continue
        const gradient =
          Math.abs(luma(color, i + 4) - luma(color, i - 4)) +
          Math.abs(luma(color, i + w * 4) - luma(color, i - w * 4))
        const a = (1 - 0.82 * smooth(gradient, 65, 181)) * smooth(median[i + 3], 90, 200)
        for (let c = 0; c < 3; c++) smoothColor[i + c] = byte(mix(color[i + c], median[i + c], a))
      }
    color = smoothColor
  }
  const out = Buffer.alloc(data.length)
  const light = [255, 242, 199],
    ink = [20, 20, 24],
    cold = [27, 30, 40]
  const levels = [36, 78, 132, 186, 237]
  const kernel = []
  for (let dy = -4; dy <= 4; dy++)
    for (let dx = -4; dx <= 4; dx++) {
      const edge = clamp(4.04 + (dx + dy) * 0.116 - Math.hypot(dx, dy))
      if (edge > 0) kernel.push([dx, dy, edge])
    }
  function alpha(x, y) {
    return x >= 0 && y >= 0 && x < w && y < h ? data[4 * (y * w + x) + 3] / 255 : 0
  }
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4
      let a = smooth(alpha(x, y), 0.19, 0.89),
        edge = a
      if (a < 0.999)
        for (let k = 0; k < kernel.length; k++) {
          const [dx, dy, r] = kernel[k]
          edge = Math.max(edge, smooth(alpha(x - dx, y - dy), 0.29, 0.76) * r)
          if (edge >= 1) break
        }
      if (edge < 0.01) continue
      const lum = luma(color, i)
      const tone = levels[Math.min(4, Math.floor(lum / 51))]
      const rim = (1 - 0.55 * alpha(x - 1, y - 1) - 0.45 * alpha(x - 2, y - 1)) * 0.73
      let grad = 0
      if (a > 0.01 && x > 1 && x < w - 2 && y > 1 && y < h - 2)
        grad =
          Math.max(luma(color, i - 8), luma(color, i + 8), luma(color, i - 8 * w), luma(color, i + 8 * w)) -
          lum
      const contour = smooth(grad, 48, 125) * 0.84
      for (let c = 0; c < 3; c++) {
        const pigment = mix(tone, lum, 0.12) + (color[i + c] - lum) * 1.18
        const body = mix(cold[c], pigment, smooth(lum, 8, 72))
        out[i + c] = byte(mix(ink[c], mix(mix(body, ink[c], contour), light[c], rim), a / edge))
      }
      out[i + 3] = byte(255 * edge)
    }
  // A narrow clear gutter keeps the edge from hitting the texture boundary.
  return sharp(out, { raw })
    .resize(w - 2 * pad, h - 2 * pad, { fit: 'fill' })
    .extend({ top: pad, bottom: pad, left: pad, right: pad, background: '#00000000' })
}
const panels = []
const length = 144
for (const [i, name] of files.entries()) {
  const spriteImage = await sprite(name)
  const target = join(art, name)
  const width = name.startsWith('parts/')
    ? 354
    : name.startsWith('foes/')
      ? 632
      : name.startsWith('spirits/')
        ? 740
        : 900
  const outlined = await spriteImage.png().toBuffer()
  await sharp(outlined)
    .resize({ width, withoutEnlargement: true })
    .webp({ quality: 81, alphaQuality: 83, effort: 5, smartSubsample: true })
    .toFile(target + '.temp')
  renameSync(target + '.temp', target)
  const col = i % 5,
    row = Math.floor(i / 5)
  for (const [side, file] of [join(original, name), target].entries()) {
    const image = await sharp(file)
      .resize(length - 5, 114, { fit: 'contain', background: '#00000000' })
      .png()
      .toBuffer()
    panels.push({ input: image, top: row * length + 2, left: (col * 2 + side) * length + 2 })
  }
  const label = Buffer.from(
    '<svg xmlns="http://www.w3.org/2000/svg" width="288" height="24"><rect width="286" height="24" fill="#202633"/><text x="144" y="16" text-anchor="middle" font-size="13" fill="#faf0d8" font-family="monospace">' +
      name.slice(0, -5) +
      '</text></svg>',
  )
  panels.push({ input: label, top: row * length + 119, left: col * length * 2 })
}
const folder = join(root, 'docs/v2.0重制/截图')
mkdirSync(folder, { recursive: true })
await sharp({
  create: {
    width: 10 * length,
    height: Math.ceil(files.length / 5) * length,
    channels: 3,
    background: '#e5dfcf',
  },
})
  .composite(panels)
  .png({ palette: true, colours: 256 })
  .toFile(join(folder, 'ink-anime-对比.png'))
console.log('原图在左，重制在右', files.length, '张')
