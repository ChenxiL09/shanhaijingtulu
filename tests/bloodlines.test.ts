import assert from 'node:assert/strict'
import test from 'node:test'
import { parts } from '../src/data'
import {
  combatReducer,
  createBattle,
  startReel,
  preview,
  resolveAttack,
  type BattleState,
} from '../src/engine/combatReducer'
import { pureTraits, suspenseAxis, suspenseKind } from '../src/engine/evaluator'

function join(ids: string[], enemyId = 'lushu', campaign = false) {
  const s = createBattle({
    seed: 5,
    enemyId,
    campaign,
    deck: Array(12).fill('gather'),
    reels: ids.map((id) => startReel(parts[id].axis, [id])),
  })
  s.phase = 'modify'
  s.enemyHp = s.enemyMaxHp = 10000
  s.hp = 30
  return s
}
function strike(s: BattleState) {
  const before = structuredClone(s)
  const p = preview(s)
  assert.deepEqual(before, s)
  const [after, events] = combatReducer(s, { type: 'attack' })
  assert.deepEqual(events.find((e) => e.type === 'strike')?.result, p)
  assert.equal(after.hp, p.clash.hpAfter)
  return after
}
function promote(s: BattleState, partIds: [string, string, string]) {
  const signatureHash = partIds.join('|')
  s.customSpecies[signatureHash] = {
    signatureHash,
    partIds,
    name: '烛山君',
    strikeCount: 3,
    maxDamageDealt: 106,
    isPromoted: true,
  }
}

test('双纯同发，纯走兽先加基础攻，再算纯金破甲，略过的半盾保留', () => {
  const s = join(['tiger', 'beast', 'claw'])
  s.enemyShield = 81
  const p = preview(s)
  assert.deepEqual(p.formation.pure, ['metal', 'beast'])
  assert.equal(p.baseAttack, 39)
  assert.equal(p.trueDamage, 5)
  assert.equal(p.hpDamage, p.damage - 40)
  assert.equal(strike(s).enemyShield, 41)
  s.spell.attack = 100
  assert.equal(preview(s).trueDamage, Math.floor(preview(s).baseAttack * 0.15))
})

test('纯木生息与狐首重复抽牌，下回合只减一张牌的费用', () => {
  const s = join(['fox', 'fogPelt', 'windClaw'])
  assert.deepEqual(preview(s).formation.pure, ['wood', 'beast'])
  const after = strike(s)
  assert.equal(after.hand.length, 6)
  assert.deepEqual(after.costs.slice().sort(), [0, 1, 1, 1, 1, 1])
  assert.deepEqual(after, strike(s))
})

test('纯水按总盾放大，只在实际全挡后回春，击破和漏伤都不触发', () => {
  const s = join(['deer', 'turtle', 'fish'])
  assert.deepEqual(preview(s).formation.pure, ['water'])
  assert.equal(preview(s).shield, 72)
  assert.equal(strike(s).hp, 33)
  s.intent.attack = 73
  assert.equal(preview(s).waterHealing, 0)
  assert.equal(strike(s).hp, 29)
  s.enemyHp = 1
  assert.equal(strike(s).hp, 30)
})

test('回合末的纯水不能预付反伤，补天石先复活再满防回血', () => {
  const s = join(['deer', 'turtle', 'fish'], 'zhuyin', true)
  s.relics = ['stone']
  s.hp = 8
  s.daylight = false
  s.energy = 0
  s.turn = 2
  s.intent.attack = 20
  s.reels[2].locked = true
  assert.equal(preview(s).clash.recoil, 9)
  const after = strike(s)
  assert.equal(after.revived, true)
  assert.equal(after.hp, Math.round(0.3 * s.maxHp) + 3)
})

test('纯火按基础攻击八成向下取整，厚盾下仍能连同成长部分穿透', () => {
  const s = join(['snake', 'serpent', 'feather'])
  s.enemyShield = 9999
  assert.equal(preview(s).hpDamage, 16)
  s.reels[0].slots[0].permAttackBonus = 31
  assert.equal(preview(s).hpDamage, 40)
  assert.equal(strike(s).enemyHp, 9960)
})

test('纯土提高盾上限，追击与穿盾合计减伤一次，部位自损不减', () => {
  const s = join(['face', 'sheep', 'bone'], 'xiangliu', true)
  s.hp = s.maxHp
  s.intent.attack = 42
  const p = preview(s)
  assert.deepEqual(p.formation.pure, ['earth'])
  assert.equal(p.clash.shieldCap, 2.5)
  assert.equal(p.shield, 35)
  assert.equal(p.clash.volleys, 3)
  assert.equal(p.selfDamage, 3)
  assert.equal(p.clash.reduced, 11)
  assert.equal(p.clash.loss, 32)
  assert.equal(
    p.clash.hits.reduce((v, h) => v + h.damage, 0),
    32,
  )
  assert.equal(strike(s).hp, s.hp - 35)
  s.reels[1].locked = true
  assert.equal(preview(s).clash.shieldCap, null)
})

test('纯鳞虫整档换倍率，纯水在其后放大总盾', () => {
  const s = join(['dragonHead', 'turtle', 'fish'])
  const p = preview(s)
  assert.deepEqual(p.formation.pure, ['water', 'scale'])
  assert.equal(p.baseShield, 42)
  assert.equal(p.mult, 3.9)
  assert.equal(p.shield, 85)
  s.spell.shield = 14
  assert.equal(preview(s).mult, 4)
})

test('兼属珍品让纯羽禽、纯神魔不靠画皮也能成形，旧方优先', () => {
  const bird = join(['bixie', 'fogPelt', 'feather'])
  assert.deepEqual(preview(bird).formation.pure, ['bird'])
  assert.equal(strike(bird).spinsLeft, bird.spinsLeft + 1)
  const deity = join(['face', 'bronzeHide', 'gouMang'])
  assert.deepEqual(preview(deity).formation.pure, ['deity'])
  assert.equal(strike(deity).energy, deity.energy + 2)
  assert.equal(preview(join(['face', 'fogPelt', 'gouMang'])).formation.recipeId, 'baize')
  assert.equal(Object.keys(pureTraits).length, 10)
})

test('纯诡异自损触发荆棘冠，独立乘区叠乘', () => {
  const s = join(['ghost', 'obsidian', 'bone'])
  s.relics = ['thorn']
  const p = preview(s)
  assert.deepEqual(p.formation.pure, ['earth', 'eldritch'])
  assert.equal(p.selfDamage, 7)
  assert.equal(p.xMult, 1.25 * 1.6)
  assert.equal(strike(s).hp, 23)
})

test('锁翼取消一段追击，封翼无效；锁象减半反伤但不抵扣部位自损', () => {
  const s = join(['tiger', 'sheep', 'bone', 'plume', 'meteor'], 'xiangliu', true)
  const before = preview(s)
  s.reels[3].locked = true
  const after = preview(s)
  assert.equal(before.clash.volleys, 3)
  assert.equal(after.clash.volleys, 2)
  assert.equal(before.clash.incoming - after.clash.incoming, 12)
  s.reels[3].brokenTurns = 1
  assert.equal(preview(s).clash.volleys, 3)
  const night = join(['tiger', 'sheep', 'bone', 'plume', 'meteor'], 'zhuyin', true)
  night.reels[4].locked = true
  assert.equal(preview(night).clash.recoil, 5)
  assert.equal(preview(night).selfDamage, 8)
  strike(night)
})

test('天人感应要求核心主导五行，天象同气或相生均可，破损与三色并列无效', () => {
  const s = join(['tiger', 'beast', 'claw', 'plume', 'solstice'])
  const p = preview(s)
  assert.equal(p.attuned, true)
  assert.equal(p.xMult, 1.725)
  for (const id of ['meteor', 'night', 'drought', 'thunder']) {
    s.reels[4] = startReel('aura', [id])
    assert.equal(preview(s).attuned, ['meteor', 'night'].includes(id))
  }
  s.reels[4] = startReel('aura', ['meteor'])
  s.reels[4].brokenTurns = 1
  assert.equal(preview(s).attuned, false)
  assert.equal(preview(join(['tiger', 'sheep', 'fish', 'plume', 'night'])).attuned, false)
})

test('混沌镜反只认本场已记古方，双克免去反伤，换成自创可破沌', () => {
  const s = join(['snake', 'serpent', 'phoenix'], 'chaos')
  s.enemyHp = 5001
  s.hp = s.maxHp
  const first = preview(s)
  assert.equal(first.formation.baseMult, 2.3)
  assert.equal(first.trueDamage, 81)
  const after = strike(s)
  assert.deepEqual(after.memorized, ['fenghuang'])
  assert.equal(preview(after).clash.interrupted, true)
  assert.equal(preview(after).reflected, false)
  after.turn = 3
  assert.equal(preview(after).reflected, true)
  after.campaign = true
  after.shadow = structuredClone(after.reels)
  after.reels[0].locked = true
  const echoed = preview(after)
  assert.equal(echoed.stunned, false)
  after.memorized = ['baize']
  const other = preview(after)
  assert.equal(other.reflected, false)
  assert.equal(other.stunned, true)
  assert.equal(echoed.trueDamage, other.trueDamage)
  assert.ok(Math.abs(echoed.xMult * 5 - other.xMult) < 1e-6)
  assert.equal(echoed.clash.recoil - other.clash.recoil, 12)
  const custom = join(['tiger', 'sheep', 'fish'], 'chaos')
  promote(custom, ['tiger', 'sheep', 'fish'])
  assert.equal(preview(custom).xMult, 1.3)
  assert.equal(preview({ ...custom, stage: 2 }).xMult, 1.3)
})

test('已晋升异种与残血双克进入听牌，停用槽、盲转与无危机不误判', () => {
  const s = join(['tiger', 'sheep', 'brush'])
  s.reels[2] = startReel('tail', ['brush', 'fish'])
  s.reels[0].locked = s.reels[1].locked = true
  promote(s, ['tiger', 'sheep', 'fish'])
  assert.equal(suspenseKind(s), 'custom')
  assert.equal(suspenseAxis(s), 2)
  s.reels[2].slots[1].tempDisabledTurns = 1
  assert.equal(suspenseAxis(s), null)
  const d = join(['snake', 'horse', 'fish'])
  d.reels[2] = startReel('tail', ['fish', 'feather'])
  d.hp = 60
  assert.equal(suspenseKind(d), null)
  d.hp = 15
  assert.equal(suspenseKind(d), 'counter')
  assert.equal(suspenseAxis(d), 2)
  d.hp = 60
  d.intent.attack = 150
  const before = structuredClone(d)
  assert.equal(suspenseKind(d), 'counter')
  assert.deepEqual(d, before)
  assert.equal(combatReducer(d, { type: 'spin' })[1][0].type, 'spin')
  d.reels[2].blinded = true
  assert.equal(suspenseAxis(d), null)
})
