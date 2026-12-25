import type { BattleState, Preview } from '../../engine/battleTypes'
import type { ElementType, GenusType } from '../../types/game'
import { currentPart, cycle, valid } from '../../engine/evaluator'
import { hasEnchant } from '../../data'
import { grade } from '../../engine/highlights'
import { attackKind } from '../../ui/impactTiming'
import type { FxStage } from '../FxStage'
import type { Point } from '../anchors'
import type { Hue, Mark } from '../inkDraw'
import { pigments } from '../inkDraw'
import { symbols } from './spin'
import { sigil } from './spirits'
import { gene, impactFrame, wholeSpirit } from './synth'
import { art } from '../../ui/artSource'
import { partArt } from '../../ui/Art'
import { atlas } from '../textures'
import { enemies } from '../../data'
import { punch } from './beats'

export const force = [0.55, 1, 1.65, 2.4]
export const freeze = [45, 65, 95, 135]
const step = (a: Point, b: Point, t: number, y = 0) => ({
  x: a.x + (b.x - a.x) * t,
  y: a.y + (b.y - a.y) * t + y,
})
export function playerUrl(s: BattleState, id?: string) {
  return wholeSpirit(id) ? art('spirits/' + id) : partArt(currentPart(s.reels[1]).id)
}
export const enemyUrl = (s: BattleState) =>
  s.rival ? partArt(s.rival.partIds[1]) : art('foes/' + enemies[s.enemyId].assetKey)
function ultimate(f: FxStage, id: string, x: Point, b: Point, hit: number) {
  const k = f.ink
  const fires = (n: number, fn: (i: number) => void) => {
    for (let i = 0; i < n; i++) fn(i)
  }
  switch (id) {
    case 'taotie':
      k.spray(sigil(id), 'ink', b, { size: 537, spin: 5, life: hit + 212, end: 0.12 })
      fires(22, (i) =>
        k.spray(
          'rock',
          i % 2 ? 'ink' : 'fire',
          { x: b.x + 281 * Math.cos(i * 1.7), y: b.y + 181 * Math.sin(i * 1.7) },
          { to: b, life: hit - 52, spin: 5, delay: 14 * i, end: 0.05, size: 68 },
        ),
      )
      k.spray('wave', 'ink', x, { to: b, life: hit, size: 328, fade: 0.12 })
      break
    case 'fuzhu':
      fires(4, (i) =>
        k.spray(
          'wave',
          'water',
          { x: x.x - 64, y: x.y + 53 },
          {
            to: b,
            arc: 27 + i * 19,
            size: 184 + i * 41,
            life: hit,
            delay: 64 * i,
            angle: -i * 0.08,
            fade: 0.18,
          },
        ),
      )
      k.burst(b, 'water', 'crown', 18, 208, hit)
      break
    case 'yinglong':
      fires(6, (i) =>
        k.spray(
          'cloud',
          'ink',
          { x: b.x - 204 + i * 75, y: b.y - 132 },
          { size: 166, height: 103, life: hit + 168 },
        ),
      )
      fires(2, (i) =>
        k.spray(
          'bolt',
          'water',
          { x: b.x - 55 + 110 * i, y: b.y - 52 },
          { size: 188, height: 395, life: 379, delay: hit - 150 + i * 143, angle: i ? 0.38 : -0.32 },
        ),
      )
      break
    case 'fox':
      fires(9, (i) =>
        k.spray('flame', 'peach', x, {
          to: b,
          arc: (i - 4) * 36,
          life: hit * 0.67,
          delay: i * 38,
          angle: 1.3,
          size: 97,
          fade: 0.12,
        }),
      )
      k.spray(sigil(id), 'peach', b, { size: 118, spin: 2, delay: hit, end: 2.7, life: 478 })
      break
    case 'fenghuang':
      for (const d of [-1, 1])
        k.spray(
          'leaf',
          'fire',
          { x: x.x, y: x.y + d * 86 },
          { to: b, angle: d * 0.87, arc: 104, size: 188, life: hit, fade: 0.1 },
        )
      k.spray('flame', 'fire', x, { to: b, angle: 2, arc: 91, size: 212, life: hit, fade: 0.13 })
      fires(21, (i) =>
        k.spray(
          'leaf',
          'fire',
          { x: b.x + ((i % 7) - 3) * 63, y: b.y - 220 },
          { gravity: 375, size: 86, angle: 2.77, life: 480, delay: hit - 145 + i * 16 },
        ),
      )
      break
    case 'bifang':
      fires(12, (i) =>
        k.spray(
          'rock',
          'fire',
          { x: b.x + 210 * Math.sin(i * 1.8), y: b.y + 143 * Math.cos(i) },
          { to: b, life: hit * 0.73, size: 56, end: 0.13 },
        ),
      )
      k.spray('fang', 'fire', b, { size: 642, height: 555, angle: 1.13, life: 421, delay: hit - 100 })
      break
    case 'xuanwu':
      for (const d of [-1, 1])
        k.spray('shield', 'water', { x: x.x + 79, y: x.y + 58 * d }, { size: 160, spin: 2 * d, life: hit })
      fires(9, (i) =>
        k.spray('fang', 'water', step(x, b, i / 9, 47 * Math.sin(i)), {
          to: step(x, b, (i + 1) / 9),
          size: 184,
          height: 152,
          delay: i * 45,
          life: 269,
        }),
      )
      break
    case 'qiongqi':
      fires(4, (i) =>
        k.spray('brush', 'metal', b, { angle: i * 1.37, size: 405, height: 267, delay: i * 101, life: 238 }),
      )
      k.spray('star', 'metal', b, { size: 397, angle: 0.79, delay: hit, life: 412 })
      break
    case 'baize':
      fires(12, (i) =>
        k.spray(
          'scroll',
          'wood',
          { x: x.x + 263 * Math.cos(i), y: x.y + 123 * Math.sin(i) },
          { to: b, life: hit, delay: i * 11, size: 72, arc: (i - 6) * 26, spin: 6, fade: 0.11 },
        ),
      )
      k.burst(b, 'metal', 'scroll', 24, 172, hit)
      break
    case 'qilin':
      fires(5, (i) => {
        const a = step(x, b, i / 4, 91)
        k.spray(sigil(id), 'metal', a, { size: 111, height: 52, delay: 92 * i, life: 483 })
        k.spray(
          'fang',
          'metal',
          { x: a.x, y: a.y - 114 },
          { size: 345, height: 372, angle: -1.35, delay: 92 * i + 71, life: 382 },
        )
        k.spray('star', 'wood', a, {
          to: f.anchors.get('axis' + (i % 3)),
          size: 48,
          arc: 74,
          delay: hit,
          life: 447,
        })
      })
      break
  }
}
function initiate(f: FxStage, g: GenusType, h: Hue, x: Point, b: Point, hit: number, size: number) {
  const k = f.ink
  const from = hit - 174
  switch (g) {
    case 'beast':
      for (let i = 0; i < 3; i++) {
        k.spray('smear', 'ink', step(x, b, 0.11 * i), {
          to: step(x, b, 0.34 + i * 0.18),
          size: 310,
          height: 195,
          alpha: 0.47,
          delay: from + i * 31,
          life: 217,
        })
        k.spray(
          'brush',
          h,
          { x: b.x, y: b.y + 42 * (i - 1) },
          { size: size * 1.44, height: size * 0.84, angle: -0.46, delay: hit - 92 + 41 * i, life: 275 },
        )
      }
      break
    case 'scale':
      for (let i = 0; i < 17; i++)
        k.spray(symbols[h], h, x, {
          to: { x: b.x, y: b.y + Math.sin(i * 1.2) * 67 },
          size: size * 0.27,
          end: 2.2,
          arc: 32 * Math.sin(i),
          life: 240,
          delay: hit - 227 + i * 13,
          fade: 0.18,
        })
      break
    case 'bird':
      for (let i = -2; i <= 2; i++)
        k.spray(
          'leaf',
          h,
          { x: x.x, y: x.y - 52 },
          { to: b, arc: i * 60, life: hit, delay: (i + 2) * 32, angle: 1.21, size: size * 0.56 },
        )
      k.link({ x: x.x + 105, y: x.y - 135 }, b, h, 'brush', 152, hit - 67, 296)
      break
    case 'deity':
      k.spray(sigil('qilin'), h, x, { size: 144, spin: 4, life: hit })
      k.spray('fang', h, b, { angle: 1.26, size: size * 2.3, height: size * 2, life: 326, delay: from })
      break
    case 'eldritch':
      for (let i = -1; i <= 1; i++) {
        k.spray(
          'smear',
          i === 1 ? 'water' : 'fire',
          { x: x.x + 8 * i, y: x.y },
          { size: size * 1.46, alpha: 0.55, life: 210 },
        )
        k.spray(
          'bolt',
          'wild',
          { x: b.x + i * 99, y: b.y + 103 },
          { to: b, angle: 3.14 + 0.45 * i, height: size * 1.48, size: 101, delay: from, life: 317 },
        )
      }
      break
  }
}
export function attack(f: FxStage, s: BattleState, p: Preview, hit: number) {
  const a = f.anchors,
    k = f.ink,
    x = a.get('neck'),
    b = a.get('foe'),
    hero = a.get('hero')
  const form = p.formation,
    id = form.recipeId,
    level = grade(s, p)
  const head = currentPart(s.reels[0]),
    tail = currentPart(s.reels[2])
  const main = attackKind(s, false, p)
  const h: Hue = main in pigments ? (main as Hue) : head.element
  const size = 142 + level * 38
  const weapon = symbols[h]
  if (f.simple) {
    k.spray(weapon, h, b, { life: 227, delay: hit - 71, size: 145 })
    return
  }
  const g =
    head.genus === 'wild'
      ? (['beast', 'scale', 'bird', 'deity', 'eldritch'] as const)[Math.floor(k.random() * 5)]
      : head.genus
  if (id) ultimate(f, id, hero, b, hit)
  else {
    initiate(f, g, h, x, b, hit, size)
    k.spray(weapon, h, x, {
      to: b,
      arc: g === 'scale' ? 19 : g === 'bird' ? 122 : 51,
      size,
      life: hit,
      fade: 0.11,
    })
    if (form.kind === 'pair')
      for (const d of [-1, 1]) k.spray('brush', h, x, { to: b, arc: 93 * d, size, life: hit, spin: d * 6 })
    if (form.kind === 'cycle') {
      const first = Math.max(0, cycle.indexOf(head.element as Exclude<ElementType, 'wild'>))
      for (let i = 0; i < 3; i++) {
        const color = cycle[(first + i) % 5]
        k.spray(symbols[color], color, b, {
          size: size * [1, 1.35, 1.75][i],
          delay: hit - 174 + i * 114,
          life: 264,
          angle: i * 0.21,
        })
      }
    }
    for (const trait of form.pure ?? []) {
      switch (trait) {
        case 'metal':
          for (let i = -4; i <= 4; i++)
            k.spray(
              'fang',
              'metal',
              { x: x.x, y: x.y + 41 * i },
              { to: b, life: hit, size: 249, delay: 18 * Math.abs(i) },
            )
          break
        case 'wood':
        case 'water':
        case 'deity':
          for (let i = 0; i < 5; i++)
            k.spray(
              trait === 'wood' ? 'leaf' : trait === 'water' ? 'wave' : 'star',
              trait === 'deity' ? 'metal' : trait,
              b,
              {
                to: a.get(trait === 'wood' ? 'hand' : trait === 'water' ? 'hp' : 'mana'),
                arc: 31 * i,
                delay: hit,
                size: 96,
                life: 511,
                end: 0.26,
              },
            )
          break
        case 'earth':
        case 'fire':
          k.spray(
            symbols[trait],
            trait,
            { x: b.x, y: b.y - 117 },
            { to: b, size: 292, height: 376, delay: hit - 120, life: 281 },
          )
          break
        case 'bird':
          k.burst(b, h, 'leaf', 31, 207, hit)
          break
        case 'beast':
          k.spray(atlas.get('black' + playerUrl(s)) ?? 'smear', 'ink', hero, {
            to: b,
            size: 410,
            alpha: 0.54,
            life: hit,
          })
          break
        case 'scale':
          k.spray('wave', 'ink', b, { to: hero, size: 271, spin: 6.28, life: 429, delay: hit })
          break
        case 'eldritch':
          k.spray('bolt', 'fire', b, { size: 316, height: 462, angle: 0.28, life: 390, delay: hit - 104 })
          break
      }
    }
    if (form.kind === 'custom') {
      k.spray(gene(s), h, hero, { to: b, arc: 65, height: 201, size: 84, spin: 6.28, life: hit })
      const gift = s.customSpecies[form.signature!]?.bonusTalentId
      const finish: Record<string, [Mark, Hue, string]> = {
        soul: ['star', 'water', 'mana'],
        armor: ['shield', 'wood', 'defence'],
        spring: ['leaf', 'wood', 'hp'],
        ash: ['scroll', 'fire', 'attack'],
        gale: ['wave', 'water', 'wheel'],
        anchor: ['shield', 'earth', 'axis0'],
        blood: ['drop', 'fire', 'mult'],
        pierce: ['fang', 'metal', 'guard'],
        tail: ['wave', 'water', 'foe'],
      }
      const [m, c, to] = finish[gift ?? ''] ?? finish.soul
      for (let i = 0; i < (gift === 'tail' ? 2 : 1); i++)
        k.spray(m, c, gift === 'pierce' ? hero : b, {
          to: a.get(to),
          size: gift === 'pierce' ? 470 : 175,
          spin: gift === 'pierce' ? 0 : 6.28,
          arc: 82,
          delay: hit + 61 * i,
          life: 431,
        })
    }
  }
  const tailMark: Record<GenusType, Mark> = {
    beast: 'brush',
    scale: 'wave',
    bird: 'leaf',
    deity: 'fang',
    eldritch: 'bolt',
    wild: 'star',
  }
  if (valid(s.reels[2]))
    k.spray(tailMark[tail.genus], tail.element, b, {
      size: size * 1.25,
      spin: tail.genus === 'bird' ? 3 : 0.37,
      delay: hit + 110,
      life: 256,
    })
  if (s.spell.triple)
    for (const d of [-1, 1])
      k.spray(
        weapon,
        h,
        { x: x.x + 42 * d, y: x.y + 71 * d },
        { to: b, arc: 92 * d, size: 164, delay: 91, life: hit },
      )
  s.reels.forEach((r, i) => {
    if (!valid(r)) return
    const slot = r.slots[r.currentIndex]
    if (r.axis === 'wing')
      for (let j = 1; j <= 2; j++)
        k.spray('smear', 'ink', hero, { to: b, life: hit, size: 324 / j, delay: j * 34, alpha: 0.39 })
    if (r.axis === 'aura' && level >= 3)
      k.spray(atlas.get('black' + playerUrl(s, id)) ?? 'smear', h, hero, {
        to: step(hero, b, 0.35),
        size: hero.w * 1.75,
        height: hero.h * 1.75,
        life: hit,
        alpha: 0.26,
        layer: 0,
      })
    if (hasEnchant(slot, 'crimson_gold')) k.spray(weapon, 'metal', b, { size, delay: hit + 120, life: 289 })
    if (hasEnchant(slot, 'thunder_seal'))
      k.spray('bolt', 'water', b, { size: 105, height: 305, delay: hit, life: 219 })
    if (hasEnchant(slot, 'taichu_ink'))
      k.spray('drop', 'metal', b, { to: a.get('axis' + i), delay: hit, life: 348, arc: 65 })
  })
  const residue: Record<Hue, Mark> = {
    metal: 'fang',
    wood: 'leaf',
    water: 'ring',
    earth: 'rock',
    fire: 'cloud',
    wild: 'bolt',
    peach: 'flame',
    ink: 'drop',
  }
  k.spray(
    residue[h],
    h,
    { x: b.x, y: b.y + (h === 'metal' ? 0 : 85) },
    {
      size: 197,
      height: h === 'water' ? 52 : 136,
      angle: h === 'metal' ? -0.53 : 0,
      life: 600,
      delay: hit,
      fade: 0.87,
      alpha: 0.77,
    },
  )
}
export function contact(
  f: FxStage,
  s: BattleState,
  p: Preview,
  enemy?: Extract<import('../../engine/battleTypes').VisualEvent, { type: 'enemy' }>,
) {
  const incoming = !!enemy,
    a = f.anchors,
    k = f.ink,
    b = a.get(incoming ? 'hero' : 'foe')
  const power = incoming ? 2 : grade(s, p),
    damage = enemy ? enemy.damage : p.hpDamage,
    blocked = enemy ? enemy.blocked : Math.max(0, p.damage - p.hpDamage + p.devoured)
  const url = incoming ? playerUrl(s, p.formation.recipeId) : enemyUrl(s)
  const hue = incoming ? 'fire' : currentPart(s.reels[0]).element
  const shatter = blocked > 0 && (incoming ? blocked >= p.shield : s.enemyShield > 0 && !p.enemyShieldAfter)
  const count = Math.round(11 * force[power - 1])
  if (!f.simple) {
    if (power === 4 || (!incoming && damage >= s.enemyHp)) impactFrame(f, b, url)
    const flash = atlas.get('white' + url)
    if (flash)
      k.spray(flash, 'ink', b, {
        size: (b.h * flash.width) / flash.height,
        height: b.h,
        life: Math.min(3, power) * 16.67,
        layer: 2,
        fade: 0.1,
      })
    if (power >= 3) k.spray('ring', hue, b, { size: 91, end: 4.8, life: 314 })
    k.burst(b, 'ink', 'drop', count, 122)
    k.burst(b, hue, 'star', count, 161)
  }
  if (shatter) k.burst(b, 'water', 'shield', 14, 197)
  if (blocked) f.label('挡 ' + blocked, { x: b.x - 73, y: b.y + 99 }, undefined, '#8affd3', 31)
  if (damage)
    f.label(
      '−' + damage,
      { x: b.x + 42, y: b.y - 29 },
      undefined,
      '#ff803e',
      28 + 34 * Math.min(1, damage / (incoming ? s.maxHp : s.enemyMaxHp)),
      693,
    )
}
export function capture(f: FxStage, s: BattleState) {
  if (f.simple) return 292
  const foe = f.anchors.get('foe'),
    book = f.anchors.get('book')
  const img = atlas.get('black' + enemyUrl(s))
  if (img) f.ink.spray(img, 'ink', foe, { size: 281, end: 0.09, spin: 1.5, life: 415 })
  f.ink.spray('scroll', 'metal', foe, {
    to: book,
    size: 99,
    end: 0.24,
    delay: 310,
    life: 526,
    spin: 5.89,
    arc: 92,
    layer: 3,
  })
  f.time.later(768, () => {
    punch(f, book)
    f.label('+1', { x: book.x, y: book.y + 98 }, undefined, '#ffe072', 32)
  })
  f.rig.enemy.freeze(f.time.now() + 360)
  return 875
}
