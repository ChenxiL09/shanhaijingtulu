// Run at the repository root. Build, import with Godot, then run with --check.
import assert from 'node:assert/strict'
import { mkdir, readFile } from 'node:fs/promises'
import sharp from 'sharp'

const root = 'godot/assets/depth/journey'
const names = ['rest_pine', 'event_shrine', 'forge_furnace', 'altar_constellation', 'market_ghost']
const sizes = { bg: [1280, 460], fg: [1280, 460], icon: [512, 512] }
const check = process.argv.includes('--check')
const ink = '#111b1c',
  gilt = '#ffd488',
  red = '#be3820'
let seed = 421
const random = (n) => ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296) * n
const many = (n, draw) => Array.from({ length: n }, (_, i) => draw(i)).join('')
const group = (transform, body, opacity = 1) => `<g transform="${transform}" opacity="${opacity}">${body}</g>`
const at = (x, y, s, body, angle = 0) => group(`translate(${x} ${y}) rotate(${angle}) scale(${s})`, body)
const pair = (body) => body + group('scale(-1 1)', body)
const path = (d, fill = ink, stroke = 'none', width = 1) =>
  `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${width}"/>`
const line = (d, color = gilt, width = 1) => path(d, 'none', color, width)
const oval = (x, y, rx, ry, color, stroke = 'none', weight = 1) =>
  `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${color}" stroke="${stroke}" stroke-width="${weight}"/>`
const ring = (r, color, width = 1) => oval(0, 0, r, r, 'none', color, width)
const glow = (x, y, r, color = 'fire') => oval(x, y, r, r, `url(#${color})`)
const bronze = 'url(#bronze)',
  gold = 'url(#gold)',
  stone = 'url(#stone)'
const radial = (id, c) =>
  `<radialGradient id="${id}"><stop stop-color="${c}"/><stop offset=".42" stop-color="${c}" stop-opacity=".39"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`
const gradient = (id, colors) =>
  `<linearGradient id="${id}" x2="0.18" y2="1">${colors.map((c, i) => `<stop offset="${i / (colors.length - 1)}" stop-color="${c}"/>`).join('')}</linearGradient>`
const defs =
  radial('fire', '#ff7324') +
  radial('mist', '#ffecd0') +
  radial('chi', '#36efc1') +
  radial('night', '#162335') +
  radial('sun', '#ffce5d') +
  gradient('bronze', ['#ffde83', '#a8783e', '#503a25', '#2c5851', '#101c20', '#9c5734', '#261d19']) +
  gradient('gold', ['#fff5c1', '#edac4f', '#754a25', '#f4b861', '#6e3422']) +
  gradient('stone', ['#94a28b', '#50645c', '#253035', '#141820']) +
  gradient('jade', ['#fffcc2', '#85eead', '#269677', '#154541', '#103030'])
const raster = async (file, crop) => {
  const img = sharp('godot/assets/' + file)
  if (crop) {
    const [left, top, width, height] = crop
    img.extract({ left, top, width, height })
  }
  const data = await img.resize({ width: 560, withoutEnlargement: true }).png().toBuffer()
  return (x, y, w, h = w) =>
    `<image x="${x - w / 2}" y="${y - h / 2}" width="${w}" height="${h}" preserveAspectRatio="none" xlink:href="data:image/png;base64,${data.toString('base64')}"/>`
}
const [bagua, mask, jewel, bearing, sky, staff, jade, taiji] = check
  ? []
  : await Promise.all([
      raster('art/bronze.png', [630, 0, 620, 614]),
      raster('art/bronze.png', [0, 625, 622, 624]),
      raster('art/bronze.png', [650, 628, 574, 613]),
      raster('depth/machine/bronze/fittings.png', [382, 854, 176, 176]),
      raster('art/wheels/sky.webp'),
      raster('art/items/staff.webp'),
      raster('art/items/stone.webp'),
      raster('art/items/taiji.webp'),
    ])

function star(x, y, k, color = '#fffac4') {
  return at(x, y, k, path('M0 -11L1.5 -1.5L9 0L1.5 1.5L0 11L-1.5 1.5L-9 0L-1.5 -1.5Z', color))
}
function zodiac(r, n) {
  return (
    ring(r, gilt, 1.5) +
    ring(r - 6, '#ba8244') +
    many(n, (i) =>
      group(
        `rotate(${(i * 360) / n})`,
        line(`M0 ${-r}v${i % 4 ? 4 : 12}`, gilt, 1.6) + (i % 4 ? '' : star(0, -r, 0.64)),
      ),
    )
  )
}
function rocks(w) {
  // Slabs of shale with separate lit facets, broken hatching and hanging roots.
  return (
    oval(0, 23, w, 33, '#192526') +
    many(26, (i) => {
      const x = ((i / 25) * 2 - 1) * w,
        y = random(25) + 8 * Math.abs(x / w)
      return at(
        x,
        y,
        0.65 + random(0.85),
        path('M-50 0L-29 -12L29 -6L53 7L22 38L7 88L-17 103L-39 48Z', stone, ink, 3) +
          path('M-47 1L-28 -11L25 -5L46 6L12 1L-5 12L-30 5Z', '#697669') +
          path('M28 2L19 26L4 29L-3 79L-15 94L-8 21Z', '#192126') +
          line('M-43 0L-21 -9L-4 -5M-34 4L-17 14L-19 33M29 13L19 28L9 31L4 55', '#be9f72', 1.6) +
          many(9, () =>
            line(`M${random(52) - 36} ${random(46)}l${-random(10)} ${random(26)}`, ink, 0.5 + random(2)),
          ),
        random(34) - 17,
      )
    }) +
    oval(0, 2, w * 0.93, 14, '#121617') +
    many(44, () => {
      const x = random(2 * w) - w
      return at(
        x,
        random(19) + 5,
        0.25 + random(0.8),
        many(8, () =>
          at(
            0,
            0,
            random(1.2),
            path('M0 0Q-13 -11 -5 -24L0 -14L1 -19L4 -7Z', random(1) < 0.4 ? '#425945' : ink),
            random(170) - 85,
          ),
        ),
      )
    })
  )
}
function pineTuft(x, y, size) {
  return at(
    x,
    y,
    size,
    many(16, () => {
      const u = random(128) - 64,
        v = random(22) + u * u * 0.003
      return at(
        u,
        v,
        0.6 + random(0.55),
        path('M-37 5L-14 -5L-17 -8L8 -16L0 -10L23 -9L20 -4L40 1L25 2L32 5L-8 10Z', ink) +
          many(29, () =>
            line(
              `M0 5l${random(82) - 41} ${-random(26)}`,
              ['#142a26', '#2e4d3b', '#183e35', '#47644b'][Math.floor(random(4))],
              1.4,
            ),
          ) +
          many(9, () => line(`M${random(45) - 25} -5l${random(23) - 11} ${-random(10)}`, '#8a9359', 1)),
      )
    }),
  )
}
function incense() {
  return (
    pair(path('M15 -6L29 4L30 -20Q60 -18 50 -55L44 -40L32 -44L35 -28L21 -29Z', bronze, ink, 3)) +
    path('M-38 -36Q-43 2 0 -3Q43 2 38 -36L24 -41Q0 -71 -24 -41Z', bronze, ink, 4) +
    oval(0, -36, 40, 5, gold, ink, 1.6) +
    line('M-29 -44Q0 -60 29 -44M-32 -19Q0 -5 32 -19', gilt, 2) +
    bearing(0, -22, 20) +
    oval(0, -56, 7, 7, gold, ink, 2) +
    many(4, (i) =>
      line(
        `M${i - 2} -60C-39 -103 63 -99 24 -142Q0 -174 ${42 + i * 4} -210`,
        i % 2 ? '#dbebcf' : '#b0d9bb',
        1.4,
      ),
    )
  )
}
function pine() {
  const bark =
    path(
      'M-230 9Q-143 -6 -180 -55Q-208 -107 -131 -160C-69 -225 -165 -209 -97 -281L-55 -291Q-98 -250 -75 -205Q-63 -178 -125 -124Q-165 -76 -106 -30L-54 -4L-93 -7L-44 10L-172 0Z',
      '#47392a',
      ink,
      7,
    ) +
    path('M-210 6Q-141 -20 -175 -66Q-192 -92 -135 -150L-153 -109Q-165 -73 -140 -56L-152 -26L-106 0Z') +
    line(
      'M-97 -277Q-117 -239 -93 -208Q-85 -163 -142 -128Q-193 -65 -143 -38M-128 -119Q-159 -64 -111 -32L-86 -17',
      '#a48a59',
      4,
    ) +
    many(65, () =>
      at(
        -157 + random(33),
        -99 + random(68),
        random(1.4),
        path('M-7 -17L2 -3L0 7L6 14L-4 11Z', random(1) > 0.22 ? ink : '#87694c'),
        random(90) - 48,
      ),
    )
  const branches = [
    [-104, -208, 42, -258, 135, -256],
    [-143, -129, -225, -135, -257, -178],
    [-121, -155, 20, -140, 96, -184],
    [-94, -240, -205, -223, -210, -246],
    [-111, -220, -24, -310, 24, -304],
    [-146, -102, -230, -83, -235, -96],
    [-106, -211, 10, -205, 48, -226],
  ]
  return (
    rocks(277) +
    bark +
    branches
      .map(
        ([x, y, b, c, u, v]) =>
          path(`M${x} ${y + 9}Q${b} ${c + 14} ${u} ${v}Q${b} ${c} ${x - 6} ${y - 8}Z`, ink, ink, 4) +
          line(`M${x} ${y - 2}Q${b} ${c + 2} ${u} ${v}`, '#634e31', 3) +
          many(9, (i) => line(`M${u - i * 3} ${v + 4}l${random(85) - 43} -24l24 -9`, ink, 2.6)) +
          pineTuft(u, v - 25, 0.78 + random(0.36)),
      )
      .join('') +
    pineTuft(-94, -303, 1.18) +
    path('M-160 3L-92 -23L123 -18L154 -3L124 18L-138 18Z', stone, ink, 3) +
    oval(5, -12, 103, 19, '#412b23', ink, 4) +
    oval(5, -20, 101, 17, '#b88b47', ink, 4) +
    many(11, (i) => oval(5, -20, 9 + i * 9, 1.5 + i * 1.4, 'none', i % 2 ? '#fee2a3' : '#734125', 1.5)) +
    many(32, (i) => line(`M${i * 6 - 89} -11l6 7`, '#e6ac5c', 1.5)) +
    at(178, -4, 1.18, incense())
  )
}
function ember(x, y, k) {
  return at(
    x,
    y,
    k,
    path('M-7 7C-53 -14 3 -57 -19 -97C6 -80 9 -57 5 -42Q18 -54 19 -68C39 -13 28 6 0 9Z', '#de3520') +
      path('M-6 7C-26 0 -8 -30 -2 -72Q12 -50 4 -21L17 -39Q23 0 -6 7Z', '#ff981e') +
      path('M0 6Q-9 0 2 -35L10 -12L15 -27Q17 4 0 6Z', '#fff8ba'),
  )
}
function chain(x, y, angle, n) {
  return at(
    x,
    y,
    1,
    many(
      n,
      (i) =>
        oval(0, i * 19, i % 2 ? 4 : 9, 14, 'none', ink, 7) +
        line(`M-5 ${i * 19 - 8}q-6 7 0 16`, '#a36537', 2),
    ),
    angle,
  )
}
function forge() {
  return (
    rocks(287) +
    glow(-28, -129, 270) +
    many(23, () => ember(random(212) - 135, -135 - random(51), 0.57 + random(1.03))) +
    at(
      -33,
      -13,
      1,
      pair(
        path('M49 -38L91 11L114 10L92 -9L94 -59L72 -73Z', bronze, ink, 5) +
          path(
            'M96 -166Q180 -156 160 -228L143 -207L111 -218L123 -183L100 -181L103 -197Q137 -205 170 -257Q215 -165 152 -122L100 -109Z',
            bronze,
            ink,
            6,
          ) +
          line('M116 -140Q188 -149 172 -223M86 -49L84 -13L97 5', gilt, 3),
      ) +
        path(
          'M-106 -223Q-56 -258 -49 -270L48 -270Q67 -242 106 -223L130 -213L119 -194L94 -180Q176 -103 85 -49L65 -18H-65L-85 -49Q-176 -103 -94 -180L-119 -194L-130 -213Z',
          bronze,
          ink,
          7,
        ) +
        oval(0, -213, 133, 17, bronze, ink, 5) +
        oval(0, -221, 128, 11, gold, ink, 4) +
        path('M-106 -165Q0 -142 106 -165L115 -126Q0 -88 -115 -126Z', '#5f231b', ink, 3) +
        many(11, (i) =>
          path(`M${i * 20 - 106} ${-153 - (i - 5) ** 2 * 0.3}l6 21l9 1l-3 -21Z`, '#ffab36', '#c24f21', 2),
        ) +
        pair(line('M19 -34L72 -40L82 -62Q132 -89 118 -136M82 -169L105 -174M28 -267L71 -239', gilt, 3)) +
        mask(0, -267, 84) +
        glow(0, -113, 105) +
        oval(0, -113, 80, 80, ink) +
        oval(0, -113, 64, 64, '#8c2616') +
        many(5, (i) => ember(i * 17 - 37, -85, 0.5 + random(0.5))) +
        bagua(0, -113, 165) +
        jewel(0, -105, 54) +
        pair(bearing(104, -87, 31)),
    ) +
    at(
      177,
      -2,
      0.93,
      path('M-72 -82H110L79 -54L28 -43L16 -26L33 -10L60 -4V9H-60L-43 -10Q-4 -27 -48 -48Z', stone, ink, 6) +
        line('M-67 -79H107L77 -58L17 -50M-41 -5L26 -9', '#f6bc77', 4) +
        at(
          -4,
          -93,
          1,
          path('M-9 -10H9V125H-9Z', bronze, ink, 3) +
            path('M-56 -28L51 -36L66 16L45 25H-58Z', stone, ink, 5) +
            line('M-51 -21L46 -28L55 13M-42 21L-42 -22M10 -24L11 21', gilt, 3) +
            bearing(-5, -2, 28),
          -35,
        ) +
        glow(7, -85, 65) +
        star(7, -85, 2),
    ) +
    many(125, () =>
      at(
        random(540) - 274,
        -random(310) - 7,
        random(1.8),
        path('M-1 -7L2 0L0 3L-1 0Z', random(1) > 0.5 ? gilt : '#ff6020'),
        random(75) - 35,
      ),
    )
  )
}
function lintel(w, y) {
  return at(
    0,
    y,
    1,
    path(`M-${w} -10L-${w - 21} -21H${w - 21}L${w} -10V11L${w - 22} 19H-${w - 22}L-${w} 11Z`, stone, ink, 5) +
      line(`M-${w - 5} -7H${w - 5}M-${w - 15} 11H${w - 15}`, gilt, 2.2) +
      many(15, (i) => at(((i - 7) * (w - 17)) / 7, 0, 1, line('M-8 -3V6H3V1H-1M8 6V-4H-3', '#b78b53', 1.6))),
  )
}
function rune(x, y, s, color) {
  return at(
    x,
    y,
    s,
    path('M-17 -36L0 -53L17 -36V31L0 49L-17 31Z', bronze, ink, 3) +
      line('M0 -46L11 -34V27L0 41L-11 27V-34Z', gilt, 2) +
      line('M-7 -23L3 -31L6 -12L-7 4L7 12L0 27M-8 20L7 -5M-2 -25V14', color, 3) +
      star(0, -6, 0.65),
  )
}
function shrine() {
  return (
    rocks(260) +
    at(
      0,
      -175,
      1,
      glow(0, 0, 207, 'sun') +
        zodiac(139, 64) +
        ring(111, gilt, 1.5) +
        many(8, (i) =>
          group(
            `rotate(${45 * i})`,
            line('M-22 -106L0 -127L22 -106M-11 -113H11', gilt, 1.8) + star(0, -129, 1),
          ),
        ),
    ) +
    pair(
      at(
        176,
        -40,
        1,
        path(
          'M-24 0L-16 -155L-34 -184L-27 -214L-10 -196L0 -233L11 -198L29 -213L34 -179L19 -155L24 0Z',
          stone,
          ink,
          5,
        ) +
          rune(0, -100, 0.91, gilt) +
          mask(0, -175, 55) +
          line('M-10 -52V-3M10 -52V-3', gilt, 3) +
          path('M-4 -163Q44 -126 77 -169Q58 -131 98 -110Q69 -120 64 -146Q31 -106 -4 -163', red, ink, 1.4),
      ),
    ) +
    path('M-152 -88H152L134 -12H-134Z', bronze, ink, 5) +
    lintel(198, -15) +
    lintel(226, -85) +
    pair(bearing(128, -49, 38)) +
    mask(0, -53, 69) +
    at(
      -53,
      -202,
      1.06,
      bagua(0, 0, 168) +
        path('M0 -112L48 -56L34 -12L51 54L0 96L-52 54L-33 -11L-49 -56Z', gold, ink, 5) +
        path('M0 -97L38 -50L23 -7L36 54L0 82L-36 54L-23 -7L-38 -50Z', '#19453f', ink, 3) +
        line('M-21 -45L7 -67L23 -43L-8 -29L13 4L-21 27L18 51L-4 69', gilt, 3) +
        [
          [-21, -45],
          [7, -67],
          [23, -43],
          [-8, -29],
          [13, 4],
          [-21, 27],
          [18, 51],
          [-4, 69],
        ]
          .map(([x, y]) => glow(x, y, 13, 'sun') + star(x, y, 0.67))
          .join(''),
      -9,
    ) +
    at(
      111,
      -108,
      1,
      oval(0, -4, 31, 7, gold, ink, 3) +
        path('M-57 -62Q-49 -20 -10 -21L-11 -5H11L10 -21Q49 -20 57 -62Z', bronze, ink, 4) +
        oval(0, -62, 57, 14, gold, ink, 3) +
        oval(0, -60, 48, 10, '#cd4b0d', '#5e2814', 2) +
        glow(0, -66, 57) +
        line('M-34 -61Q0 -71 36 -60', '#ffef96', 3) +
        line('M-24 -63C-56 -98 38 -94 7 -118Q-8 -134 22 -155M3 -69Q30 -89 21 -98', '#ffebaa', 2) +
        star(21, -70, 1.4),
    ) +
    at(-170, -41, 0.68, staff(0, 0, 168), -34)
  )
}
function altar() {
  const seals = [
    [-228, -176],
    [-130, -236],
    [0, -270],
    [130, -236],
    [228, -176],
  ]
  return (
    at(0, -134, 1, glow(0, 0, 226, 'chi') + sky(0, 0, 252) + zodiac(146, 72) + taiji(0, 0, 110)) +
    many(3, (i) => at(0, -123, 1, oval(0, 0, 265 - i * 10, 46 + i * 6, 'none', gilt, 1.8), i * 20 - 20)) +
    line('M-228 -176L-130 -236L0 -270L130 -236L228 -176L-130 -236L0 -121L130 -236L-228 -176', '#ffe5a7', 2) +
    seals
      .map(([x, y], i) =>
        at(
          x,
          y,
          1,
          glow(0, 0, 65, 'sun') +
            oval(0, 0, 30, 30, ink, gilt, 3) +
            rune(0, 0, 1.22, ['#ffd668', '#83ff8d', '#8bd9ff', '#ff9b55', '#fff6ab'][i]) +
            star(0, -65, 1),
          (i - 2) * 14,
        ),
      )
      .join('') +
    path('M-220 -69L-164 -10L-71 3L0 66L71 3L164 -10L220 -69Z', bronze, ink, 5) +
    pair(line('M177 -41L134 -12L67 -7L0 51M132 -44L0 29', gilt, 3) + bearing(131, -29, 38)) +
    lintel(236, -52) +
    oval(0, -72, 235, 33, bronze, ink, 5) +
    bagua(0, -76, 444, 66) +
    mask(0, -24, 96) +
    glow(0, -84, 51, 'chi') +
    star(0, -84, 1.7) +
    many(12, (i) => star(random(530) - 265, -random(120) - 85, random(1.1)))
  )
}
function lantern(x, y, s) {
  return at(
    x,
    y,
    s,
    glow(0, 0, 67, 'chi') +
      line('M0 -51V43M-3 24L-6 42M3 24L4 45', gilt, 2) +
      oval(0, 0, 17, 24, 'url(#jade)', ink, 2) +
      oval(0, -23, 13, 4, gold, ink, 2) +
      oval(0, 21, 12, 3, gold, ink, 2) +
      oval(0, -2, 8, 21, 'none', '#286e5e', 1.5) +
      line('M-15 -13H15M-16 11H16', '#357765', 2) +
      glow(0, -3, 21, 'mist') +
      star(0, -3, 0.68, '#eaffbf'),
  )
}
function roof(x, y, s) {
  return at(
    x,
    y,
    s,
    path(
      'M-187 -60Q-139 -12 -38 -79L-8 -108L0 -137L8 -108L38 -79Q139 -12 187 -60L160 -19L118 -1L0 -9L-118 -1L-160 -19Z',
      '#15252a',
      ink,
      5,
    ) +
      pair(
        path('M0 -109Q107 -18 182 -57Q112 -10 0 -96Z', gold, ink, 2) +
          many(26, (i) =>
            line(
              `M${i * 5} ${-94 + Math.sin(i * 0.061) * 60}Q${i * 4} -24 ${i * 6} ${-17 - Math.max(0, i - 18) * 1.4}`,
              i % 3 ? '#375454' : '#72846c',
              i % 3 ? 2 : 3,
            ),
          ) +
          line('M0 -13Q158 2 183 -56M0 -7L114 -1L152 -13', '#d49d54', 3) +
          path('M166 -44L185 -78L188 -60L203 -77L195 -44L182 -36Z', bronze, ink, 2),
      ) +
      oval(0, -113, 8, 10, gold, ink, 2) +
      mask(0, -25, 39),
  )
}
function fungus() {
  const cap =
    path('M-10 39Q17 8 -18 -7L5 -24Q42 11 7 40Z', gold, ink, 3) +
    path(
      'M0 0C-56 29 -80 -21 -40 -35C-41 -54 -10 -62 8 -50C38 -68 70 -40 57 -25C88 2 37 27 13 3Q-2 -14 0 0Z',
      'url(#jade)',
      ink,
      4,
    ) +
    many(5, (i) =>
      at(
        0,
        0,
        1 - i * 0.14,
        line(
          'M-5 -1C-58 21 -74 -20 -36 -31Q-26 -55 9 -43Q54 -52 50 -23C74 -7 48 18 17 0',
          i % 2 ? '#174c3e' : '#d7ef90',
          2.3,
        ),
      ),
    ) +
    star(-35, -25, 1)
  return (
    glow(0, 0, 84, 'chi') +
    at(-33, 0, 0.82, cap, -21) +
    at(19, -17, 0.9, cap, 17) +
    at(53, 22, 0.52, cap, 28) +
    at(-12, 30, 0.57, cap, -15)
  )
}
function market() {
  const drawers = many(5, (j) =>
    many(7, (i) =>
      at(
        i * 34 - 107,
        j * 25 - 151,
        1,
        path('M-16 -11H16V11H-16Z', bronze, ink, 2) +
          line('M-11 -8H11', gilt, 1.3) +
          oval(0, 2, 4, 3, gold, ink, 1.5),
      ),
    ),
  )
  return (
    rocks(296) +
    path('M-152 -207H152V3H-152Z', '#351d19', ink, 5) +
    drawers +
    pair(
      path('M121 -208H151V22H118Z', bronze, ink, 4) +
        line('M127 -199V0', gilt, 3) +
        line('M97 -210Q177 -83 292 -166', ink, 5) +
        lantern(182, -108, 1.18) +
        lantern(251, -101, 0.8),
    ) +
    lintel(174, -3) +
    roof(0, -184, 1.18) +
    at(-84, -42, 0.94, jade(0, 0, 78)) +
    at(-135, -35, 0.6, staff(0, 0, 117), -22) +
    at(132, -52, 1.11, fungus()) +
    pair(lantern(118, -162, 1.06))
  )
}
function distantTown() {
  return many(10, (i) =>
    at(
      i % 2 ? 1000 + random(290) : random(325),
      255 + random(130),
      0.22 + random(0.39),
      rocks(168) +
        path('M-142 4L132 0L120 98L45 238L21 425H-120Z', stone) +
        many(3, (j) =>
          at(
            0,
            -j * 102,
            1 - j * 0.12,
            path('M-130 0V-145H130V0Z', ink) +
              many(12, (k) =>
                path(`M${k * 20 - 113} -20v-59h9v59Z`, random(1) < 0.36 ? '#ffb059' : '#65c4ae'),
              ) +
              roof(0, -87, 1),
          ),
        ),
    ),
  )
}
function backdrop(i) {
  let scene = many(26, () =>
    at(
      random(1380) - 35,
      random(160) + 224,
      1,
      group('scale(1 .09)', glow(0, 0, 100 + random(200), i === 2 ? 'fire' : i === 4 ? 'chi' : 'mist'), 0.33),
    ),
  )
  if (i < 2)
    scene += many(12, () =>
      at(
        720 + random(410),
        random(115) + 80,
        0.23 + random(0.69),
        path('M-18 -7Q-3 -6 0 1Q6 -10 21 -9Q6 -6 1 5L-1 6Q-8 -5 -18 -7'),
        random(26) - 13,
      ),
    )
  if (i === 1 || i === 4) scene += pairRope(i === 4)
  if (i === 2) scene += chain(138, -18, -23, 26) + chain(1144, -32, 31, 29) + chain(1038, -20, -23, 25)
  if (i === 3)
    scene +=
      at(682, 206, 1, zodiac(232, 120) + zodiac(207, 40)) +
      many(65, () => star(random(1230), random(400), random(1.1)))
  if (i === 4)
    scene +=
      group('', distantTown(), 0.75) + group('translate(700 384) scale(5 .27)', glow(0, 0, 170, 'chi'), 0.31)
  return scene
}
function pairRope(lit) {
  return at(
    640,
    0,
    1,
    pair(
      line('M-680 39Q-430 259 -200 62', ink, 5) +
        line('M-680 36Q-430 256 -200 59', gilt, 1) +
        many(7, (i) =>
          at(
            i * 63 - 612,
            155 - (i * 63 - 174) ** 2 * 0.0018,
            0.76 + random(0.41),
            lit
              ? lantern(0, 36, 1)
              : path('M-9 0L9 -6L7 57L2 46L-12 69Z', i % 2 ? red : '#e3c485', ink, 1.7) +
                  line('M-4 9H5L-3 16L3 29M-7 22L5 17M1 12V38', ink, 1.7),
            i * 4 - 11,
          ),
        ),
    ),
  )
}

const scenes = [pine, shrine, forge, altar, market]
const origins = [
  [465, 350],
  [649, 363],
  [650, 367],
  [659, 364],
  [662, 365],
]
const icons = [
  [290, 386, 0.72],
  [256, 389, 0.87],
  [264, 393, 0.84],
  [256, 395, 0.85],
  [256, 394, 0.83],
]
const svg = (w, h, body) =>
  Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${w * 2}" height="${h * 2}" viewBox="0 0 ${w} ${h}" stroke-linejoin="round" stroke-linecap="round"><defs>${defs}</defs>${body}</svg>`,
  )

async function landscape(i) {
  const [top, left, tint, opacity] = [
    [316, 1, '#c97346', 0.1],
    [3, 189, '#215453', 0.32],
    [943, 134, '#410f13', 0.65],
    [630, 201, '#142541', 0.55],
    [943, 226, '#092934', 0.76],
  ][i]
  const src = await sharp('godot/assets/art/mountains.png')
    .extract({ top, left, width: 976, height: 293 })
    .resize(1280, 460, { fit: 'fill' })
    .png()
    .toBuffer()
  return (
    `<image width="1280" height="460" xlink:href="data:image/png;base64,${src.toString('base64')}"/>` +
    group('', path('M0 0H1280V460H0Z', tint), opacity) +
    backdrop(i)
  )
}

// Lightly disturb ink edges in supersampled space. Share one pigment grain across the cutouts.
async function printLayer(file, layer, body) {
  const [w, h] = sizes[layer],
    icon = layer === 'icon'
  const src = await sharp(svg(w, h, body))
    .ensureAlpha()
    .raw()
    .toBuffer()
  const pixels = Buffer.alloc(src.length)
  const clamp = (x) => Math.max(0, Math.min(1, x))
  for (let y = 0; y < h * 2; y++)
    for (let x = 0; x < w * 2; x++) {
      const edge = Math.min(x, y, w * 2 - x - 1, h * 2 - y - 1)
      if (edge < 24) continue
      const radius = Math.hypot(x - w, y - h)
      const grain = random(1) - 0.5,
        fibre = Math.sin(0.23 * x + 0.19 * y) + Math.sin(0.037 * x - 0.07 * y)
      const coverage = icon ? clamp((480 - radius + fibre * 6) / 38) : clamp((edge - 24 + fibre * 2) / 9)
      const u = x + Math.round((Math.sin(0.09 * y) + Math.cos(y * 0.031 + x * 0.17)) * 0.63 + grain * 1.7)
      const v = y + Math.round(fibre * 0.63 + random(1.8) - 0.9)
      const p = (v * w * 2 + u) * 4,
        q = (y * w * 2 + x) * 4
      if (!src[p + 3] || !coverage) continue
      const tone = grain * 25 + fibre * 1.4
      for (let c = 0; c < 3; c++) pixels[q + c] = Math.min(255, Math.max(0, src[p + c] + tone))
      pixels[q + 3] = Math.round(src[p + 3] * coverage)
    }
  await sharp(pixels, { raw: { width: w * 2, height: h * 2, channels: 4 } })
    .resize(w, h)
    .png()
    .toFile(file)
}
async function verify(file, layer) {
  const [w, h] = sizes[layer]
  const { data, info } = await sharp(file).raw().toBuffer({ resolveWithObject: true })
  assert.deepEqual([info.width, info.height, info.channels], [w, h, 4], file)
  let opaque = 0,
    clear = 0
  for (let i = 0; i < w * h; i++) {
    const a = data[i * 4 + 3],
      x = i % w,
      y = Math.floor(i / w)
    if (a > 220) opaque++
    if (!a) clear++
    if (Math.min(x, y, w - 1 - x, h - 1 - y) < 8) assert.equal(a, 0, file + ' dirty margin')
  }
  assert(
    opaque > w * h * (layer === 'bg' ? 0.82 : 0.058) && clear > w * h * (layer === 'bg' ? 0.04 : 0.28),
    file + ' invalid coverage',
  )
  if (check) {
    const settings = await readFile(file + '.import', 'utf8')
    for (const field of [
      'importer="texture"',
      'type="CompressedTexture2D"',
      'compress/mode=0',
      'process/fix_alpha_border=true',
      'process/premult_alpha=false',
      'process/size_limit=0',
      `source_file="${file.replace('godot/', 'res://')}"`,
    ])
      assert(settings.split(/\r?\n/).includes(field), file + ' import: ' + field)
  }
}
for (const [i, name] of names.entries()) {
  const folder = root + '/' + name
  if (!check) await mkdir(folder, { recursive: true })
  const subject = check ? '' : scenes[i]()
  for (const layer of Object.keys(sizes)) {
    const file = `${folder}/${layer}.png`
    if (!check) {
      let body
      if (layer === 'bg') body = await landscape(i)
      else if (layer === 'icon')
        body = glow(256, 242, 213, i === 4 ? 'chi' : 'sun') + at(...icons[i], subject)
      else body = at(...origins[i], i === 0 ? 0.91 : 1, subject)
      await printLayer(file, layer, body)
    }
    await verify(file, layer)
  }
  console.log(name, 'OK')
}
console.log('Journey art:', check ? 'checked 15 RGBA layers and imports' : 'built 15 RGBA layers')
