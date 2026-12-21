// Rebuild M3 ink plates using only the project's existing transparent anatomy.
// Keep original image coordinates and attachment points for every wheel variant.
import sharp from 'sharp'
import { fileURLToPath } from 'node:url'

const file = (name) => fileURLToPath(new URL('../public/art/' + name + '.webp', import.meta.url))
const n = (count, fn) => Array.from({ length: count }, (_, i) => fn(i)).join('')
const wrap = (x, y, angle, scale, art) =>
  '<g transform="translate(' + x + ' ' + y + ') rotate(' + angle + ') scale(' + scale + ')">' + art + '</g>'
const surface = (body, shade = 'jade', width = 512, height = 512) =>
  Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 512 512" preserveAspectRatio="none">
<defs>
<linearGradient id="brass" x1="0" x2=".72" y2="1">
<stop stop-color="#fff7c4"/><stop offset=".26" stop-color="#9c6027"/><stop offset=".4" stop-color="#f3c978"/><stop offset=".52" stop-color="#6e391e"/><stop offset=".76" stop-color="#e0a951"/><stop offset="1" stop-color="#402313"/></linearGradient>
<linearGradient id="lacquer" x1=".1" x2=".45" y2="1">
<stop stop-color="${shade === 'jade' ? '#d4f7e0' : '#ffcf7b'}"/><stop offset=".4" stop-color="${shade === 'jade' ? '#3c655d' : '#802b20'}"/><stop offset="1" stop-color="#161319"/></linearGradient>

</defs>
<g stroke-linejoin="round" stroke-linecap="round">${body}</g></svg>`)
const plate = (path, vein, incision = '') =>
  `<path fill="url(#brass)" stroke="#241514" stroke-width="4" d="${path}"/><path fill="url(#lacquer)" stroke="#371e11" stroke-width="2" d="${vein}"/><path d="${incision}" fill="none" stroke="#f7d796" stroke-width="1.6"/>`
const gem = (x, y, s = 1) =>
  wrap(
    x,
    y,
    0,
    s,
    `<circle r="30" fill="url(#brass)" stroke="#251106" stroke-width="3"/><circle r="25" fill="none" stroke="#4e2b10" stroke-width="4" stroke-dasharray="3 3"/><circle r="18" fill="url(#lacquer)" stroke="#241411" stroke-width="3"/><path d="M-12-3Q-9-16 5-12L-3-8Z" fill="#fffcda"/><path d="M10 5Q5 14-7 11" stroke="#fee4ae" fill="none"/>`,
  )
const fin = plate(
  'M-10 17Q-63-78 22-148Q-13-99 19-77Q-3-69 11-43Q27-16-10 17Z',
  'M-12 8Q-41-51-4-111Q-17-86 7-75Q-13-60 5-32Z',
  'M-17-7Q-38-61 9-130M-16-18L-4-31L-16-27L-6-42M-11-1L2-18',
)
const pick = plate(
  'M-36 18L-25-33L-13-24L-18-75L-6-56L7-154Q8-63 38-27L26-29L30 2L0 21Z',
  'M-25 7L-18-19L-7-13L-1-91L20-16L9-17L18-5L0 13Z',
  'M-2-9L4-96M-14-8L0 7L11-4M-11-28L-8-46',
)
const quill = plate(
  'M0 14Q-54-53-14-103L8-166Q12-112 27-71L15-76Q34-46 0 14Z',
  'M-5 2Q-42-55-13-88L7-136L15-83L6-90Q26-44-5 2Z',
  'M-4 9L5-110M-3-23L-20-60M-3-38L-16-78M1-50L10-76M0-24L13-52',
)
const rays = (x, y, odd, count, spread, size) =>
  n(count, (i) =>
    wrap(
      x,
      y,
      (i - (count - 1) / 2) * spread,
      size * (0.7 + 0.35 * Math.sin((Math.PI * i) / (count - 1))),
      odd ? pick : quill,
    ),
  ) + gem(x, y, size)
const comb = (odd, points) =>
  points.map(([x, y, a, s]) => wrap(x, y, a, s, odd ? pick : fin) + gem(x, y, 0.54 * s)).join('')
const orbit = (x, y, s) =>
  wrap(
    x,
    y,
    0,
    s,
    `<circle r="55" fill="#132023" fill-opacity=".68" stroke="url(#brass)" stroke-width="8"/><circle r="48" fill="none" stroke="#d6a254" stroke-dasharray="1 6" stroke-width="5"/>${n(8, (i) => wrap(0, 0, i * 45, 1, '<path d="M-6-36L0-53L6-36L0-26Z" fill="url(#brass)"/>'))}${gem(0, 0, 0.85)}`,
  )
const cord = (x, y, size) =>
  wrap(
    x,
    y,
    0,
    size,
    `<path fill="url(#lacquer)" stroke="#25120a" stroke-width="2" d="M0 10L18 120L0 139L-16 119Z"/><path d="M-8 115L0 26L4 130" stroke="#c49b57" stroke-width="2" fill="none"/>${n(4, (i) => gem(0, 16 * i, 0.33))}`,
  )
const bolted = (p) => p.map(([x, y]) => gem(x, y, 0.42)).join('')
// Break up large lacquered faces with the same stipple at every rebuild.
async function burnish(svg) {
  const { data, info } = await sharp(svg).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  let seed = 214
  for (let i = 0; i < data.length; i += 4) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    if (data[i + 3] === 0) continue
    const grain = 0.8 + (0.4 * seed) / 4294967296
    for (let c = 0; c < 3; c++) data[i + c] = Math.min(255, data[i + c] * grain)
  }
  return sharp(data, { raw: info }).png().toBuffer()
}
const plates = [
  [
    'face',
    'sageMask',
    'nightMask',
    104,
    -12,
    (i) =>
      rays(165, 182, i, 7, 17, 1.01) +
      orbit(342, 151, 0.91) +
      (i
        ? comb(true, [
            [106, 236, -49, 0.8],
            [147, 281, -62, 0.72],
          ])
        : cord(159, 260, 1.4)),
  ],
  [
    'snake',
    'sunViper',
    'fangViper',
    36,
    -8,
    (i) =>
      rays(160, 247, i, 5, 22, 0.91) +
      orbit(164, 258, 0.76) +
      comb(i, [
        [249, 131, -26, 0.75],
        [292, 139, -8, 0.91],
        [332, 157, -8, 0.65],
      ]),
  ],
  [
    'sheep',
    'cloudFleece',
    'thornFleece',
    -7,
    -124,
    (i) =>
      comb(i, [
        [161, 134, -47, 0.85],
        [201, 141, -31, 0.99],
        [245, 148, -17, 0.85],
        [281, 142, -6, 0.66],
      ]) +
      orbit(212, 204, 0.81) +
      cord(214, 244, 1.18),
  ],
  [
    'turtle',
    'riverShell',
    'reefShell',
    -11,
    201,
    (i) =>
      rays(234, 133, i, 5, 34, 0.76) +
      orbit(234, 146, 1.32) +
      bolted([
        [129, 154],
        [165, 190],
        [297, 172],
        [332, 126],
      ]),
  ],
  [
    'horse',
    'jadeSteed',
    'redSteed',
    -35,
    -11,
    (i) =>
      rays(242, 176, i, 5, 17, 1.04) + orbit(243, 184, 0.94) + cord(211, 221, 0.82) + cord(272, 218, 0.82),
  ],
  [
    'beast',
    'silverPelt',
    'wolfPelt',
    145,
    -19,
    (i) =>
      comb(i, [
        [112, 153, -41, 0.94],
        [169, 132, -23, 0.86],
        [227, 127, -18, 0.8],
        [275, 107, 1, 0.63],
      ]) +
      orbit(177, 179, 0.78) +
      cord(198, 207, 0.94),
  ],
  [
    'claw',
    'jadeClaw',
    'bladeClaw',
    62,
    191,
    (i) =>
      comb(i, [
        [219, 90, 24, 0.6],
        [262, 134, 55, 0.9],
        [256, 178, 89, 0.83],
        [205, 222, 98, 0.61],
      ]) +
      orbit(242, 134, 0.58) +
      cord(164, 299, 0.7),
  ],
  [
    'fish',
    'koi',
    'abyssFin',
    -134,
    43,
    (i) =>
      rays(300, 172, i, 5, 22, 0.96) +
      orbit(309, 179, 0.63) +
      comb(i, [
        [239, 261, 64, 0.84],
        [234, 301, 88, 0.74],
        [271, 348, 99, 0.61],
      ]),
  ],
  [
    'brush',
    'dawnBrush',
    'ghostBrush',
    37,
    -14,
    (i) => rays(312, 279, i, 7, 22, 1.23) + orbit(310, 270, 0.81) + cord(313, 312, 1.05),
  ],
  [
    'bone',
    'ivory',
    'bloodSpur',
    127,
    -23,
    (i) =>
      comb(i, [
        [258, 110, 49, 0.87],
        [267, 154, 80, 0.97],
        [222, 230, 72, 0.69],
        [170, 307, 69, 0.65],
        [213, 377, 32, 0.57],
      ]) + orbit(215, 218, 0.51),
  ],
]
for (const [source, first, second, h1, h2, engrave] of plates) {
  for (const [variant, id] of [first, second].entries()) {
    const input = sharp(file('parts/' + source))
    const { width, height } = await input.metadata()
    const runes = surface(engrave(variant), variant ? 'cinnabar' : 'jade', width, height)
    await input
      .modulate({
        hue: variant ? h2 : h1,
        brightness: variant ? 0.83 : 1.07,
        saturation: variant ? 0.79 : 0.56,
      })
      .composite([{ input: await burnish(runes) }])
      .webp({ quality: 91 })
      .toFile(file('parts/' + id))
  }
}
// Northern encounters use cut silhouettes of the original bestiary plates.
const eye = (x, y, angle, size, glint) =>
  wrap(
    x,
    y,
    angle,
    size,
    `<path d="M-46-20Q-37 19 4 18Q46 13 56-32L37-22Q14-37-12-24L-25-25Z" fill="#110b0a" stroke="#613f24" stroke-width="3"/>
<path d="M-44-26Q-38-19-12-19Q23-12 56-31Q33-19 23-8Q-18-12-44-26Z" fill="url(#brass)" stroke="#170d0d" stroke-width="2"/>
<path d="M-31-9Q-3-14 34-15C22 8-14 19-31-9Z" fill="#543427"/>
<ellipse cx="-4" cy="-3" rx="17" ry="14" fill="${glint}"/>
${n(32, (i) => wrap(-4, -3, i * 11.25, 0.82, '<path d="M0-18L1-6L2-18Z" fill="#160f09" opacity="' + (0.21 + (i % 4) * 0.12) + '"/>'))}
<path d="M-5-14Q-11-1-4 10Q2-2-5-14" fill="#090504"/>
<path d="M-36-10Q-2-11 37-18L40-24L-35-22Z" fill="#1b0e05"/>
<path d="M-39-13Q-25 9-8 11Q20 14 38-18Q15 23-9 18Q-38 13-39-13" fill="url(#brass)"/>
<path d="M-23-9L-10-11L-16-7M6-10L12-9L3-6" stroke="#fffdc0" stroke-width="1.8"/>
<circle cx="-9" cy="-6" r="2.2" fill="white"/>`,
  )
const clipped = async (source, shape, hue) =>
  sharp(file('foes/' + source))
    .modulate({ hue, saturation: 0.76 })
    .composite([{ input: surface('<path fill="white" d="' + shape + '"/>'), blend: 'dest-in' }])
    .png()
    .toBuffer()
const foe = async (id, layers) =>
  sharp({ create: { width: 512, height: 512, channels: 4, background: '#0000' } })
    .composite(layers.map((input) => ({ input })))
    .webp({ quality: 92 })
    .toFile(file('foes/' + id))
// Sweep a swatch from the leopard's own flank around the new spine. Sample
// at subpixel intervals to avoid gaps along the outside of tight turns.
async function coat() {
  const texture = await sharp(file('foes/zheng'))
    .modulate({ hue: -12, saturation: 0.75 })
    .ensureAlpha()
    .raw()
    .toBuffer()
  const data = Buffer.alloc(512 * 512 * 4)
  const strands = [
    [348, 237, 492, 232, 432, 77, 331, 126],
    [331, 126, 174, 198, 149, 96, 256, 52],
    [256, 52, 295, 24, 348, 43, 391, 28],
  ]
  let last = [348, 237],
    length = 0
  for (const [a, b, c, d, e, f, g, h] of strands) {
    for (let j = 1; j <= 2000; j++) {
      const t = j / 2000,
        q = 1 - t
      const x = a * q ** 3 + 3 * c * q * q * t + 3 * e * t * t * q + g * t ** 3
      const y = b * q ** 3 + 3 * d * q * q * t + 3 * f * t * t * q + h * t ** 3
      const dx = x - last[0],
        dy = y - last[1],
        dl = Math.hypot(dx, dy)
      last = [x, y]
      length += dl
      const tip = g === 391 ? t : 0
      const radius = (22 + 2 * Math.sin(length / 45)) * (1 - tip ** 3)
      for (let r = -radius; r < radius; r += 0.5) {
        const v = r / radius
        const u = (length + 4 * Math.sin(r * 0.16 + length * 0.04)) % 112
        const sx = Math.round(126 + (u > 56 ? 112 - u : u)),
          sy = Math.round(251 + v * 25)
        const from = 4 * (512 * sy + sx)
        const pixelX = Math.round(x - (r * dy) / dl),
          pixelY = Math.round(y + (r * dx) / dl)
        const to = 4 * (512 * pixelY + pixelX)
        const light = (1.15 - 0.6 * v * v - (0.26 * v * dx) / dl) * (1 - tip * 0.68)
        for (let channel = 0; channel < 3; channel++)
          data[to + channel] = Math.min(255, texture[from + channel] * light)
        data[to + 3] = Math.round(255 * Math.min(1, (radius - Math.abs(r)) * 0.55))
      }
    }
  }
  return sharp(data, { raw: { width: 512, height: 512, channels: 4 } })
    .png()
    .toBuffer()
}
await foe('zhujian', [
  await coat(),
  surface(wrap(340, 39, 71, 0.37, pick) + gem(340, 39, 0.48), 'red'),
  await clipped(
    'zheng',
    'M0 180L165 180L252 204L300 214L350 225L368 234L389 258L420 307L512 309V512H0Z',
    -12,
  ),
  surface(
    eye(87, 294, -23, 0.51, '#ffac21') +
      comb(true, [
        [202, 210, -4, 0.52],
        [242, 228, 17, 0.65],
        [279, 240, 28, 0.61],
      ]) +
      orbit(275, 280, 0.45),
    'red',
  ),
])
const serpent = 'M386 274C533 244 386 110 451 67Q484 44 477 86'
await foe('fei', [
  surface(
    `<path d="${serpent}" stroke="#160e07" stroke-width="27" fill="none"/><path d="${serpent}" stroke="#204343" stroke-width="23" fill="none"/><path d="${serpent}" stroke="#e4bb70" stroke-dasharray="1 5" stroke-width="21" fill="none"/><path d="${serpent}" stroke="#15251d" opacity=".54" stroke-width="14" fill="none"/>` +
      wrap(477, 84, 162, 0.43, pick) +
      eye(472, 125, 192, 0.26, '#d3f85d'),
  ),
  await clipped('taotie', 'M0 0H512V512H0Z', 44),
  surface(
    wrap(
      138,
      193,
      -15,
      0.96,
      plate(
        'M-73-1Q-61-26-30-18L0-46L31-21Q61-38 75-1L47 19L18 11L0 21L-16 11L-41 20Z',
        'M-66-3Q-48-19-27-9L2-31L29-14L54-21L60-6L44 11L28 1L-38 10Z',
        'M-68 0L-42 16L-23 10M54-21L64-6L54 8M-6-28L0-38L9-26',
      ) +
        gem(-49, -2, 0.48) +
        gem(50, -5, 0.48) +
        eye(-1, 1, 0, 0.92, '#e7ea60'),
    ) +
      comb(false, [
        [274, 172, 31, 0.75],
        [292, 209, 47, 0.72],
        [305, 244, 62, 0.72],
      ]) +
      orbit(404, 202, 0.65),
  ),
])
const bird = await clipped('gudiao', 'M0 0H512V512H0Z', -17)
const head = await clipped(
  'gudiao',
  'M0 197L52 185L67 251L106 220L117 220L119 229L165 210L183 265L170 310L136 325L110 313L62 363H0Z',
  -20,
)
const neck = async (x, y, angle) =>
  sharp(head)
    .extract({ left: 0, top: 185, width: 183, height: 180 })
    .rotate(angle, { background: '#0000' })
    .png()
    .toBuffer()
    .then((input) => ({ input, left: x, top: y }))
await sharp({ create: { width: 512, height: 512, channels: 4, background: '#0000' } })
  .composite([
    {
      input: surface(
        n(6, (i) => wrap(277, 281, 85 + i * 13, 1.34, quill)),
        'red',
      ),
    },
    { input: bird },
    await neck(21, 85, 5),
    await neck(43, 194, -12),
    {
      input: surface(
        orbit(210, 278, 0.62) +
          cord(211, 307, 0.81) +
          comb(true, [
            [181, 267, -2, 0.71],
            [222, 254, 18, 0.83],
            [255, 262, 31, 0.64],
          ]),
        'red',
      ),
    },
  ])
  .webp({ quality: 92 })
  .toFile(file('foes/qitu'))
