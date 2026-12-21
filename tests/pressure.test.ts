import { test } from 'node:test'
import assert from 'node:assert/strict'
import { enemies } from '../src/data'
import { chapterBlessings, chapters, wildlife } from '../src/data/journey'
import {
  createBattle,
  startReel,
  nextBattle,
  preview,
  combatReducer,
  type BattleState,
} from '../src/engine/combatReducer'
import { lawGuard, pressureHint } from '../src/engine/pressure'
import { openingArmor, wardedEnemies } from '../src/data/duels'
import { createJourney, afterBattle, journeyReducer } from '../src/engine/journey'

function field(enemyId: string, faces = [0, 0, 0]) {
  const s = createBattle({ seed: 223, enemyId, campaign: true })
  s.phase = 'modify'
  faces.forEach((index, i) => (s.reels[i].currentIndex = index))
  return s
}

function attack(s: BattleState) {
  const p = preview(s)
  const [next, events] = combatReducer(s, { type: 'attack' })
  assert.deepEqual(events.find((ev) => ev.type === 'strike')?.result, p)
  assert.equal(next.hp, p.clash.hpAfter)
  assert.equal(next.enemyHp, Math.max(0, s.enemyHp - p.hpDamage))
  return next
}

test('游历先保留入门资源，再减少基础转数与灵气，固定试炼沿用原规则', () => {
  const initial = field('xingxing')
  const elite = nextBattle(initial, 'fox')
  const west = nextBattle(elite, 'baihu')
  const training = createBattle({ seed: 223, enemyId: 'baihu' })
  assert.deepEqual([initial.spinsLeft, elite.spinsLeft, west.spinsLeft, training.spinsLeft], [3, 2, 2, 3])
  assert.deepEqual([initial.energy, elite.energy, west.energy, training.energy], [3, 3, 2, 3])
  assert.equal(pressureHint(training), '')
  assert.equal(preview(training).clash.volleys, 0)
  assert.equal(preview(west).clash.volleys, 1)
  west.phase = 'modify'
  const pinned = combatReducer(west, { type: 'lock', reel: 0 })[0]
  assert.equal(preview(pinned).clash.volleys, 0)
  const swift = createBattle({ seed: 223, machineId: 'fox', enemyId: 'baihu', campaign: true })
  assert.equal(swift.spinsLeft, 2)
})

test('南山凡兽起手盾只加一次，空打留血，追加聚灵可在第一回合直接斩杀', () => {
  for (const [id, faces] of [
    ['xingxing', [4, 4, 0]],
    ['lushu', [1, 5, 1]],
  ] as const) {
    const s = field(id, [...faces])
    s.hand = ['gather']
    s.costs = [1]
    const raw = preview(s)
    assert.ok(raw.damage >= s.enemyHp && raw.hpDamage < s.enemyHp)
    const next = attack(s)
    assert.equal(next.turn, 2)
    assert.equal(next.enemyShield, raw.enemyShieldAfter)
    const boosted = combatReducer(s, { type: 'card', index: 0, choice: 'attack' })[0]
    assert.equal(attack(boosted).phase, 'won')
  }
})

test('南山雨鹿首回伤害减半，可以留转、留免费转或拼成相生穿透', () => {
  assert.deepEqual(chapters[0].layers[7], ['normal', 'elite', 'normal'])
  assert.ok(wildlife[0].normal.includes('yulu'))
  const rain = field('yulu')
  const open = preview(rain)
  rain.spinsLeft = 0
  assert.equal(preview(rain).xMult, open.xMult / 2)
  rain.spell.freeSpin = true
  assert.equal(preview(rain).xMult, open.xMult)
  rain.spell.freeSpin = false
  const next = attack(rain)
  next.spinsLeft = 0
  assert.equal(next.turn, 2)
  assert.match(pressureHint(next), /已散/)
  assert.equal(preview(next).xMult, preview({ ...next, campaign: false }).xMult)
  const cycle = field('yulu', [0, 3, 3])
  cycle.spinsLeft = 0
  assert.equal(preview(cycle).formation.kind, 'cycle')
  assert.equal(preview(cycle).xMult, preview({ ...cycle, campaign: false }).xMult)
})

test('西山苍锋收翼留转或成真灵免反震，展翼重转可免追击', () => {
  assert.ok(wildlife[1].normal.includes('cangfeng'))
  assert.deepEqual(chapters[1].layers[5], ['elite', 'normal', 'event'])
  const bird = field('cangfeng')
  assert.equal(bird.intent.name, '收翼')
  assert.equal(preview(bird).clash.recoil, 0)
  bird.spinsLeft = 0
  assert.equal(preview(bird).clash.recoil, 12)
  const spirit = field('cangfeng', [5, 0, 0])
  spirit.spinsLeft = 0
  assert.equal(preview(spirit).formation.kind, 'spirit')
  assert.equal(preview(spirit).clash.recoil, 0)
  const next = attack(bird)
  assert.equal(next.intent.name, '展翼')
  assert.equal(preview(next).clash.volleys, 2)
  next.spell.respins = 1
  assert.equal(preview(next).clash.volleys, 0)
})

test('游历夫诸恢复四点，保留削弱，固定试炼仍恢复八点', () => {
  const deer = field('xingxing', [4, 4, 2])
  deer.hp = 20
  assert.equal(preview(deer).formation.recipeId, 'fuzhu')
  assert.equal(preview(deer).healing, 4)
  const next = attack(deer)
  assert.equal(next.hp, 24)
  assert.equal(next.intent.attack, 9)
  assert.equal(attack({ ...deer, campaign: false }).hp, 28)
})

test('游历多种百搭仅能补一处克制，配合原生属性才能双克', () => {
  const s = field('lushu')
  s.reels[0].tempWildThisTurn = true
  s.reels[1].slots[0].enchant = 'omni_pattern'
  const mask = preview(s).clash
  assert.equal(mask.masked, true)
  assert.deepEqual(mask.advantage, [0])
  assert.equal(mask.interrupted, false)
  assert.match(mask.hint, /百搭合计一克/)
  assert.equal(preview({ ...s, campaign: false }).clash.interrupted, true)
  s.reels[2].currentIndex = 4
  assert.deepEqual(preview(s).clash.advantage, [0, 2])
  assert.equal(preview(s).clash.interrupted, true)
})

test('寅支卯粮斩杀时透支结转到下一场首回合，只偿还一次', () => {
  const b = createBattle({ seed: 7, campaign: true, enemyId: 'xingxing', deck: ['pledge'] })
  const spun = combatReducer(b, { type: 'spin' })[0]
  const cast = combatReducer(spun, { type: 'card', index: 0 })[0]
  assert.equal(cast.energy, 5)
  cast.spell.attack = 500
  const won = attack(cast)
  assert.equal(won.phase, 'won')
  const fresh = nextBattle(won, 'lushu')
  assert.equal(fresh.energy, 1)
  assert.match(fresh.log[0], /偿还透支/)
  assert.equal(nextBattle(won, 'baihu').energy, 0)
  assert.equal(nextBattle({ ...won, campaign: false }, 'lushu').energy, 3)
  const noBorrow = combatReducer(fresh, { type: 'spin' })[0]
  noBorrow.spell.attack = 500
  assert.equal(nextBattle(attack(noBorrow), 'yulu').energy, 3)
})

test('陆吾违令仍可双克打断、留气免罚，破盾后无半血限制', () => {
  const s = field('luwu')
  s.energy = 2
  s.law = 'shield'
  s.spell.attack = 2000
  const p = preview(s)
  assert.equal(p.lawMet, false)
  assert.equal(p.clash.interrupted, true)
  assert.equal(p.clash.recoil, 0)
  assert.equal(p.clash.ward, 0)
  assert.equal(p.hpDamage, p.damage - s.enemyShield)
  assert.equal(attack(s).phase, 'won')
  assert.equal(attack({ ...s, campaign: false }).phase, 'won')
  s.spell.shield = 80
  assert.equal(preview(s).lawMet, true)
  assert.equal(attack(s).phase, 'won')
  const cycle = field('luwu', [0, 3, 3])
  cycle.law = 'cycle'
  cycle.spell.attack = 2000
  assert.equal(preview(cycle).lawMet, true)
  assert.equal(preview(cycle).clash.interrupted, false)
  assert.equal(attack(cycle).phase, 'won')
})

test('刑天半血强制换式，锁躯和预留灵气分别化解两阶压力', () => {
  const first = field('xingtian')
  first.spell.attack = 1000
  assert.equal(preview(first).clash.recoil, 7)
  first.reels[1].locked = true
  assert.equal(preview(first).clash.recoil, 0)
  const second = attack(first)
  assert.equal(second.enemyHp, 340)
  assert.equal(second.stage, 2)
  assert.equal(second.intent.name, '致命重击')
  second.energy = 0
  assert.equal(preview(second).clash.recoil, 15)
  second.energy = 2
  assert.equal(preview(second).clash.recoil, 0)
})

test('穷奇反伤在斩杀时仍生效，诡异反制；陆吾的天罚可由律令或留气化解', () => {
  const s = field('qiongqi')
  s.spell.attack = 1000
  assert.equal(preview(s).clash.recoil, 22)
  assert.equal(attack(s).hp, s.hp - 22)
  s.reels[0].tempWildThisTurn = true
  assert.equal(preview(s).clash.recoil, 22)
  s.reels[2].currentIndex = 5
  assert.equal(preview(s).clash.recoil, 0)
  const law = field('luwu')
  law.energy = 0
  law.law = 'shield'
  assert.equal(preview(law).clash.recoil, 14)
  law.energy = 2
  assert.equal(preview(law).clash.recoil, 0)
  law.energy = 0
  law.spell.shield = 80
  assert.equal(preview(law).lawMet, true)
  assert.equal(preview(law).clash.recoil, 0)
})

test('饕餮单回合吞锁槽，双克可免，破局后吐回；偶数回合有锁才安全', () => {
  const s = field('taotie')
  s.reels[2].locked = true
  const next = attack(s)
  assert.equal(next.swallowed, 250)
  assert.equal(next.reels[2].slots[0].tempDisabledTurns, 99)
  assert.equal(preview(next).clash.recoil, 12)
  next.reels[2].currentIndex = 1
  next.reels[1].locked = true
  next.spell.attack = 5000
  next.phase = 'modify'
  assert.equal(preview(next).clash.recoil, 0)
  assert.equal(attack(next).reels[2].slots[0].tempDisabledTurns, undefined)
  s.reels[0].currentIndex = 2
  s.reels[1].currentIndex = 4
  assert.equal(preview(s).clash.interrupted, true)
  assert.equal(attack(s).swallowed, 0)
})

test('相柳分段追击随克制递减，共工逆流封轴可预防且仅持续一回合', () => {
  const s = field('xiangliu')
  assert.equal(preview(s).clash.incoming, s.intent.attack + 36)
  const combo = combatReducer(s, { type: 'attack' })[1].filter((e) => e.type === 'enemy')
  assert.deepEqual(
    combo.map((e) => e.name),
    ['吐息', '追击', '追击', '追击'],
  )
  assert.equal(
    combo.reduce((sum, e) => sum + e.blocked, 0),
    preview(s).clash.blocked,
  )
  assert.equal(
    combo.reduce((sum, e) => sum + e.damage, 0),
    preview(s).clash.loss,
  )
  s.reels[0].currentIndex = 2
  assert.equal(preview(s).clash.incoming, s.intent.attack + 24)
  s.reels[1].currentIndex = 4
  assert.equal(preview(s).clash.incoming, 0)
  const surge = field('gonggong')
  assert.match(pressureHint(surge), /封首/)
  const next = attack(surge)
  assert.equal(next.reels[0].brokenTurns, 1)
  assert.equal(next.reversed, true)
  assert.match(pressureHint(next), /封尾/)
  next.phase = 'modify'
  next.reels[2].locked = true
  next.spell.shield = 120
  assert.deepEqual(
    attack(next).reels.map((r) => r.brokenTurns),
    [0, 0, 0],
  )
  surge.reels[0].locked = true
  assert.equal(attack(surge).reels[0].brokenTurns, 0)
})

test('仅保留三位强制换相的首回护心，其他强敌改为可穿透、可抢夺的起始护盾', () => {
  assert.deepEqual(wardedEnemies, new Set(['xingtian', 'gonggong', 'chaos']))
  for (const id of Object.keys(enemies)) {
    const s = field(id)
    assert.equal(!!preview(s).clash.ward, wardedEnemies.has(id), id)
    if (!(id in openingArmor)) continue
    assert.equal(s.enemyShield, openingArmor[id])
    const basic = createBattle({ seed: 223, enemyId: id })
    assert.equal(basic.enemyShield, 0)
    s.spell.attack = 12000
    assert.equal(attack(s).phase, 'won', id)
  }
  const armored = field('xuanwu', [0, 5, 0])
  assert.ok(preview(armored).clash.guarded)
  armored.reels[0].locked = true
  assert.equal(preview(armored).clash.guarded, false)
  armored.reels.push(startReel('wing', ['wings']))
  assert.equal(preview(armored).hpDamage, preview(armored).damage)
  assert.equal(preview(armored).enemyShieldAfter, armored.enemyShield)
})

test('陆吾第三张起先叠盾，敲山可以当张反夺，饕餮可吞剩余敌盾，非法操作不叠盾', () => {
  const s = field('luwu', [5, 0, 0])
  s.hand = ['gather', 'gather', 'ransom', 'lock']
  s.costs = [0, 0, 1, 0]
  s.enemyShield = 0
  const action = { type: 'card', index: 0, choice: 'shield' } as const
  const one = combatReducer(s, action)[0]
  assert.equal(lawGuard(one), 0)
  const two = combatReducer(one, action)[0]
  assert.equal(two.enemyShield, 0)
  assert.equal(lawGuard(two), 18)
  assert.equal(combatReducer(two, { type: 'card', index: 1, reel: 40 })[0], two)
  const three = combatReducer(two, { type: 'card', index: 0 })[0]
  assert.equal(three.spell.attack, 9)
  assert.equal(three.enemyShield, 0)
  assert.equal(three.energy, 1)
  const four = combatReducer(three, { type: 'card', index: 0, reel: 1 })[0]
  assert.equal(four.energy, 0)
  assert.equal(four.enemyShield, 18)
  assert.equal(preview(four).devoured, 18)
  assert.equal(preview(four).enemyShieldAfter, 0)
  assert.equal(lawGuard({ ...four, campaign: false }), 0)
})

test('游历共工首击即使双克斩杀也止于半血，下一回合逆序后可击破', () => {
  const wave = field('gonggong', [3, 2, 4])
  wave.spell.attack = 5342
  const p = preview(wave)
  assert.ok(p.damage > wave.enemyMaxHp)
  assert.equal(p.clash.interrupted, true)
  assert.equal(p.hpDamage, 1900)
  assert.match(p.clash.warning, /次回逆序/)
  const second = attack(wave)
  assert.equal(second.enemyHp, 1900)
  assert.equal(second.turn, 2)
  assert.equal(second.reversed, true)
  second.phase = 'modify'
  second.spell.attack = 5342
  assert.equal(preview(second).clash.ward, 0)
  assert.equal(attack(second).phase, 'won')
  assert.equal(attack({ ...wave, campaign: false }).phase, 'won')
})

test('游历烛阴可昼夜一击斩杀，切换昼夜仍改变伤害与护盾', () => {
  const sun = field('zhuyin', [2, 4, 3])
  sun.daylight = true
  sun.spell.attack = 4200
  const day = preview(sun)
  assert.ok(day.damage > sun.enemyMaxHp)
  assert.equal(day.clash.interrupted, true)
  assert.equal(day.hpDamage, day.damage - sun.enemyShield)
  assert.equal(day.shield, 0)
  assert.equal(attack(sun).phase, 'won')
  const dark = { ...sun, daylight: false }
  assert.ok(preview(dark).damage < day.damage)
  assert.ok(preview(dark).shield > 0)
  assert.equal(preview(dark).clash.ward, 0)
  assert.equal(attack(dark).phase, 'won')
  assert.equal(attack({ ...sun, campaign: false }).phase, 'won')
})

test('游历赤金重演天象本体，永久攻盾、倍率、太极和独立乘区各计一次', () => {
  const s = field('lushu', [0, 0, 2])
  s.reels.push(startReel('wing', ['plume']), startReel('aura', ['thunder']))
  const slot = s.reels[4].slots[0]
  Object.assign(slot, { permAttackBonus: 7, permShieldBonus: 9, permMultBonus: 1.25 })
  s.relics = ['taiji']
  s.spell.respins = 2
  const once = preview(s)
  assert.equal(once.xMult, 1.7)
  slot.enchant = 'crimson_gold'
  const repeat = preview(s)
  assert.equal(repeat.baseAttack, once.baseAttack + 12)
  assert.equal(repeat.baseShield, once.baseShield + 6)
  assert.equal(repeat.mult, once.mult)
  assert.equal(repeat.xMult, once.xMult)
  const classic = preview({ ...s, campaign: false })
  assert.equal(classic.baseAttack, once.baseAttack + 12 + 7 + 10)
  assert.equal(classic.baseShield, once.baseShield + 6 + 9)
  assert.equal(classic.mult, once.mult + 1.25)
  assert.equal(classic.xMult, 2.89)
})

test('烛阴在昼夜分别考验余转与锁轴，混沌镜像按同位部件结算', () => {
  const s = field('zhuyin')
  s.spinsLeft = 0
  s.daylight = true
  assert.equal(preview(s).clash.recoil, 18)
  s.spinsLeft = 1
  const [night] = combatReducer(s, { type: 'spin' })
  assert.equal(night.daylight, false)
  assert.equal(preview(night).clash.recoil, 0)
  night.reels[0].locked = true
  assert.equal(preview(night).clash.recoil, 9)
  const mirror = field('chaos')
  mirror.stage = 2
  mirror.shadow = structuredClone(mirror.reels)
  assert.equal(preview(mirror).clash.recoil, 30)
  mirror.reels[1].currentIndex = 4
  assert.equal(preview(mirror).clash.recoil, 20)
})

test('游历补天石复活后碎裂，其他模式仍每战一次', () => {
  for (const campaign of [true, false]) {
    const state = field('lushu', [0, 2, 5])
    state.campaign = campaign
    state.hp = 4
    state.relics = ['taiji', 'stone']
    const saved = attack(state)
    assert.equal(saved.revived, true)
    assert.equal(saved.hp, 23)
    assert.equal(saved.relics.includes('stone'), !campaign)
    assert.equal(nextBattle(saved, 'lushu').relics.includes('stone'), !campaign)
  }
})

test('三卷赐福各异，游历画皮当场耗尽，下场可再用，固定试炼仍进弃牌堆', () => {
  assert.deepEqual(
    chapterBlessings.map((b) => b.cardId),
    ['wild', 'ransom', 'pledge'],
  )
  for (const campaign of [true, false]) {
    const b = createBattle({ seed: 2, enemyId: 'lushu', campaign, deck: ['wild'] })
    const spun = combatReducer(b, { type: 'spin' })[0]
    const played = combatReducer(spun, { type: 'card', index: 0, reel: 1 })[0]
    assert.deepEqual(played.exhaustPile, campaign ? ['wild'] : [])
    assert.deepEqual(played.discardPile, campaign ? [] : ['wild'])
    assert.deepEqual(nextBattle(played, 'lushu').hand, ['wild'])
  }
})

test('天赋消耗已得点数，定星增加首回合锁魂钉，留白与藏锋兑现到下一手', () => {
  let j = createJourney({ seed: 223, autoBless: true })
  assert.equal(journeyReducer(j, { type: 'learn', index: 0 }), j)
  j.battle.phase = 'won'
  j = afterBattle(j)
  assert.equal(j.points, 1)
  j = journeyReducer(j, { type: 'learn', index: 0 })
  assert.equal(j.points, 0)
  assert.equal(journeyReducer(j, { type: 'learn', index: 0 }), j)
  const b = nextBattle(j.battle, 'lushu')
  assert.equal(b.freeLocks, 2)
  b.phase = 'modify'
  b.arts!.push('reserve', 'carry')
  const next = attack(b)
  assert.equal(next.freeLocks, 1)
  assert.equal(next.hand.length, 7)
  assert.equal(next.hand[0], b.hand[0])
  assert.equal(next.costs[0], Math.max(0, b.costs[0] - 1))
})

test('回机与星移斗转在双克后到账，首转收费、第二转免费且不重置', () => {
  const s = field('gudiaoElite')
  s.arts = ['spring', 'pivot']
  assert.equal(preview(s).clash.interrupted, true)
  const next = attack(s)
  assert.equal(next.spinsLeft, 3)
  assert.equal(next.freeLocks, 2)
  const first = combatReducer(next, { type: 'spin' })[0]
  assert.equal(first.spinsLeft, 2)
  assert.equal(first.spell.freeSpin, true)
  const second = combatReducer(first, { type: 'spin' })[0]
  assert.equal(second.spinsLeft, 2)
  assert.equal(second.spell.freeSpin, false)
})

test('万兽重鸣每战只回响一次，蜕变的鹿首可叠遗骨与归脉', () => {
  const s = field('gonggong', [4, 4, 2])
  s.reels[0].locked = true
  s.reels[0].slots[4].partId = 'fuzhuHead'
  s.hp = 30
  const base = preview(s)
  s.arts = ['echo', 'inherit', 'pulse']
  const first = preview(s)
  assert.equal(first.formation.recipeId, 'fuzhu')
  assert.equal(first.healing, base.healing + 2)
  assert.ok(Math.abs(first.xMult - base.xMult * 1.15 * 1.6) < 1e-6)
  const unprimed = structuredClone(s)
  unprimed.reels[0].locked = false
  const noLock = preview(unprimed)
  assert.equal(noLock.xMult, preview({ ...unprimed, arts: [] }).xMult)
  assert.equal(noLock.healing, base.healing + 2)
  assert.equal(attack(unprimed).echoed, undefined)
  assert.equal(s.echoed, undefined)
  const second = attack(s)
  assert.equal(second.echoed, true)
  assert.ok(Math.abs(preview({ ...s, echoed: second.echoed }).xMult - first.xMult / 1.6) < 1e-6)
  assert.equal(nextBattle(second, 'luwu').echoed, undefined)
})

test('燃简多抽一张；空城、背水与刻骨同时触发，凿槽最多计三次', () => {
  const s = createBattle({
    seed: 90,
    campaign: true,
    enemyId: 'taotie',
    arts: ['draft', 'debt', 'abyss', 'incise'],
    severed: 5,
  })
  assert.equal(s.hand.length, 5)
  s.phase = 'modify'
  s.reels[0].locked = true
  s.energy = 0
  s.spinsLeft = 0
  assert.equal(preview(s).xMult, Number((1.25 ** 3 * 1.85).toFixed(6)))
  assert.equal(preview(s).xMult, preview({ ...s, severed: 3 }).xMult)
  const next = attack(s)
  assert.equal(next.energy, 3)
  assert.equal(next.hand.length, 6)
})

test('各首领、精英、普通敌人的游历预览等于实际出击，场地提示不超过26字', () => {
  for (const enemyId of Object.keys(enemies))
    for (const trial of [0, 6, 12]) {
      let state = createBattle({
        seed: 7801,
        enemyId,
        campaign: true,
        trial,
        relics: ['stone'],
        arts: ['pulse', 'draft', 'carry', 'reserve', 'echo'],
      })
      for (let round = 0; round < 16 && state.phase === 'initial'; round++) {
        state = combatReducer(state, { type: 'spin' })[0]
        if (state.phase !== 'modify') break
        if (round % 2 === 1) state = combatReducer(state, { type: 'lock', reel: round % 3 })[0]
        assert.ok(pressureHint(state).length <= 26)
        state = attack(state)
      }
    }
})
