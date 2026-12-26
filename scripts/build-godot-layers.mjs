// Authoring coordinates are pixels of the unscaled painting. Only write inside assets/depth.
import assert from 'node:assert/strict'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const root = fileURLToPath(new URL('../godot/', import.meta.url))
const config = join(root, 'data/depth_visuals.json')
const previous = readFileSync(config, 'utf8')
const profiles = JSON.parse(previous)
const check = process.argv.includes('--check')
const padding = 6

// id, parent, joint, free end, depth, draw order, painted silhouette, hidden overlap
const deer = [
  ['body', 'root', [515, 318], [514, 225], 0, 30, null, 22],
  [
    'neck',
    'body',
    [604, 245],
    [630, 155],
    8,
    40,
    'M485 169L519 162L553 121L591 114L632 123L692 163L720 265L688 292Q638 222 591 220L541 242L486 208Z',
    16,
  ],
  [
    'head',
    'neck',
    [636, 154],
    [719, 153],
    28,
    60,
    'M597 105L630 112L659 80L736 122V188L681 177L666 163L637 161L620 144L614 129Z',
    13,
  ],
  [
    'tail_far',
    'body',
    [453, 246],
    [26, 248],
    -42,
    5,
    'M0 144H387L467 230L455 248L396 266L343 305L232 353L0 369Z',
    38,
  ],
  [
    'horn_far',
    'head',
    [656, 120],
    [507, 34],
    -30,
    10,
    'M398 0H689L701 136L662 116L624 97L525 116L434 109L398 72Z',
    13,
  ],
  [
    'leg_back_far',
    'root',
    [458, 328],
    [480, 466],
    -22,
    15,
    'M389 378L436 343L475 315L509 339L488 400L512 491H382Z',
    19,
  ],
  [
    'leg_front_far',
    'root',
    [647, 309],
    [712, 471],
    -22,
    16,
    'M615 330L636 311L670 298L673 335L751 482H665L643 375Z',
    17,
  ],
  [
    'leg_back',
    'root',
    [424, 311],
    [341, 470],
    14,
    44,
    'M236 512L308 484V386L352 332L393 311L441 297L444 327L411 341L358 399L379 512Z',
    12,
  ],
  [
    'leg_front',
    'root',
    [592, 299],
    [568, 478],
    14,
    45,
    'M536 500L532 373L561 348L575 293L600 265L625 297L599 360L607 491Z',
    13,
  ],
  [
    'tail_near',
    'body',
    [452, 239],
    [72, 439],
    18,
    50,
    'M0 355L62 331L119 321Q180 304 224 323C304 333 310 180 444 214L469 230Q420 268 385 279L356 341L325 397L306 426L198 482L0 500Z',
    10,
  ],
  [
    'horn_near',
    'head',
    [644, 115],
    [300, 48],
    40,
    65,
    'M271 0H398L411 89L440 107L449 109L446 80L456 75L473 109L515 111L484 72L528 94L595 78Q643 84 652 119L631 115L600 105L539 130L502 145L419 137L377 112L293 112Z',
    9,
  ],
  [
    'tassels',
    'horn_near',
    [486, 124],
    [487, 178],
    46,
    68,
    'M346 111L369 109V160H346Z M415 131L442 130V192H415Z M483 132L506 130V166H483Z',
    6,
  ],
  [
    'ornament',
    'neck',
    [674, 251],
    [695, 365],
    46,
    70,
    'M670 258L678 245L687 250L692 240Q713 261 704 315L711 376H679L681 312L665 292L659 278Z',
    8,
  ],
]
const beast = [
  ['body', 'root', [317, 376], [313, 166], 0, 20, null, 36],
  [
    'head',
    'body',
    [258, 243],
    [103, 203],
    22,
    40,
    'M9 237L64 186L152 113L253 139L277 170L316 241L295 320L214 365L130 396L71 352L51 398H8L12 318Z',
    25,
  ],
  [
    'mane',
    'body',
    [323, 243],
    [470, 119],
    -38,
    5,
    'M80 176L100 20H510V310L433 259L380 231L325 207L304 226L266 188L224 122L165 129Z',
    27,
  ],
  [
    'claw_far',
    'root',
    [146, 349],
    [32, 438],
    -26,
    10,
    'M0 410L52 394L73 365L87 350L143 356L164 371L128 455L0 468Z',
    25,
  ],
  ['horn_far', 'head', [96, 200], [125, 58], -20, 15, 'M0 207V35H154L97 96L76 151L102 160L90 198Z', 18],
  [
    'armor',
    'body',
    [375, 209],
    [433, 245],
    10,
    32,
    'M337 189L408 158L439 196L450 261L400 256L380 234L349 227Z',
    16,
  ],
  ['mouth', 'head', [218, 287], [85, 286], 24, 44, 'M74 250Q125 188 193 226Q253 282 213 330L86 350Z', 25],
  [
    'jaw_upper',
    'head',
    [224, 274],
    [81, 242],
    26,
    48,
    'M63 246Q117 206 143 197L193 209L235 246L240 273L222 285Q209 222 163 224Q89 219 70 271L59 276Z',
    19,
  ],
  [
    'jaw_lower',
    'head',
    [223, 288],
    [79, 352],
    30,
    50,
    'M72 346L92 319L106 334Q161 340 211 315L222 279L248 290L248 351L174 397L88 380Z',
    12,
  ],
  [
    'fang_upper',
    'jaw_upper',
    [166, 225],
    [172, 268],
    34,
    54,
    'M71 250Q112 210 170 222L189 229L177 276L162 259L158 239L150 249L141 238L118 249L103 260L95 279L87 299Z',
    8,
  ],
  [
    'fang_lower',
    'jaw_lower',
    [182, 333],
    [185, 264],
    35,
    55,
    'M67 334L76 281L89 310L100 327L101 310L112 331L115 318L127 333L131 319L141 332L146 316L159 327L162 311L175 322L174 300L193 319L183 257Q208 273 221 318L213 334L112 347L82 359Z',
    7,
  ],
  [
    'horn_near',
    'head',
    [216, 159],
    [213, 21],
    36,
    60,
    'M182 46L191 6H331L324 125L264 152L257 187L221 195L194 174L190 131L253 100L263 58Z',
    8,
  ],
  [
    'claw_near',
    'body',
    [394, 302],
    [324, 467],
    42,
    65,
    'M275 500V420L324 396L344 343L352 306Q390 261 445 309L444 357L425 391L452 447L452 475L430 500Z',
    19,
  ],
  [
    'bronze',
    'claw_near',
    [396, 310],
    [441, 337],
    46,
    70,
    'M345 336Q346 279 400 282Q453 291 442 354Q423 293 345 351Z',
    7,
  ],
  [
    'ornament',
    'armor',
    [435, 246],
    [489, 311],
    46,
    75,
    'M413 214L440 227L452 256L510 284L507 341L455 318L431 267L409 251Z',
    9,
  ],
]
async function mask(path, width, height) {
  const svg = `<svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg"><path d="${path}" fill="white"/></svg>`
  return sharp(Buffer.from(svg)).extractChannel(3).raw().toBuffer()
}

// Extend interior pigment only underneath a dense, nearer cut. Do not double the
// semitransparent hairs. The mouth has its own dark inner lip behind both rows of teeth.
function paint(src, owner, index, width, height, reach, id = '') {
  const rgba = Buffer.alloc(src.length)
  const queue = new Int32Array(width * height)
  const distance = new Int16Array(queue.length).fill(-1)
  let end = 0
  for (let p = 0; p < queue.length; p++) {
    if (owner[p] !== index || !src[p * 4 + 3]) continue
    rgba.writeUInt32LE(src.readUInt32LE(p * 4), p * 4)
    if (src[p * 4 + 3] >= 224) {
      queue[end++] = p
      distance[p] = 0
    }
  }
  assert(end > 0, 'Empty layer ' + index)
  for (let i = 0; i < end; i++) {
    const p = queue[i],
      d = distance[p] + 1
    if (d > reach) continue
    for (const n of [p - width, p + width, p - 1, p + 1]) {
      if (
        distance[n] !== -1 ||
        owner[n] <= index ||
        src[4 * n + 3] < 224 ||
        Math.abs((n % width) - (p % width)) > 1
      )
        continue
      const x = n % width,
        y = Math.floor(n / width)
      if (id === 'mouth' && ((x - 146) / 76) ** 2 + ((y - 280) / 57) ** 2 > 1.05) continue
      if (id === 'body' && width === 512 && (y > 395 || (x > 420 && y > 369))) continue
      if (id === 'horn_far' && width === 768 && (y > 119 || d > 6)) continue
      if (id === 'leg_front_far' && x > 671 && y < 339) continue
      if ((id === 'neck' || id === 'body') && width === 768 && x > 664 && y > 239) continue
      if (id === 'tail_far' && d > Math.max(1, Math.min(reach, (x - 140) * 0.15))) continue
      queue[end++] = n
      distance[n] = d
      if (id === 'mouth') {
        const shade = Math.round(8 + 13 * Math.sin(n * 0.049) ** 2 + Math.max(0, 24 - d))
        rgba.set([shade + 12, shade >> 1, (shade >> 1) + 3, 255], n * 4)
      } else rgba.writeUInt32LE(rgba.readUInt32LE(p * 4), n * 4)
    }
  }
  // Diffuse only the covered underpaint. Keep the authored edges and flyaway hairs sharp.
  if (id !== 'mouth' && reach > 0) {
    for (let pass = 0; pass < 4; pass++)
      for (let i = 0; i < end; i++) {
        const p = queue[i]
        if (distance[p] < 1) continue
        for (let k = 0; k < 3; k++) {
          let sum = 0,
            count = 0
          for (const n of [p - width, p + width, p - 1, p + 1])
            if (distance[n] >= 0) {
              sum += rgba[n * 4 + k]
              count++
            }
          if (count) rgba[4 * p + k] = Math.round(sum / count)
        }
      }
  }
  if (id)
    for (let i = 0; i < end; i++) {
      const p = queue[i],
        d = distance[p]
      if (d > 0) rgba[4 * p + 3] *= Math.min(1, (reach + 1 - d) / Math.max(1, reach * 0.45))
    }
  return rgba
}

async function output(folder, file, rgba, width, height, rect) {
  const [left, top, w, h] = rect
  const crop = Buffer.alloc(w * h * 4)
  for (let y = 0; y < h; y++) {
    if (top + y < 0 || top + y >= height) continue
    const pos = (top + y) * width
    rgba.copy(
      crop,
      4 * (y * w + Math.max(0, -left)),
      4 * (pos + Math.max(0, left)),
      4 * (pos + Math.min(width, left + w)),
    )
  }
  const img = sharp(crop, { raw: { width: w, height: h, channels: 4 } })
  const dest = join(root, 'assets/depth', folder, file)
  if (check)
    assert((await img.raw().toBuffer()).equals(await sharp(dest).ensureAlpha().raw().toBuffer()), dest)
  else {
    mkdirSync(join(root, 'assets/depth', folder), { recursive: true })
    await img.png().toFile(dest)
  }
}

function bounds(rgba, w, h) {
  let l = w,
    t = h,
    r = 0,
    b = 0
  for (let p = 0; p < w * h; p++)
    if (rgba[p * 4 + 3] >= 6) {
      const x = p % w,
        y = Math.floor(p / w)
      l = Math.min(x, l)
      t = Math.min(t, y)
      r = Math.max(x, r)
      b = Math.max(y, b)
    }

  return [l - padding, t - padding, r - l + 1 + padding * 2, b - t + 1 + padding * 2]
}

async function portrait(source, folder, targetSize, cuts, sockets) {
  const {
    data,
    info: { width: w, height: h },
  } = await sharp(join(root, 'assets/art', source))
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })
  const sorted = cuts.slice().sort((a, b) => a[5] - b[5])
  const owner = new Uint8Array(w * h).fill(sorted.findIndex((c) => c[0] === 'body'))
  for (const [i, cut] of sorted.entries()) {
    if (!cut[6]) continue
    const m = await mask(cut[6], w, h)
    for (let p = 0; p < m.length; p++) if (m[p] >= 128) owner[p] = i
  }
  // A few tips interlock across the traced paths. Keep each with its own feather/horn.
  if (w === 768) {
    const patch = (id, x0, y0, x1, y1) => {
      const index = sorted.findIndex((c) => c[0] === id)
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) owner[y * w + x] = index
    }
    patch('horn_near', 434, 108, 449, 115)
    patch('head', 592, 111, 606, 118)
    patch('tail_near', 366, 196, 418, 214)
    patch('tail_near', 432, 227, 463, 255)
    patch('tail_near', 286, 373, 319, 411)
    patch('tail_near', 307, 365, 326, 383)
    patch('tail_far', 0, 289, 48, 338)
    patch('leg_back', 328, 359, 345, 388)
  }
  const layers = [],
    paints = new Map()
  for (const cut of cuts) {
    const [id, parent, pivot, tip, depthZ, order, , radius] = cut
    const pixels = paint(data, owner, sorted.indexOf(cut), w, h, radius, id)
    // The medallion fades in after the neck. Continue the curls underneath it
    // with a tapered strip of the same mane, leaving the red pendant clear.
    if (w === 768 && id === 'neck') {
      const ornament = sorted.findIndex((c) => c[0] === 'ornament')
      for (let y = 242; y < 309; y++) {
        const edge = 695 - (y - 242) ** 2 / 134 + 1.6 * Math.sin(y * 0.61)
        for (let x = 658; x <= edge; x++) {
          const p = y * w + x
          if (owner[p] !== ornament || data[4 * p + 3] < 224) continue
          const sample = (178 + Math.floor((y - 242) * 0.64)) * w + x - 22
          pixels.writeUInt32LE(data.readUInt32LE(4 * sample), 4 * p)
          pixels[4 * p + 3] *= Math.min(1, (edge - x) / 2)
        }
      }
    }
    const sourceRect = bounds(pixels, w, h)
    for (let p = 0; p < w * h; p++) {
      const x = (p % w) - sourceRect[0],
        y = Math.floor(p / w) - sourceRect[1]
      if (x < padding || x >= sourceRect[2] - padding || y < padding || y >= sourceRect[3] - padding)
        pixels[4 * p + 3] = 0
    }

    paints.set(id, pixels)
    const texture = id + '.png'
    await output(folder, texture, pixels, w, h, sourceRect)
    const grid = sourceRect.slice(2).map((s) => Math.max(2, Math.ceil(s / 48)))
    const layer = { id, parent, pivot, tip, depthZ, order, texture, sourceRect, grid, outlineMode: 2 }
    if (source === 'foes/taotie.webp' && ['horn_near', 'bronze'].includes(id)) {
      layer.slices = []
      for (let i = 3; i >= 1; i--) {
        const side = Buffer.alloc(pixels.length)
        for (let p = 0; p < owner.length; p++) {
          if (pixels[4 * p + 3] < 232) continue
          const inset = i === 3 ? 1 : 0
          if (inset && [1, -1, w, -w].some((n) => pixels[(p + n) * 4 + 3] < 232)) continue
          const patina = Math.round(11 * Math.sin(p * 0.029) + 7 * Math.sin((p % w) * 0.37))
          side.set([107 - i * 16 + patina, 81 - i * 11 + patina, 45 - i * 4 + patina, 255], p * 4)
        }
        const name = id + '_side_' + i + '.png'
        await output(folder, name, side, w, h, sourceRect)
        layer.slices.push({ texture: name, depthZ: depthZ - i * 4 })
      }
    }
    layers.push(layer)
  }
  // These joints move as one unit at medium quality. Bake underpaint and the
  // exposed face together once, rather than continuing to draw hidden layers.
  const groups =
    w === 768
      ? { leg_back_far: 'leg_front_far', horn_near: 'tassels' }
      : { jaw_upper: 'fang_upper', jaw_lower: 'fang_lower', claw_near: 'bronze' }
  const medium = []
  for (const { slices, ...layer } of layers) {
    if (Object.values(groups).includes(layer.id)) continue
    if (groups[layer.id]) {
      const base = paints.get(layer.id),
        add = paints.get(groups[layer.id])
      for (let p = 0; p < add.length; p += 4) if (add[p + 3]) base.writeUInt32LE(add.readUInt32LE(p), p)
      layer.sourceRect = bounds(base, w, h)
      layer.texture = layer.id + '_medium.png'
      layer.grid = layer.sourceRect.slice(2).map((s) => Math.max(2, Math.ceil(s / 64)))
      await output(folder, layer.texture, base, w, h, layer.sourceRect)
    }
    medium.push(layer)
  }
  return {
    folder: 'res://assets/depth/' + folder + '/',
    sourceSize: [w, h],
    targetSize,
    basePivot: [w / 2, h],
    sockets,
    stacked: layers.filter((layer) => layer.slices).map((layer) => layer.id),
    layers,
    medium,
  }
}
profiles.spirits.fuzhu = await portrait('spirits/fuzhu.webp', 'spirits/fuzhu', [560, 360], deer, {
  muzzle: ['head', 713, 154],
  head: ['head', 663, 143],
  neck: ['neck', 620, 196],
  chest: ['body', 555, 286],
  tail: ['tail_near', 371, 275],
  wing: ['tail_far', 386, 244],
  aura: ['body', 474, 234],
  hoof: ['leg_front', 580, 476],
})
profiles.foes.taotie = await portrait('foes/taotie.webp', 'bosses/taotie', [440, 340], beast, {
  mouth: ['mouth', 139, 282],
  muzzle: ['jaw_upper', 86, 244],
  chest: ['body', 289, 280],
  hit: ['head', 202, 205],
  head: ['head', 175, 198],
  claw: ['claw_near', 298, 451],
})

// The four scrolls have different skylines. Trace them in native atlas coordinates,
// including separate ledges and tree silhouettes. Fill behind the moving ridges.
const ridges = [
  [
    '0 122 330 100 431 54 485 44 510 17 550 83 564 145 644 173 702 140 813 37 841 3 955 65 1020 21 1254 0',
    '0 213 274 193 315 145 334 117 383 141 414 118 459 178 535 142 593 193 685 192 741 117 772 84 854 90 887 62 952 121 1031 80 1254 98',
    '0 0 204 0 332 30 393 90 293 96 101 124 145 238 180 277 1035 278 1088 229 1149 211 1159 140 1018 194 1142 117 1141 0 1254 0',
    '0 277 184 266 252 272 374 275 451 268 528 276 822 274 853 266 917 272 1060 277 1210 262 1254 246',
  ],
  [
    '0 51 198 156 261 131 374 58 452 125 486 104 563 164 674 160 741 137 829 91 913 60 957 3 1006 18 1107 83 1254 57',
    '0 101 138 156 191 141 247 153 272 205 365 149 457 124 478 164 538 195 664 227 768 183 818 72 857 78 860 130 976 133 1048 192 1254 90',
    '0 0 171 0 362 66 224 85 75 134 170 222 225 273 1024 274 1115 233 1163 129 1182 30 1015 105 1053 0 1254 0',
    '0 278 82 277 139 263 222 269 349 276 471 263 516 277 827 276 967 271 1105 276 1254 239',
  ],
  [
    '0 63 202 158 322 117 380 120 448 89 567 155 688 173 798 133 912 78 973 3 1099 68 1254 40',
    '0 140 211 131 252 160 303 193 363 162 445 219 675 238 813 127 878 113 945 155 1045 111 1254 112',
    '0 0 167 0 287 46 350 96 264 139 130 114 137 210 220 271 1062 270 1131 183 1173 101 1151 44 1091 51 1210 0 1254 0',
    '0 275 194 264 297 273 390 266 566 274 733 273 884 260 967 271 1121 265 1254 276',
  ],
  [
    '0 18 294 79 369 43 500 74 579 159 644 145 766 47 904 8 1020 28 1254 0',
    '0 67 177 189 262 150 381 186 438 137 511 195 702 192 790 117 878 171 999 207 1104 127 1254 56',
    '0 0 165 0 250 64 155 105 231 265 1001 271 1111 179 1162 128 1061 0 1254 0',
    '0 279 190 261 238 265 327 265 352 277 544 270 733 268 911 275 1043 265 1118 273 1254 246',
  ],
]
for (let i = 0; i < 4; i++) {
  const folder = 'stage/act' + (i + 1),
    w = 1254,
    h = 307
  const src = await sharp(join(root, 'assets/art/mountains.png'))
    .extract({ left: 0, top: [3, 316, 630, 943][i], width: w, height: h })
    .ensureAlpha()
    .raw()
    .toBuffer()
  const map = new Uint8Array(w * h)
  for (const [j, ridge] of ridges[i].entries()) {
    const m = await mask('M' + ridge + 'L1254 307H0Z', w, h)
    for (let p = 0; p < map.length; p++) {
      if (m[p] < 128) continue
      const y = Math.floor(p / w),
        x = p % w
      // Keep the gaps between the needles and the branches transparent.
      if (j === 2 && y < 195 && ((x > 122 && x < 440) || (x > 975 && x < 1160))) {
        const [r, g, b] = src.subarray(p * 4, p * 4 + 3)
        if (r + g + b > [459, 465, 547, 323][i] && r - g < 76) continue
      }
      map[p] = j + 1
    }
  }
  for (let p = 0; p < map.length; p++) {
    const x = p % w,
      y = Math.floor(p / w)
    if (map[p] === 4 && y > 283 + 4 * Math.sin(x * 0.02) + 3 * Math.cos(x * 0.072) + 2 * Math.sin(x * 0.19))
      map[p] = 5
  }
  const profile = { folder: 'res://assets/depth/' + folder + '/', sourceSize: [w, h], high: [], medium: [] }
  for (const quality of ['high', 'medium']) {
    const high = quality === 'high'
    const owner = high ? map : map.map((v) => v >> 1)
    const ids = high
      ? ['sky', 'far', 'middle', 'near', 'ground', 'foreground']
      : ['sky_far', 'hills', 'platform']
    for (const [index, id] of ids.entries()) {
      const pixels = paint(src, owner, index, w, h, index === 0 ? 2000 : 18)
      let y0 = 0,
        y1 = h
      while (!pixels.subarray(4 * w * y0, 4 * w * (y0 + 1)).some((a) => a)) y0++
      while (!pixels.subarray(4 * w * (y1 - 1), 4 * w * y1).some((a) => a)) y1--
      const rect = [0, Math.max(0, y0 - 2), w, Math.min(h, y1 + 2) - Math.max(0, y0 - 2)]
      await output(folder, id + '.png', pixels, w, h, rect)
      profile[quality].push({
        id,
        ratio: (high ? [0.08, 0.18, 0.4, 0.7, 1, 1.15] : [0.15, 0.55, 1])[index],
        sourceRect: rect,
      })
    }
  }
  profiles.stages['act' + (i + 1)] = profile
}
for (const group of ['spirits', 'foes', 'stages']) {
  if (check) assert.deepEqual(JSON.parse(previous)[group], profiles[group], group)
}
if (!check) {
  // Keep the pre-existing machine, attachment and part profiles byte-for-byte intact.
  const first = previous.indexOf('  "spirits":')
  assert(first > 0, 'Expected a separate spirits block')
  let out = previous.slice(0, first)
  const line = (v) => JSON.stringify(v)
  for (const group of ['spirits', 'foes', 'stages']) {
    out += '  "' + group + '": {\n'
    const rows = []
    for (const [id, p] of Object.entries(profiles[group])) {
      const values = Object.entries(p).map(([key, value]) => {
        const data = ['layers', 'high', 'medium'].includes(key)
          ? '[\n        ' + value.map(line).join(',\n        ') + '\n      ]'
          : line(value)
        return '      "' + key + '": ' + data
      })
      rows.push('    "' + id + '": {\n' + values.join(',\n') + '\n    }')
    }
    out += rows.join(',\n') + '\n  }' + (group === 'stages' ? '' : ',') + '\n'
  }
  out += '}\n'
  assert.deepEqual(JSON.parse(out), profiles, 'Refusing to drop unrelated profiles')
  writeFileSync(config, out)
}
console.log(check ? 'Verified' : 'Built', 'Fuzhu, Taotie and 4 scrolls')
