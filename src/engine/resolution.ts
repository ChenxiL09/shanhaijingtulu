import { planFlow, relay } from './mechanics'
import { hasEnchant, resonates } from '../data/equipment'
import { partBeat, finishSteps } from './steps'
import { rootFactor, rootHealing } from './roots'
import { matchup, project } from './clash'
import { anchored, offBeat, pressure, pressureFactor } from './pressure'
import { charm } from './controls'
import { bossRules } from '../data/bossRules'
import { talentBonus } from '../data/naming'
import { cards, relics } from '../data'
import type { BattleState, Preview } from './battleTypes'
import { attuned, available, currentPart, evaluateFormation, hasElement, hasGenus, valid } from './evaluator'
import { noBonus } from './setup'

// A single strike cannot bypass a new phase of the hidden boss.
export function phaseFloor(state: BattleState): number {
  if (state.enemyId !== 'chaos') return 0
  const factor = state.trial >= 5 ? 1.2 : 1
  if (state.stage === 1) return Math.round(bossRules.mirrorHealth * factor)
  if (state.stage === 2 && state.trial >= bossRules.thirdStageTrial)
    return Math.round(bossRules.finalHealth * factor)
  return 0
}

// Calculates a receipt without touching combat state. Effects that last into
// the next turn are committed only by the reducer, never by hovering a card.
export type Breakdown = { attack: string[]; cost: string[] }
export function resolveAttack(state: BattleState, shadow = false, trace?: Breakdown) {
  const brief = (n: number) => +n.toFixed(3)
  const source = (label: string, n: number) => {
    if (n !== 1) trace?.attack.push(label + '　×' + brief(n))
  }
  const { reels, enemyId, spell } = state
  const formation = evaluateFormation(state)
  const flow = planFlow(state, formation, shadow)
  const { kind, recipeId, pure = [] } = formation
  const steps: import('./steps').ResolutionStep[] = []
  const duel = matchup(state, kind)
  const awake = recipeId === 'baize'
  const rebel = recipeId === 'qiongqi'
  if (awake || rebel) {
    duel.guarded = false
    duel.factor = Math.max(1, duel.factor)
  }
  const has = (id: string) => !shadow && state.relics.includes(id)
  const axes = reels.filter(available)
  const next = noBonus()
  if (flow.chain.length === 3) {
    next.energy++
    next.spins++
  }
  if (!shadow && spell.bank) {
    for (const key of ['energy', 'draws', 'spins', 'locks'] as const) next[key] += spell.bank[key] ?? 0
  }
  if (state.reversed !== !!spell.invert) axes.reverse()
  const devoured = recipeId === 'taotie' ? state.enemyShield : 0
  let baseAttack = spell.attack + devoured
  let baseShield = spell.shield
  let mult = formation.baseMult + state.bonusMult + spell.mult + flow.bonus
  if (flow.bonus) trace?.attack.push('封气、吞污与机轴　倍率 +' + brief(flow.bonus))
  if (flow.weaken) trace?.attack.push('蝎尾削弱　敌攻 −' + flow.weaken)
  let xMult = 1,
    shieldX = 1,
    healing = 0,
    selfDamage = 0,
    curse = 0,
    pierce = false
  trace?.attack.push(formation.name + '　起始倍率 ' + brief(formation.baseMult))
  if (state.bonusMult) trace?.attack.push('机匣与旅途　倍率 +' + brief(state.bonusMult))
  if (spell.attack || spell.shield || spell.mult)
    trace?.attack.push('手牌　攻 +' + spell.attack + '　盾 +' + spell.shield + '　倍率 +' + brief(spell.mult))
  if (devoured) trace?.attack.push('饕餮吞盾　攻 +' + devoured)
  const counts: Record<string, number> = {}
  const pinned = axes.filter((r) => r.locked && valid(r))
  if (awake) {
    next.energy += 2
    next.draws += 3
  }
  if (has('shackle') && pinned.length === 1 && ['head', 'tail'].includes(pinned[0].axis)) {
    counts[pinned[0].axis] = 1
    trace?.attack.push('昆仑锁 · 重演' + currentPart(pinned[0]).name)
  }
  if (has('jadeRing') && kind === 'cycle') {
    counts.tail = (counts.tail ?? 0) + 1
    next.spins++
    trace?.attack.push('连环璧 · 重演尾轴')
  }
  if (has('inkPot') && !spell.casts) {
    next.energy++
    next.draws += 2
  }
  if (spell.bellAxis) {
    counts[spell.bellAxis] = (counts[spell.bellAxis] ?? 0) + 1
    trace?.attack.push('铜钟回响 · 重演一轴')
  }
  if (spell.invert) trace?.attack.push('逆转星图 · 部位倒序')
  if (
    !shadow &&
    kind === 'custom' &&
    state.machineId === 'abyss' &&
    (state.campaign || state.tower || state.machineArts)
  ) {
    const legacy = axes.filter(valid).reduce((total, r) => {
      const slot = r.slots[r.currentIndex]
      return total + (slot.permAttackBonus + slot.permShieldBonus) * 0.04 + slot.permMultBonus
    }, 0)
    mult += legacy
    if (legacy) trace?.attack.push('归墟 · 永久攻盾入契　倍率 +' + brief(legacy))
  }
  if (spell.triple) counts.head = (counts.head ?? 0) + Number(cards.triple.params!.extra)
  const repeats = (r: (typeof axes)[number]) => (hasEnchant(r.slots[r.currentIndex], 'crimson_gold') ? 2 : 1)
  for (const r of axes) {
    for (const effect of currentPart(r).effects) {
      if (effect.action === 'retrigger_axis' && effect.targetAxis) {
        const target = effect.targetAxis
        counts[target] = (counts[target] ?? 0) + effect.value * repeats(r)
      }
    }
  }

  if (recipeId === 'fuzhu') {
    next.weak = true
    healing += state.campaign ? 4 : 8
  }
  if (recipeId === 'fox') {
    next.spins += 2
    next.discount++
  }
  if (kind === 'cycle') next.draws += 2
  const species = formation.signature ? state.customSpecies[formation.signature] : undefined
  const talent = species?.bonusTalentId
  switch (talent) {
    case 'soul':
      next.energy += talentBonus.energy
      next.draws += talentBonus.cards
      trace?.attack.push('灵韵归宗 · 下回灵气 +2，抽牌 +2')
      break
    case 'blood':
      trace?.attack.push('血脉沸腾 · 出击后永久倍率 +' + talentBonus.growth)
      break
    case 'tail':
      counts.tail = (counts.tail ?? 0) + 1
      trace?.attack.push('长尾叠浪 · 重演尾轴')
      break
    case 'spring':
      if (duel.interrupted) {
        healing += talentBonus.spring
        trace?.attack.push('枯木逢春 · 双克回春 +' + talentBonus.spring)
      }
      break
    case 'ash': {
      const stored = species?.ashAttack ?? 0
      baseAttack += stored
      trace?.attack.push('焚简饲灵 · 基础攻 +' + stored + '，出击后再加 ' + spell.discards * talentBonus.ash)
      break
    }
    case 'anchor': {
      const bonus = talentBonus.anchor ** pinned.length
      xMult *= bonus
      source('镇岳锁魂 · 锁 ' + pinned.length + ' 轴', bonus)
      break
    }
    case 'gale':
      next.crownSpin = true
      trace?.attack.push('御风再起 · 下回免费重转 +1')
      break
  }
  for (const reel of axes) {
    const part = currentPart(reel)
    const slot = reel.slots[reel.currentIndex]
    let factor = kind === 'pair' && formation.matched.includes(reels.indexOf(reel)) ? 1.25 : 1
    if (reel.locked && spell.bind) factor *= Number(cards.bind.params!.factor)
    if (enemyId === 'xingtian' && reels[0].brokenTurns && reel.axis === 'body') factor *= 2
    const pathBonus =
      state.climate === 'fire'
        ? part.element === 'fire'
          ? 1.3
          : 1
        : state.path === 'fire'
          ? part.element === 'fire'
            ? 1.2
            : part.element === 'water'
              ? 0.7
              : 1
          : 1
    const taiji = state.relics.includes('taiji') && part.tier !== 'junk' ? 5 * spell.respins : 0
    const copy = axes.find((r) => r.axis === reel.copiedEffectsFrom)
    const effects = copy ? part.effects.concat(currentPart(copy).effects) : part.effects
    const prior = { baseAttack, baseShield, mult, xMult, selfDamage }
    const fuel = part.id === 'smelter' ? flow.fuel : 0
    if (!shadow && relay(state, reel, 'crimson_gold', true) && !hasEnchant(slot, 'crimson_gold'))
      counts[reel.axis] = (counts[reel.axis] ?? 0) + 1
    const triggers = repeats(reel) + (counts[reel.axis] ?? 0)
    for (let n = 0; n < triggers; n++) {
      const beforeBeat = { baseAttack, baseShield, mult }
      // Slot investments, temporary attack and independent factors are paid once.
      // Extra triggers replay the creature, not the whole forge.
      const slotActive = !state.campaign || n === 0
      baseAttack += Math.floor(
        (part.baseAttack + fuel + (slotActive ? slot.permAttackBonus + taiji : 0)) * factor * pathBonus,
      )
      baseShield += Math.floor(
        (part.baseShield + fuel + (slotActive ? slot.permShieldBonus : 0)) *
          factor *
          (state.climate === 'fire' && part.element === 'water' ? 0.7 : 1),
      )
      mult += part.addMult + (slotActive ? slot.permMultBonus : 0)
      if (slotActive) xMult *= part.xMult ?? 1
      for (const { action, value, trigger } of effects) {
        if (trigger !== 'on_resolve') continue
        switch (action) {
          case 'draw_card':
            next.draws += value
            break
          case 'gain_energy_next_turn':
            next.energy += value
            break
          case 'discount_card':
            next.singleDiscount += value
            break
          case 'extra_lock':
            next.locks += value
            break
          case 'self_damage':
            selfDamage += value
            break
          case 'heal_hp':
            healing += value
            break
          case 'convert_shield_to_mult':
            mult += baseShield * value
            break
          case 'consume_all_shield_for_mult':
            if (recipeId === 'bifang') break
            mult += baseShield * value
            baseShield = 0
            break
          case 'weaken_enemy_and_curse':
            next.weak = true
            curse += value
            break
          case 'eldritch_mult':
            mult += value * axes.filter((r) => valid(r) && hasGenus(r, 'eldritch')).length
            break
          case 'pierce':
            pierce = true
            break
        }
      }
      partBeat(steps, state, reel, n, beforeBeat, { baseAttack, baseShield, mult })
    }
    if (trace) {
      const extra = [
        triggers > 1 ? '重演×' + triggers : '',
        taiji ? '太极+' + taiji : '',
        factor === 1 ? '' : '攻盾×' + brief(factor),
        pathBonus !== 1 ? '地脉×' + pathBonus : '',
      ].filter(Boolean)
      trace.attack.push(
        part.name +
          (extra.length ? '（' + extra.join('、') + '）' : '') +
          '　攻 ' +
          (baseAttack - prior.baseAttack) +
          '　盾 ' +
          (baseShield - prior.baseShield) +
          (mult === prior.mult ? '' : '　倍率 +' + brief(mult - prior.mult)) +
          (prior.xMult === xMult ? '' : '　增幅 ×' + brief(xMult / prior.xMult)),
      )
      if (selfDamage > prior.selfDamage)
        trace.cost.push(part.name + '自损　−' + (selfDamage - prior.selfDamage))
    }
  }
  if (!shadow) {
    xMult *= rootFactor(state, formation, source)
    healing += rootHealing(state)
  }
  let extraDamage = 0
  if (pure.includes('wood')) {
    next.draws++
    next.singleDiscount++
    trace?.attack.push('纯木 · 下回多抽 1 张，随机 1 张减费')
  }
  if (pure.includes('bird')) {
    next.spins++
    trace?.attack.push('纯羽禽 · 下回合转数 +1')
  }
  if (pure.includes('deity')) {
    next.energy++
    trace?.attack.push('纯神魔 · 下回灵气 +1')
  }
  if (pure.includes('earth') && duel.shieldCap !== null) {
    duel.shieldCap++
    trace?.attack.push('纯土 · 盾倍率上限 +1')
  }
  if (pure.includes('scale')) {
    baseShield = Math.floor(baseShield * 1.25)
    const stacks = Math.floor(baseShield / 20) / 10
    mult += stacks
    trace?.attack.push('纯鳞虫 · 基础盾 ×1.25，倍率 +' + stacks)
  }
  if (has('shellDrum') && duel.bodyGuard && (state.spinsLeft || spell.freeSpin)) {
    const drum = Math.floor(baseShield * 0.45)
    baseAttack += drum
    trace?.attack.push('鼍皮鼓 · 盾转攻 +' + drum)
  }
  if (has('ash') && spell.discards >= 2) {
    extraDamage += 35
    trace?.attack.push('烬羽扇 · 穿盾 35')
  }
  const shatter = has('featherKnife') && duel.interrupted
  if (shatter) {
    extraDamage += 28
    trace?.attack.push('分水刃 · 碎盾，真伤 28')
  }
  if (has('die') && !pinned.length && !state.spinsLeft && !spell.freeSpin) {
    pierce = true
    mult += 0.8
    trace?.attack.push('六博骨骰 · 穿盾，倍率 +0.8')
  }
  const factor = (name: string, n: number) => {
    source(name, n)
    xMult *= n
  }
  if (!shadow) {
    if (resonates(state.relics, 'atlas')) factor('轩辕定图', 1.25)
    if (resonates(state.relics, 'bastion') && duel.bodyGuard) {
      baseShield += 18
      trace?.attack.push('昆仑镇海 · 基础盾 +18')
    }
    if (resonates(state.relics, 'cinder') && spell.discards) {
      extraDamage += 30
      trace?.attack.push('焚羽分江 · 穿盾 30')
    }
  }
  const harmony = attuned(reels)
  if (harmony) factor('天人感应', 1.15)
  if (enemyId === 'chaos' && kind === 'custom' && !shadow) factor('自创破沌', 1.3)
  if (pure.includes('eldritch')) {
    factor('纯诡异', 1.25)
    selfDamage += 4
    trace?.cost.push('纯诡异 · 自损　−4')
  }
  if (has('mirror') && (kind === 'mixed' || kind === 'custom'))
    factor('百相鉴', 1.09 ** new Set(axes.filter(valid).map((r) => currentPart(r).genus)).size)
  if (flow.gears) factor('鲁班连心轴', 1.2)
  if (has('remnant') && axes.some((r) => state.sharedParts?.includes(currentPart(r).id)))
    factor('旧我残魂', 1.35)
  if (has('reliquary')) factor('混沌百宝鉴', 1.22 ** (state.melted ?? 0))
  if (has('thorn') && state.hp * 2 < state.maxHp) factor('荆棘冠', selfDamage ? 1.6 : 1.36)
  if (recipeId === 'fenghuang') {
    const count = axes.filter((r) => valid(r) && hasElement(r, 'fire')).length
    extraDamage += 45 + count * 12
    healing += count * 2
    trace?.attack.push('凤凰 · ' + count + ' 火，灼烧 ' + (45 + count * 12))
  }
  if (recipeId === 'bifang') {
    mult += baseShield * 0.12
    extraDamage += 2 * baseShield
    trace?.attack.push('毕方 · 燃盾 ' + baseShield + '　倍率 +' + brief(baseShield * 0.12))
    baseShield = 0
  }
  if (rebel) {
    pierce = true
    factor('穷奇 · 诡异', 1.22 ** axes.filter((r) => valid(r) && hasGenus(r, 'eldritch')).length)
  }
  if (pure.includes('beast')) {
    trace?.attack.push('纯血走兽　基础攻 ×1.15，向下取整')
    baseAttack = Math.floor((baseAttack * 115) / 100)
  }
  const metal = pure.includes('metal')
  if (metal) {
    const shred = Math.floor((baseAttack * 15) / 100)
    extraDamage += shred
    trace?.attack.push('纯金 · 无视半盾，破甲 +' + shred)
  }
  if (pure.includes('fire')) {
    const burn = Math.floor(baseAttack * 0.8)
    extraDamage += burn
    trace?.attack.push('纯火 · 穿盾灼烧 +' + burn)
  }
  const thunder =
    20 * axes.filter((r) => valid(r) && hasEnchant(r.slots[r.currentIndex], 'thunder_seal')).length +
    (shadow ? 0 : 10 * axes.filter((r) => relay(state, r, 'thunder_seal')).length)
  if (thunder) {
    extraDamage += thunder
    trace?.attack.push('玄雷印 · 穿盾雷伤 +' + thunder)
  }
  const spirit = kind === 'spirit' || kind === 'custom'
  for (const id of state.relics) {
    if ((id === 'xuanyuan' && (spirit || kind === 'pure')) || (id === 'scroll' && spirit)) {
      xMult *= relics[id].xMult ?? 1
      source(relics[id].name, relics[id].xMult ?? 1)
    }
  }
  // In the campaign Qiongqi can see through a painted disguise. An
  // actual eldritch body part (including a dual-genus mutation) still works.
  const evil = axes.some((r) => {
    if (!valid(r)) return false
    if (!state.campaign || enemyId !== 'qiongqi') return hasGenus(r, 'eldritch')
    const part = currentPart(r)
    return part.genus === 'eldritch' || part.extraGenus === 'eldritch'
  })
  if (enemyId === 'qiongqi' && (evil || kind === 'mixed')) {
    xMult *= 1.8
    source('惩善', 1.8)
  }
  const time =
    enemyId !== 'zhuyin' || awake || rebel ? 1 : state.daylight ? bossRules.dayDamage : bossRules.nightDamage
  source('昼夜', time)
  if (!shadow) source(duel.guarded ? '敌方护体' : '五行克制', duel.factor)
  xMult *= time * (shadow ? 1 : duel.factor)
  if (enemyId === 'zhuyin' && !awake) shieldX = state.daylight ? 0 : bossRules.nightShield
  mult = Number(mult.toFixed(6))
  xMult = Number(xMult.toFixed(6))
  if (pure.includes('water')) {
    shieldX *= 1.35
    trace?.attack.push('纯水 · 总盾 ×1.35')
  }
  if (recipeId === 'xuanwu') {
    shieldX *= 2
    trace?.attack.push('玄武 · 总盾 ×2，反震六成')
  }
  let trueDamage =
    extraDamage +
    Math.round(((recipeId === 'yinglong' ? Math.round(baseAttack * 0.4) * 2 : 0) + state.curse) * time)
  // Round final damage to the nearest integer: 122 × 5.8 × 1.3 → 920.
  const hit = () => Math.round(baseAttack * mult * xMult + 1e-8) + trueDamage
  const shieldMult = shadow ? mult : Math.min(mult, duel.shieldCap ?? mult)
  const guard = (hit: number) =>
    Math.floor(
      (baseShield * shieldMult + (talent === 'armor' ? Math.floor(hit * talentBonus.armor) : 0)) * shieldX +
        1e-8,
    )
  if (recipeId === 'xuanwu') trueDamage += Math.round(guard(0) * 0.6)
  const lawMet =
    state.law === 'shield' ? guard(hit()) >= bossRules.lawShield : state.law === 'cycle' && kind === 'cycle'
  if (lawMet) {
    xMult *= 2
    source('奉律', 2)
  }
  const reflected = !!(
    !shadow &&
    enemyId === 'chaos' &&
    state.stage > 1 &&
    recipeId &&
    state.memorized?.includes(recipeId) &&
    !duel.interrupted
  )
  if (!shadow) {
    const mistimed = offBeat(state, kind)
    const terrainFactor =
      reflected || mistimed ? 0.2 : awake || rebel ? 1 : pressureFactor(state, lawMet, duel.interrupted, kind)
    source(reflected ? '古方镜反' : mistimed ? '失拍' : '场地法则', terrainFactor)
    if (mistimed)
      trace?.attack.push(
        '镜律 · ' + (state.turn % 2 ? '须留 1 灵气' : '须用尽剩余转数') + '，普通伤害仅余两成',
      )
    if (reflected) trace?.attack.push('镜反 · 旧方普通伤害仅余两成，同形锁不止反击，双克可破')
    xMult *= terrainFactor
  }
  const grounded =
    !shadow && !reflected && state.campaign && enemyId === 'chaos' && state.stage > 1 && anchored(state)
  const stunned = awake || grounded || lawMet || (!shadow && duel.interrupted)
  const full = hit()
  // Keep armour conversion even on the turn that banks the strike.
  const shield =
    guard(full) + (shadow ? 0 : (state.crossTurn?.storedShieldBonus ?? 0)) + (flow.storm ? 60 : 0)
  if (flow.hold) trueDamage = 0
  trueDamage += flow.storm
  const damage = (flow.hold ? 0 : full) + flow.storm
  if (flow.storm) trace?.attack.push('五德天劫　真伤 +' + flow.storm + '　盾 +60')
  if (talent === 'armor') trace?.attack.push('铜皮铁骨 · 护盾 +' + (shield - guard(0)))
  const added =
    enemyId === 'qiongqi' && !evil && (kind === 'pure' || recipeId === 'fuzhu' || recipeId === 'yinglong')
      ? Math.floor(damage * 0.4)
      : 0
  const enemyShield = shatter ? 0 : state.enemyShield - devoured + added
  const cover = metal ? Math.floor(enemyShield / 2) : enemyShield
  // Redistribute existing damage only after multiplying it. Damage that
  // already pierces (e.g. 玄雷印) should not count twice.
  if (talent === 'pierce' && !pierce) {
    const bypass = Math.floor((damage - trueDamage) * talentBonus.pierce)
    trueDamage += bypass
    trace?.attack.push('破甲穿云 · 普通伤害中 ' + bypass + ' 转为穿盾')
  }
  const blocked = pierce ? 0 : Math.min(cover, damage - trueDamage)
  if (flow.hold) flow.stored = (state.crossTurn?.storedMult ?? 0) + mult * spell.hold!
  if (has('cauldron') && (flow.hold || (damage > 0 && blocked === damage))) flow.stored += 1.2
  flow.stored = Number(flow.stored.toFixed(6))
  if (flow.stored) trace?.attack.push('下次出击　封气 +' + brief(flow.stored))
  const pivot =
    state.campaign && enemyId === 'xingtian' && state.stage === 1 ? Math.floor(state.enemyMaxHp / 2) : 0
  const floor = shadow ? 0 : Math.max(phaseFloor(state), duel.ward, pivot)
  const terrain =
    shadow || awake
      ? { recoil: 0, volleys: 0 }
      : pressure(state, { damage, kind, evil, lawMet, counters: duel.advantage.length })
  if (reflected) terrain.recoil += 12
  if (duel.auraGuard && terrain.recoil) {
    terrain.recoil = Math.ceil(terrain.recoil / 2)
    trace?.attack.push('锁象 · 场地反伤减半')
  }
  if (duel.wingGuard && terrain.volleys && !stunned && damage - blocked < state.enemyHp)
    trace?.attack.push('锁翼 · 抵消一段追击')
  if (trueDamage) trace?.attack.push((talent === 'pierce' ? '合计穿盾真伤　' : '穿盾真伤　+') + trueDamage)
  if (blocked) trace?.attack.push('敌方护盾吸收　−' + blocked)
  if (floor && damage - blocked > state.enemyHp - floor)
    trace?.attack.push('护心或换相　敌方至少保留 ' + floor + ' 气血')
  selfDamage += terrain.recoil
  const receipt: Omit<Preview, 'clash'> = {
    steps,
    flow,
    attuned: harmony,
    reflected,
    formation,
    baseAttack,
    baseShield,
    mult,
    xMult,
    damage,
    shield,
    healing,
    waterHealing: 0,
    selfDamage,
    devoured,
    trueDamage,
    hpDamage: floor ? Math.min(damage - blocked, Math.max(0, state.enemyHp - floor)) : damage - blocked,
    enemyShieldAfter: enemyShield - blocked,
    stunned,
    lawMet,
  }
  const result: Preview = { ...receipt, clash: project(state, duel, receipt, next.weak, floor, terrain) }
  // A stopped, interrupted or lethal response isn't a full block. Apply
  // the heal after projection so it cannot pay the cost of the attack.
  if (
    (pure.includes('water') || state.climate === 'water') &&
    result.clash.incoming > 0 &&
    result.clash.loss === 0 &&
    result.clash.hpAfter > 0
  ) {
    result.waterHealing = 3
    result.healing += result.waterHealing
    result.clash.hpAfter = Math.min(state.maxHp, result.clash.hpAfter + 3)
    trace?.attack.push((state.climate === 'water' ? '大泽' : '纯水') + ' · 全挡回春 +3')
  }
  finishSteps(state, result)
  return { result, next, curse }
}

export function preview(state: BattleState, trace?: Breakdown): Preview {
  if (state.enemyId === 'fox') {
    const projected = structuredClone(state)
    const before = projected.hp
    charm(projected, [])
    if (projected.hp !== before) trace?.cost.push('魅惑落槽　−' + (before - projected.hp))
    return resolveAttack(projected, false, trace).result
  }
  return resolveAttack(state, false, trace).result
}
