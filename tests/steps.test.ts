import test from 'node:test'
import assert from 'node:assert/strict'
import { recipes } from '../src/data'
import { preview, combatReducer, createBattle, startReel } from '../src/engine/combatReducer'
import { forecast } from '../src/ui/Forecast'

function stage() {
  const trio = recipes.taotie.requiredPartIds
  const reels = (['head', 'body', 'tail'] as const).map((axis) => startReel(axis, [trio[axis][0]]))
  const s = createBattle({
    seed: 44,
    enemyId: 'lushu',
    reels,
    relics: ['shackle', 'die', 'xuanyuan', 'scroll', 'thorn'],
  })
  s.phase = 'modify'
  s.reels[0].locked = true
  s.reels[0].slots[0].enchant = 'crimson_gold'
  return s
}

test('结算时间轴逐次记账，重演、逆序与真灵法宝可复播', () => {
  const s = stage()
  s.reversed = true
  const copy = structuredClone(s)
  const first = preview(s)
  assert.deepEqual(s, copy)
  const steps = first.steps
  assert.deepEqual(
    steps.filter((b) => b.kind === 'part').map((b) => b.reel),
    [2, 1, 0],
  )
  assert.equal(steps.filter((b) => b.kind === 'repeat' && b.reel === 0).length, 2)
  assert.deepEqual(
    steps.flatMap((b) => (b.relic ? [b.relic] : [])),
    ['shackle', 'xuanyuan', 'scroll'],
  )
  assert.equal(steps.find((b) => b.kind === 'seal')?.label, '饕餮')
  assert.equal(steps.at(-1)?.value, first.hpDamage)
  const event = combatReducer(s, { type: 'attack' })[1].find((e) => e.type === 'strike')
  assert.deepEqual(event?.result.steps, steps)
})

test('功能牌预演只报变化，锁魂钉、转数、下回合资源与抽牌可核算', () => {
  const s = stage()
  s.hand = ['bind', 'respin', 'escrow', 'tide']
  s.costs = [1, 1, 1, 1]
  s.energy = 4
  s.spinsLeft = 2
  const copy = structuredClone(s)
  const lines = s.hand.map((_, i) => forecast(s, i)?.text ?? '')
  assert.match(lines[0], /锁魂钉.*攻防 ×1.5/)
  assert.match(lines[1], /转数 2→3.*入手/)
  assert.match(lines[2], /下回合.*灵气 \+2/)
  assert.match(lines[3], /解除 1 轴.*基础盾/)
  assert.ok(lines.every((line) => !/伤害 (\d+)→\1(\D|$)/.test(line)))
  assert.deepEqual(s, copy)
})
