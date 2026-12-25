import { Drawer } from './kit'
import { cards } from '../data'
import { sealCost, pressureHint, lawGuard } from '../engine/pressure'
import { cardCost, combatReducer, preview, type BattleState } from '../engine/combatReducer'
import { arcanaHint } from './arcanaPreview'

const sign = (n: number) => (n > 0 ? '+' + n : n < 0 ? '−' + Math.abs(n) : '0')
export function forecast(s: BattleState, index: number) {
  const card = cards[s.hand[index]],
    id = card.scriptKey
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
    const lines: string[] = []
    const diff = (label: string, a: number, b: number) => {
      if (a !== b) lines.push(label + ' ' + a + '→' + b)
    }
    if (id === 'hibernate' || id === 'unseal')
      diff('封气', s.crossTurn?.storedMult ?? 0, id === 'unseal' ? after.crossTurn.storedMult : q.flow.stored)
    diff('锁魂钉', s.freeLocks, after.freeLocks)
    if (id === 'bind') lines.push('已锁轴攻防 ×' + card.params!.factor)
    diff('转数', s.spinsLeft, after.spinsLeft)
    if (after.hand.length > s.hand.length - 1) lines.push('入手 +' + (after.hand.length - s.hand.length + 1))
    if (after.energy > s.energy) diff('灵气', s.energy, after.energy)
    if (lawGuard(s)) lines.push('陆吾叠盾 +' + lawGuard(s))
    diff('伤害', base.damage, q.damage)
    diff('盾', base.shield, q.shield)
    diff('气运', base.clash.hpAfter, q.clash.hpAfter)
    return lines.join(' · ')
  }
  if (cardCost(s, index) > s.energy)
    return { text: '灵气不足 · 还需 ' + (cardCost(s, index) - s.energy), denied: true }
  const text = id === 'gather' ? '攻势　' + delta('attack') + '\n守势　' + delta('shield') : delta()
  return text
    ? { text: (hint ? hint.text + '\n' : '') + text, denied: false }
    : (hint ?? { text: card.description, denied: false })
}
export function Ledger({ state: s, type }: { state: BattleState; type: 'cost' | 'attack' }) {
  const trace = { attack: [] as string[], cost: [] as string[] }
  const p = preview(s, trace),
    c = p.clash
  if (c.pierce) trace.cost.push('敌方反击穿盾　−' + c.pierce)
  if (c.loss > c.pierce) trace.cost.push('反击与追击未挡　−' + (c.loss - c.pierce))
  const stamp = p.formation.recipeId === 'baize' ? 0 : sealCost(s, c.advantage.length)
  const stampPaid = Math.min(c.recoil, c.auraGuard ? Math.ceil(stamp / 2) : stamp)
  if (stampPaid) trace.cost.push('劫印 · 转尽　−' + stampPaid)
  if (c.wingGuard) trace.cost.push('锁翼 · 可拦截一段追击')
  if (c.auraGuard) trace.cost.push('锁象 · 场地反伤减半')
  if (c.reduced) trace.cost.push('纯土 · 减免 ' + c.reduced)
  if (c.recoil > stampPaid) {
    const title =
      s.enemyId === 'chaos' && s.stage > 1
        ? p.reflected
          ? '镜映 · 同形与旧方'
          : '镜映 · 同位同形'
        : s.enemyId === 'luwu'
          ? '违背律令'
          : pressureHint(s).split(' · ')[0]
    trace.cost.push(title + '　−' + (c.recoil - stampPaid))
  }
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
    <Drawer
      data-lines={trace[type].length}
      data-dense={trace[type].length >= (type === 'cost' ? 6 : 17) || undefined}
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
    </Drawer>
  )
}
