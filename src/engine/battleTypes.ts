import type { TalentId } from '../data/naming'
import type { PureTrait } from './evaluator'
import type { Clash } from './clash'
import type { CustomSpeciesRecord, ReelState } from '../types/game'

export interface SpeciesRecord extends CustomSpeciesRecord {
  marks?: import('./shareCode').Trio<import('../types/game').SlotEnchantType>
  leadElement?: import('../types/game').ElementType
  originSeed?: number
  originTrial?: number
  originRelics?: string[]
  casingId?: string
  growth?: number
  ashAttack?: number
  bossName?: string
  maxKillDamage?: number
  bosses?: string[]
}

export interface Bargains {
  sharedParts?: string[]
  pinDebt?: number
  bloodPrice?: number
  melted?: number
}
export interface ExpeditionTraits extends Bargains {
  lamp?: boolean
  campaign?: boolean
  tower?: boolean
  doubleCycle?: boolean
  machineArts?: boolean
  arts?: string[]
  charm?: string
  severed?: number
}
export interface BattleConfig {
  seed: number
  enemyId: string
  machineId?: string
  trial?: number
  path?: 'fire' | 'water' | null
  bonusMult?: number
  hp?: number
  maxHp?: number
  deck?: string[]
  relics?: string[]
  reels?: ReelState[]
  customSpecies?: Record<string, SpeciesRecord>
  spirits?: Record<string, { level: number; uses: number }>
}

export interface BattleState extends Required<BattleConfig>, Bargains {
  crossTurn: import('../types/game').CrossTurnState
  rerollsThisTurn: number
  overloadMult: number
  millMult: number
  lastElement?: import('../types/game').ElementType
  undo?: Omit<BattleState, 'undo'>
  rival?: import('./duels').Rival
  climate?: import('./ecology').Climate
  hazard?: import('./hazards').Hazard
  chain?: { pair: [number, number]; until: number }
  blot?: number[]
  undoUsed?: boolean
  drawsMade?: number
  fortuneUsed?: boolean
  sigil?: boolean
  campaign?: boolean
  tower?: boolean
  doubleCycle?: boolean
  machineArts?: boolean
  arts?: string[]
  charm?: string
  severed?: number
  lamp?: boolean
  openRecast?: boolean
  echoed?: boolean
  pulsed?: boolean
  forged?: boolean
  phase: 'initial' | 'modify' | 'won' | 'lost'
  turn: number
  shield: number
  energy: number
  spinsLeft: number
  freeLocks: number
  hand: string[]
  drawPile: string[]
  discardPile: string[]
  exhaustPile: string[]
  costs: number[]
  enemyHp: number
  enemyMaxHp: number
  enemyShield: number
  intent: { name: string; attack: number; shield: number; description: string }
  pendingSpecies: string | null
  pendingTalents?: TalentId[]
  daylight: boolean
  reversed: boolean
  stage: number
  shadow: ReelState[]
  memorized?: string[]
  log: string[]
  next: {
    energy: number
    draws: number
    discount: number
    spins: number
    locks: number
    weak: boolean
    singleDiscount: number
    crownSpin?: boolean
  }
  spell: {
    hold?: number
    reserveShield?: number
    fortune?: boolean
    giftedPin?: boolean
    bellAxis?: ReelState['axis']
    etchedUid?: string
    invert?: boolean
    plumeDrawn?: boolean
    casts?: number
    bank?: Partial<Record<'energy' | 'draws' | 'spins' | 'locks', number>>
    attack: number
    shield: number
    mult: number
    triple: boolean
    bind: boolean
    respins: number
    discards: number
    freeSpin: boolean
    crownSpin?: boolean
    discount: number
  }
  pins: number[]
  revived: boolean
  curse: number
  previousLocks: string[]
  captive: Record<string, number>
  swallowed: number
  law: 'cycle' | 'shield' | null
}

export type BattleAction =
  | { type: 'undo' }
  | { type: 'spin' }
  | { type: 'lock'; reel: number }
  | {
      type: 'card'
      index: number
      reel?: number
      direction?: -2 | -1 | 1 | 2
      slot?: number
      choice?: 'attack' | 'shield'
    }
  | { type: 'attack' }
  | { type: 'promote'; name: string; talent: TalentId }

export type FormationKind = 'spirit' | 'custom' | 'pure' | 'cycle' | 'pair' | 'mixed'
export interface Formation {
  kind: FormationKind
  name: string
  baseMult: number
  recipeId?: string
  pure?: PureTrait[]
  signature?: string
  matched: number[]
  description: string
}
export interface Preview {
  flow: import('./mechanics').Flow
  steps: import('./steps').ResolutionStep[]
  attuned: boolean
  reflected: boolean
  lawMet: boolean
  clash: Clash
  formation: Formation
  baseAttack: number
  baseShield: number
  mult: number
  xMult: number
  damage: number
  shield: number
  hpDamage: number
  healing: number
  waterHealing: number
  selfDamage: number
  devoured: number
  trueDamage: number
  enemyShieldAfter: number
  stunned: boolean
}

export type VisualEvent =
  | { type: 'undo' }
  | { type: 'highlight'; items: import('./highlights').SpinHighlightEvent[] }
  | { type: 'spin'; reels: number[]; suspense: number | null }
  | { type: 'land'; reel: number; partId: string; slip?: number; coupled?: boolean }
  | { type: 'lock'; reel: number; locked: boolean }
  | { type: 'card'; cardId: string }
  | { type: 'charm'; reel: number }
  | { type: 'devour'; amount: number }
  | { type: 'seal'; text: string }
  | {
      type: 'strike'
      result: Preview
      lineup?: {
        marks?: import('./shareCode').Trio<import('../types/game').SlotEnchantType>
        ids: string[]
        broken: boolean
        relics: string[]
      }
    }
  | { type: 'evolve'; reel: number; partId: string }
  | { type: 'enemy'; damage: number; blocked: number; name: string }
  | { type: 'revive' }
  | { type: 'turn' | 'won' | 'lost' | 'stage' }
