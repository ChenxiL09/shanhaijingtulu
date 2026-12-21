import { parts } from '../data'
import { talents, type TalentId } from '../data/naming'
import type { BattleState } from './battleTypes'
import type { Gene } from './shareCode'
import { createJourney } from './journey'
import type { Legacy, Gear } from './legacy'
export type Rival = Pick<Gene, 'partIds' | 'enchants' | 'talentId'> & {
  name: string
  kind: 'duel' | 'invasion' | 'drought'
  id?: string
}
export function rivalElement(r: Rival, turn: number) {
  const element = parts[r.partIds[(turn - 1) % 3]].element
  return r.kind === 'drought' ? 'fire' : element === 'wild' ? 'earth' : element
}
export function rivalIntent(r: Rival, turn: number) {
  const i = (turn - 1) % 3
  const face = parts[r.partIds[i]],
    mark = r.enchants[i],
    t = r.talentId
  const title = talents[t as TalentId]?.name ?? '三相轮转'
  const attack =
    14 +
    Math.ceil(face.baseAttack * 0.85) +
    Math.round(face.addMult * 5) +
    (t === 'blood'
      ? 5 * (turn - 1)
      : t === 'tail' && i === 2
        ? 16
        : t === 'pierce'
          ? 7
          : t === 'ash'
            ? 3 * turn
            : t === 'gale' && turn % 2 === 0
              ? 12
              : 0) +
    (mark === 'thunder_seal' ? 10 : mark === 'crimson_gold' ? 6 : mark === 'taichu_ink' ? 2 * turn : 0)
  const shield =
    face.baseShield * 2 +
    (t === 'armor' ? 35 : t === 'anchor' ? 23 : t === 'spring' ? 18 : t === 'soul' && i === 1 ? 50 : 0) +
    (mark === 'soul_jade' ? 20 : mark === 'omni_pattern' ? 12 : mark === 'azure_plume' ? 8 : 0)
  return {
    attack,
    shield,
    name: r.kind === 'drought' ? ['焚风', '焦土', '赤地千里'][i] : ['叩首', '震躯', '扫尾'][i],
    description: title + ' · ' + face.name + ' · 每三回合循环',
  }
}
export function summon(b: BattleState, r: Rival) {
  b.rival = structuredClone(r)
  b.log = b.log.filter((line) => !line.startsWith('机匣劫'))
  b.enemyMaxHp = b.enemyHp =
    r.kind === 'duel'
      ? 1200
      : r.kind === 'drought'
        ? 980
        : 1000 + 8 * r.partIds.reduce((n, id) => n + parts[id].baseAttack + parts[id].baseShield, 0)
  b.enemyShield = r.talentId === 'armor' ? 120 : 35
  b.intent = rivalIntent(r, 1)
  b.log.unshift(
    (r.kind === 'duel' ? '以兽会友' : r.kind === 'drought' ? '焦土' : '宿业拦路') + ' · ' + r.name,
  )
}
export function duel(g: Gene, machineId: string, gear: Gear | undefined, legacy: Legacy) {
  const j = createJourney({ mode: 'campaign', machineId, gear, legacy, seed: g.seed, autoBless: true })
  summon(j.battle, {
    name: g.beastName,
    partIds: g.partIds,
    talentId: g.talentId,
    enchants: g.enchants,
    kind: 'duel',
  })
  return j
}
