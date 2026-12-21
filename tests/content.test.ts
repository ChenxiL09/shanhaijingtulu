import test from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'
import { wheelKey } from '../src/ui/artSource'
import { partEngraving } from '../src/ui/beastInlay'
import { charms, nodes } from '../src/engine/roots'
import { arcanaArt } from '../src/ui/arcanaArt'
import { arcanaIds } from '../src/data/arcana'
import {
  ascendedIds,
  inlays,
  cards,
  enemies,
  enchants,
  initialDeck,
  initialSlots,
  machines,
  parts,
  recipes,
  relics,
  rules,
  trials,
} from '../src/data'
import { epithets } from '../src/data/naming'
import { createBattle, startReel } from '../src/engine/setup'
import { resolveAttack } from '../src/engine/resolution'

test('青铜古轮起手、卡池及局外配置与首卷规格相符', () => {
  assert.deepEqual(
    [rules.hp, rules.coins, rules.energy, rules.spins, rules.locks, rules.draw],
    [75, 50, 3, 3, 1, 4],
  )
  assert.deepEqual(initialSlots.head, ['tiger', 'tiger', 'fox', 'snake', 'deer', 'face'])
  assert.deepEqual(initialSlots.body, ['sheep', 'sheep', 'serpent', 'turtle', 'horse', 'beast'])
  assert.deepEqual(initialSlots.tail, ['claw', 'claw', 'fish', 'brush', 'feather', 'bone'])
  assert.deepEqual(initialDeck, ['nudge', 'nudge', 'nudge', 'lock', 'lock', 'gather', 'gather', 'respin'])
  for (const id of initialDeck) assert.equal(cards[id].rarity, 'starter')
  assert.equal(Object.values(cards).filter((c) => !c.upgraded).length, 12 + arcanaIds.length + 5)
  assert.equal(Object.values(cards).filter((c) => c.upgraded).length, 11 + arcanaIds.length + 5)
  assert.ok(arcanaIds.length >= 12)
  assert.equal(new Set(arcanaIds).size, arcanaIds.length)
  assert.deepEqual(
    Object.values(enchants).map((e) => e.price),
    [80, 65, 75, 100, 95, 110],
  )
  assert.equal(Object.keys(relics).length, 17)
  assert.equal(Object.keys(machines).length, 5)
  assert.deepEqual(
    trials.map((t) => t.level),
    Array.from({ length: 12 }, (_, i) => i + 1),
  )
  for (const enemy of Object.values(enemies)) {
    assert.ok(enemy.hp > 0 && enemy.intents.length > 0, enemy.id)
    for (const i of enemy.intents) assert.ok(i.name && i.damage >= 0 && i.shield >= 0, enemy.id)
  }
})

test('每条蜕变路线引用唯一同轴子代，全部真灵配方均可达', () => {
  const children = new Set<string>()
  for (const part of Object.values(parts)) {
    if (inlays[part.id]) {
      const base = parts[part.assetKey]
      assert.ok(base && base.assetKey === base.id && base.axis === part.axis, '拼接底图 ' + part.id)
    } else assert.equal(part.assetKey, part.id, '独立部位立绘 ' + part.id)
    assert.ok(part.baseAttack >= 0 && part.baseShield >= 0 && part.addMult >= 0, part.id)
    if (part.tier !== 'junk' && ['head', 'body', 'tail'].includes(part.axis)) {
      assert.ok(part.loreFragment && epithets[part.id], '缺少志异或冠名词 ' + part.id)
    }
    for (const branch of part.evolutions ?? []) {
      const child = parts[branch.targetPartId]
      assert.ok(branch.requiredCount > 0 && !children.has(child.id), child.id)
      assert.equal(child.parentId, part.id)
      assert.equal(child.axis, part.axis)
      assert.equal(child.tier, 'evolved')
      children.add(child.id)
    }
  }
  assert.equal(children.size, 30)
  assert.equal(Object.keys(recipes).length, 10)
  for (const recipe of Object.values(recipes)) {
    for (const [axis, ids] of Object.entries(recipe.requiredPartIds)) {
      assert.ok(ids.length)
      for (const id of ids) {
        assert.equal(parts[id].axis, axis)
        assert.ok(
          ['common', 'rare'].includes(parts[id].tier) ||
            children.has(id) ||
            Object.values(initialSlots).flat().includes(id),
          id,
        )
      }
    }
  }
})

test('扩轴首次各得四槽，重演仅指向核心轴，天象倍率符合区间', () => {
  assert.equal(initialSlots.wing.length, 4)
  assert.equal(initialSlots.aura.length, 4)
  for (const ids of Object.values(initialSlots)) {
    // 夸父逐日移去水系时，补入的凡品必须存在。
    assert.ok(ids.some((id) => parts[id].tier === 'common' && parts[id].element !== 'water'))
  }
  for (const p of Object.values(parts)) {
    if (p.axis === 'wing') assert.ok((p.act ?? 1) >= 2)
    if (p.axis === 'aura') {
      assert.ok((p.act ?? 1) >= 3)
      assert.ok(p.xMult && p.xMult >= 1.4 && p.xMult <= 2, p.id)
    }
    for (const e of p.effects) {
      if (e.action === 'retrigger_axis')
        assert.ok(e.targetAxis && ['head', 'body', 'tail'].includes(e.targetAxis))
    }
  }
  assert.equal(parts.genesis.act, 4)
})

function resolveParts(...ids: string[]) {
  const reels = ids.map((id) => startReel(parts[id].axis, [id]))
  const b = createBattle({ seed: 73, enemyId: 'xiangliu', reels })
  b.enemyShield = 100
  return resolveAttack(b)
}

test('四套新刻部位各有五件，足爪与背饰按相应轴参与战斗', () => {
  assert.deepEqual(
    Object.keys(parts).filter((id) => Object.hasOwn(cards, id)),
    [],
    '图鉴中的牌与部位不得共用 id',
  )
  const axes = ['head', 'body', 'tail', 'wing', 'aura']
  const sockets = ['crown', 'mantle', 'forepaw', 'spine', 'sky']
  const otherIds = new Set([
    ...Object.keys(machines),
    ...charms.map(([id]) => id),
    ...nodes.map(([id]) => id),
  ])
  assert.deepEqual(
    ascendedIds.filter((id) => otherIds.has(id)),
    [],
    '新部位不可与命盘、信物或机匣重名',
  )
  assert.equal(new Set(ascendedIds).size, ascendedIds.length)
  assert.ok(ascendedIds.length >= 20)
  for (let i = 0; i < ascendedIds.length; i += 5) {
    const set = ascendedIds.slice(i, i + 5)
    assert.deepEqual(
      set.map((id) => parts[id].axis),
      axes,
    )
    assert.deepEqual(
      set.map((id) => inlays[id].socket),
      sockets,
    )
    assert.ok(set.every((id) => parts[id].effects.length && parts[id].description))
    const { result } = resolveParts(...set)
    assert.ok(result.damage > 0 && result.shield >= 0)
  }
  const spring = resolveParts('bixie', 'bronzeHide', 'gouMang', 'prayer', 'aurora')
  assert.ok(spring.next.weak)
  assert.equal(spring.curse, 6)
  assert.equal(spring.next.energy, 1)
  assert.equal(spring.result.healing, 7)
  const winter = resolveParts('bianCrown', 'coiled', 'flameHeel', 'sandalwood', 'cloudGate')
  assert.equal(winter.next.locks, 2)
  assert.equal(winter.result.selfDamage, 3)
  assert.equal(winter.result.enemyShieldAfter, 100)
  assert.equal(winter.next.singleDiscount, 1)
})

test('足爪及背饰在无网络环境下仍能独立解码', async () => {
  const drawings = new Set<string>()
  for (const id of ascendedIds) {
    if (!['spine', 'forepaw'].includes(inlays[id].socket)) continue
    const image = partEngraving(id)
    assert.ok(image?.startsWith('data:image/svg+xml'), id)
    const source = decodeURIComponent(image!.slice(image!.indexOf(',') + 1))
    assert.doesNotMatch(source, /<image|<script|href=/)
    assert.ok(!drawings.has(source), id)
    drawings.add(source)
    const stats = await sharp(Buffer.from(source)).stats()
    assert.equal(stats.channels[3].min, 0)
    assert.equal(stats.channels[3].max, 255)
  }
  assert.ok(drawings.size >= 8)
})

test('帝江翼重演枯骨尾的攻击与自损，朔风翼重演熔岩躯的灵气与自损', () => {
  const { result: first } = resolveParts('ghost', 'obsidian', 'bone', 'dijiangWing')
  assert.equal(first.baseAttack, 24 + 22 + 16 * 2 + 5)
  assert.equal(first.selfDamage, 3 * 2 + 4, '枯骨尾重演两次，纯诡异只扣一次')
  const { result, next } = resolveParts('moonFox', 'blaze', 'cinder', 'iceWing', 'solstice')
  assert.equal(result.selfDamage, 8)
  assert.equal(result.healing, 4)
  assert.equal(next.energy, 2)
  assert.equal(next.draws, 2)
})

test('碧玉甲按顺序叠倍率，洪涛尾穿盾，辟地补锁魂钉', () => {
  const { result, next } = resolveParts('moonFox', 'jadeShell', 'torrent', 'iceWing', 'genesis')
  // 同源异种将碧玉甲的盾取整至 22，依次按累计 30 和 52 盾折算倍率。
  assert.equal(result.mult, 1.5 + 0.025 * (30 + 52) + 0.6)
  // 首轴寒狐为木，克制相柳的土系吐息。
  assert.deepEqual(result.clash.advantage, [0])
  assert.equal(result.clash.factor, 1.4)
  assert.equal(result.damage, 565)
  assert.equal(result.hpDamage, result.damage)
  assert.equal(result.enemyShieldAfter, 100)
  assert.equal(next.locks, 1)
})

const artSheets = { parts, foes: enemies, cards, spirits: recipes }
for (const [folder, table] of Object.entries(artSheets)) {
  test('素材能解码、路径大小写与透明通道正确 · ' + folder, async () => {
    const dir = new URL('../public/art/' + folder + '/', import.meta.url)
    const files = new Set(readdirSync(dir))
    const checked = new Set<string>()
    for (const entry of Object.values(table)) {
      if (folder === 'cards') assert.equal(entry.assetKey, entry.id.replace(/\+$/, ''))
      if (folder === 'spirits') assert.equal(entry.assetKey, entry.id)
      if (
        folder === 'cards' &&
        (arcanaIds.includes(entry.assetKey) ||
          (cards[entry.id].rarity === 'special' && entry.id !== 'repair'))
      ) {
        const url = arcanaArt(entry.assetKey)
        assert.ok(url?.startsWith('data:image/svg+xml,'))
        const svg = decodeURIComponent(url!.slice(url!.indexOf(',') + 1))
        const { info } = await sharp(Buffer.from(svg)).raw().toBuffer({ resolveWithObject: true })
        assert.deepEqual([info.width, info.height], [360, 280])
        continue
      }
      if (folder === 'spirits' && !['taotie', 'fuzhu', 'yinglong', 'fox'].includes(entry.id)) {
        const recipe = recipes[entry.id]
        for (const id of Object.values(recipe.requiredPartIds).flat()) assert.ok(parts[id]?.assetKey)
        continue
      }
      const filename = entry.assetKey + '.webp'
      if (checked.has(filename)) continue
      const path = fileURLToPath(new URL(filename, dir))
      assert.ok(files.has(filename), '缺失素材 ' + path)
      const bitmap = sharp(path, { failOn: 'warning' })
      assert.equal((await bitmap.metadata()).format, 'webp', path)
      // Decode pixel data rather than just a header. A flat opaque background
      // would cover adjacent body parts, while a transparent frame is invisible.
      const { data, info } = await bitmap.raw().toBuffer({ resolveWithObject: true })
      assert.ok(info.width > 0 && info.height > 0, path)
      if (folder !== 'cards') {
        assert.equal(info.channels, 4, path)
        let clear = false,
          visible = false
        for (let a = 3; a < data.length && !(clear && visible); a += 4) {
          if (data[a] < 32) clear = true
          if (data[a] > 224) visible = true
        }
        assert.ok(clear && visible, '透明通道异常 ' + path)
      }
      checked.add(filename)
    }
  })
}

test('每台机匣都有对应的轮盘立绘', async () => {
  const keys = Object.keys(machines).map(wheelKey)
  assert.equal(new Set(keys).size, keys.length)
  for (const key of keys) {
    const path = fileURLToPath(new URL('../public/art/' + key + '.webp', import.meta.url))
    const result = await sharp(path).stats()
    assert.equal(result.isOpaque, false)
    assert.ok(result.channels[3].max > 224)
  }
})
