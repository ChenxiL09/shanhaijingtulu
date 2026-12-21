import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  evolutionGoal,
  speciesLore,
  speciesNameLimit,
  spiritGoal,
  offeredTalents,
} from '../src/engine/progression'
import {
  startReel,
  createBattle,
  combatReducer,
  preview,
  resolveAttack,
  canSpin,
  cardCost,
  nextBattle,
  type BattleAction,
  type BattleState,
} from '../src/engine/combatReducer'
import { parts, recipes, enemies } from '../src/data'
import { patterns } from '../src/data/duels'
import { evaluateFormation, suspenseAxis, spiritMultiplier } from '../src/engine/evaluator'

function fixed(enemyId: string, indices: number[], deck = ['gather']) {
  const s = createBattle({ seed: 123, enemyId, deck })
  s.phase = 'modify'
  indices.forEach((n, i) => (s.reels[i].currentIndex = n))
  return s
}

test('饕餮吞盾、赤金重演、聚灵与轩辕独立乘区按顺序结算为 920', () => {
  const s = fixed('xingtian', [5, 0, 0])
  s.reels[0].brokenTurns = 0
  s.reels[2].slots[0].enchant = 'crimson_gold'
  s.enemyShield = 80
  s.relics = ['xuanyuan']
  const [buffed] = combatReducer(s, { type: 'card', index: s.hand.indexOf('gather'), choice: 'attack' })
  const p = preview(buffed)
  assert.deepEqual(
    [p.formation.name, p.baseAttack, p.mult, p.xMult, p.damage, p.hpDamage],
    ['饕餮', 122, 5.8, 1.3, 920, 920],
  )
  const [won, events] = combatReducer(buffed, { type: 'attack' })
  assert.equal(won.phase, 'won')
  assert.equal(won.enemyShield, 0)
  assert.equal(events.find((e) => e.type === 'strike')?.result.damage, 920)
  assert.equal(buffed.enemyShield, 80)
})

test('刑天断首时首不贡献，羊身数值翻倍，躯尾仍同源', () => {
  const s = fixed('xingtian', [5, 0, 0])
  const p = preview(s)
  assert.deepEqual(
    [p.formation.kind, p.formation.baseMult, p.baseShield, p.baseAttack],
    ['pair', 1.5, 35, 12],
  )
  assert.equal(s.reels[0].brokenTurns, 2)
  assert.ok([...s.hand, ...s.drawPile].includes('repair'))
})

test('拨云见日循环取模并保持原状态无副作用', () => {
  const s = fixed('xingxing', [0, 0, 0], ['nudge', 'nudge'])
  const [minus] = combatReducer(s, { type: 'card', index: 0, reel: 0, direction: -1 })
  assert.equal(minus.reels[0].currentIndex, 5)
  assert.equal(s.reels[0].currentIndex, 0)
  const [plus] = combatReducer(minus, { type: 'card', index: 0, reel: 0, direction: 1 })
  assert.equal(plus.reels[0].currentIndex, 0)
  assert.equal(plus.energy, 1)
})

test('种子重放与锁轴，越界动作原样返回', () => {
  const s = createBattle({ seed: 4981, enemyId: 'xingxing' })
  assert.equal(combatReducer(s, { type: 'attack' })[0], s)
  const [spun] = combatReducer(s, { type: 'spin' })
  assert.deepEqual(combatReducer(s, { type: 'spin' })[0], spun)
  const [locked] = combatReducer(spun, { type: 'lock', reel: 1 })
  assert.equal(locked.freeLocks, 0)
  assert.equal(combatReducer(locked, { type: 'lock', reel: 2 })[0], locked)
  const [again] = combatReducer(locked, { type: 'spin' })
  assert.equal(again.reels[1].currentIndex, locked.reels[1].currentIndex)
  assert.equal(again.spinsLeft, 1)
  assert.equal(combatReducer(again, { type: 'lock', reel: 1 })[0].freeLocks, 1)
})

test('万象纹只改变五行，画皮可补一格真灵，听牌不耗随机数', () => {
  const s = fixed('xingxing', [0, 0, 0])
  s.reels[0].slots[0].enchant = 'omni_pattern'
  assert.equal(evaluateFormation(s).kind, 'pure')
  s.reels[1].locked = s.reels[2].locked = true
  const seed = s.seed
  assert.equal(suspenseAxis(s), 0)
  assert.equal(seed, s.seed)
  s.reels[0].tempWildThisTurn = true
  assert.equal(evaluateFormation(s).recipeId, 'taotie')
})

test('赤蛇躯战斗进化保留原槽位附魔与永久加值', () => {
  const s = fixed('xingtian', [3, 2, 2])
  const slot = s.reels[1].slots[2]
  slot.enchant = 'crimson_gold'
  slot.permAttackBonus = 7
  slot.evolutionProgress.dragon = 3
  const [next, events] = combatReducer(s, { type: 'attack' })
  assert.deepEqual(next.reels[1].slots[2], { ...slot, partId: 'dragon', evolutionProgress: { dragon: 4 } })
  assert.ok(events.some((e) => e.type === 'evolve'))
  assert.equal(slot.partId, 'serpent')
})

function act(s: BattleState, action: BattleAction) {
  const [next, events] = combatReducer(s, action)
  assert.notEqual(next, s, '动作应合法：' + JSON.stringify(action))
  assert.ok(events.length)
  return next
}
function play(s: BattleState, id: string, params: Partial<Extract<BattleAction, { type: 'card' }>> = {}) {
  const index = s.hand.indexOf(id)
  assert.ok(index >= 0, '缺少手牌 ' + id)
  return act(s, { type: 'card', index, ...params })
}

test('青铜古轮：两种锁分账，重转听牌，拨人面并聚灵后可一击结束新手战', () => {
  const initial = createBattle({ seed: 2026, enemyId: 'xingxing' })
  const first = act(initial, { type: 'spin' })
  const lock = play(first, 'lock', { reel: 1 })
  assert.equal(lock.freeLocks, 1)
  const pins = act(lock, { type: 'lock', reel: 2 })
  assert.equal(pins.freeLocks, 0)
  const [second, events] = combatReducer(pins, { type: 'spin' })
  assert.deepEqual(events[0], { type: 'spin', reels: [0], suspense: 0 })
  const taotie = play(second, 'nudge', { reel: 0, direction: -1 })
  assert.equal(preview(taotie).damage, 108)
  const charged = play(taotie, 'gather', { choice: 'attack' })
  assert.equal(preview(charged).damage, 173)
  const [won, finish] = combatReducer(charged, { type: 'attack' })
  assert.equal(won.phase, 'won')
  assert.equal(
    finish.some((e) => e.type === 'enemy'),
    false,
  )
  assert.equal(canSpin(won), false)
  assert.deepEqual(combatReducer(won, { type: 'attack' }), [won, []])
})

test('刑天实战，四次赤蛇与水火协同，不依赖注入进度或改动战局', () => {
  let s = createBattle({ seed: 23910, enemyId: 'xingtian' })
  const uid = s.reels[1].slots[2].uid
  for (const n of [1, 1, 1, 2]) {
    for (let i = 0; i < n; i++) s = act(s, { type: 'spin' })
    s = act(s, { type: 'attack' })
  }
  const slot = s.reels[1].slots[2]
  assert.deepEqual([slot.uid, slot.partId, s.hp, s.enemyHp, s.phase], [uid, 'dragon', 45, 459, 'initial'])
})

test('资源不足、轴损坏、目标越界和参数缺失均不耗牌、不扣费、不推进随机种子', () => {
  const s = fixed('xingtian', [0, 0, 0], ['gather', 'pick', 'nudge'])
  const pick = s.hand.indexOf('pick')
  const nudge = s.hand.indexOf('nudge')
  const gather = s.hand.indexOf('gather')
  s.energy = 1
  const original = structuredClone(s)
  for (const bad of [
    { type: 'lock', reel: 0 },
    { type: 'lock', reel: 9 },
    { type: 'card', index: gather },
    { type: 'card', index: pick, reel: 2, slot: 1 },
    { type: 'card', index: nudge, reel: 0, direction: 1 },
    { type: 'card', index: nudge, reel: 1 },
    { type: 'card', index: 99 },
    { type: 'card', index: -1 },
  ] as BattleAction[]) {
    const [same, events] = combatReducer(s, bad)
    assert.equal(same, s)
    assert.deepEqual(events, [])
  }
  assert.deepEqual(s, original)
  const full = { ...s, energy: 3 }
  assert.equal(combatReducer(full, { type: 'card', index: pick, reel: 1, slot: 9 })[0], full)
  const repair = play(full, 'repair')
  assert.equal(repair.reels[0].brokenTurns, 0)
  assert.deepEqual(repair.exhaustPile, ['repair'])
})

test('转次数归零后可借运，弃堆不足时洗回；全锁不空转，卡锁解锁不退钉', () => {
  let s = createBattle({ seed: 29, enemyId: 'xingxing', deck: ['respin', 'lock', 'lock', 'gather'] })
  for (let i = 0; i < 3; i++) s = act(s, { type: 'spin' })
  assert.equal(canSpin(s), false)
  assert.equal(combatReducer(s, { type: 'spin' })[0], s)
  s = play(s, 'gather', { choice: 'shield' })
  s = play(s, 'respin')
  assert.equal(s.hand.includes('gather'), true)
  assert.equal(s.spinsLeft, 1)
  assert.equal(s.energy, 1)
  assert.equal(s.spell.shield, 12)
  s = play(s, 'lock', { reel: 0 })
  s = play(s, 'lock', { reel: 1 })
  s = act(s, { type: 'lock', reel: 2 })
  assert.equal(canSpin(s), false)
  s = act(s, { type: 'lock', reel: 0 })
  assert.equal(s.freeLocks, 0)
  assert.equal(canSpin(s), true)
})

test('选槽、画皮、三头六臂、九幽锁魂逐项计入公式', () => {
  const s = fixed('xingxing', [0, 5, 0], ['pick', 'wild'])
  const picked = play(s, 'pick', { reel: 1, slot: 0 })
  const wild = play(picked, 'wild', { reel: 0 })
  assert.equal(preview(wild).formation.recipeId, 'taotie')
  assert.equal(wild.energy, 0)
  const b = fixed('xingxing', [5, 0, 0], ['triple', 'bind'])
  const triple = play(b, 'triple')
  const bind = play(triple, 'bind')
  const lock = act(bind, { type: 'lock', reel: 0 })
  assert.equal(lock.freeLocks, 2)
  assert.equal(preview(lock).baseAttack, 55)
  assert.equal(preview(lock).damage, 297)
})

test('再造乾坤按主动弃牌数增益，吞象巴蛇只将增量写回对应槽', () => {
  const s = fixed('xingxing', [0, 2, 0], ['remake', 'nudge', 'lock', 'gather'])
  s.reels[1].slots[2].partId = 'basilisk'
  const locked = act(s, { type: 'lock', reel: 1 })
  const next = play(locked, 'remake')
  assert.deepEqual([next.hand.length, next.spell.mult, next.spell.respins, next.spinsLeft], [0, 1.5, 1, 3])
  assert.deepEqual(
    next.reels[1].slots.map((sl) => sl.permAttackBonus),
    [0, 0, 12, 0, 0, 0],
  )
  assert.equal(next.reels[1].currentIndex, 2)
})

test('夫诸回血并削弱下一意图，天狐增转抽牌，嫁接叠加抽牌且费用折扣持续', () => {
  const deer = fixed('xingtian', [4, 4, 2])
  deer.hp = 50
  deer.reels[0].brokenTurns = 0
  const next = act(act(deer, { type: 'lock', reel: 2 }), { type: 'attack' })
  assert.deepEqual([next.hp, next.intent.attack, next.turn, next.shield], [58, 10, 2, 0])
  const fox = fixed('lushu', [2, 4, 3], ['respin', 'graft', ...Array(8).fill('respin')])
  const grafted = play(fox, 'graft')
  const charmed = act(grafted, { type: 'attack' })
  assert.equal(charmed.hand.length, 7)
  assert.equal(charmed.spinsLeft, 5)
  charmed.hand.forEach((id, i) => assert.equal(cardCost(charmed, i), id === 'graft' ? 1 : 0))
  const extra = play(act(charmed, { type: 'spin' }), 'respin')
  assert.equal(extra.energy, 3)
  assert.equal(cardCost(extra, extra.hand.length - 1), extra.hand.at(-1) === 'graft' ? 1 : 0)
})

test('相生仅按单向，牌型不跨过废槽，也不使用损坏轴', () => {
  const s = fixed('lushu', [2, 2, 5])
  assert.equal(evaluateFormation(s).kind, 'cycle')
  const reverse = fixed('lushu', [5, 2, 3])
  assert.equal(evaluateFormation(reverse).kind, 'mixed')
  s.reels[1].slots[2].partId = 'rot'
  assert.equal(evaluateFormation(s).kind, 'mixed')
  s.reels[1].slots[2].partId = 'serpent'
  s.reels[1].brokenTurns = 1
  assert.equal(evaluateFormation(s).kind, 'mixed')
})

test('狌狌偷袭：穿盾扣转，刚好挡下时自损不触发扣转', () => {
  const hit = act(fixed('xingxing', [0, 2, 5]), { type: 'attack' })
  assert.deepEqual([hit.hp, hit.spinsLeft], [62, 2])
  const block = act(fixed('xingxing', [3, 2, 5]), { type: 'attack' })
  assert.deepEqual([block.hp, block.spinsLeft], [72, 3])
})

test('青丘妖狐只扰动未锁轴，锁满则按实时预览结算', () => {
  const s = fixed('fox', [0, 0, 0])
  s.reels[0].locked = s.reels[1].locked = true
  const [, events] = combatReducer(s, { type: 'attack' })
  assert.deepEqual(events[0], { type: 'charm', reel: 2 })
  s.reels[2].locked = true
  const [next, locked] = combatReducer(s, { type: 'attack' })
  assert.equal(
    locked.some((e) => e.type === 'charm'),
    false,
  )
  assert.equal(next.enemyHp, s.enemyHp - preview(s).hpDamage)
})

test('蛊雕插槽与战后清理，特殊修复牌也不污染下一战', () => {
  const s = fixed('gudiao', [0, 0, 2])
  s.turn = 2
  const next = act(s, { type: 'attack' })
  assert.equal(next.reels[1].slots.at(-1)?.partId, 'rot')
  next.phase = 'modify'
  next.enemyHp = 1
  const won = act(next, { type: 'attack' })
  assert.equal(won.reels[1].slots.length, 6)
  const boss = nextBattle(won, 'xingtian')
  const other = nextBattle(boss, 'xingxing')
  assert.equal(other.reels[0].brokenTurns, 0)
  assert.equal([...other.hand, ...other.drawPile].includes('repair'), false)
})

test('刑天半血战甲与重击预告，满足配方时先吞后攻', () => {
  const s = fixed('xingtian', [5, 0, 0])
  s.enemyHp = 348
  const next = act(s, { type: 'attack' })
  assert.deepEqual([next.stage, next.enemyShield, next.intent.attack], [2, 80, 50])
  next.phase = 'modify'
  next.reels[0].brokenTurns = 0
  const [won, events] = combatReducer(next, { type: 'attack' })
  assert.equal(won.phase, 'won')
  assert.ok(events.findIndex((e) => e.type === 'devour') < events.findIndex((e) => e.type === 'strike'))
})

test('祭血失败与补天石的单战一次免死，不允许战败后再次行动', () => {
  const s = fixed('lushu', [0, 0, 0], ['blood', 'blood', 'blood', 'blood', 'blood'])
  s.hp = 5
  const dead = play(s, 'blood')
  assert.equal(dead.phase, 'lost')
  assert.equal(combatReducer(dead, { type: 'spin' })[0], dead)
  s.relics.push('stone')
  const saved = play(s, 'blood')
  assert.equal(saved.hp, 23)
  assert.equal(saved.revived, true)
  assert.equal(saved.energy, 5)
  assert.equal(saved.hand.length, 4)
  saved.hp = 5
  assert.equal(play(saved, 'blood').phase, 'lost')
})

const signature = 'tiger|turtle|fish'

function fixedReels(enemyId = 'lushu', machineId = 'bronze', ids = signature.split('|'), seed = 450) {
  return createBattle({
    enemyId,
    seed,
    machineId,
    reels: (['head', 'body', 'tail'] as const).map((axis, i) => startReel(axis, Array(3).fill(ids[i]))),
  })
}

function strike(s: BattleState) {
  return act(act(s, { type: 'spin' }), { type: 'attack' })
}

function pending() {
  // This seed draws all three original gifts for the same creature,
  // so their numerical regressions still start at one legal naming offer.
  const ready = strike(strike(strike(fixedReels('lushu', 'bronze', signature.split('|'), 39))))
  assert.equal(ready.pendingSpecies, signature)
  assert.deepEqual(new Set(offeredTalents(ready)), new Set(['soul', 'armor', 'blood']))
  return ready
}

test('连续同种三次晋升，同部位不同槽共享记录；命名不消耗随机序列', () => {
  const ready = pending()
  assert.equal(ready.customSpecies[signature].strikeCount, 3)
  assert.equal(ready.customSpecies[signature].name, '金睛玄鲛')
  assert.equal(ready.customSpecies[signature].maxDamageDealt, 25)
  assert.equal(canSpin(ready), false)
  assert.equal(combatReducer(ready, { type: 'attack' })[0], ready)
  const renamed = act(ready, { type: 'promote', name: '  北海灵甲  ', talent: 'blood' })
  const record = renamed.customSpecies[signature]
  assert.equal(record.name, '北海灵甲')
  assert.equal(record.isPromoted, true)
  assert.equal(renamed.seed, ready.seed)
  assert.equal(renamed.pendingSpecies, null)
  assert.match(speciesLore(record), /有兽焉，额有王文，其背负旋甲，尾如游鱼，名曰【北海灵甲】。$/)
  assert.equal(speciesLore(record), speciesLore(structuredClone(record)))
  assert.equal(preview(renamed).formation.baseMult, 4.5)
  assert.equal(combatReducer(renamed, { type: 'promote', name: '改名', talent: 'soul' })[0], renamed)
})

test('灵韵归宗只在再度拼出时带入两灵气和两张手牌', () => {
  const promoted = act(pending(), { type: 'promote', name: '', talent: 'soul' })
  assert.equal(promoted.customSpecies[signature].name, '金睛玄鲛')
  const soul = strike(promoted)
  assert.equal(soul.energy, 5)
  assert.equal(soul.hand.length, 6)
  const other = nextBattle(promoted, 'xingxing')
  other.reels[0] = startReel('head', ['snake', 'snake', 'snake'])
  const notSoul = strike(other)
  assert.equal(notSoul.energy, 3)
  assert.equal(notSoul.hand.length, 4)
})

test('血脉沸腾只提升对应签名，跨战保存最高伤害、所败敌人与成长', () => {
  const promoted = act(pending(), { type: 'promote', name: '天甲', talent: 'blood' })
  const once = strike(promoted)
  assert.equal(once.customSpecies[signature].growth, 0.5)
  assert.equal(once.customSpecies[signature].maxDamageDealt, 67)
  assert.equal(preview(once).formation.baseMult, 5)
  const defeated = strike(once)
  assert.equal(defeated.phase, 'won')
  const next = nextBattle(defeated, 'xingxing')
  assert.equal(preview(next).formation.baseMult, 5.5)
  assert.equal(next.customSpecies[signature].maxDamageDealt, 74)
  assert.match(speciesLore(next.customSpecies[signature]), /曾以74之威败鹿蜀。$/)
  next.reels[1].slots[0].partId = 'sheep'
  next.reels[1].currentIndex = 0
  assert.equal(preview(next).formation.baseMult, 1.5)
  assert.equal(promoted.customSpecies[signature].growth, undefined)
  assert.equal(promoted.customSpecies[signature].strikeCount, 3)
})

test('铜皮铁骨增盾按最终伤害的两成取整，游戏胜利后仍可处理晋升', () => {
  const ready = pending()
  const normal = act(ready, { type: 'promote', name: '', talent: 'soul' })
  const armor = act(ready, { type: 'promote', name: '甲'.repeat(40), talent: 'armor' })
  assert.equal(armor.customSpecies[signature].name.length, speciesNameLimit)
  assert.equal(preview(armor).shield - preview(normal).shield, Math.floor(preview(normal).damage * 0.2))
  const winning = fixedReels('xingxing', 'abyss', ['tiger', 'sheep', 'claw'])
  const second = strike(strike(winning))
  assert.equal(second.phase, 'won')
  assert.equal(second.pendingSpecies, 'tiger|sheep|claw')
  const earned = act(second, { type: 'promote', name: '归墟虎', talent: offeredTalents(second)[0] })
  const carry = nextBattle(earned, 'lushu')
  assert.equal(preview(carry).formation.name, '归墟虎')
  assert.equal(carry.customSpecies['tiger|sheep|claw'].strikeCount, 2)
})

test('原著真灵首次点亮，三次出击或单次击杀升阶，互不重复记为自创', () => {
  let s = fixedReels('qiongqi', 'bronze', ['face', 'sheep', 'claw'])
  for (let i = 1; i < spiritGoal; i++) {
    s = strike(s)
    assert.deepEqual(s.spirits.taotie, { level: 1, uses: i })
  }
  const leveled = strike(s)
  assert.deepEqual(leveled.spirits.taotie, { level: 2, uses: 0 })
  assert.deepEqual(leveled.customSpecies, {})
  const easy = nextBattle(leveled, 'xingxing')
  assert.equal(preview(easy).formation.baseMult, 6.5)
  const kill = strike(easy)
  assert.equal(kill.phase, 'won')
  assert.deepEqual(kill.spirits.taotie, { level: 3, uses: 0 })
  assert.deepEqual(leveled.spirits.taotie, { level: 2, uses: 0 })
})

test('废槽及断首不产生伪异种，画皮引出的上古真灵优先于自创真灵', () => {
  const rot = fixed('xingxing', [0, 0, 2])
  rot.reels[1].slots[0].partId = 'rot'
  assert.deepEqual(act(rot, { type: 'attack' }).customSpecies, {})
  const broken = fixed('xingtian', [5, 0, 0])
  assert.deepEqual(act(broken, { type: 'attack' }).customSpecies, {})
  const ready = strike(strike(fixedReels('xingxing', 'abyss', ['tiger', 'sheep', 'claw'])))
  const own = act(ready, { type: 'promote', name: '归墟虎', talent: offeredTalents(ready)[0] })
  const next = nextBattle(own, 'lushu')
  next.reels[0].tempWildThisTurn = true
  assert.equal(preview(next).formation.recipeId, 'taotie')
})

test('地脉进化翻倍，青丘灵盘降低门槛；相同槽两个分支只选第一条达标者', () => {
  const s = fixed('lushu', [3, 2, 4])
  s.path = 'fire'
  s.machineId = 'fox'
  const one = act(s, { type: 'attack' })
  assert.equal(one.reels[1].slots[2].evolutionProgress.dragon, 2)
  assert.equal(one.reels[2].slots[4].partId, 'phoenix')
  const twin = fixed('lushu', [3, 2, 4])
  twin.reels[1].slots[2].evolutionProgress = { dragon: 3, basilisk: 4 }
  twin.spell.discards = 1
  const [next, ev] = combatReducer(twin, { type: 'attack' })
  assert.equal(next.reels[1].slots[2].partId, 'dragon')
  assert.equal(ev.filter((e) => e.type === 'evolve' && e.reel === 1).length, 1)
})

test('帝江偶数回合盲转，仍按真实五行结算并于下轮解除', () => {
  const s = fixedReels('dijiang')
  assert.ok(s.reels.every((r) => !r.blinded))
  const blind = strike(s)
  assert.ok(blind.reels.every((r) => r.blinded))
  const [rolled, events] = combatReducer(blind, { type: 'spin' })
  assert.equal(events.filter((e) => e.type === 'land').length, 3)
  assert.equal(preview(rolled).damage, 10)
  assert.equal(preview(rolled).clash.guarded, true)
  const visible = act(rolled, { type: 'attack' })
  assert.ok(visible.reels.every((r) => !r.blinded))
})

test('饕餮锁定计数按实际槽位，吞槽后禁止转到或选中，伤害累计可吐回', () => {
  function lockHead(s: BattleState, slot: number) {
    s.phase = 'modify'
    s.reels[0].currentIndex = slot
    return act(act(s, { type: 'lock', reel: 0 }), { type: 'attack' })
  }
  let s = fixed('taotie', [0, 0, 0], ['pick'])
  s.reels.push(startReel('wing', ['swift']), startReel('aura', ['night']))
  s = lockHead(s, 0)
  s = lockHead(s, 1)
  assert.equal(s.swallowed, 0)
  assert.equal(s.reels[0].consecutiveLockTurns, 1)
  s = lockHead(s, 1)
  assert.equal(s.swallowed, 250)
  assert.equal(s.reels[0].slots[1].tempDisabledTurns, 99)
  if (s.pendingSpecies) s = act(s, { type: 'promote', talent: offeredTalents(s)[0], name: '' })
  const spun = act(s, { type: 'spin' })
  assert.notEqual(spun.reels[0].currentIndex, 1)
  assert.equal(combatReducer(spun, { type: 'card', index: 0, reel: 0, slot: 1 })[0], spun)
  spun.reels[0].currentIndex = 5
  spun.reels[1].currentIndex = 0
  // 第三次高盾出击已让首槽虎尾蜕变。换回未进化的虎尾以保留两次累计破吞的情形。
  assert.equal(spun.reels[2].slots[0].partId, 'jadeClaw')
  spun.reels[2].currentIndex = 1
  assert.ok(preview(spun).hpDamage > 0 && preview(spun).hpDamage < 250)
  const after = act(spun, { type: 'attack' })
  assert.equal(after.swallowed, 250 - preview(spun).hpDamage)
  after.phase = 'modify'
  after.spell.attack = 12
  const freed = act(after, { type: 'attack' })
  assert.equal(freed.swallowed, 0)
  assert.equal(freed.reels[0].slots[1].tempDisabledTurns, undefined)
  assert.equal(s.reels[0].slots[1].tempDisabledTurns, 99)
})

test('陆吾有种子律令，完成相生或护盾任务才翻倍免天罚', () => {
  const cycle = fixed('luwu', [2, 2, 5])
  assert.ok(cycle.law === 'shield' || cycle.law === 'cycle')
  cycle.law = 'cycle'
  const p = preview(cycle)
  assert.equal(p.stunned, true)
  assert.equal(p.xMult, 2)
  const [stun, events] = combatReducer(cycle, { type: 'attack' })
  assert.equal(events.find((e) => e.type === 'enemy')?.damage, 0)
  assert.equal(stun.hp, 72)
  const failed = act({ ...cycle, law: 'shield' }, { type: 'attack' })
  assert.equal(failed.hp, 72 - 65 + p.shield)
  const shield = fixed('luwu', [0, 3, 2])
  shield.law = 'shield'
  assert.equal(preview(shield).lawMet, false)
  const protectedBody = act(shield, { type: 'lock', reel: 1 })
  assert.ok(preview(protectedBody).shield >= 60 && preview(protectedBody).lawMet)
})

test('共工撞山从第二回合起永久倒序，毕方只吞此前已结算的盾', () => {
  const s = fixedReels('gonggong', 'bronze', ['deer', 'turtle', 'bifang'])
  s.reels.push(startReel('wing', ['plume']), startReel('aura', ['night']))
  const p = preview(s)
  const tilted = strike(s)
  assert.equal(tilted.reversed, true)
  const reversed = preview(tilted)
  assert.equal(p.baseShield, 28)
  assert.equal(reversed.baseShield, 32)
  assert.ok(p.mult > reversed.mult)
  assert.equal(strike(tilted).reversed, true)
})

test('烛阴每次拉杆翻转，拨牌不影响，昼无盾而夜双盾', () => {
  const s = fixedReels('zhuyin')
  const day = act(s, { type: 'spin' })
  assert.equal(day.daylight, true)
  const night = act(day, { type: 'spin' })
  assert.equal(night.daylight, false)
  const a = preview(day),
    b = preview(night)
  assert.deepEqual([a.xMult, a.shield, a.damage], [0.6, 0, 15])
  assert.deepEqual([b.xMult, b.shield, b.damage], [0.2, 102, 5])
  const locked = act(night, { type: 'lock', reel: 0 })
  assert.equal(locked.daylight, false)
  assert.equal(preview(locked).xMult, 0.5)
  assert.equal(act(locked, { type: 'spin' }).daylight, true)
})

test('羽翼法相重演与天象独立乘区不参与前三轴牌型，破云翼可以穿盾', () => {
  const s = fixed('gonggong', [5, 0, 0])
  s.reels.push(startReel('wing', ['axe', 'wings']), startReel('aura', ['meteor']))
  const p = preview(s)
  assert.equal(p.formation.recipeId, 'taotie')
  assert.deepEqual([p.baseAttack, p.mult, p.xMult, p.damage], [44, 5.4, 2.3, 546])
  assert.equal(p.attuned, true)
  s.reels[3].currentIndex = 1
  s.reels[0].currentIndex = 0
  s.enemyShield = 700
  const pierce = preview(s)
  assert.equal(pierce.enemyShieldAfter, 700)
  assert.equal(pierce.hpDamage, pierce.damage)
})

test('混沌初阶古方基础倍率减半但保留吞盾，锁血转入独立五轴镜像，下回合暗影重新转动', () => {
  const s = fixed('chaos', [5, 0, 0])
  s.reels.push(startReel('wing', ['axe', 'wings']), startReel('aura', ['night', 'meteor']))
  s.reels[2].slots[0].permAttackBonus = 5
  s.reels[2].slots[0].enchant = 'crimson_gold'
  s.enemyHp = 5001
  s.enemyShield = 20
  const sealed = preview(s)
  assert.equal(sealed.formation.kind, 'spirit')
  assert.equal(sealed.formation.baseMult, 2.5)
  assert.equal(sealed.devoured, 20)
  assert.equal(sealed.hpDamage, 1)
  const [mirror, events] = combatReducer(s, { type: 'attack' })
  assert.ok(events.some((e) => e.type === 'stage'))
  assert.equal(mirror.stage, 2)
  assert.deepEqual(mirror.memorized, ['taotie'])
  assert.match(mirror.intent.description, /记 饕餮/)
  assert.equal(preview(mirror).reflected, true)
  assert.equal(preview(mirror).clash.recoil, 12)
  assert.equal(mirror.enemyHp, 5000)
  assert.equal(mirror.shadow.length, 5)
  assert.equal(
    mirror.intent.attack,
    resolveAttack({ ...mirror, reels: mirror.shadow, enemyShield: 0 }, true).result.damage,
  )
  assert.equal(
    mirror.intent.shield,
    resolveAttack({ ...mirror, reels: mirror.shadow, enemyShield: 0 }, true).result.shield,
  )
  assert.equal(preview(mirror).formation.recipeId, 'taotie')
  assert.deepEqual(
    mirror.shadow.map((r) => r.currentIndex),
    [5, 0, 0, 0, 0],
  )
  assert.notEqual(mirror.shadow[2].slots[0], mirror.reels[2].slots[0])
  mirror.reels[2].slots[0].permAttackBonus = 19
  assert.equal(mirror.shadow[2].slots[0].permAttackBonus, 5)
  mirror.hp = mirror.maxHp = 1000
  const repeat = strike(mirror)
  assert.notDeepEqual(
    repeat.shadow.map((r) => r.currentIndex),
    [5, 0, 0, 0, 0],
  )
  assert.deepEqual(repeat, strike(mirror))
  assert.ok(repeat.enemyShield >= mirror.intent.shield)
})

test('终劫混沌有第三阶段，不能一击跳过，三阶双镜同种子重放一致', () => {
  const s = createBattle({ seed: 2026, enemyId: 'chaos', trial: 12 })
  s.hp = s.maxHp = 1000
  s.enemyHp = 6001
  s.phase = 'modify'
  const mirrored = act(s, { type: 'attack' })
  assert.deepEqual([mirrored.stage, mirrored.enemyHp], [2, 6000])
  mirrored.phase = 'modify'
  mirrored.enemyHp = 3001
  mirrored.spell.attack = 2000
  const end = act(mirrored, { type: 'attack' })
  assert.deepEqual([end.stage, end.enemyHp, end.intent.name], [3, 3000, '双镜'])
  assert.deepEqual(end, act(mirrored, { type: 'attack' }))
  end.phase = 'modify'
  end.spell.attack = 2000
  assert.equal(act(end, { type: 'attack' }).phase, 'won')
})

test('五台机匣以配置起步，十一条天劫逐层生效且重复开战不重复加石', () => {
  function start(machineId = 'bronze', trial = 0) {
    return createBattle({ seed: 30, enemyId: 'xingtian', machineId, trial })
  }
  const fox = start('fox')
  assert.deepEqual([fox.spinsLeft, fox.hand.length], [2, 6])
  const kunlun = start('kunlun')
  assert.equal(kunlun.hp, 55)
  assert.deepEqual(
    kunlun.reels.map((r) => r.slots.length),
    [4, 4, 4],
  )
  assert.equal(start('abyss').reels[0].slots[0].partId, 'ghost')
  assert.equal(start('sky').bonusMult, 1)
  const trials = Array.from({ length: 12 }, (_, n) => start('bronze', n))
  assert.equal(trials[0].intent.attack, 32)
  assert.equal(trials[1].intent.attack, 35)
  assert.equal(trials[2].enemyShield, 20)
  assert.equal(trials[3].hand.length, 3)
  assert.ok(trials[4].reels.every((r) => r.slots.length === 7))
  assert.equal(trials[5].enemyHp, 816)
  assert.equal(trials[6].energy, 2)
  assert.equal(trials[7].freeLocks, 0)
  assert.equal(trials[8].enemyShield, 30)
  assert.equal(trials[9].intent.attack, 42)
  const evolution = parts.fox.evolutions![0]
  assert.equal(evolutionGoal(trials[9], evolution), 3)
  assert.equal(evolutionGoal(trials[10], evolution), 4)
  assert.equal(trials[10].spinsLeft, 3)
  assert.equal(trials[11].spinsLeft, 2)
  const later = nextBattle(trials[11], 'xingtian')
  assert.ok(later.reels.every((r) => r.slots.filter((slot) => slot.partId === 'rock').length === 1))
  assert.equal(start('fox', 11).spinsLeft, 1)
})

test('五行克制覆盖五种招式且配置与意图一一对应', () => {
  for (const enemy of Object.values(enemies)) {
    const p = patterns[enemy.id]
    assert.equal(p.elements.length, enemy.intents.length, enemy.name)
    assert.ok(!p.strong || p.strong.every((i) => !!enemy.intents[i]))
  }
  for (const [id, head, target, weakTo] of [
    ['xingxing', 4, 'fire', 'water'],
    ['lushu', 3, 'metal', 'fire'],
    ['gudiao', 0, 'wood', 'metal'],
    ['baihu', 2, 'earth', 'wood'],
    ['xuanwu', 5, 'water', 'earth'],
  ] as const) {
    const { clash } = preview(fixed(id, [head, 0, 0]))
    assert.deepEqual([clash.element, clash.weakTo], [target, weakTo])
    assert.ok(clash.advantage.includes(0))
    assert.equal(clash.factor, 1.4)
    assert.equal(clash.pierce, 0)
  }
})

test('皮与纹均可克敌，断首、废槽与后两轴不能凑出双克', () => {
  const s = fixed('xingtian', [3, 0, 0])
  s.reels.push(startReel('wing', ['swift']), startReel('aura', ['drought']))
  assert.deepEqual(preview(s).clash.advantage, [])
  s.reels[1].tempWildThisTurn = true
  s.reels[2].slots[0].enchant = 'omni_pattern'
  assert.deepEqual(preview(s).clash.advantage, [1, 2])
  assert.equal(preview(s).clash.interrupted, true)
  s.reels[2].slots[0].partId = 'rock'
  assert.deepEqual(preview(s).clash.advantage, [1])
  assert.equal(preview(s).clash.interrupted, false)
})

test('相同停轴，锁首破轻招护体，锁躯换足盾；解锁即时复原', () => {
  const s = fixed('qiongqi', [0, 0, 0])
  const base = preview(s)
  const head = act(s, { type: 'lock', reel: 0 })
  const body = act(s, { type: 'lock', reel: 1 })
  assert.equal(base.clash.guarded, true)
  assert.equal(base.clash.factor, 0.4)
  assert.equal(preview(head).clash.factor, 1)
  assert.ok(preview(head).hpDamage > base.hpDamage)
  assert.equal(preview(head).shield, base.shield)
  assert.equal(preview(body).hpDamage, base.hpDamage)
  assert.equal(preview(body).shield, 47)
  assert.equal(preview(body).clash.loss, 0)
  assert.equal(base.clash.loss, 13)
  assert.deepEqual(preview(act(body, { type: 'lock', reel: 1 })), base)
})

test('锁尾让足盾挡住穿透，但不会凭空补盾', () => {
  const s = fixed('lushu', [2, 4, 3], ['lock'])
  s.spell.shield = 20
  const p = preview(s)
  assert.equal(p.clash.pierce, 10)
  assert.equal(p.clash.loss, 10)
  const tail = play(s, 'lock', { reel: 2 })
  assert.equal(preview(tail).clash.pierce, 0)
  assert.equal(preview(tail).clash.loss, 0)
  tail.spell.shield = 0
  assert.equal(preview(tail).clash.loss, 12)
})

test('双土打断蛊雕的水系腐骨，避免伤害、敌盾和废槽', () => {
  const s = act(fixed('gudiaoElite', [5, 0, 5]), { type: 'attack' })
  assert.equal(s.turn, 2)
  s.phase = 'modify'
  const p = preview(s)
  assert.equal(p.clash.heavy, true)
  assert.equal(p.clash.interrupted, true)
  assert.equal(p.lawMet, false)
  const [next, events] = combatReducer(s, { type: 'attack' })
  assert.ok(events.some((e) => e.type === 'seal' && e.text === '破招'))
  assert.equal(next.phase, 'initial')
  assert.equal(next.enemyShield, 0)
  assert.equal(next.reels[1].slots.length, 6)
  assert.equal(next.hp, p.clash.hpAfter)
})

test('白虎首回合护心已解除，同一轮用饕餮或双克均可一击降伏', () => {
  const s = fixed('baihu', [5, 0, 0])
  s.spell.attack = 100
  const p = preview(s)
  assert.ok(p.damage > s.enemyHp)
  assert.equal(p.hpDamage, p.damage)
  assert.equal(p.clash.ward, 0)
  const next = act(s, { type: 'attack' })
  assert.equal(next.enemyHp, 0)
  assert.equal(next.phase, 'won')
  const counter = fixed('baihu', [2, 4, 3])
  counter.spell.attack = 100
  assert.equal(preview(counter).clash.ward, 0)
  assert.equal(act(counter, { type: 'attack' }).phase, 'won')
})

test('狐狸预告的轴位与出击一致，锁定目标不转移魅惑，不预读随机序列', () => {
  const s = fixed('fox', [5, 0, 1])
  const snapshot = structuredClone(s)
  const p = preview(s)
  assert.deepEqual(s, snapshot)
  assert.match(p.clash.warning, /尾/)
  const [, events] = combatReducer(s, { type: 'attack' })
  assert.deepEqual(events.find((e) => e.type === 'strike')?.result, p)
  assert.deepEqual(
    events.find((e) => e.type === 'charm'),
    { type: 'charm', reel: 2 },
  )
  const locked = act(s, { type: 'lock', reel: 2 })
  const clean = preview(locked)
  assert.equal(clean.formation.recipeId, 'taotie')
  const [, events2] = combatReducer(locked, { type: 'attack' })
  assert.ok(!events2.some((e) => e.type === 'charm'))
  assert.deepEqual(events2.find((e) => e.type === 'strike')?.result, clean)
})

test('补天重转命中腐骨时，也按预报气运完成复活', () => {
  const s = fixed('gudiao', [0, 0, 2])
  s.hp = 1
  s.relics = ['stone']
  for (const slot of s.reels[1].slots) slot.partId = 'rot'
  const expected = preview(s).clash
  const [after, events] = combatReducer(s, { type: 'attack' })
  assert.ok(events.some((event) => event.type === 'land' && event.partId === 'rot'))
  assert.equal(expected.hpAfter, 23)
  assert.equal(after.hp, expected.hpAfter)
})

test('登天后混沌血量变高，实际进入镜像阶段才预告暗影', () => {
  const s = fixed('chaos', [0, 0, 0])
  s.enemyMaxHp = 20000
  s.enemyHp = 7000
  assert.match(preview(s).clash.next, /未判/)
  s.enemyHp = 5001
  assert.equal(preview(s).clash.next, '暗影造化轮')
  assert.equal(act(s, { type: 'attack' }).stage, 2)
})

test('预报包含致命反击、补天免死与下回合重击；被击败的敌人不反击', () => {
  const s = fixed('lushu', [0, 2, 5])
  s.hp = 4
  assert.equal(preview(s).clash.lethal, true)
  assert.equal(preview(s).clash.hpAfter, 0)
  s.relics = ['stone']
  const saved = preview(s)
  assert.equal(saved.clash.lethal, false)
  assert.equal(saved.clash.hpAfter, 23)
  const revived = act(s, { type: 'attack' })
  assert.equal(revived.hp, 23)
  assert.equal(saved.clash.next, '土 · 长鸣 14')
  assert.equal(revived.intent.attack, 14)
  s.enemyHp = 1
  s.hp = 75
  const win = preview(s)
  assert.deepEqual([win.clash.loss, win.clash.hpAfter, win.clash.next], [0, 72, ''])
})

test('血脉升阶前三等沿用原倍率，此后持续成长且不过快叠乘', () => {
  assert.deepEqual(
    [1, 2, 3, 4, 12].map((level) => spiritMultiplier(recipes.taotie, level)),
    [5, 6.5, 8, 8.5, 12.5],
  )
  assert.equal(spiritMultiplier(recipes.yinglong, 5), 9.5)
})
