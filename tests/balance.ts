/**
 * Compare the same seeds, machine, map choices and shopping policy.
 * Only battle decisions differ. Use npx tsx tests/balance.ts 20
 * for the 20-seed report. Health spent sums each action’s positive HP drop
 * before post-battle healing. Every pilot can choose the same rewards.
 * tap: spin, attack. once: at most one lock or card. legacy: original
 * damage-first pilot. plan: compare deterministic cards and lock choices via
 * previews. talents: plan plus a fixed sequence of earned talents.
 * Pass "ablate" after the sample size to re-run the talent pilot with
 * no wild cards, then excluding the echo and draft talents individually.
 */
import { createJourney, afterBattle, journeyReducer } from '../src/engine/journey'
import { combatReducer, type BattleAction } from '../src/engine/combatReducer'
import { fight, plan } from './expedition'
const size = Number(process.argv[2] || 20)
const tempo = process.argv[3] === 'tempo'
const ablate = process.argv[3] === 'ablate'
const seeds = Array.from({ length: size }, (_, i) => (i ? i - 1 : 2026))
type Metric = { runs: number; wins: number; spent: number; turns: number; lastHp: number }
const metrics: Record<string, Metric> = {}
for (const pilot of tempo
  ? ['tempo']
  : ablate
    ? ['wild', 'echo', 'draft']
    : ['tap', 'once', 'legacy', 'plan', 'talents'])
  for (const mode of ['campaign', 'sandbox'] as const) {
    if (mode === 'sandbox' && (pilot === 'talents' || tempo || ablate)) continue
    for (const seed of seeds)
      for (const branch of mode === 'campaign' ? [0, 1, 2] : [0]) {
        let j = createJourney({ seed, mode, autoBless: seed === 2026 })
        let spent = 0,
          turns = 0,
          count = 0
        const tracked = new Set<string>()
        let used = false
        function record(key: string, won: boolean) {
          if (tracked.has(key)) return
          tracked.add(key)
          const m = (metrics[pilot + ' ' + key] ??= { runs: 0, wins: 0, spent: 0, turns: 0, lastHp: 0 })
          m.runs++
          m.wins += Number(won)
          m.spent += spent
          m.turns += turns
          m.lastHp += j.battle.hp
        }
        while (j.scene !== 'ending') {
          if (++count > 2000) throw Error('stalled ' + seed)
          if (j.scene === 'battle') {
            const b = j.battle
            let action: BattleAction
            if (b.pendingSpecies) action = fight(b)
            else if (b.phase === 'initial') {
              action = { type: 'spin' }
              used = false
            } else if (pilot === 'tap' || (pilot === 'once' && used)) action = { type: 'attack' }
            else {
              action = fight(b, pilot === 'legacy', tempo)
              used = true
              if (pilot === 'once' && action.type === 'spin') action = { type: 'attack' }
            }
            const [battle, events] = combatReducer(b, action)
            if (b === battle) throw new Error('invalid move ' + JSON.stringify(action))
            if (action.type === 'attack') turns++
            spent += Math.max(0, b.hp - battle.hp)
            j = afterBattle({ ...j, battle }, events)
            if (mode === 'campaign' && j.wins >= 1) record('first', true)
            if (mode === 'campaign' && j.act === 1 && j.scene === 'expand') record('volume1', true)
            if (mode === 'campaign' && j.act === 3 && j.scene === 'expand') record('volume3', true)
          } else {
            const next = journeyReducer(
              j,
              plan(j, branch, true, pilot === 'talents' || tempo || ablate, ablate ? pilot : ''),
            )
            if (next === j) throw new Error('invalid map decision in ' + j.scene)
            j = next
          }
        }
        if (mode === 'campaign') {
          record('first', false)
          record('volume1', false)
          record('volume3', j.act === 3 && j.battle.phase === 'won')
          record('hidden', j.act === 4 && j.battle.phase === 'won')
        } else record('sandbox', j.battle.phase === 'won')
      }
  }
for (const [name, m] of Object.entries(metrics).sort(([a], [b]) => a.localeCompare(b)))
  console.log(
    name,
    m.wins + '/' + m.runs,
    'turns',
    (m.turns / m.runs).toFixed(1),
    'spent',
    (m.spent / m.runs).toFixed(1),
    'left',
    (m.lastHp / m.runs).toFixed(1),
  )
