import { currentPart } from '../../engine/evaluator'
import type { BattleState, Formation } from '../../engine/battleTypes'
import { partArt } from '../../ui/Art'
import { art } from '../../ui/artSource'
import { jointByAxis } from '../../ui/rig/poseSpec'
import type { Point } from '../anchors'
import type { FxStage } from '../FxStage'
import { atlas, tile } from '../textures'
import { pigments } from '../inkDraw'
import { apparition } from './spirits'
const seenKey = 'shanhai.fx.seen.v1'
function seen(id: string) {
  try {
    const data = JSON.parse(localStorage.getItem(seenKey) ?? '[]')
    return Array.isArray(data) && data.includes(id)
  } catch {
    return false
  }
}
function remember(id: string) {
  try {
    const data = JSON.parse(localStorage.getItem(seenKey) ?? '[]')
    localStorage.setItem(seenKey, JSON.stringify([...new Set([...(Array.isArray(data) ? data : []), id])]))
  } catch {}
}
export const wholeSpirit = (id?: string) => !!id && ['fuzhu', 'taotie', 'yinglong', 'fox'].includes(id)
export function impactFrame(f: FxStage, at: Point, url?: string, delay = 0) {
  if (f.simple) return
  const a = f.anchors.get('world')
  f.ink.spray('impact', 'ink', a, { size: a.w, height: a.h, life: 33, layer: 2, fade: 0.01, delay })
  const img = atlas.get('white' + url)
  if (img)
    f.ink.spray(img, 'ink', at, {
      height: 255,
      size: (255 * img.width) / img.height,
      layer: 3,
      life: 33,
      fade: 0.01,
      delay,
    })
}
export function gene(s: BattleState) {
  const ids = s.reels.slice(0, 3).map((r) => currentPart(r).id)
  const key = 'gene/' + ids.join(',')
  const old = atlas.get(key)
  if (old) return old
  const paper = tile(130, 316)
  const g = paper.getContext('2d')!
  g.fillStyle = '#141418'
  g.fillRect(0, 0, 130, 316)
  g.fillStyle = '#f4efe3'
  g.fillRect(6, 6, 118, 304)
  let phase = 0
  for (const ch of key) phase = (phase * 31 + ch.charCodeAt(0)) % 113
  ids.forEach((id, i) => {
    g.lineWidth = 4
    g.strokeStyle = pigments[currentPart(s.reels[i]).element][1]
    g.beginPath()
    for (let y = 10; y < 304; y += 3) g.lineTo(65 + 49 * Math.cos(phase + y * 0.039 + i * 2.09), y)
    g.stroke()
    const img = atlas.get('black' + partArt(id))
    if (img) g.drawImage(img, 24, 15 + i * 96, 82, 82)
  })
  atlas.set(key, paper)
  return paper
}
export function storm(f: FxStage) {
  const k = f.ink,
    b = f.anchors.get('machine')
  if (f.simple) return 220
  for (const [i, h] of (['wood', 'fire', 'earth', 'metal', 'water'] as const).entries()) {
    k.spray(
      'bolt',
      h,
      { x: b.x + (i - 2) * 67, y: b.y * 0.53 },
      { size: 177, height: b.y, delay: 164 * i, life: 490, layer: 2 },
    )
    k.burst(b, h, 'star', 11, 198, i * 164 + 200)
  }
  impactFrame(f, b, undefined, 855)
  f.time.later(809, () => f.shake(b, 4))
  return 1500
}
export function synthesis(f: FxStage, s: BattleState, form: Formation, promotion = false) {
  const a = f.anchors,
    k = f.ink,
    time = f.time,
    hero = a.get('hero')
  const custom = promotion || form.kind === 'custom'
  const id = promotion ? s.pendingSpecies! : (form.recipeId ?? form.signature ?? form.name)
  const fast = !promotion && !f.prefs.fullFx && seen(id)
  const total = f.simple ? 280 : fast ? 950 : custom ? 2100 : 2000
  const title = (custom ? '造化新种 · ' : '真灵降世 · ') + (promotion ? s.customSpecies[id].name : form.name)
  const root = f.root
  root.dataset.synth = f.simple ? 'simple' : fast ? 'quick' : 'full'
  root.dataset.rite = id
  const animal = root.querySelector<HTMLElement>('.animal')!
  const flash = fast ? 192 : 762,
    entry = fast ? 350 : 1040
  const url = wholeSpirit(id) ? art('spirits/' + id) : partArt(currentPart(s.reels[1]).id)
  const end = () => {
    delete root.dataset.synth
    delete root.dataset.rite
    animal.style.opacity = ''
    if (!f.simple) remember(id)
  }
  if (f.simple) {
    f.label(title, a.get('sign'), undefined, '#ffe178', 36, 280)
    time.later(265, end)
    return total
  }
  const bar = document.createElement('aside')
  bar.className = 'rite-title'
  bar.textContent = title
  bar.style.setProperty('--duration', (total - entry - 48) / time.speedRef.current + 'ms')
  if (!fast) {
    animal.style.opacity = '0'
    if (promotion) {
      const roll = document.createElement('div')
      roll.className = 'gene-scroll'
      for (const part of s.customSpecies[id].partIds) {
        const silhouette = atlas.get('black' + partArt(part))
        if (!silhouette) continue
        const copy = tile(120)
        copy.getContext('2d')!.drawImage(silhouette, 0, 0, 120, 120)
        roll.append(copy)
      }
      root.querySelector('.arena')?.append(roll)
      time.later(745, () => roll.remove())
    }
    for (let i = 0; i < 3; i++) {
      const r = s.reels[i],
        from = a.get('axis' + i),
        p = currentPart(r),
        image = partArt(p.id)
      const to = a.get(jointByAxis[r.axis])
      const dest = to === hero ? { x: hero.x + [105, 0, -105][i], y: hero.y + [-35, 18, 0][i] } : to
      k.spray('flame', p.element, from, { size: 95, delay: 60 + 45 * i, life: 287, end: 1.6 })
      k.link(from, a.get('sign'), p.element, 'brush', 81, 65 + 42 * i)
      const start = 220 + 85 * i,
        life = 370
      for (let j = 0; j < 9; j++) {
        const t = j / 10
        k.spray(
          j % 2 ? 'drop' : 'brush',
          j % 3 ? p.element : 'ink',
          { x: from.x + (dest.x - from.x) * t, y: from.y + (dest.y - from.y) * t - 320 * t * (1 - t) },
          { size: 46, end: 0.12, angle: -0.68, life: 228, delay: start + life * t },
        )
      }
      for (const layer of ['white', '']) {
        const pic = atlas.get(layer + image)
        if (!pic) continue
        const width = (i === 1 ? 154 : 103) + (layer ? 12 : 0)
        k.spray(pic, p.element, from, {
          to: dest,
          size: width,
          height: (width * pic.height) / pic.width,
          life,
          delay: start,
          arc: 80,
          fade: 0.06,
          layer: layer ? 2 : 3,
          spin: i === 2 ? -0.36 : 0.18,
        })
      }
      time.later(start + life, () => {
        f.rig.hero.pop(i)
        k.burst(dest, p.element, 'star', 9, 68)
      })
    }
  }
  if (custom)
    k.spray(gene(s), 'metal', a.get('sign'), {
      to: hero,
      size: 108,
      height: 260,
      arc: 75,
      spin: Math.PI * 2,
      life: fast ? 260 : 740,
      layer: 3,
    })
  impactFrame(f, hero, url, flash)
  time.later(flash, () => {
    animal.style.opacity = ''
    f.rig.hero.pop(1)
    f.shake(hero, 4)
    k.spray('ring', 'ink', { x: hero.x, y: hero.y + 114 }, { size: 98, height: 23, end: 6, life: 372 })
  })
  time.later(entry, () => {
    f.rig.hero.act('jump', time.now(), 220)
    root.querySelector('.arena')?.append(bar)
    apparition(f, id, hero, 0)
  })
  time.later(total - 24, () => {
    bar.remove()
    end()
  })
  return total
}
export function mend(f: FxStage, s: BattleState, repair: boolean) {
  const a = f.anchors.get('neck'),
    k = f.ink
  if (repair) {
    for (let n = 0; n < 3; n++) {
      k.link(
        { x: a.x - 49, y: a.y - 55 + 32 * n },
        { x: a.x + 42, y: a.y - 32 + 32 * n },
        'metal',
        'fang',
        88,
        n * 64,
        244,
      )
    }
    f.time.later(178, () => f.rig.hero.pop(0))
  } else {
    const image = atlas.get('black' + partArt(currentPart(s.reels[0]).id))
    if (image) k.spray(image, 'ink', a, { size: 132, gravity: 152, spin: 1.33, life: 400, fade: 0.6 })
    k.burst(a, 'ink', 'drop', 12, 81)
    k.spray('cloud', 'ink', a, { to: { x: a.x, y: a.y - 100 }, life: 644, end: 1.9, alpha: 0.6 })
  }
}
