import { director } from '../fx/director'
import { useEffect, useRef, useState } from 'react'
import { combatReducer, createBattle, type BattleAction, type BattleState } from '../engine/combatReducer'
import { Battle } from './Battle'
import { animate, quiet, type Motion } from './motion'
import { sound } from './audio'
import { Corners, partArt } from './Art'
import './teaching.css'

const steps = [
  ['唤醒本命兽', '点击或下拉右侧转轮，也可按空格。首、躯、尾将拼成你的本命兽。'],
  ['看清这一击', '狌狌属火，偷袭 36。鱼尾属水，克火。左侧预演伤害 30、护盾 48，足够抵御本次反击。'],
  ['留下克敌部位', '点亮鱼尾上的锁魂钉，保住水系部位。'],
  ['留下克敌部位', '再转一次。鱼尾会留在原位，只重转首轴与躯轴。'],
  ['拨一格，改天命', '现在只能挡 26，出击会损失 10 气运。点「拨云见日」，首轴前拨一格，换成鹿首。'],
  ['造化成形', '鹿首与鱼尾双克火，偷袭中断。夫诸降世，伤害升到 104。点击「出击」！'],
  ['初通造化', '对战时点五行钮查生克。回到标题后，点左下角「玩法指引」重温锁轴与游历法则。'],
]
function training() {
  const s = createBattle({ seed: 143, enemyId: 'xingxing' })
  s.intent.attack = 36
  s.enemyMaxHp = s.enemyHp = 100
  return s
}
export function Tutorial({ exit, speed, simple }: { exit: () => void; speed: number; simple: boolean }) {
  const [battle, set] = useState(training)
  const [step, move] = useState(0)
  const [display, show] = useState<{ state: BattleState; motion: Motion }>()
  const busy = useRef(false)
  const alive = useRef(true)
  useEffect(
    () => () => {
      alive.current = false
    },
    [],
  )
  async function act(action: BattleAction) {
    if (busy.current) return
    const allowed =
      action.type === 'spin'
        ? step === 0 || step === 3
        : action.type === 'lock'
          ? step === 2 && action.reel === 2
          : action.type === 'card'
            ? step === 4 && action.index === 2 && action.reel === 0 && action.direction === -1
            : action.type === 'attack' && step === 5
    if (!allowed) return
    const [next, events] = combatReducer(battle, action)
    if (next === battle) return
    busy.current = true
    await animate(
      battle,
      next,
      events,
      (motion, state) => {
        if (alive.current) show({ motion, state })
      },
      (...args) => {
        if (alive.current) sound(...args)
      },
      speed,
      { fx: director, action },
    )
    if (!alive.current) return
    set(next)
    show(undefined)
    move(step + 1)
    busy.current = false
  }
  return (
    <div className={'teaching step-' + step}>
      <header>
        造化初习　·　招摇山
        <button className="skip-guide" onClick={exit}>
          跳过引导　×
        </button>
      </header>
      <main>
        <Battle
          tier={1}
          simple={simple}
          speed={speed}
          state={display?.state ?? battle}
          motion={display?.motion ?? quiet}
          busy={!!display}
          play={act}
          open={() => sound('hover')}
          notify={() => sound('hover')}
          lesson={step}
        />
        {!display && (
          <svg className="lesson-mask" aria-hidden viewBox="0 0 1600 844" preserveAspectRatio="none">
            <mask id="guide-aperture">
              <rect width="1600" height="844" fill="white" />
              {(step === 0 || step === 3) && <ellipse cx="1492" cy="485" rx="107" ry="112" fill="black" />}
              {step === 1 && <rect x="24" y="4" rx="44" width="1552" height="355" fill="black" />}
              {step === 2 && <rect x="997" y="395" rx="18" width="397" height="206" fill="black" />}
              {step === 4 && <rect x="775" y="599" rx="26" width="246" height="242" fill="black" />}
              {step === 5 && <rect x="1398" y="605" width="195" height="115" rx="21" fill="black" />}
            </mask>
            <rect width="1600" height="844" fill="#121720bf" mask="url(#guide-aperture)" />
          </svg>
        )}
        {!display && (
          <section className="lesson-note">
            <Corners />
            <img className="lesson-guide" src={partArt('fox')} alt="" />
            <small>初习　{[1, 2, 3, 3, 4, 5, 5][step]} / 5</small>
            <h2>{steps[step][0]}</h2>
            {steps[step][1]}
            {step === 1 && <button onClick={() => move(2)}>已看清　›</button>}
            {step === 6 && <button onClick={exit}>完成引导</button>}
          </section>
        )}
      </main>
    </div>
  )
}
