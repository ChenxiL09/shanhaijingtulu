import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createBattle, combatReducer, preview } from '../src/engine/combatReducer'
import { tier } from '../src/fx/recipes/spin'
import { FrameBudget } from '../src/fx/quality'
import { fxRandom } from '../src/fx/ease'
import { feet, skeletons } from '../src/ui/rig/poseSpec'

test('合成只选择最高档，教学 143 转为夫诸，视觉分级不影响随机序列', () => {
  let battle = createBattle({ seed: 143, enemyId: 'xingxing' })
  for (const a of [
    { type: 'spin' },
    { type: 'lock', reel: 2 },
    { type: 'spin' },
    { type: 'card', reel: 0, index: 2, direction: -1 },
  ] as const)
    [battle] = combatReducer(battle, a)
  const p = preview(battle),
    seed = battle.seed
  assert.equal(p.formation.recipeId, 'fuzhu')
  assert.equal(tier(p, [{ kind: 'rare', element: 'metal', axes: [0] }]), 4)
  p.formation.kind = 'mixed'
  assert.equal(tier(p, [{ kind: 'rare', element: 'metal', axes: [0] }]), 3)
  assert.equal(tier(p, []), 2)
  p.clash.advantage = []
  assert.equal(tier(p, [{ kind: 'genus', element: 'metal', axes: [0, 1] }]), 1)
  assert.equal(tier(p, []), 0)
  p.flow.storm = 5
  assert.equal(tier(p, []), 5)
  const a = fxRandom(seed),
    b = fxRandom(seed)
  for (let n = 0; n < 32; n++) assert.equal(a(), b())
  assert.equal(battle.seed, seed)
})
test('同组十二种骨架有双足位置，降级需要一秒连续慢帧', () => {
  assert.deepEqual(Object.keys(feet), Object.keys(skeletons))
  assert.equal(Object.keys(feet).length, 12)
  const budget = new FrameBudget()
  for (let i = 0; i < 240; i++) assert.equal(budget.sample(i * 16.67), false)
  budget.reset()
  for (let i = 0; i < 40; i++) assert.equal(budget.sample(i * 25), false)
  assert.equal(budget.sample(1000), true)
})
