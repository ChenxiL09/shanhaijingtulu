/**
 * Quick deterministic stability check, independent of the campaign.
 * Run with npx tsx tests/combat-matrix.ts. The pilot always spins once,
 * tries to pin the first reel and attacks. This does not measure game balance.
 */
import assert from 'node:assert/strict'
import { enemies, initialSlots, machines, trials } from '../src/data'
import { offeredTalents } from '../src/engine/progression'
import { createBattle, combatReducer, canSpin, preview, startReel } from '../src/engine/combatReducer'

let battles = 0
let turns = 0
for (const enemyId of Object.keys(enemies)) {
  const wing = ['baihu', 'zheng', 'cangfeng', 'dijiang', 'taotie', 'luwu'].includes(enemyId)
  const aura = [
    'xuanwu',
    'zhuyan',
    'zhujian',
    'fei',
    'qitu',
    'xiangliu',
    'zhuyin',
    'gonggong',
    'chaos',
  ].includes(enemyId)
  for (const machineId of Object.keys(machines)) {
    for (const trial of [0, ...trials.map((t) => t.level)]) {
      const context = enemyId + ' · ' + machineId + ' · ' + trial
      const config = { enemyId, machineId, trial, seed: trial * 10 + 1 }
      const { reels } = createBattle(config)
      if (wing || aura) reels.push(startReel('wing', initialSlots.wing))
      if (aura) reels.push(startReel('aura', initialSlots.aura))
      let state = createBattle({ ...config, reels })
      while (state.phase === 'initial') {
        if (state.pendingSpecies) {
          state = combatReducer(state, { type: 'promote', name: '', talent: offeredTalents(state)[0] })[0]
        }
        assert.ok(state.turn <= 80 && canSpin(state), context)
        const spun = combatReducer(state, { type: 'spin' })[0]
        turns++
        // Landing on a decayed bone can end the run before an attack.
        if (spun.phase === 'lost') {
          assert.equal(spun.hp, 0, context)
          state = spun
          break
        }
        const locked = combatReducer(spun, { type: 'lock', reel: 0 })[0]
        const expected = preview(locked)
        assert.ok(expected.damage >= 0 && expected.shield >= 0 && expected.hpDamage >= 0, context)
        const [next, events] = combatReducer(locked, { type: 'attack' })
        const strike = events.find((e) => e.type === 'strike')
        assert.ok(strike, context)
        assert.deepEqual(strike.result, expected, context)
        assert.equal(next.hp, expected.clash.hpAfter, context)
        state = next
      }
      assert.ok(state.phase === 'won' || state.phase === 'lost', context)
      battles++
    }
  }
}
console.log('所有战斗正常结束，共 ' + battles + ' 场、' + turns + ' 回合。')
