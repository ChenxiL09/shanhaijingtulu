import { test } from 'node:test'
import assert from 'node:assert/strict'
import { combatReducer, createBattle, nextBattle, preview, startReel } from '../src/engine/combatReducer'
import { advanceEvolution, evolutionGoal, nearestBranch } from '../src/engine/progression'
import { setIntent } from '../src/engine/setup'
import { initialSlots, parts } from '../src/data'

function field(enemyId = 'zhujian', ids = ['tiger', 'beast', 'claw', 'plume']) {
  const s = createBattle({
    seed: 516,
    enemyId,
    maxHp: 2000,
    campaign: true,
    deck: Array(20).fill('nudge'),
    reels: ids.map((id) => startReel(parts[id].axis, [id])),
  })
  s.enemyHp = s.enemyMaxHp = 30000
  s.phase = 'modify'
  return s
}

test('起始三轴十五件均可双线蜕变，认最高比例，保留槽位的附魔与成长', () => {
  const s = field()
  const ids = new Set([...initialSlots.head, ...initialSlots.body, ...initialSlots.tail])
  assert.equal(ids.size, 15)
  const children = new Set()
  for (const id of ids) {
    const branches = parts[id].evolutions
    assert.equal(branches?.length, 2, id)
    for (const branch of branches!) {
      const slot = startReel(parts[id].axis, [id]).slots[0]
      const target = branch.targetPartId
      const goal = evolutionGoal(s, branch)
      slot.enchant = 'azure_plume'
      slot.permAttackBonus = 12
      slot.evolutionProgress[target] = goal - 1
      assert.equal(nearestBranch(s, slot)?.branch, branch)
      assert.equal(advanceEvolution(s, slot, 1), target)
      assert.equal(advanceEvolution(s, slot, 1), undefined)
      assert.equal(slot.partId, target)
      assert.equal(slot.enchant, 'azure_plume')
      assert.equal(slot.permAttackBonus, 12)
      assert.equal(parts[target].parentId, id)
      assert.equal(parts[target].tier, 'evolved')
      children.add(target)
    }
  }
  assert.equal(children.size, 30)
})

test('新部件的自然出击条件都能触发，且同回合多轴独立成长', () => {
  const conditions: Record<string, [string, string, string]> = {
    sageMask: ['face', 'sheep', 'claw'],
    nightMask: ['face', 'beast', 'claw'],
    sunViper: ['snake', 'horse', 'feather'],
    fangViper: ['snake', 'beast', 'claw'],
    cloudFleece: ['fox', 'sheep', 'brush'],
    thornFleece: ['ghost', 'sheep', 'brush'],
    riverShell: ['deer', 'turtle', 'fish'],
    reefShell: ['fox', 'turtle', 'claw'],
    jadeSteed: ['deer', 'horse', 'fish'],
    redSteed: ['fox', 'horse', 'brush'],
    silverPelt: ['face', 'beast', 'claw'],
    wolfPelt: ['snake', 'beast', 'feather'],
    jadeClaw: ['fox', 'horse', 'claw'],
    bladeClaw: ['face', 'sheep', 'claw'],
    koi: ['fox', 'sheep', 'fish'],
    abyssFin: ['tiger', 'sheep', 'fish'],
    dawnBrush: ['fox', 'beast', 'brush'],
    ghostBrush: ['tiger', 'beast', 'brush'],
    ivory: ['face', 'beast', 'bone'],
    bloodSpur: ['fox', 'horse', 'bone'],
  }
  for (const [id, ids] of Object.entries(conditions)) {
    const s = field('zhujian', ids)
    const index = ids.indexOf(parts[id].parentId!)
    const slot = s.reels[index].slots[0]
    const branch = parts[slot.partId].evolutions!.find((b) => b.targetPartId === id)!
    slot.evolutionProgress[id] = evolutionGoal(s, branch) - 1
    s.spell.discards = 1
    s.spell.attack = 300
    slot.permShieldBonus = 160
    if (branch.conditionType === 'kill') s.enemyHp = 1
    const [next, events] = combatReducer(s, { type: 'attack' })
    assert.equal(next.reels[index].slots[0].partId, id)
    assert.equal(events.filter((e) => e.type === 'evolve' && e.partId === id).length, 1, id)
  }
  const s = field('zhujian', ['face', 'sheep', 'claw'])
  for (const [i, id] of ['sageMask', 'cloudFleece', 'jadeClaw'].entries()) {
    const slot = s.reels[i].slots[0]
    slot.evolutionProgress[id] = evolutionGoal(s, parts[slot.partId].evolutions![0]) - 1
  }
  s.reels[1].slots[0].permShieldBonus = 100
  const [next, events] = combatReducer(s, { type: 'attack' })
  assert.equal(events.filter((e) => e.type === 'evolve').length, 3)
  assert.equal(preview(next).formation.recipeId, 'taotie')
})

test('进化后仍可触发原真灵配方', () => {
  for (const [recipe, ...ids] of [
    ['taotie', 'nightMask', 'thornFleece', 'bladeClaw'],
    ['yinglong', 'sunViper', 'dragon', 'koi'],
    ['fuzhu', 'fuzhuHead', 'redSteed', 'abyssFin'],
    ['fox', 'qingqiu', 'jadeSteed', 'ghostBrush'],
  ])
    assert.equal(preview(field('zhujian', ids)).formation.recipeId, recipe)
})

test('青冥羽按拉杆每回合限抽一张，重转、拨轴不能重复获得', () => {
  const s = field()
  s.phase = 'initial'
  for (const reel of s.reels) reel.slots[0].enchant = 'azure_plume'
  const [first] = combatReducer(s, { type: 'spin' })
  assert.equal(first.hand.length, s.hand.length + 1)
  const [second] = combatReducer(first, { type: 'spin' })
  assert.equal(second.hand.length, first.hand.length)
  const [turn] = combatReducer(second, { type: 'attack' })
  assert.equal(turn.spell.plumeDrawn, undefined)
  const [again] = combatReducer(turn, { type: 'spin' })
  assert.equal(again.hand.length, turn.hand.length + 1)
  s.phase = 'modify'
  const [nudged] = combatReducer(s, { type: 'card', index: 0, reel: 0, direction: 1 })
  assert.equal(nudged.hand.length, s.hand.length - 1)
  assert.equal(nudged.spell.plumeDrawn, undefined)
})

test('太初墨每击仅成长一次，玄雷印穿盾，预览和断轴不写入收益', () => {
  const s = field('zhujian', ['tiger', 'reefShell', 'fish'])
  s.enemyShield = 9999
  const before = preview(s)
  s.reels[0].slots[0].enchant = 'taichu_ink'
  s.reels[2].slots[0].enchant = 'thunder_seal'
  assert.equal(preview(s).hpDamage, before.hpDamage + 20)
  assert.equal(preview(s).trueDamage, before.trueDamage + 20)
  const [next] = combatReducer(s, { type: 'attack' })
  const head = next.reels[0].slots[0]
  assert.equal(head.permAttackBonus, 2)
  assert.equal(head.permShieldBonus, 1)
  assert.equal(s.reels[0].slots[0].permAttackBonus, 0)
  const fresh = nextBattle(next, 'fei')
  assert.equal(fresh.reels[0].slots[0].permAttackBonus, 2)
  s.reels[0].brokenTurns = s.reels[2].brokenTurns = 2
  assert.equal(preview(s).trueDamage, 0)
  assert.equal(combatReducer(s, { type: 'attack' })[0].reels[0].slots[0].permAttackBonus, 0)
})

test('诸犍只在奇数回合多锁裂钉，火双克破招免罚', () => {
  const s = field()
  s.reels[0].locked = true
  const [single] = combatReducer(s, { type: 'attack' })
  s.reels[1].locked = true
  const [double] = combatReducer(s, { type: 'attack' })
  assert.equal(double.freeLocks, single.freeLocks - 1)
  const fire = field('zhujian', ['snake', 'serpent', 'claw'])
  fire.reels[0].locked = fire.reels[1].locked = true
  assert.ok(preview(fire).clash.interrupted)
  assert.equal(combatReducer(fire, { type: 'attack' })[0].freeLocks, single.freeLocks)
  s.turn = 2
  setIntent(s)
  assert.equal(combatReducer(s, { type: 'attack' })[0].freeLocks, single.freeLocks)
})

test('蜚入侵躯轴，首回水次回木可防，染疫槽在新战清理', () => {
  const [sick] = combatReducer(field('fei'), { type: 'attack' })
  assert.equal(sick.reels[1].slots[1].partId, 'rot')
  assert.equal(nextBattle(sick, 'zhujian').reels[1].slots.length, 1)
  const s = field('fei', ['deer', 'beast', 'claw'])
  const [clean] = combatReducer(s, { type: 'attack' })
  assert.equal(clean.reels[1].slots.length, 1)
  clean.phase = 'modify'
  assert.equal(combatReducer(clean, { type: 'attack' })[0].reels[1].slots.length, 2)
  clean.reels[0].slots[0].partId = 'fox'
  assert.equal(combatReducer(clean, { type: 'attack' })[0].reels[1].slots.length, 1)
})

test('鵸鵌首回合追击两段，第三回合追三段，锁翼截一击，双克全断', () => {
  const s = field('qitu', ['deer', 'turtle', 'fish', 'plume'])
  const first = preview(s).clash
  assert.equal(first.volleys, 2)
  s.reels[3].locked = true
  assert.equal(preview(s).clash.volleys, 1)
  assert.equal(preview(s).clash.incoming, first.incoming - 12)
  s.reels[3].locked = false
  s.turn = 3
  setIntent(s)
  assert.equal(preview(s).clash.volleys, 3)
  assert.equal(preview(field('qitu')).clash.volleys, 0)
})
