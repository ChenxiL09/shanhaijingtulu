// node scripts/build-godot-bronze.mjs [--check]  (run from the repository root)
import { mkdir, readFile } from 'node:fs/promises'
import { dirname } from 'node:path'
import assert from 'node:assert/strict'
import sharp from 'sharp'

const { bronze } = JSON.parse(await readFile('godot/data/depth_visuals.json')).machine
const file = bronze.atlas.replace('res://', 'godot/')
const pad = bronze.padding
const sizes = Object.values(bronze.pieces).map(({ region: [x, y, w, h] }) => [
  x + 4 * w + 7 * pad,
  y + h + pad,
])
const width = Math.max(...sizes.map((s) => s[0]))
const height = Math.max(...sizes.map((s) => s[1]))
const blank = (width, height) => sharp({ create: { width, height, channels: 4, background: '#00000000' } })
const paint = (w, h, body) =>
  sharp(
    Buffer.from(`<svg width="${w}" height="${h}" xmlns="http://www.w3.org/2000/svg">
 <defs><linearGradient id="ore" x2=".28" y2="1">
 <stop stop-color="#ffe29a"/><stop offset=".22" stop-color="#c58b41"/><stop offset=".43" stop-color="#705131"/>
 <stop offset=".58" stop-color="#deb060"/><stop offset=".9" stop-color="#744827"/><stop offset="1" stop-color="#352720"/>
 </linearGradient></defs>${body}</svg>`),
  )
    .png()
    .toBuffer()
const repeat = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join('')
const rotate = (n, body) => repeat(n, (i) => `<g transform="rotate(${(360 * i) / n})">${body}</g>`)
const gold = 'fill="url(#ore)" stroke="#36241a" stroke-width="2"'
const inset = 'fill="#244740" stroke="#30231b" stroke-width="2"'
const circle = (r, style = gold) => `<circle r="${r}" ${style}/>`
const stud = circle(6) + '<circle cx="-1" cy="-2" r="2.4" fill="#ffe8a9"/>'
const motif =
  '<path d="M-19 4V-6H-4V1H-12M19 4V-6H4V1H12M0 -2V6" fill="none" stroke="#e8b469" stroke-width="3"/>'
const front = {
  rail: `<rect x="-168" y="-10" width="336" height="20" fill="url(#ore)"/>
    <path d="M-168 -5H168M-168 4H168" stroke="#37291d" stroke-width="3"/>
    <path d="M-168 -8H168M-168 1H168" stroke="#ffdb89" stroke-width="1.5"/>
    ${repeat(7, (i) => `<g transform="translate(${i * 48 - 144} 0) scale(.9 .62)">${motif}</g>`)}`,
  corner: `<path d="M-30 -12L-12 -30H17L30 -16V12L12 30H-17L-30 16Z" ${gold}/>
    <path d="M-23 -10L-10 -23H10L23 -10V10L10 23H-10L-23 10Z" ${inset}/>
    ${rotate(4, '<path d="M-14 -15H1V-10H-6" fill="none" stroke="#d6a561" stroke-width="3"/>')}${stud}`,
  cap: `<path d="M-7 -134L-4 -172H4L7 -134V134L4 172H-4L-7 134Z" fill="url(#ore)"/>
    <path d="M-6 -132V134M5 -130V134" stroke="#34281c" stroke-width="3"/>
    <path d="M-2 -139V136" stroke="#ffe2a0" stroke-width="2"/>
    ${repeat(2, (i) => `<path d="M-7 ${i ? 100 : -100}h14" stroke="#203731" stroke-width="12"/>`)}`,
  pin: `<path d="M-14 12L0 66L14 12Z" ${gold}/><path d="M-6 26L0 59V26Z" fill="#fff0ac"/>
    ${circle(33)}${circle(27, inset)}${rotate(8, '<rect x="-3" y="-29" width="6" height="7" fill="#ffc773"/>')}
    ${circle(21, 'fill="#932617" stroke="#f1ad57" stroke-width="3"')}
    <path d="M0 -17L13 0L0 17L-13 0Z" fill="#e3461c"/><path d="M0 -14L-10 0H0Z" fill="#ffdfa3"/>`,
  bearing: `${circle(86)}${circle(80, inset)}${circle(70)}${circle(62, inset)}
    ${rotate(12, `<g transform="translate(0 -71)">${stud}</g><path d="M-3 -56V-44H4V-50" stroke="#eac27a" stroke-width="3" fill="none"/>`)}
    ${circle(39)}${circle(30, inset)}${circle(17)}`,
  seal: `<circle r="145" fill="none" stroke="#37241a" stroke-width="36"/>
    <circle r="154" fill="none" stroke="url(#ore)" stroke-width="16"/>
    ${rotate(60, '<path d="M-3 148L1 158" stroke="#734723" stroke-width="3"/>')}
    <circle r="161" fill="none" stroke="#f1c879" stroke-width="1.8"/>`,
}
for (const [id, teeth, r] of [
  ['gear', 12, 26],
  ['pinion', 9, 20],
]) {
  const outline = repeat(teeth * 4, (i) => {
    const angle = ((i - 0.5) * Math.PI) / (teeth * 2)
    const radius = i % 4 < 2 ? r : r * 0.76
    return `${radius * Math.cos(angle)},${radius * Math.sin(angle)} `
  })
  front[id] = `<polygon points="${outline}" ${gold}/>${circle(r * 0.61, inset)}${rotate(
    3,
    `<path d="M0 -4V-${r * 0.64}" stroke="#daa952" stroke-width="4"/>`,
  )}${stud}`
}

// Side sections are untextured cast silhouettes. Only the face carries engraved lines.
const layers = []
const cells = []
for (const [id, spec] of Object.entries(bronze.pieces)) {
  const [x, y, w, h] = spec.region
  const face =
    id === 'mask'
      ? await sharp('godot/assets/art/bronze.png')
          .extract({ left: 0, top: 625, width: 622, height: 624 })
          .resize(w, h)
          .png()
          .toBuffer()
      : await paint(w, h, `<g transform="translate(${w / 2} ${id === 'pin' ? 36 : h / 2})">${front[id]}</g>`)
  const solid = async (color, inset) => {
    const mask = await sharp(face)
      .resize(w - inset * 2, h - inset * 2, { fit: 'fill' })
      .png()
      .toBuffer()
    return sharp({ create: { width: w - inset * 2, height: h - inset * 2, channels: 4, background: color } })
      .composite([{ input: mask, blend: 'dest-in' }])
      .png()
      .toBuffer()
  }
  const wall = await solid('#ffffff', 0)
  const bevel = await solid('#ffffff', id === 'rail' || id === 'cap' ? 0 : 1)
  const lift = Math.ceil((spec.relief * h) / spec.size[1])
  const baked = await blank(w, h)
    .composite([
      { input: await solid('#462d1c', 0), left: 0, top: 0 },
      {
        input: await sharp(face)
          .resize(w, h - lift, { fit: 'fill' })
          .png()
          .toBuffer(),
        left: 0,
        top: 0,
      },
    ])
    .png()
    .toBuffer()
  for (const [i, input] of [wall, bevel, face, baked].entries()) {
    const left = x + i * (w + pad * 2)
    cells.push({ left, top: y, width: w, height: h })
    layers.push({
      input,
      left: left + (i === 1 && !['rail', 'cap'].includes(id) ? 1 : 0),
      top: y + (i === 1 && !['rail', 'cap'].includes(id) ? 1 : 0),
    })
  }
}
const png = await blank(width, height).composite(layers).png().toBuffer()
if (process.argv.includes('--check')) {
  const pixels = await sharp(file).ensureAlpha().raw().toBuffer()
  assert.deepEqual(pixels, await sharp(png).raw().toBuffer(), 'Atlas differs from generated sections')
  const occupied = new Uint8Array(width * height)
  for (const { left, top, width: w, height: h } of cells) {
    let visible = 0
    for (let y = top - pad; y < top + h + pad; y++)
      for (let x = left - pad; x < left + w + pad; x++) {
        const at = y * width + x
        assert(x >= 0 && x < width && y >= 0 && y < height && !occupied[at], 'Overlapping atlas cells')
        occupied[at] = 1
        const alpha = pixels[4 * at + 3]
        if (x < left || x >= left + w || y < top || y >= top + h)
          assert.equal(alpha, 0, 'Nonempty atlas padding')
        else if (alpha >= 128) visible++
      }
    assert(visible > 0, 'Empty section')
  }
} else {
  await mkdir(dirname(file), { recursive: true })
  await sharp(png).toFile(file)
}
console.log(`${file}: ${width}×${height}, ${cells.length} sections, ${pad}px padding`)
