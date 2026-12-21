import { lawGuard } from '../engine/pressure'
import { cards, parts } from '../data'
import { findOffering } from '../engine/controls'
import type { BattleState } from '../engine/battleTypes'
import { available, valid } from '../engine/evaluator'

// A risk card must not reveal the future random draw. Only 窥星定轨 grants
// that information, via the real action reducer in the target selector.
export function arcanaHint(s: BattleState, index: number) {
  const card = cards[s.hand[index]]
  if (!card) return
  const id = card.scriptKey
  if (id === 'wild' && s.campaign) return { text: '本场耗尽 · 多处百搭只计一克', denied: false }
  const n = (key: string) => Number(card.params![key])
  const deny = (text: string) => ({ text, denied: true })
  const allow = (text: string) => ({ text, denied: false })
  const top = s.discardPile.at(-1)
  const canRoll = s.reels.some(
    (r) => r.unlocked && !r.brokenTurns && !r.locked && r.slots.some((slot) => !slot.tempDisabledTurns),
  )
  switch (id) {
    case 'unseal':
      return s.crossTurn?.storedMult ? allow(card.description) : deny('须先封气')
    case 'hibernate':
      return s.spell.hold ? deny('已经蛰伏') : allow(card.description)
    case 'alchemy':
      return s.reels.some((r) => available(r) && parts[r.slots[r.currentIndex].partId].tier === 'junk')
        ? allow(card.description)
        : deny('没有正面废槽')
    case 'pebble':
      return allow(card.description)
    case 'bellCast':
      if (s.spell.bellAxis) return deny('本回合已敲钟')
      return s.reels.some((r) => valid(r) && r.locked)
        ? allow('锁定部位将额外结算一次')
        : deny('先锁定一根有效轴')
    case 'foxGuide':
      return s.reels.some(valid) ? allow('优先催化进度比例最高的分支') : deny('缺少有效部位')
    case 'etch':
      return s.spell.etchedUid ? deny('本回合已留影') : allow('下回合锁回原槽，封轴或吞槽可阻断')
    case 'kinVow':
      if (!s.reels.slice(0, 3).some(valid)) return deny('首躯尾均已失效')
      return allow(s.hp <= n('blood') ? '警告 · 结契将耗尽气运' : '每个参战核心槽永久攻 +' + n('attack'))
    case 'starMap':
      return s.spell.invert
        ? deny('本回合已逆转')
        : allow(s.reversed ? '逆转后按正序结算' : '逆转后按倒序结算')
    case 'marrow':
      return allow(
        s.hp <= n('blood')
          ? '警告 · 献血将耗尽气运'
          : '献血后气运 ' + (s.hp - n('blood')) + ' · 强化带入下一战',
      )
    case 'ransom': {
      const amount = Math.min(s.enemyShield + s.intent.shield + lawGuard(s), n('cap'))
      return amount
        ? allow('夺盾 ' + amount + '　·　基础攻 +' + Math.ceil(amount / 2))
        : deny('敌方当前与下招均无护盾')
    }
    case 'furnace': {
      const burned = s.hand.at(index === s.hand.length - 1 ? -2 : -1)
      return burned
        ? allow('焚去' + cards[burned].name + '　·　灵气 +' + (cards[burned].cost + n('bonus')))
        : deny('需有另一张手牌')
    }
    case 'escrow': {
      const saved = Math.min(n('limit'), s.spinsLeft)
      return saved ? allow('下回合　灵气 +' + saved + '　抽牌 +' + saved) : deny('没有可留至下回合的转数')
    }
    case 'tempest':
      if (!canRoll) return deny('需有能转动的轴')
      return allow(
        (s.hp <= n('blood') * n('count')
          ? '危险 · 气运可能耗尽'
          : '最多损失 ' + n('blood') * n('count') + ' 气运') + ' · 腐骨另计',
      )
    case 'abdicate': {
      const shift = Math.ceil((s.intent.attack * n('part')) / n('total'))
      return s.intent.attack
        ? allow('本次反击降至 ' + (s.intent.attack - shift) + '　敌盾 +' + shift)
        : deny('本次无反击伤害')
    }
    case 'spoil':
      return allow('本次断轴 · 下回合自行恢复')
    case 'almanac':
      return s.reels.filter((r) => available(r) && !r.locked).length >= 2
        ? allow('选择保留轴，预见其余轴的落点')
        : deny('需要至少两根可转动轴')
    case 'ransomStone': {
      const source = findOffering(s)
      return source
        ? allow('吞下' + parts[source.slot.partId].name + ' · 永久攻盾各 +' + n('full'))
        : top
          ? allow('耗尽' + cards[top].name + ' · 永久攻盾各 +' + n('small'))
          : deny('没有废槽或弃牌可供献祭')
    }
    case 'pledge':
      return (s.spell.bank?.energy ?? 0) < 0
        ? deny('本回合已预支灵气')
        : allow('下回合灵气 −' + n('debt') + ' · 斩杀则下战偿还')
    case 'eclipse':
      return s.intent.attack === s.intent.shield
        ? deny('反击与护盾相等')
        : allow('反击改为 ' + s.intent.shield + '　将获敌盾 ' + s.intent.attack)
    case 'gamble':
      if (s.spinsLeft || s.spell.freeSpin) return deny('先用尽转数与免费重转')
      if (!canRoll) return deny('需有能转动的轴')
      return allow(
        s.hp <= n('blood') ? '危险 · 失手将耗尽气运' : '失手损失 ' + n('blood') + ' 气运 · 腐骨另计',
      )
    case 'mirage':
      return top ? allow('取回' + cards[top].name + ' · 本回合零费') : deny('弃牌堆为空')
    case 'tide': {
      const count = s.reels.filter((r) => r.locked).length
      return count
        ? allow('解除 ' + count + ' 轴　·　基础盾 +' + count * n('shield'))
        : deny('先锁定至少一轴')
    }
  }
}
