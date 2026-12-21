import assert from 'node:assert/strict'
import test from 'node:test'
import { type TalentId, talents } from '../src/data/naming'
import { parts } from '../src/data'
import {
  combatReducer,
  createBattle,
  preview,
  nextBattle,
  startReel,
  type BattleAction,
  type BattleState,
} from '../src/engine/combatReducer'
import { offeredTalents } from '../src/engine/progression'
import { memorials, scanRecipes } from '../src/engine/legacy'
import { recipePool } from '../src/engine/evaluator'
import { createJourney, restoreJourney } from '../src/engine/journey'

const ids: [string, string, string] = ['tiger', 'turtle', 'fish']
const key = ids.join('|')
const pool = Object.keys(talents) as TalentId[]

function fixture(talent?: TalentId, seed = 33) {
  const b = createBattle({
    seed,
    enemyId: 'xingxing',
    campaign: true,
    reels: ids.map((id) => startReel(parts[id].axis, [id])),
  })
  b.enemyHp = b.enemyMaxHp = 3000
  b.enemyShield = 0
  b.phase = 'modify'
  b.hp = 31
  b.customSpecies[key] = {
    signatureHash: key,
    partIds: [...ids],
    name: '沧海',
    strikeCount: 2,
    maxDamageDealt: 100,
    isPromoted: !!talent,
    bonusTalentId: talent,
  }
  return b
}
function act(s: BattleState, a: BattleAction) {
  const [after, events] = combatReducer(s, a)
  assert.notEqual(after, s)
  if (a.type === 'attack') {
    const expected = preview(s)
    assert.deepEqual(events.find((e) => e.type === 'strike')?.result, expected)
    assert.equal(after.hp, expected.clash.hpAfter)
  }
  return after
}
const strike = (s: BattleState) => act(s, { type: 'attack' })
const spin = (s: BattleState) => act(s, { type: 'spin' })

test('图鉴按真实槽池扫描，进化态可寻祖，吞槽、封轴和恢复即时影响能直出的古方', () => {
  const s = createBattle({ seed: 23, enemyId: 'lushu' })
  const scan = () => scanRecipes(recipePool(s))
  assert.ok(scan().complete.includes('饕餮'))
  const face = s.reels[0].slots.find((slot) => slot.partId === 'face')!
  face.partId = 'sageMask'
  assert.ok(scan().complete.includes('饕餮'))
  face.tempDisabledTurns = 99
  assert.ok(!scan().complete.includes('饕餮'))
  assert.ok(scan().close.some((s) => s.startsWith('饕餮·缺人面')))
  s.reels[1].brokenTurns = 1
  assert.ok(!scan().close.some((s) => s.startsWith('饕餮')))
  delete face.tempDisabledTurns
  s.reels[1].brokenTurns = 0
  s.reels[0].blinded = true
  assert.ok(scan().complete.includes('饕餮'))
})

test('九种冠名天赋均可自然抽到，每组三项无重复，种子、手牌、抽取序列与命名无关', () => {
  assert.equal(pool.length, 9)
  const seen = new Set<TalentId>()
  const trios = new Set<string>()
  for (let seed = 1; seed <= 30; seed++) {
    const s = fixture(undefined, seed)
    const control = structuredClone(s)
    control.customSpecies[key].strikeCount = 1
    const b = strike(s)
    const without = strike(control)
    assert.equal(b.seed, without.seed)
    assert.deepEqual(b.hand, without.hand)
    assert.deepEqual(b.drawPile, without.drawPile)
    const choices = offeredTalents(b)
    assert.equal(choices.length, 3)
    assert.equal(new Set(choices).size, 3)
    assert.deepEqual(choices, offeredTalents(strike(s)))
    assert.deepEqual(choices, offeredTalents(JSON.parse(JSON.stringify(b))))
    trios.add([...choices].sort().join('|'))
    const missing = pool.find((id) => !choices.includes(id))!
    assert.equal(combatReducer(b, { type: 'promote', name: '错选', talent: missing })[0], b)
    for (const talent of choices) {
      const after = act(b, { type: 'promote', name: '天河', talent })
      assert.equal(after.seed, b.seed)
      assert.equal(after.pendingSpecies, null)
      assert.equal(after.pendingTalents, undefined)
      assert.equal(after.customSpecies[key].bonusTalentId, talent)
      seen.add(talent)
    }
  }
  assert.ok(trios.size > 10)
  assert.deepEqual(seen, new Set(pool))
})

test('旧待晋升存档保留原三项，新冠名名录跨档回读不丢失击杀和天赋', () => {
  const j = createJourney({ seed: 5 })
  const s = fixture()
  s.enemyHp = 1
  j.battle = strike(s)
  assert.equal(j.battle.phase, 'won')
  const winners = offeredTalents(j.battle)
  const revived = restoreJourney(JSON.parse(JSON.stringify(j)))
  assert.deepEqual(offeredTalents(revived.battle), winners)
  delete j.battle.pendingTalents
  const old = restoreJourney(JSON.parse(JSON.stringify(j)))
  assert.deepEqual(offeredTalents(old.battle), ['soul', 'blood', 'armor'])
  const legacy = act(old.battle, { type: 'promote', talent: 'blood', name: '方壶' })
  const archive = memorials({}, legacy.customSpecies)
  const recent = fixture('ash')
  recent.spell.discards = 3
  recent.enemyHp = 1
  const updated = memorials(archive, strike(recent).customSpecies)
  assert.equal(Object.keys(updated).length, 2)
  const ash = Object.values(updated).find((e) => e.bonusTalentId === 'ash')!
  assert.equal(ash.ashAttack, 6)
  assert.ok(ash.maxDamageDealt >= 100 && ash.maxKillDamage)
  assert.match(ash.lore, /沧海/)
})

test('长尾叠浪与赤金漆逐拍叠加，逆序时重演位置不变', () => {
  const b = fixture('tail')
  b.reversed = true
  b.reels[2].slots[0].enchant = 'crimson_gold'
  const beats = preview(b).steps.filter((step) => step.reel != null)
  assert.deepEqual(
    beats.map((step) => step.reel),
    [2, 2, 2, 1, 0],
  )
  assert.deepEqual(
    beats.slice(0, 3).map((step) => step.kind),
    ['part', 'repeat', 'repeat'],
  )
  strike(b)
})

test('破甲穿云只重分配普通伤害，玄雷印的真伤不再次乘算，敌盾不扣穿过的部分', () => {
  const b = fixture('pierce')
  b.reels[0].slots[0].enchant = 'thunder_seal'
  b.enemyShield = 1000
  const p = preview(b)
  const bypass = Math.floor((p.damage - 20) * 0.35)
  assert.ok(bypass > 0)
  assert.equal(p.trueDamage, 20 + bypass)
  assert.equal(p.hpDamage, p.trueDamage)
  assert.equal(p.enemyShieldAfter, 1000 - (p.damage - p.trueDamage))
  assert.equal(strike(b).enemyShield, p.enemyShieldAfter)
  b.enemyShield = 0
  assert.equal(preview(b).hpDamage, p.damage)
})

test('枯木逢春只在双克破招时回六气运，不溢出上限', () => {
  const b = fixture('spring')
  assert.equal(preview(b).clash.interrupted, true)
  assert.equal(strike(b).hp, b.hp + 6)
  b.hp = b.maxHp - 1
  assert.equal(strike(b).hp, b.maxHp)
  b.enemyId = 'lushu'
  assert.equal(preview(b).healing, 0)
})

test('焚简饲灵只按主动弃置、耗尽叠攻，反复预览不追加，永久加成仅同签名再次出击生效', () => {
  const s = fixture('ash')
  s.hand = ['pledge', 'remake', 'lock', 'lock']
  s.costs = [0, 0, 0, 0]
  const spent = act(s, { type: 'card', index: 0 })
  const b = act(spent, { type: 'card', index: 0 })
  assert.equal(b.spell.discards, 5)
  const seen = preview(b)
  assert.deepEqual(preview(b), seen)
  assert.equal(b.customSpecies[key].ashAttack, undefined)
  const after = strike(b)
  assert.equal(after.customSpecies[key].ashAttack, 10)
  const next = nextBattle(after, 'xingxing')
  const baseline = fixture('soul')
  assert.equal(preview(next).baseAttack, preview(baseline).baseAttack + 10)
  next.reels[0].slots[0].partId = 'snake'
  baseline.reels[0].slots[0].partId = 'snake'
  assert.equal(preview(next).baseAttack, preview(baseline).baseAttack)
  const none = strike(fixture('ash'))
  assert.equal(none.customSpecies[key].ashAttack, undefined)
})

test('镇岳锁魂逐轴独立增幅，失效或废槽不参与', () => {
  const b = fixture('anchor')
  b.reels.push(startReel('wing', ['swift']), startReel('aura', ['rock']))
  b.reels[3].brokenTurns = 1
  const base = preview(b).xMult
  for (const r of b.reels) r.locked = true
  assert.ok(Math.abs(preview(b).xMult - base * 1.15 ** 3) < 1e-6)
  strike(b)
})

test('御风再起赠下回合免费重转，与星移斗转叠加，法术转动不误耗，跨战清零', () => {
  const s = fixture('gale')
  s.arts = ['pivot']
  const next = strike(s)
  const first = spin(next)
  assert.equal(first.spinsLeft, next.spinsLeft - 1)
  assert.ok(first.spell.freeSpin && first.spell.crownSpin)
  first.hand = ['remake']
  first.costs = [0]
  const reroll = act(first, { type: 'card', index: 0 })
  assert.ok(reroll.spell.freeSpin && reroll.spell.crownSpin)
  const second = spin(reroll)
  assert.equal(second.spinsLeft, first.spinsLeft)
  assert.ok(second.spell.freeSpin && !second.spell.crownSpin)
  const third = spin(second)
  assert.equal(third.spinsLeft, first.spinsLeft)
  assert.equal(third.spell.freeSpin, false)
  assert.equal(spin(third).spinsLeft, first.spinsLeft - 1)
  const fresh = nextBattle(next, 'lushu')
  assert.equal(fresh.spell.crownSpin, undefined)
  assert.equal(spin(fresh).spell.freeSpin, false)
})
