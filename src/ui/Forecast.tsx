import { cards } from '../data'
import { bloodCost, sealCost, pressureHint, taxRate } from '../engine/pressure'
import { combatReducer, preview, type BattleState } from '../engine/combatReducer'
import { arcanaHint } from './arcanaPreview'

const sign = (n: number) => (n > 0 ? '+' + n : n < 0 ? '−' + Math.abs(n) : '0')
export function forecast(s: BattleState, index: number) {
  const id = s.hand[index],
    card = cards[id]
  const hint = arcanaHint(s, index)
  if (hint?.denied || card.targetType === 'single_reel' || s.reels[0].blinded) return hint
  // Random rerolls remain uncertain. Show the known cost without revealing the draw.
  if (['gamble', 'tempest', 'remake'].includes(id))
    return { text: (hint?.text ?? card.description) + '　·　落槽后结算', denied: false }
  const base = preview(s)
  function delta(choice?: 'attack' | 'shield') {
    const [after] = combatReducer(s, { type: 'card', index, choice })
    if (after === s) return ''
    if (after.phase === 'lost') return '气运耗尽'
    const q = preview(after)
    return (
      '伤害 ' +
      base.hpDamage +
      ' → ' +
      q.hpDamage +
      '　盾 ' +
      base.shield +
      ' → ' +
      q.shield +
      '　气运 ' +
      sign(base.clash.hpAfter - s.hp) +
      ' → ' +
      sign(q.clash.hpAfter - s.hp)
    )
  }
  const text = id === 'gather' ? '攻　' + delta('attack') + '\n盾　' + delta('shield') : delta()
  return text ? { text: (hint ? hint.text + '\n' : '') + text, denied: false } : hint
}
export function Ledger({ state: s, type }: { state: BattleState; type: 'cost' | 'attack' }) {
  const trace = { attack: [] as string[], cost: [] as string[] }
  const p = preview(s, trace),
    c = p.clash,
    tax = bloodCost(s)
  if (c.pierce) trace.cost.push('敌方反击穿盾　−' + c.pierce)
  if (c.loss > c.pierce) trace.cost.push('反击与追击未挡　−' + (c.loss - c.pierce))
  const stamp = p.formation.recipeId === 'baize' ? 0 : sealCost(s, c.advantage.length)
  if (stamp) trace.cost.push('劫印 · 转尽　−8')
  if (c.recoil > tax + stamp) {
    const title =
      s.enemyId === 'chaos' && s.stage > 1
        ? '镜映 · 同位同形'
        : s.enemyId === 'luwu'
          ? '违背律令'
          : pressureHint(s).split(' · ')[0]
    trace.cost.push(title + '　−' + (c.recoil - tax - stamp))
  }
  if (tax) trace.cost.push('第 3 张起反噬 ' + tax / taxRate + ' 次　−' + tax)
  if (p.healing) {
    const landed = Number(
      trace.cost
        .find((row) => row.startsWith('魅惑落槽'))
        ?.split('−')
        .pop() ?? 0,
    )
    const actual = Math.min(p.healing, s.maxHp - s.hp + landed + p.selfDamage)
    trace.cost.push('回春　+' + actual + (actual < p.healing ? '　溢出 ' + (p.healing - actual) : ''))
  }
  if (c.hpAfter > Math.min(s.maxHp, s.hp + p.healing - p.selfDamage) - c.loss && c.hpAfter > 0)
    trace.cost.push('补天石续命')
  return (
    <div
      role="status"
      className={'ledger ledger-' + type + (type === 'attack' && trace.attack.length > 8 ? ' long' : '')}
    >
      <b>{type === 'cost' ? '气运收支' : '本击明细'}</b>
      <div className="charges">
        {trace[type].map((line, i) => (
          <div key={i}>{line}</div>
        ))}
      </div>
      {type === 'cost' && (
        <div>
          敌招 {c.incoming}　·　抵御 {c.blocked}
          {p.stunned ? '　已破招' : ''}
        </div>
      )}
      <strong>
        {type === 'cost'
          ? '合计气运 ' + sign(c.hpAfter - s.hp) + '　余 ' + c.hpAfter + ' / ' + s.maxHp
          : p.baseAttack +
            ' × ' +
            Number(p.mult.toFixed(3)) +
            ' × ' +
            Number(p.xMult.toFixed(3)) +
            '　穿盾后 ' +
            p.hpDamage +
            (p.hpDamage > s.enemyHp ? '　溢出 ' + (p.hpDamage - s.enemyHp) : '')}
      </strong>
    </div>
  )
}
