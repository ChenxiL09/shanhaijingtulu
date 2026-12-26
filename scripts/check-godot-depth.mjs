// Offline design-pixel coverage. Run from any directory with node scripts/check-godot-depth.mjs.
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const root = fileURLToPath(new URL('../godot/', import.meta.url))
const read = (name) => JSON.parse(readFileSync(join(root, 'data', name + '.json')))
const { parts, inlays } = read('parts')
const { skeletons, feet } = read('pose_spec')
const { parts: profiles, attachmentOverrides: overrides } = read('depth_visuals')
const ids = (axis) => Object.keys(parts).filter((id) => parts[id].axis === axis)
const axes = ['tail', 'head', 'wing']
for (const arg of process.argv.slice(2))
  assert(arg === '--suite=attachments' || arg.startsWith('--out='), 'Unknown option ' + arg)
// Reconstruct in artwork coordinates, independently of the mask authoring script.
async function pixels(path, width, height) {
  const { data, info } = await sharp(join(root, path.replace('res://', '')))
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })
  assert.deepEqual([info.width, info.height], [width, height], path)
  return data
}
async function verifyPortrait(profile, painting, names) {
  const [w, h] = profile.sourceSize
  const original = await pixels('assets/art/' + painting + '.webp', w, h)
  const joined = Buffer.alloc(original.length)
  const ids = new Set(['root'])
  const order = new Set()
  const masks = {}
  let slices = 0
  for (const layer of profile.layers) {
    assert(
      ids.has(layer.parent) && !ids.has(layer.id) && !order.has(layer.order),
      layer.id + ' invalid hierarchy/order',
    )
    assert(layer.grid.every((x) => Number.isInteger(x) && x >= 1 && x <= 32))
    assert(layer.pivot.concat(layer.tip).every(Number.isFinite))
    ids.add(layer.id)
    order.add(layer.order)
  }
  assert.deepEqual([...ids].slice(1).sort(), names.split(' ').sort())
  for (const [name, [id, x, y]] of Object.entries(profile.sockets))
    assert(ids.has(id) && x >= 0 && x <= w && y >= 0 && y <= h, name)
  for (const layer of [...profile.layers].sort((a, b) => a.order - b.order)) {
    const [left, top, width, height] = layer.sourceRect
    assert(width * height < w * h, layer.id + ' full-size duplicate')
    const face = await pixels(profile.folder + layer.texture, width, height)
    const mask = (masks[layer.id] = new Uint8Array(w * h))
    let area = 0
    for (let y = 0; y < height; y++)
      for (let x = 0; x < width; x++) {
        const from = (y * width + x) * 4,
          alpha = face[from + 3]
        if (!alpha) continue
        assert(x >= 6 && y >= 6 && x < width - 6 && y < height - 6, layer.id + ' edge guard')
        const pos = (top + y) * w + left + x
        assert(left + x >= 0 && left + x < w && top + y >= 0 && top + y < h)
        mask[pos] = alpha
        if (alpha >= 128) area++
        joined.writeUInt32LE(face.readUInt32LE(from), pos * 4)
      }
    assert(area >= 50, layer.id + ' empty')
    if (!layer.slices) continue
    assert(layer.slices.length >= 3 && layer.slices.length <= 6)
    let prev = face,
      z = layer.depthZ
    for (const wall of [...layer.slices].reverse()) {
      const image = await pixels(profile.folder + wall.texture, width, height)
      assert(!image.equals(face) && !image.equals(prev) && image.some((x, i) => i % 4 === 3 && x > 0))
      assert(
        z > wall.depthZ &&
          (z - wall.depthZ) * Math.hypot(Math.sin(Math.PI / 12), Math.sin((8 * Math.PI) / 180)) <= 1.5,
      )
      for (let p = 3; p < image.length; p += 4)
        if (image[p]) assert(face[p] >= 224, wall.texture + ' wall beyond face')
      prev = image
      z = wall.depthZ
      slices++
    }
  }
  for (let p = 3; p < original.length; p += 4) {
    if (original[p] < 6) assert(joined[p] < 6)
    else
      assert(
        original.readUInt32LE(p - 3) === joined.readUInt32LE(p - 3),
        painting + ' painted pixel ' + (p - 3) / 4,
      )
  }
  const pairs = painting.includes('fuzhu')
    ? [
        'neck body',
        'head neck',
        'horn_near head',
        'tail_near body',
        'leg_front body',
        'leg_back body',
        'leg_front_far body',
        'leg_back_far body',
        'ornament neck',
      ]
    : [
        'head body',
        'mane body',
        'jaw_lower mouth',
        'jaw_upper mouth',
        'fang_upper jaw_upper',
        'fang_lower jaw_lower',
        'claw_near body',
        'horn_near head',
        'bronze claw_near',
      ]
  let min = w * h
  for (const pair of pairs) {
    const [a, b] = pair.split(' ').map((k) => masks[k])
    if (!a && profile.layers === profile.medium) continue
    let count = 0
    for (let i = 0; i < a.length; i++) if (a[i] >= 128 && b[i] >= 128) count++
    assert(count >= 16, painting + ' joint ' + pair + ': ' + count)
    min = Math.min(min, count)
  }
  assert.equal(slices, painting.includes('fuzhu') || profile.layers === profile.medium ? 0 : 6)
  console.log(
    painting,
    profile.layers.length,
    'layers,',
    slices,
    'walls, exact visible source pixels (alpha >= 6), minimum joint overlap',
    min,
  )
}
async function verifyScrolls(stages) {
  const atlas = await pixels('assets/art/mountains.png', 1254, 1254)
  for (const [index, top] of [3, 316, 630, 943].entries()) {
    const scene = stages['act' + (index + 1)]
    const [w, h] = scene.sourceSize
    for (const quality of ['medium', 'high']) {
      const layers = scene[quality],
        canvas = Buffer.alloc(w * h * 4)
      assert.deepEqual(
        layers.map((l) => l.ratio),
        quality === 'high' ? [0.08, 0.18, 0.4, 0.7, 1, 1.15] : [0.15, 0.55, 1],
      )
      for (const [i, item] of layers.entries()) {
        const [x, y, width, height] = item.sourceRect
        assert(x === 0 && width === w && y >= 0 && y + height <= h)
        const img = await pixels(scene.folder + item.id + '.png', width, height)
        if (!i)
          assert(
            y === 0 && height === h && img.every((c, p) => p % 4 !== 3 || c === 255),
            'Sky must cover all overscan',
          )
        for (let p = 0; p < img.length; p += 4)
          if (img[p + 3]) canvas.writeUInt32LE(img.readUInt32LE(p), p + 4 * y * w)
      }
      assert(canvas.equals(atlas.subarray(4 * top * w, 4 * (top + h) * w)), scene.folder + ' ' + quality)
    }
  }
  console.log('4 scrolls | 3/6 layers | 8 pixel-perfect composites and opaque sky plates')
}
const visuals = read('depth_visuals')
await verifyPortrait(
  visuals.spirits.fuzhu,
  'spirits/fuzhu',
  'body neck head horn_near horn_far leg_front leg_back leg_front_far leg_back_far tail_near tail_far tassels ornament',
)
await verifyPortrait(
  visuals.foes.taotie,
  'foes/taotie',
  'body head armor mane claw_near claw_far horn_near horn_far mouth jaw_upper jaw_lower fang_upper fang_lower bronze ornament',
)
await verifyPortrait(
  { ...visuals.spirits.fuzhu, layers: visuals.spirits.fuzhu.medium },
  'spirits/fuzhu',
  'body neck head horn_near horn_far leg_front leg_back leg_back_far tail_near tail_far ornament',
)
await verifyPortrait(
  { ...visuals.foes.taotie, layers: visuals.foes.taotie.medium },
  'foes/taotie',
  'body head armor mane claw_near claw_far horn_near horn_far mouth jaw_upper jaw_lower ornament',
)
await verifyScrolls(visuals.stages)

const thresholds = [64, 128, 192]
const angles = [-12, -8, 0, 8, 12]
const travel = [0, 4, 8, 12]
const rig = 0.8
const longNecks = ['deer', 'snake', 'marsh', 'fuzhuHead', 'dragonHead', 'xiangliuHead', 'moonFox']
const textures = new Map()
const isFootInlay = (id) =>
  inlays[id]?.socket === 'forepaw' && existsSync(join(root, 'assets/inlays', id + '.png'))
const art = (id, base = false) => {
  const inlay = join(root, 'assets/inlays', id + '.png')
  return !base && existsSync(inlay) ? inlay : join(root, 'assets/art/parts', parts[id].assetKey + '.webp')
}
for (const path of new Set(Object.keys(parts).map((id) => art(id)))) {
  const { data, info } = await sharp(path)
    .ensureAlpha()
    .extractChannel(3)
    .raw()
    .toBuffer({ resolveWithObject: true })
  assert(data.some((a) => a >= 192) && data.some((a) => a < 64), 'Invalid Alpha ' + path)
  textures.set(path, { data, width: info.width, height: info.height })
}
assert.deepEqual(
  ['body', ...axes, 'aura'].map((a) => ids(a).length),
  [25, 25, 25, 10, 10],
)
assert.deepEqual(ids('tail').filter(isFootInlay).sort(), Object.keys(overrides.forepaw.baseTail).sort())
assert.deepEqual(overrides.forepaw.baseTail, {
  kuiniu: 'claw',
  gouMang: 'brush',
  flameHeel: 'cinder',
  goldHook: 'thunderTail',
})
assert(!isFootInlay('scorpion') && art('scorpion') === art('bone'))

// The common pivot translation and roll are factored out. Include its nonuniform scale and the
// shared body spring. Rotations and compression are applied only outside the pinned joint.
const poses = [
  { name: 'neutral', t: 0, lean: 0, sx: 1, sy: 1, tail: 0, wing: 0, head: 0, pulse: 1 },
  { name: 'idle', t: 0.71, lean: 0.04, sx: 1, sy: 1.025, tail: 0.28, wing: 0.29, head: 0.1, pulse: 1 },
  { name: 'hit', t: 1.6, lean: -0.13, sx: 0.82, sy: 1.16, tail: -0.24, wing: -0.32, head: -0.38, pulse: 1 },
  {
    name: 'windup',
    t: 2.11,
    lean: -0.08,
    sx: 1.12,
    sy: 0.76,
    tail: 0.32,
    wing: -0.22,
    head: -0.25,
    pulse: 1,
  },
  {
    name: 'assemble',
    t: 0.09,
    lean: 0.03,
    sx: 1.1 * 0.8,
    sy: 0.91 * 0.8,
    tail: 0.35,
    wing: -0.36,
    head: -0.3,
    pulse: 0.78,
  },
]
const smooth = (d, a, b) => {
  const t = Math.max(0, Math.min(1, (d - a) / (b - a)))
  return t * t * (3 - 2 * t)
}
const grid = (n, pin) => {
  const line = Array.from({ length: n + 1 }, (_, i) => i / n)
  if (pin > 0 && pin < 1 && Math.abs(pin * n - Math.round(pin * n)) > 1e-5)
    line.splice(Math.ceil(pin * n), 0, pin)
  return line
}
function geometry(body, id, axis, original = false, foot = -1) {
  const key = [parts[body].parentId, parts[body].assetKey, 'sheep'].find((k) => skeletons[k])
  const sk = skeletons[key]
  const paw = feet[key] ?? feet.sheep
  const anchor = sk[axis + 'Anchor']
  const x = foot >= 0 ? paw[foot] - 300 : anchor ? anchor.x - 300 : 0
  const y = foot >= 0 ? paw[foot + 1] - 348 : anchor ? anchor.y - 348 : 0
  const scale = anchor?.scale ?? 1
  const long = axis === 'head' && longNecks.includes(parts[id].parentId ?? id)
  const rock = !original && id === 'rock' && axis === 'tail'
  const base = !original && axis === 'tail' && isFootInlay(id) ? overrides.forepaw.baseTail[id] : null
  const tex = textures.get(art(base ?? id, !!base))
  const profile = profiles[long ? 'longNeck' : axis]
  const mirror = !original && axis === 'wing' && overrides.wing.mirrorX.includes(id)
  const [tw, th, cx, cy, cols, rows] = {
    body: [390, 250, 0, -125, 12, 8],
    head: long ? [236, 236, 18, -32, 8, 8] : [224, 212, 14, -18, 8, 8],
    tail: [216, 198, -72 + (rock ? (overrides.rock.offsetXByBody[body] ?? 0) : 0), -62, 12, 8],
    wing: [280, 210, ...((!original && overrides.wing.center[id]) || [-110, -82]), 12, 8],
    foot: [...overrides.forepaw.size, ...overrides.forepaw.center, 1, 1],
  }[axis]
  const fit = Math.min(tw / tex.width, th / tex.height)
  const w = fit * tex.width,
    h = fit * tex.height
  const [px, py] = axis === 'head' ? [72, -12] : axis === 'body' ? [0, -140] : [0, 0]
  const line = (n, pin) => (original || axis === 'foot' ? [0, 1] : grid(n, pin))
  const xs = line(cols, (px - cx) / w + 0.5),
    ys = line(rows, (py - cy) / h + 0.5)
  const vertices = []
  for (const v of ys)
    for (const u of xs) {
      const X = cx + (u - 0.5) * w,
        Y = cy + (v - 0.5) * h
      let weight = 1
      if (axis === 'body') {
        weight = 1 - smooth(v, 0.78, 0.9)
        for (const kind of axes) {
          const a = sk[kind + 'Anchor'],
            p = profiles[kind]
          weight = Math.min(
            weight,
            smooth(rig * Math.hypot(X - a.x + 300, Y - a.y + 348), p.fixedRadius, p.freeRadius),
          )
        }
        for (const i of [0, 2])
          weight = Math.min(
            weight,
            smooth(rig * Math.hypot(X - paw[i] + 300, Y - paw[i + 1] + 348), ...profile.footRadii),
          )
      } else if (axis !== 'foot') {
        weight = smooth(rig * scale * Math.hypot(X, Y), profile.fixedRadius, profile.freeRadius)
      }
      const U = mirror ? 1 - u : u
      const motion = smooth(rig * scale * Math.hypot(X - px, Y - py), 0, 24)
      const flex =
        axis === 'body'
          ? smooth(0.9 - v, 0, 0.9)
          : 0.2 + 0.8 * Math.min(1, Math.abs(U - 0.5) * 1.8 + (1 - v) * 0.5)
      vertices.push({ X, Y, U, v, weight, motion: motion * flex })
    }
  return { body, id, axis, x, y, scale, tex, vertices, stride: xs.length, rock, profile }
}

function project(g, pose, yaw, stress, rotation) {
  const { axis, x, y, scale, rock, profile } = g
  const rad = (yaw * Math.PI) / 180
  const z = rock ? overrides.rock.depthZ : (profile?.depthZ ?? 0)
  // Add the specified outward stress on top of the normal yaw projection.
  const dx = z * Math.sin(rad) + (axis === 'head' ? stress : -stress)
  const dy = z * Math.cos(rad) * Math.sin((Math.sign(yaw) * Math.PI) / 60)
  const angle = rotation ?? pose[axis] ?? 0
  const limit = rock ? overrides.rock.maxRotation : (profile?.maxRotation ?? Math.PI)
  const a = Math.max(-limit, Math.min(limit, angle))
  const pulse =
    axis === 'tail'
      ? 1 + (pose.pulse - 1) * (rock ? 0.25 : 1)
      : axis === 'head'
        ? Math.max(0.8, pose.pulse)
        : axis === 'wing'
          ? pose.pulse
          : 1
  const cos = pulse * Math.cos(a),
    sin = pulse * Math.sin(a)
  const breath = Math.sin(pose.t * 2.2) * (pose.name === 'hit' ? 0.055 : 0.033)
  return g.vertices.map(({ X, Y, U, v, weight, motion }) => {
    let mx = 0,
      my = 0
    if (pose.t && axis !== 'foot') {
      const wave = Math.sin(pose.t * 3.2 + v * 5.2 + U * 3.1) * (axis === 'tail' ? (rock ? 0.03 : 0.32) : 0)
      const flutter =
        Math.sin(pose.t * 7.36 + U * 9 + v * 4) *
        (axis === 'wing' ? 0.45 : axis === 'tail' ? (rock ? 0.02 : 0.28) : 0)
      mx =
        motion *
        (breath * 65 * Math.exp(-(((v - 0.48) * 3.1) ** 2)) * (U - 0.5) * 2 +
          pose.lean * 80 +
          (wave + flutter * 0.5) * 26)
      my = motion * (-breath * 140 + flutter * 14)
    }
    const tx = (X + mx) * cos - (Y + my) * sin,
      ty = (Y + my) * cos + (X + mx) * sin
    return {
      x: rig * pose.sx * (x + scale * (X + weight * (tx - X))) + weight * dx,
      y: rig * pose.sy * (y + scale * (Y + weight * (ty - Y))) + weight * dy,
      u: U * g.tex.width,
      v: v * g.tex.height,
    }
  })
}

// Invert both triangles of each InkRigLayers cell at design-pixel centres. Shared edges
// write into one mask, so a sample on a diagonal never contributes twice.
const scratch = new Uint8Array(1024 * 1024)
function raster(g, vertices, clip) {
  const left = Math.max(clip?.left ?? -Infinity, Math.floor(Math.min(...vertices.map((p) => p.x))))
  const top = Math.max(clip?.top ?? -Infinity, Math.floor(Math.min(...vertices.map((p) => p.y))))
  const right = Math.min(clip?.right ?? Infinity, Math.ceil(Math.max(...vertices.map((p) => p.x))))
  const bottom = Math.min(clip?.bottom ?? Infinity, Math.ceil(Math.max(...vertices.map((p) => p.y))))
  const width = Math.max(0, right - left),
    size = width * Math.max(0, bottom - top)
  const data = clip ? scratch.fill(0, 0, size) : new Uint8Array(size)
  const { stride, tex } = g
  function triangle(a, b, c) {
    const x0 = Math.max(left, Math.floor(Math.min(a.x, b.x, c.x)))
    const x1 = Math.min(right, Math.ceil(Math.max(a.x, b.x, c.x)))
    const y0 = Math.max(top, Math.floor(Math.min(a.y, b.y, c.y)))
    const y1 = Math.min(bottom, Math.ceil(Math.max(a.y, b.y, c.y)))
    const bx = b.x - a.x,
      by = b.y - a.y,
      cx = c.x - a.x,
      cy = c.y - a.y
    const det = bx * cy - by * cx
    if (!(det > 0)) throw new Error(`Folded triangle ${g.body}/${g.id} at (${a.x}, ${a.y})`)
    if (x1 <= x0 || y1 <= y0) return
    for (let y = y0; y < y1; y++) {
      let s = ((x0 + 0.5 - a.x) * cy - (y + 0.5 - a.y) * cx) / det
      let t = ((y + 0.5 - a.y) * bx - (x0 + 0.5 - a.x) * by) / det
      for (let x = x0, k = (y - top) * width + x - left; x < x1; x++, k++, s += cy / det, t -= by / det) {
        if (s < -1e-8 || t < -1e-8 || s + t > 1.00000001) continue
        const u = Math.floor(a.u + s * (b.u - a.u) + t * (c.u - a.u) + 1e-8)
        const v = Math.floor(a.v + s * (b.v - a.v) + t * (c.v - a.v) + 1e-8)
        if (u >= 0 && u < tex.width && v >= 0 && v < tex.height)
          data[k] = Math.max(data[k], tex.data[v * tex.width + u])
      }
    }
  }
  for (let i = 0; i < vertices.length - stride; i++)
    if ((i + 1) % stride) {
      triangle(vertices[i], vertices[i + 1], vertices[i + stride + 1])
      triangle(vertices[i], vertices[i + stride + 1], vertices[i + stride])
    }
  return { left, top, right, bottom, width, data }
}

function boundary(m, threshold) {
  const points = []
  const { data, width, left, top, right, bottom } = m
  for (let y = top, i = 0; y < bottom; y++)
    for (let x = left; x < right; x++, i++) {
      if (
        data[i] >= threshold &&
        (x === left ||
          x === right - 1 ||
          y === top ||
          y === bottom - 1 ||
          data[i - 1] < threshold ||
          data[i + 1] < threshold ||
          data[i - width] < threshold ||
          data[i + width] < threshold)
      )
        points.push(x, y)
    }
  return points
}

// Edge-to-edge Euclidean distance of nearest opaque pixel squares, only needed for disjoint masks.
function gap(body, part, threshold) {
  const a = boundary(body, threshold),
    b = boundary(part, threshold)
  let best = Infinity
  for (let i = 0; i < a.length; i += 2)
    for (let j = 0; j < b.length; j += 2) {
      const dx = Math.max(0, Math.abs(a[i] - b[j]) - 1),
        dy = Math.max(0, Math.abs(a[i + 1] - b[j + 1]) - 1)
      best = Math.min(best, dx * dx + dy * dy)
    }
  return +Math.sqrt(best).toFixed(2)
}

function overlap(body, g, vertices, measureGap = true) {
  const m = raster(g, vertices, body)
  let lo = 0,
    mid = 0,
    hi = 0
  for (let y = m.top, k = 0; y < m.bottom; y++) {
    let j = (y - body.top) * body.width + m.left - body.left
    for (let x = m.left; x < m.right; x++, k++, j++) {
      const alpha = Math.min(body.data[j], m.data[k])
      lo += alpha >= 64
      mid += alpha >= 128
      hi += alpha >= 192
    }
  }
  const area = [lo, mid, hi]
  const mask = !hi && measureGap && raster(g, vertices)
  const gaps = thresholds.map((a, i) => (mask && !area[i] ? gap(body, mask, a) : 0))
  return { area, gaps }
}

const results = [],
  failed = [],
  displaced = [0, 0]
const neutral = poses[0]
for (const body of ids('body')) {
  const torso = geometry(body, body, 'body')
  const masks = poses.map((p) => raster(torso, project(torso, p, 0, 0)))
  for (const axis of axes)
    for (const id of ids(axis)) {
      const original = geometry(body, id, axis, true)
      const before = overlap(masks[0], original, project(original, neutral, 0, 0))
      if (axis === 'tail' && before.area[1]) {
        for (const [i, px] of [4, 8].entries()) {
          const moved = project(original, neutral, 0, 0).map((p) => ({ ...p, x: p.x - px }))
          if (!overlap(masks[0], original, moved, false).area[1]) displaced[i]++
        }
      }
      const g = geometry(body, id, axis)
      const row = {
        body,
        axis,
        id,
        before128: before.area[1],
        beforeGaps: before.gaps,
        after128: 0,
        min: [Infinity, Infinity, Infinity],
        maxGaps: [0, 0, 0],
      }
      for (const [i, pose] of poses.entries())
        for (const yaw of angles)
          for (const px of travel) {
            const { area, gaps } = overlap(masks[i], g, project(g, pose, yaw, px))
            if (!i && !yaw && !px) row.after128 = area[1]
            if (area[2] < row.min[2]) row.worst = [pose.name, yaw, px]
            for (const j of [0, 1, 2]) {
              row.min[j] = Math.min(row.min[j], area[j])
              row.maxGaps[j] = Math.max(row.maxGaps[j], gaps[j])
            }
          }
      if (g.rock) {
        row.dx = overrides.rock.offsetXByBody[body] ?? 0
        row.rockMin128 = Math.min(
          ...[-0.05, 0, 0.05].map((a) => overlap(masks[0], g, project(g, neutral, 0, 0, a)).area[1]),
        )
        const rigid = { ...g, vertices: g.vertices.map((v) => ({ ...v, weight: 1 })) }
        row.rigidMin128 = Math.min(
          ...[-0.05, 0, 0.05].map((a) => overlap(masks[0], rigid, project(rigid, neutral, 0, 0, a)).area[1]),
        )
        assert(overrides.rock.maxRotation <= 0.05 && Math.abs(overrides.rock.depthZ) <= 8)
      }
      if (axis === 'tail' && isFootInlay(id)) {
        row.baseTail = overrides.forepaw.baseTail[id]
        row.feetMin192 = [0, 2].map((i) => {
          const foot = geometry(body, id, 'foot', false, i)
          return Math.min(...poses.map((p, j) => overlap(masks[j], foot, project(foot, p, 0, 0)).area[2]))
        })
      }
      if (
        !row.min[2] ||
        (g.rock && Math.min(row.rockMin128, row.rigidMin128, row.min[1]) < 64) ||
        row.feetMin192?.includes(0)
      )
        failed.push(row)
      results.push(row)
    }
}
const tails = results.filter((r) => r.axis === 'tail')
const low = tails.filter((r) => !r.before128)
const out = resolve(
  process.argv.find((s) => s.startsWith('--out='))?.slice(6) ||
    join(root, '../.test/godot-p2/attachments.json'),
)
mkdirSync(dirname(out), { recursive: true })
writeFileSync(
  out,
  JSON.stringify({ thresholds, angles, travel, poses, displaced, results, failed }, null, 2) + '\n',
)
console.log(
  '95 parts | Alpha >=',
  thresholds.join('/'),
  '|',
  poses.length * angles.length * travel.length,
  'projections per pair',
)
for (const axis of axes) {
  const rows = results.filter((r) => r.axis === axis)
  const min = thresholds.map((_, i) => Math.min(...rows.map((r) => r.min[i])))
  console.log(
    axis,
    rows.length,
    'connected @128:',
    rows.filter((r) => r.before128).length,
    '->',
    rows.filter((r) => r.after128).length,
    'matrix min:',
    min.join('/'),
    'new disconnects:',
    rows.filter((r) => r.before128 && !r.min[1]).length,
  )
}
console.log('Whole-tail outward shift 4/8 px, new disconnects:', displaced.join('/'))
for (const id of ['rock', 'kuiniu']) {
  const rows = low.filter((r) => r.id === id)
  console.log(
    id,
    rows.length,
    'zero -> @128 neutral range',
    Math.min(...rows.map((r) => r.after128)),
    Math.max(...rows.map((r) => r.after128)),
    'matrix min',
    Math.min(...rows.map((r) => r.min[1])),
  )
}
console.log(
  'All rock ±0.05 min @128:',
  Math.min(...tails.filter((r) => r.id === 'rock').map((r) => r.rockMin128)),
  '| 100 pairs of foot inlays min @192:',
  Math.min(...tails.flatMap((r) => r.feetMin192 ?? [])),
)
console.log('Report:', out, '| failures:', failed.length)
for (const r of failed) console.error(JSON.stringify(r))
assert.deepEqual(
  [low.length, ...['rock', 'kuiniu'].map((id) => low.filter((r) => r.id === id).length)],
  [24, 19, 5],
)
assert.deepEqual(
  low
    .filter((r) => r.id === 'kuiniu')
    .map((r) => r.body)
    .sort(),
  ['fogPelt', 'horse', 'jadeSteed', 'obsidian', 'redSteed'],
)
assert.deepEqual(displaced, [20, 63])
if (failed.length) process.exitCode = 1
