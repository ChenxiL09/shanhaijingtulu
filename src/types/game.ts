export type ElementType = 'metal' | 'wood' | 'water' | 'fire' | 'earth' | 'wild'
export type GenusType = 'beast' | 'scale' | 'bird' | 'deity' | 'eldritch' | 'wild'
export type ReelAxisType = 'head' | 'body' | 'tail' | 'wing' | 'aura'
export type SlotEnchantType =
  | 'none'
  | 'crimson_gold'
  | 'soul_jade'
  | 'omni_pattern'
  | 'taichu_ink'
  | 'azure_plume'
  | 'thunder_seal'

export interface EvolutionBranch {
  targetPartId: string
  branchName: string // 如 "祥瑞线" / "凶煞线"
  conditionType:
    | 'combo_pure_or_cycle' // 在纯血/相生形态出击次数
    | 'single_hit_over' // 单次伤害超过阈值次数
    | 'synergy_with_elements' // 与指定五行同台联动次数
    | 'synergy_with_genus' // 与指定科属同台联动次数
    | 'single_shield_over'
    | 'pure_beast'
    | 'kill'
    | 'discard_or_exhaust_count' // 触发弃牌/消耗手牌次数
  conditionParam?: string[] | number
  requiredCount: number
}

export interface PartEffect {
  trigger: 'on_resolve' | 'on_spin_land' | 'on_lock' | 'passive_in_reel'
  action:
    | 'draw_card'
    | 'gain_energy_next_turn'
    | 'self_damage'
    | 'convert_shield_to_mult'
    | 'consume_all_shield_for_mult'
    | 'heal_hp'
    | 'weaken_enemy_and_curse'
    | 'retrigger_axis'
    | 'discount_card'
    | 'free_respin'
    | 'extra_lock'
    | 'eldritch_mult'
    | 'pierce'
    | 'add_perm_attack_on_discard'
  value: number
  targetAxis?: ReelAxisType
}

export interface PartDefinition {
  act?: number
  parentId?: string
  extraGenus?: GenusType
  xMult?: number
  description?: string
  id: string
  name: string
  axis: ReelAxisType
  tier: 'common' | 'rare' | 'evolved' | 'cursed' | 'junk'
  element: ElementType
  genus: GenusType
  baseAttack: number
  baseShield: number
  addMult: number // 加算倍率，例如 0.4 表示 +0.4
  effects: PartEffect[]
  evolutions?: EvolutionBranch[]
  assetKey: string // 对应骨骼锚点立绘资源键
  loreFragment: string // 用于自动生成古籍图鉴的文言短语
}

export interface CrossTurnState {
  storedMult: number
  storedShieldBonus: number
  elementChain: ElementType[]
}
export interface ReelSlotInstance {
  temporary?: boolean
  wildTurn?: number
  uid: string
  partId: string
  enchant: SlotEnchantType
  extraEnchant?: Exclude<SlotEnchantType, 'none'>
  permAttackBonus: number // 局内永久成长攻
  permShieldBonus: number // 局内永久成长盾
  permMultBonus: number // 局内永久成长倍率
  evolutionProgress: Record<string, number> // key 为 targetPartId
  tempDisabledTurns?: number // 如被饕餮吞噬或毒障封锁
}

export interface ReelState {
  axis: ReelAxisType
  unlocked: boolean
  slots: ReelSlotInstance[] // 初始 6 槽，可通过造物坛凿除至最低 3 槽
  currentIndex: number // 当前停在正面的槽位索引
  locked: boolean
  consecutiveLockTurns: number // 供 Boss 饕餮判定“钉子户”
  brokenTurns: number // 供 Boss 刑天“断首”判定
  blinded: boolean // 供精英帝江“盲转”判定
  tempWildThisTurn: boolean // 百变画皮生效标志
  copiedEffectsFrom?: ReelAxisType // 嫁接共生生效标志
}

export interface SpellCardDefinition {
  upgraded?: boolean
  id: string
  assetKey: string
  name: string
  cost: number
  rarity: 'starter' | 'common' | 'rare' | 'special'
  targetType: 'none' | 'single_reel' | 'two_reels' | 'enemy'
  exhaust?: boolean // 使用后本场消耗
  description: string
  scriptKey: string // 指向效果执行器映射表
  params?: Record<string, number | string>
}

export interface TrueSpiritRecipe {
  id: string
  assetKey: string
  name: string // 如 "饕餮"
  requiredPartIds: {
    head: string[] // 允许其进化态向下兼容匹配
    body: string[]
    tail: string[]
  }
  baseMult: number // 初始 5.0
  multPerLevel: number // 每次觉醒升阶 +1.5
  ultimateEffectKey: string // 如 "taotie_devour_enemy_shield"
  sealText: string // 朱砂篆印文字
  loreText: string
  description: string
}

export interface CustomSpeciesRecord {
  signatureHash: string // `${headPartId}|${bodyPartId}|${tailPartId}`
  name: string // 自动生成的文言名，如 "九首玄蝎"
  partIds: [string, string, string]
  strikeCount: number // 达到 3 次（归墟邪匣为 2 次）晋升为自创真灵
  isPromoted: boolean
  bonusTalentId?: string // 晋升时三选一的冠名天赋
  maxDamageDealt: number
}

export interface RelicDefinition {
  id: string
  name: string
  rarity: 'common' | 'elite' | 'boss' | 'event'
  xMult?: number // 独立乘区，例如 1.3
  hookKey: string
  description: string
}

export interface EnemyIntent {
  name: string
  damage: number
  shield: number
}

export interface EnemyDefinition {
  id: string
  name: string
  hp: number
  rank: 'normal' | 'elite' | 'boss'
  title: string
  description: string
  intents: EnemyIntent[]
  assetKey: string
}

export interface MachineDefinition {
  id: string
  name: string
  description: string
  hp: number
  spins: number
  locks: number
  draw: number
  slots: number
  evolutionDiscount: number
  promotionCount: number
}

export interface TrialDefinition {
  level: number
  name: string
  description: string
}

export interface EnchantDefinition {
  id: Exclude<SlotEnchantType, 'none'>
  name: string
  description: string
  price: number
}
