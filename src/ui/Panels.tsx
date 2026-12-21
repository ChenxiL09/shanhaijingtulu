import { Workshop, Talents } from './Roots'
import type { Legacy, Gear } from '../engine/legacy'
import type { JourneyAction } from '../engine/journey'
import { art, wheelKey } from './artSource'
import { useState } from 'react'
import {
  CircleCheck,
  Clock3,
  Dices,
  LockKeyhole,
  Moon,
  Sparkles,
  Sunrise,
  Swords,
  Volume2,
  Wind,
  X,
} from 'lucide-react'
import { cards, enemies, parts, relics, machines, axisNames, trials, tierNames } from '../data'
import type { BattleState } from '../engine/battleTypes'
import type { JourneyConfig, JourneyState } from '../engine/journey'
import { CardFace, PartInfo, type Panel } from './Battle'
import { Corners, partArt } from './Art'
import { RouteMap } from './Journey'
import { Codex } from './Codex'
import { modes, RecordBook, SelectTrial, type Archive, type Path } from './Home'
import { tactics } from '../data/duels'
import { challenges } from '../data/challenges'
import './panels.css'

const titles: Record<Panel, string> = {
  roots: '命星图',
  map: '山海堪舆卷',
  record: '山海战绩',
  choose: '问道三十关',
  deck: '天命牌库',
  discard: '弃牌堆',
  draw: '抽牌堆',
  help: '造化之道',
  settings: '设置',
  start: '再入山海',
  book: '山海异闻录',
  log: '交战记录',
  reels: '本命机匣',
}
type Open = (p: Panel | null) => void
export type Preferences = { mute: boolean; music: boolean; speed: number; motion: boolean }
interface Props {
  legacy: Legacy
  equipment: Record<string, Gear>
  equip: (machine: string, g: Gear) => void
  dispatch: (a: JourneyAction) => void
  panel: Panel
  open: Open
  journey: JourneyState
  restart: (cfg: JourneyConfig) => void
  prefs: Preferences
  change: (p: Partial<Preferences>) => void
  unlocked: number
  route: Path
  stats: Archive
  appoint: (id: string) => void
  home: () => void
  onTitle: boolean
  resume?: () => void
  targetLevel?: number
}

function ReelIndex({ s }: { s: BattleState }) {
  const [tab, select] = useState(0)
  const reel = s.reels[tab]
  return (
    <div className="inventory">
      <div>
        {machines[s.machineId].name}　·　{machines[s.machineId].description}
      </div>
      <div className="tabs">
        {s.reels.map((r, i) => (
          <button className={tab === i ? 'on' : ''} key={r.axis} onClick={() => select(i)}>
            {axisNames[r.axis]}轴 · {r.slots.length}
          </button>
        ))}
      </div>
      <div className="slot-list">
        {reel.slots.map((slot, i) => (
          <div key={slot.uid} className={i === reel.currentIndex && !reel.blinded ? 'current' : ''}>
            <div className="part-tile">
              {!reel.blinded && <img className={'art-' + slot.partId} alt="" src={partArt(slot.partId)} />}
              <span>
                {i + 1} · {reel.blinded ? '盲转' : tierNames[parts[slot.partId].tier]}
              </span>
            </div>
            <div>
              <PartInfo reel={{ ...reel, currentIndex: i }} state={s} />
            </div>
          </div>
        ))}
      </div>
      <div className="tools">
        {s.relics.length
          ? s.relics.map((id) => (
              <div key={id}>
                <b>{relics[id].name}</b>　{relics[id].description}
              </div>
            ))
          : '尚无法宝 · 击败精英或在铸炉寻宝'}
      </div>
    </div>
  )
}

function Guide({ open }: { open: Open }) {
  const pages = [
    [Wind, '转动造化轮', '每回合先转一次，随机拼出本命兽。左侧显示当前攻防，敌方血条的浅色部分是预计损血。'],
    [
      LockKeyhole,
      '锁轴与改命',
      '点轴保留部位。锁首破轻招护体，锁躯解除护盾倍率上限，锁尾防穿盾。再次点选即可解锁。',
    ],
    [
      Sparkles,
      '看五行破敌',
      '金克木，木克土，土克水，水克火，火克金。首躯尾中一轴克敌伤害 ×' +
        tactics.counter +
        '，双克打断反击。游历中百搭只补一克。',
    ],
    [
      Swords,
      '出击',
      '三轴顺着木火土金水可触发相生。游历精英和首领每回合第三张牌起，每张在出击时反噬 8 点气运。',
    ],
  ] as const
  return (
    <div className="learn">
      <div className="instructions">
        {pages.map(([Icon, title, body], i) => (
          <section key={title}>
            <h3>
              <Icon size={30} /> {i + 1} · {title}
            </h3>
            {body}
          </section>
        ))}
      </div>
      <div className="example">
        <img src={art('parts/face')} />
        <img src={art('parts/sheep')} />
        <img src={art('parts/claw')} />
        <div>
          <h3>真灵 · 饕餮</h3>要凑齐人面、羊身、虎爪。已有两件时，锁住它们，重转剩余轴。
          <br />
          打出「聚灵诀」选攻，再出击。敌方有盾时，饕餮会先吞盾转攻。
        </div>
      </div>
      <div className="shortcut">空格　转动　　 数字键　选牌　　 回车　出击　　 Esc　返回</div>
      <div className="tabs">
        <button onClick={() => open('book')}>查看真灵配方</button>
        <button onClick={() => open(null)}>回到游戏</button>
      </div>
    </div>
  )
}

const randomSeed = () => crypto.getRandomValues(new Uint32Array(1))[0]
function Start({ unlocked, restart, route: mode, resume, legacy, equipment, equip }: Props) {
  const [studio, enter] = useState(false)
  const [machineId, choose] = useState('bronze')
  const [trial, level] = useState(0)
  const [seed, setSeed] = useState(() => String(randomSeed()))
  const now = new Date()
  const daily = now.getFullYear() * 10000 + (now.getMonth() + 1) * 100 + now.getDate()
  const dailyRun = mode === 'daily'
  const tower = mode === 'tower'
  const m = dailyRun ? 'bronze' : machineId
  return (
    <div className="begin">
      {studio && (
        <Workshop
          legacy={legacy}
          machine={m}
          gear={equipment[m]}
          close={() => enter(false)}
          save={(g) => {
            equip(m, g)
            enter(false)
          }}
        />
      )}
      <p>
        {tower
          ? '从三轴起步，每四层迎战守关者。战后择路，气运耗尽即止。'
          : dailyRun
            ? '今日共用同一山海之种。以青铜古轮闯三卷，集三印入大荒。'
            : mode === 'sandbox'
              ? '连战狌狌、青丘妖狐、刑天，战间恢复气运。'
              : '混沌吞山，三印散落。踏遍南、西、北三山，在女娲造物坛铭刻三枚残印，方可进入大荒。'}
      </p>
      <div className="machines">
        {Object.values(machines).map((item) => (
          <button
            key={item.id}
            onClick={() => choose(item.id)}
            disabled={dailyRun && item.id !== 'bronze'}
            className={item.id === m ? 'chosen' : ''}
          >
            {m === item.id && (
              <>
                <Corners />
                <CircleCheck />
              </>
            )}
            <img src={art(wheelKey(item.id))} alt="" />
            <strong>{item.name}</strong>
            <span>{item.description}</span>
          </button>
        ))}
      </div>
      <div className="inputs">
        <label>
          山海之种　
          <input
            aria-label="山海之种"
            inputMode="numeric"
            value={dailyRun ? daily : seed}
            disabled={dailyRun}
            onChange={(e) => setSeed(e.target.value.replace(/\D/g, '').slice(0, 10))}
          />
        </label>
        <button disabled={dailyRun} aria-label="随机种子" onClick={() => setSeed(String(randomSeed()))}>
          <Dices />
        </button>
        <label>
          天劫难度　
          <select
            disabled={dailyRun || tower}
            value={dailyRun || tower ? 0 : trial}
            onChange={(e) => level(+e.target.value)}
          >
            <option value="0">初劫之前</option>
            {trials.map((t) => (
              <option value={t.level} key={t.level} disabled={t.level > unlocked}>
                第 {t.level} 重 · {t.name}
                {t.level > unlocked ? '（未解锁）' : ''}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="trial-explain">
        {tower
          ? '四层开翼，八层开天象。'
          : trial && !dailyRun
            ? '累加前序天劫。' + trials[trial - 1].description
            : '每次在当前最高难度达成真结局，可开启下一重天劫。'}
      </div>
      {mode === 'campaign' && (
        <button className="gear-open" onClick={() => enter(true)}>
          {equipment[m] ? '已整备' : '整备机匣'}　·　牌库与轮槽
        </button>
      )}
      <button
        className="confirm"
        disabled={!dailyRun && (!seed || Number(seed) > 4294967295)}
        onClick={() =>
          restart({
            seed: dailyRun ? daily : Number(seed),
            mode: dailyRun ? 'campaign' : mode,
            trial: dailyRun || tower ? 0 : trial,
            machineId: m,
            ...(mode === 'campaign' ? { legacy, gear: equipment[m] } : {}),
          })
        }
      >
        踏入山海
      </button>
      <div className="fine">
        {!dailyRun && (!seed || Number(seed) > 4294967295)
          ? '请输入 0 至 4294967295 的整数'
          : resume
            ? '踏入山海将替换此模式的进度'
            : '不同模式独立存档'}
        {resume && (
          <button className="resume-here" onClick={resume}>
            继续此模式
          </button>
        )}
      </div>
    </div>
  )
}

function Settings({ prefs: p, change, journey: j, open, unlocked, home, onTitle }: Props) {
  return (
    <div className="preferences">
      <div>
        <Volume2 />
        游戏声音<button onClick={() => change({ mute: !p.mute })}>{p.mute ? '已关闭' : '已开启'}</button>
      </div>
      <div>
        <Moon />
        山间琴音<button onClick={() => change({ music: !p.music })}>{p.music ? '已开启' : '已关闭'}</button>
      </div>
      <div>
        <Clock3 />
        演出速度
        <button onClick={() => change({ speed: p.speed === 1 ? 2 : p.speed === 2 ? 4 : 1 })}>
          × {p.speed}
        </button>
      </div>
      <div>
        <Sunrise />
        动态画面<button onClick={() => change({ motion: !p.motion })}>{p.motion ? '完整' : '精简'}</button>
      </div>
      {document.fullscreenEnabled && (
        <div>
          <Wind />
          画面显示
          <button
            onClick={async () => {
              if (document.fullscreenElement) await document.exitFullscreen()
              else await document.documentElement.requestFullscreen()
              open(null)
            }}
          >
            {document.fullscreenElement ? '退出全屏' : '进入全屏'}
          </button>
        </div>
      )}
      <p>
        {!onTitle &&
          '山海之种　' + j.initialSeed + '　·　天劫　' + j.battle.trial + ' / ' + trials.length + '　·　'}
        已解锁　{unlocked} 重
      </p>
      <div className="tabs">
        <button onClick={() => open('help')}>玩法指引</button>
        {!onTitle && <button onClick={home}>保存并回到标题</button>}
      </div>
      <small>进度自动保存在当前浏览器</small>
    </div>
  )
}

export function Panels(props: Props) {
  const { panel, journey: j, open } = props
  const s = j.battle
  const close = () => open(null)
  const title =
    panel === 'start'
      ? modes[props.route]
      : panel === 'map' && j.mode === 'challenge'
        ? '问道 · ' + challenges[j.level - 1].name
        : titles[panel]
  const pile = panel === 'deck' ? s.deck : panel === 'draw' ? [...s.drawPile].sort() : s.discardPile
  return (
    <div className="veil" onClick={close}>
      <div
        role="dialog"
        aria-label={title}
        className={'modal panel-' + panel}
        onClick={(e) => e.stopPropagation()}
      >
        <Corners />
        <button className="close" aria-label="关闭" onClick={close}>
          <X />
        </button>
        <h2>{title}</h2>
        {panel === 'roots' && <Talents j={j} dispatch={props.dispatch} />}
        {panel === 'record' && <RecordBook stats={props.stats} appoint={props.appoint} />}
        {panel === 'choose' && props.resume && (
          <button className="return-trial" onClick={props.resume}>
            继续未完的问道试炼
          </button>
        )}
        {panel === 'choose' && (
          <SelectTrial
            stats={props.stats}
            level={props.targetLevel}
            start={(level) => props.restart({ mode: 'challenge', level, seed: 0 })}
          />
        )}
        {panel === 'map' && (
          <>
            {j.mode === 'campaign' && (
              <p>
                已收集山海残印　{j.seals}　 · 　战胜异兽　{j.wins}
              </p>
            )}
            <RouteMap journey={j} />
          </>
        )}
        {panel === 'log' && (
          <>
            <p>
              {enemies[s.enemyId].name} · {s.intent.description}
            </p>
            <div className="history">
              {!s.log.length ? '尚未出击' : s.log.map((line, i) => <p key={i}>{line}</p>)}
            </div>
          </>
        )}
        {(panel === 'deck' || panel === 'discard' || panel === 'draw') && (
          <>
            <p>
              {pile.length} 张
              {panel === 'draw'
                ? ' · 顺序未揭示'
                : panel === 'discard'
                  ? ' · 本场已消耗 ' + s.exhaustPile.length + ' 张'
                  : ''}
            </p>
            <div className="stack">
              {pile.map((id, i) => (
                <div className="card" key={i}>
                  <CardFace id={id} cost={cards[id].cost} />
                </div>
              ))}
              {!pile.length && '此处暂无牌'}
            </div>
          </>
        )}
        {panel === 'book' && <Codex state={s} />}
        {panel === 'reels' && <ReelIndex s={s} />}
        {panel === 'help' && <Guide open={open} />}
        {panel === 'start' && <Start {...props} />}
        {panel === 'settings' && <Settings {...props} />}
      </div>
    </div>
  )
}
