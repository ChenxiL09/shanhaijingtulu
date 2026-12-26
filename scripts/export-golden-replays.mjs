import { mkdirSync, writeFileSync } from 'node:fs'
import { resolve, dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { random, randInt, pick, shuffle } from '../src/engine/rng'
import { createBattle, combatReducer, preview } from '../src/engine/combatReducer'
import { createJourney, journeyReducer } from '../src/engine/journey'
import { spinHighlights } from '../src/engine/highlights'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
mkdirSync(join(root, 'godot/tests'), { recursive: true })

// 1. Raw Mulberry32 vectors across 5 seeds
const rngVectors = [0, 143, 2026, 7431, 4294967295].map((seed) => {
  const src = { seed }
  const floats = []
  for (let i = 0; i < 40; i++) floats.push(random(src))
  const ints = []
  for (let i = 0; i < 15; i++) ints.push(randInt(src, 1 + (i % 7)))
  const picked = pick(src, ['a', 'b', 'c', 'd', 'e'])
  const shuffled = shuffle(src, [1, 2, 3, 4, 5, 6])
  return { seed, floats, ints, picked, shuffled, finalSeed: src.seed }
})

// Helper to summarize battle state compactly for bit-exact comparison
const snapBattle = (s) => {
  const p = s.phase === 'initial' ? null : preview(s)
  return {
    seed: s.seed,
    phase: s.phase,
    turn: s.turn,
    hp: s.hp,
    maxHp: s.maxHp,
    shield: s.shield,
    energy: s.energy,
    spinsLeft: s.spinsLeft,
    freeLocks: s.freeLocks,
    enemyId: s.enemyId,
    enemyHp: s.enemyHp,
    enemyMaxHp: s.enemyMaxHp,
    enemyShield: s.enemyShield,
    daylight: s.daylight,
    reversed: s.reversed,
    stage: s.stage,
    hand: s.hand,
    costs: s.costs,
    drawCount: s.drawPile.length,
    discardCount: s.discardPile.length,
    exhaustCount: s.exhaustPile.length,
    reels: s.reels.map((r) => ({
      axis: r.axis,
      idx: r.currentIndex,
      part: r.slots[r.currentIndex].partId,
      locked: r.locked,
      broken: r.brokenTurns,
      blinded: r.blinded,
      wild: r.tempWildThisTurn,
      slots: r.slots.map((t) => `${t.partId}:${t.enchant}:${t.permAttackBonus}/${t.permShieldBonus}`),
    })),
    intent: s.intent,
    preview: p
      ? {
          kind: p.formation.kind,
          name: p.formation.name,
          baseAttack: p.baseAttack,
          baseShield: p.baseShield,
          mult: p.mult,
          xMult: p.xMult,
          damage: p.damage,
          shield: p.shield,
          hpDamage: p.hpDamage,
          healing: p.healing,
          selfDamage: p.selfDamage,
          devoured: p.devoured,
          enemyShieldAfter: p.enemyShieldAfter,
          stunned: p.stunned,
          loss: p.clash.loss,
          hpAfter: p.clash.hpAfter,
          interrupted: p.clash.interrupted,
        }
      : null,
  }
}

const runScenario = (name, config, actions, customSetup) => {
  let state = createBattle(config)
  if (customSetup) customSetup(state)
  const initial = snapBattle(state)
  const steps = []
  for (const act of actions) {
    const [after, events] = combatReducer(state, act)
    const changed = after !== state
    steps.push({
      action: act,
      changed,
      events: events.map((e) => ({ type: e.type, reel: e.reel, partId: e.partId, text: e.text, cardId: e.cardId, damage: e.damage, blocked: e.blocked })),
      after: snapBattle(after),
    })
    state = after
    if (state.phase === 'won' || state.phase === 'lost') break
  }
  return { name, config, initial, steps }
}

const scenarios = []

// Tutorial seed 143 exact sequence -> 夫诸
scenarios.push(
  runScenario(
    'tutorial_143_fuzhu',
    { seed: 143, enemyId: 'xingxing', machineId: 'bronze' },
    [
      { type: 'spin' },
      { type: 'lock', reel: 2 },
      { type: 'spin' },
      { type: 'card', index: 2, reel: 0, direction: -1 },
      { type: 'attack' },
    ],
  ),
)

// All 5 machines deterministic play
for (const machineId of ['bronze', 'fox', 'kunlun', 'abyss', 'sky']) {
  scenarios.push(
    runScenario(
      `machine_${machineId}`,
      { seed: 1001 + machineId.length * 7, enemyId: 'lushu', machineId },
      [
        { type: 'spin' },
        { type: 'lock', reel: 0 },
        { type: 'spin' },
        { type: 'attack' },
        { type: 'spin' },
        { type: 'attack' },
      ],
    ),
  )
}

// All 10 True Spirits deterministic formations
const spiritTrios = [
  ['taotie', ['face', 'sheep', 'claw']],
  ['fuzhu', ['deer', 'horse', 'fish']],
  ['yinglong', ['snake', 'dragon', 'fish']],
  ['fox', ['fox', 'horse', 'brush']],
  ['fenghuang', ['snake', 'serpent', 'phoenix']],
  ['bifang', ['ghost', 'iron', 'bifang']],
  ['xuanwu', ['snake', 'turtle', 'fish']],
  ['qiongqi', ['tiger', 'obsidian', 'bone']],
  ['baize', ['face', 'horse', 'windClaw']],
  ['qilin', ['deer', 'iron', 'claw']],
]
for (const [id, trio] of spiritTrios) {
  scenarios.push(
    runScenario(
      `spirit_${id}`,
      { seed: 5000 + id.length, enemyId: 'xingtian', machineId: 'bronze', enemyShield: 50 },
      [{ type: 'attack' }],
      (s) => {
        s.phase = 'modify'
        s.enemyShield = 50
        for (let i = 0; i < 3; i++) {
          s.reels[i].slots[0].partId = trio[i]
          s.reels[i].currentIndex = 0
        }
      },
    ),
  )
}

// Key bosses
for (const enemyId of ['xingtian', 'dijiang', 'taotie', 'luwu', 'zhuyin', 'chaos', 'fox', 'fei', 'gonggong']) {
  scenarios.push(
    runScenario(
      `boss_${enemyId}`,
      { seed: 2026, enemyId, machineId: 'bronze' },
      [{ type: 'spin' }, { type: 'lock', reel: 1 }, { type: 'attack' }, { type: 'spin' }, { type: 'attack' }],
    ),
  )
}

// Sample journey creations
const journeySeeds = [11, 143, 2026].map((seed) => {
  const j = createJourney({ seed, mode: 'campaign', machineId: 'bronze' })
  return {
    seed,
    mode: j.mode,
    act: j.act,
    step: j.step,
    gold: j.gold,
    scene: j.scene,
    mapLen: j.map.length,
    nodeKinds: j.map.map((n) => n.kind),
    battleSeed: j.battle.seed,
    enemyId: j.battle.enemyId,
  }
})

writeFileSync(
  join(root, 'godot/tests/golden_replays.json'),
  JSON.stringify({ rngVectors, scenarios, journeySeeds }, null, 2),
)

console.log(
  `Exported golden replays: ${rngVectors.length} RNG vectors, ${scenarios.length} battle scenarios, ${journeySeeds.length} journey seeds.`,
)
