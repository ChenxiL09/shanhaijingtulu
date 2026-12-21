import { cpSync, existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import sharp from 'sharp'
const backup = 'art-backup/v1.2.0',
  out = 'public/art'
const list = (root) =>
  readdirSync(root, { recursive: true })
    .filter((p) => p.endsWith('.webp'))
    .sort()
if (!existsSync(backup)) {
  if ((await sharp(out + '/beast.webp').metadata()).width <= 900) throw Error('需从 v1.2.0 原图创建备份')
  cpSync(out, backup, { recursive: true, preserveTimestamps: true })
  for (const f of list(out))
    if (!readFileSync(join(out, f)).equals(readFileSync(join(backup, f)))) throw Error('备份不完整 ' + f)
}
let bytes = 0
for (const f of list(backup)) {
  if (/^(cards|items)\//.test(f)) continue
  const [width, quality] = f.startsWith('land')
    ? [1600, 78]
    : f === 'beast.webp'
      ? [900, 80]
      : f.startsWith('foes/')
        ? [632, 80]
        : f.startsWith('parts/')
          ? [350, 80]
          : f.startsWith('spirits/')
            ? [740, 80]
            : f.includes('wheel')
              ? [320, 79]
              : f === 'fibres.webp'
                ? [256, 65]
                : [768, 74]
  const b = await sharp(join(backup, f))
    .resize({ width, withoutEnlargement: true })
    .webp({ quality, alphaQuality: 80, effort: 5, smartSubsample: true })
    .toBuffer()
  writeFileSync(join(out, f), b)
  bytes += b.length
}
console.log('WebP', bytes)
