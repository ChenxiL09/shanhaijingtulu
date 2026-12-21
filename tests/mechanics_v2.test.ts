import assert from 'node:assert/strict'
import test from 'node:test'
import { cards, parts } from '../src/data'
import {
  createBattle,
  combatReducer,
  preview,
  resolveAttack,
  startReel,
  nextBattle,
  type BattleState,
} from '../src/engine/combatReducer'
import { createJourney, journeyReducer } from '../src/engine/journey'
import { offers, signDeal } from '../src/engine/trades'
import { stories } from '../src/data/journey'
import { forecast } from '../src/ui/Forecast'
import { planFlow } from '../src/engine/mechanics'
import { evaluateFormation } from '../src/engine/evaluator'
const attack = { type: 'attack' } as const
function setup(...relics: string[]) {
  const b = createBattle({ seed: 15, enemyId: 'xingxing', relics, deck: Array(12).fill('gather') })
  b.phase = 'modify'
  b.enemyHp = b.enemyMaxHp = 10000
  b.intent.attack = 26
  b.energy = 8
  b.spinsLeft = 12
  return b
}
function hold(b: BattleState, id: string) {
  b.hand = [id]
  b.costs = [cards[id].cost]
  return combatReducer(b, { type: 'card', index: 0 })[0]
}
test('蛰伏封存七成并保盾，惊雷须先有封气，释放后清空', () => {
  const s = setup('cauldron')
  assert.equal(hold(s, 'unseal'), s)
  s.reels[0].slots[0].enchant = 'thunder_seal'
  const full = preview(s),
    b = hold(s, 'hibernate')
  assert.match(forecast(s, 0)!.text, /封气/)
  const p = preview(b)
  assert.equal(p.shield, full.shield)
  assert.equal(p.damage, 0)
  assert.equal(p.trueDamage, 0)
  const n = combatReducer(b, attack)[0]
  assert.equal(n.crossTurn.storedMult, +(p.mult * 0.7 + 1.2).toFixed(6))
  n.phase = 'modify'
  const next = hold(n, 'unseal')
  assert.equal(next.hand.length, 1)
  assert.ok(Math.abs(next.crossTurn.storedMult - 1.5 * n.crossTurn.storedMult) < 1e-6)
  assert.equal(combatReducer(next, attack)[0].crossTurn.storedMult, 0)
  assert.equal(nextBattle(b, 'xingxing').crossTurn.storedMult, 0)
})
test('完全格挡触鼎，淬炼蛰伏额外起始盾', () => {
  const b = setup('cauldron')
  b.enemyShield = 10000
  assert.equal(preview(b).flow.stored, 1.2)
  assert.equal(combatReducer(hold(b, 'hibernate+'), attack)[0].shield, 10)
})
test('五德按主导五行衔接，三连赠气与转，断链重启，五连穿盾与上下限', () => {
  const b = setup()
  b.reels = ['head', 'body', 'tail'].map((_, i) =>
    startReel((['head', 'body', 'tail'] as const)[i], ['tiger', 'sheep', 'claw'].slice(i, i + 1)),
  )
  b.reels[1].slots[0].permAttackBonus = 100
  b.reels[1].slots[0].partId = 'rock'
  b.reels[0].slots[0].permAttackBonus = 110
  assert.equal(preview(b).flow.element, 'metal')
  b.crossTurn.elementChain = ['fire', 'earth']
  const p = resolveAttack(b)
  assert.equal(p.next.energy, 1)
  assert.equal(p.next.spins, 1)
  b.crossTurn.elementChain = ['fire', 'metal']
  assert.deepEqual(preview(b).flow.chain, ['metal'])
  b.crossTurn.elementChain = ['water', 'wood', 'fire', 'earth']
  b.enemyShield = 100000
  const q = preview(b)
  assert.equal(q.hpDamage, 2500)
  assert.equal(q.shield, p.result.shield + 60)
  assert.deepEqual(combatReducer(b, attack)[0].crossTurn.elementChain, [])
  b.enemyId = 'chaos'
  assert.equal(planFlow(b, evaluateFormation(b), false).storm, 1200)
  b.enemyMaxHp = 500
  assert.equal(preview(b).flow.storm, 180)
})
test('连心轴反拨与同源独立乘区，镇枢半雷、半墨不入断轴', () => {
  const b = setup('gears', 'hub')
  b.hand = ['nudge']
  b.costs = [1]
  const [m, events] = combatReducer(b, { type: 'card', index: 0, reel: 0, direction: 1 })
  assert.equal(m.reels[2].currentIndex, 5)
  assert.ok(events.some((x) => x.type === 'land' && x.coupled))
  assert.equal(preview(b).xMult, 1.2 * preview({ ...b, relics: [] }).xMult)
  b.reels[1].locked = true
  const slot = b.reels[1].slots[0]
  slot.enchant = 'thunder_seal'
  slot.extraEnchant = 'taichu_ink'
  const both = preview(b).trueDamage
  b.reels[0].brokenTurns = 1
  assert.equal(preview(b).trueDamage, both - 10)
  const next = combatReducer(b, attack)[0]
  assert.equal(next.reels[0].slots[0].permAttackBonus, 0)
  assert.equal(next.reels[2].slots[0].permAttackBonus, 1)
  assert.equal(next.reels[2].slots[0].permShieldBonus, 0.5)
})
test('第四拉起每次+0.8，复演同落点，免滑不免收益，锁定轴不滑', () => {
  let s = setup()
  s.reels[0].locked = true
  for (let i = 1; i <= 4; i++) {
    const [n, e] = combatReducer(s, { type: 'spin' })
    assert.deepEqual(combatReducer(s, { type: 'spin' }), [n, e])
    assert.equal(n.overloadMult, Math.max(0, i - 2) * 0.8)
    assert.equal(n.reels[0].currentIndex, 0)
    s = n
  }
  let slips = 0
  for (let seed = 0; seed < 300; seed++) {
    s.seed = seed
    const slipped = (b: BattleState) =>
      combatReducer(b, { type: 'spin' })[1].filter((x) => x.type === 'land' && x.slip).length
    slips += slipped(s)
    assert.equal(slipped({ ...s, relics: ['oil'] }), 0)
  }
  assert.ok(slips > 110 && slips < 190)
  assert.equal(combatReducer(s, attack)[0].overloadMult, 0)
})
test('吞污不污染预演，石磨只计落槽，蝎尾削弱本回主攻，饕口吃邻槽', () => {
  const b = setup('mill')
  b.reels[0].slots[0].partId = 'carrion'
  b.reels[2].slots[0].partId = 'scorpion'
  b.reels[1].slots[1].partId = 'rock'
  b.hand = ['nudge']
  b.costs = [1]
  const s = combatReducer(b, { type: 'card', index: 0, reel: 1, direction: 1 })[0]
  const snap = structuredClone(s),
    p = preview(s)
  assert.equal(p.flow.weaken, 10)
  assert.equal(p.clash.incoming, 16)
  assert.equal(s.millMult, 0.35)
  assert.equal(p.flow.bonus, 1.55)
  assert.deepEqual(s, snap)
  const n = combatReducer(s, attack)[0]
  assert.equal(n.reels[1].slots.length, 5)
  assert.equal(n.reels[0].slots[0].permAttackBonus, 6)
  assert.equal(nextBattle(n, 'xingxing').millMult, 0)
})
test('投石只在本战增槽，熔躯按废槽总数成长，金莲仅补血脉，化腐抽牌', () => {
  const s = setup()
  s.reels[1].slots[0].partId = 'smelter'
  const before = preview(s),
    b = hold(s, 'pebble')
  assert.equal(b.energy, 10)
  assert.equal(b.spinsLeft, 13)
  assert.equal(preview(b).baseAttack, before.baseAttack + 5)
  assert.equal(preview(b).baseShield, before.baseShield + 5)
  b.reels[1].currentIndex = 6
  assert.equal(preview(b).formation.kind, 'pair')
  b.relics = ['lotus']
  assert.equal(preview(b).formation.kind, 'pure')
  b.relics = []
  const c = hold(b, 'alchemy')
  assert.ok(c.reels[1].tempWildThisTurn)
  assert.equal(c.hand.length, 1)
  assert.equal(nextBattle(c, 'xingxing').reels[1].slots.length, 6)
})
for (const [story, event] of stories.entries())
  if ('trade' in event)
    test('鬼市立契与重复提交 · ' + event.name, () => {
      const j = createJourney({ seed: 1 })
      j.scene = 'event'
      j.map[0] = [{ kind: 'event', story, path: null }]
      const b = j.battle
      b.relics = ['taiji', 'die']
      const opts = offers(b, event.trade)
      const seen = new Set<string>()
      const chosen = opts
        .filter((x) => !seen.has(x.slot.uid) && seen.add(x.slot.uid))
        .slice(0, event.trade === 'pin' ? 1 : 2)
      const a = {
        type: 'trade',
        slots: chosen.map((x) => x.slot.uid),
        targets: chosen.map((x) => x.target),
      } as const
      const n = journeyReducer(j, a)
      assert.equal(n.scene, 'map')
      assert.equal(journeyReducer(n, a), n)
      const result = nextBattle(n.battle, 'xingxing')
      if (event.trade === 'pin') {
        assert.equal(result.freeLocks, b.freeLocks - 1)
        assert.equal(result.reels[0].slots[0].extraEnchant, 'taichu_ink')
      }
      if (event.trade === 'blood') {
        assert.equal(result.hp, b.hp - 8)
        assert.equal(result.reels[0].slots.length, 2)
      }
      if (event.trade === 'life') {
        assert.equal(result.maxHp, b.maxHp - 15)
        assert.equal(result.relics.length, 3)
        assert.equal(
          result.reels.flatMap((r) => r.slots).filter((x) => parts[x.partId].tier === 'evolved').length,
          2,
        )
      }
      if (event.trade === 'melt') {
        assert.deepEqual(result.relics, ['reliquary'])
        assert.equal(result.melted, 2)
        assert.equal(preview(result).xMult, 1.22 ** 2 * preview({ ...result, relics: [] }).xMult)
      }
    })

test('熔宝只吞普通法宝，保留首领、精英与旧我残魂', () => {
  const s = setup('taiji', 'xuanyuan', 'scroll', 'remnant')
  const a = { type: 'trade' as const, slots: [] }
  assert.equal(signDeal(s, 'melt', a), undefined)
  assert.deepEqual(s.relics, ['taiji', 'xuanyuan', 'scroll', 'remnant'])
  s.relics.push('die', 'ash')
  assert.ok(signDeal(s, 'melt', a))
  assert.deepEqual(s.relics, ['xuanyuan', 'scroll', 'remnant', 'reliquary'])
  assert.equal(s.melted, 3)
})
