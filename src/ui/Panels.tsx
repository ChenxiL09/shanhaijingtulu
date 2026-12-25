import { Panel as Sheet, Dialog, Button, Tabs } from './kit'
import { degraded } from '../fx/FxStage'
import type { FxPreferences } from '../fx/quality'
import { relicText } from '../data/equipment'
import { markLine } from '../engine/journey'
import { dailyStatus, dailyFor, dayKey, ruleText, resultLine } from '../engine/daily'
import { Career, Ladder } from './Lineage'
import { useEscape } from './escape'
import { Workshop, Talents } from './Roots'
import type { Legacy, Gear } from '../engine/legacy'
import type { JourneyAction } from '../engine/journey'
import { art, wheelKey } from './artSource'
import { createPortal } from 'react-dom'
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
} from './InkIcons'
import { cards, enemies, parts, relics, machines, axisNames, trials, tierNames } from '../data'
import type { BattleState } from '../engine/battleTypes'
import type { JourneyConfig, JourneyState } from '../engine/journey'
import { CardFace, cardType, PartInfo, type Panel } from './Battle'
import { Corners, partArt, cardArt } from './Art'
import { RouteMap } from './Journey'
import { Codex } from './Codex'
import { Bestiary, modes, RecordBook, SelectTrial, type Archive, type Path } from './Home'
import { Compass } from './Compass'
import { basicGear } from '../engine/legacy'
import { pressureHint } from '../engine/pressure'
import { volumeNames } from '../data/journey'
import { challenges, challengeTitle } from '../data/challenges'
import './panels.css'

import { GeneBook, Sanctuary } from './GeneBook'
const titles: Record<Panel, string> = {
  laws: '游历法则',
  roots: '命星图',
  map: '山海堪舆卷',
  gene: '奇书共赏 · 山海基因签',
  record: '山海战绩',
  choose: challengeTitle,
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
import { SaveTools } from './Saves'
import { Collection } from './Roots'
export type Preferences = FxPreferences & {
  veteran?: boolean
  master?: number
  effects?: number
  mute: boolean
  music: boolean
  speed: number
  motion: boolean
}
interface Props {
  advanced: boolean
  acceptGene: (g: import('../engine/shareCode').Gene, own?: string) => void
  unfinishedCampaign: boolean
  updateLegacy: (l: Legacy) => void
  inspect: boolean
  toggleInspect: () => void
  tutorial: () => void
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
  previous?: JourneyState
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
                <b>{relics[id].name}</b>　{relicText(s.relics, id)}
              </div>
            ))
          : '尚无法宝 · 击败精英或在铸炉寻宝'}
      </div>
    </div>
  )
}

function FieldNotes({ j }: { j: JourneyState }) {
  return (
    <div>
      <h3>
        {j.mode === 'campaign' ? '卷' + '一二三终'[j.act - 1] + ' · ' + volumeNames[j.act - 1] : '山海游历'}
      </h3>
      {j.mode === 'campaign' && <p>{markLine(j, true)}</p>}
      <p>
        <b>三印</b>　击败劫印精英得战印，铸炉交 60 丹或献法宝得工印，在造物坛铭刻坛印。
      </p>
      <p>
        <b>转动</b>　南山普通战按机匣起步。遇精英、首领及西山起的强敌，基础三转减至两转。
      </p>
      <p>
        <b>灵气</b>　精英首回或西北重敌少 1 灵气，效果不叠加。寅支卯粮的欠账可带入下一战。
      </p>
      <p>
        <b>连牌</b>　游历精英和首领战中，每回合第 4 张牌起加收 1 灵气。陆吾第 3 张起每张叠 18 盾，可夺。
      </p>
      <p>
        <b>补给</b>　补天石续命后碎裂，夫诸回春 4 点。问道与三关试炼独立结算，无上述游历压制。
      </p>
      {j.mode === 'campaign' && j.scene === 'battle' && (
        <p className="guard">
          {enemies[j.battle.enemyId].name}　·　
          {pressureHint(j.battle) || enemies[j.battle.enemyId].description}
        </p>
      )}
    </div>
  )
}
function Guide({ open, journey: j, tutorial }: Props) {
  const [more, tab] = useState(false)
  return (
    <div className="learn">
      <div className="tabs">
        <button className={!more ? 'on' : ''} onClick={() => tab(false)}>
          核心三步
        </button>
        <button className={more ? 'on' : ''} onClick={() => tab(true)}>
          进阶规则
        </button>
      </div>
      {more ? (
        <div className="advanced-rules">
          <section>
            <Compass />
            <p>外圈顺生，内星相克。首躯尾一克伤害 ×1.4，双克打断反击。</p>
            <p>锁首破轻招护体，锁躯解除盾倍率上限，锁尾防穿盾，锁翼挡一段追击，锁象减半反伤。</p>
          </section>
          <FieldNotes j={j} />
        </div>
      ) : (
        <div className="guide-steps">
          <article>
            <img src={art('wheel')} />
            <h3>转轮唤兽</h3>看右侧敌人的属性和招式，转出首、躯、尾。左侧预演本轮伤害与护盾。
          </article>
          <article>
            <img src={cardArt('nudge')} />
            <h3>锁轴改命</h3>点选部位可锁定，重转其余轴。差一格时用「拨云见日」切到相邻部位。
          </article>
          <article>
            <img src={art('spirits/taotie')} />
            <h3>造化出击</h3>人面、羊身、虎尾拼成饕餮，出击吞盾转攻。敌人存活才会反击，留意预计损血。
          </article>
        </div>
      )}
      <div className="shortcut">空格　转动　　 数字键　选牌　　 回车　出击　　 Esc　返回</div>
      <div className="tabs">
        <button onClick={tutorial}>新手引导</button>
        <button onClick={() => open('book')}>查看真灵配方</button>
        <button onClick={() => open(null)}>返回</button>
      </div>
    </div>
  )
}

const randomSeed = () => crypto.getRandomValues(new Uint32Array(1))[0]
function Start({ advanced, stats, unlocked, restart, route: mode, resume, legacy, equipment, equip }: Props) {
  const [studio, enter] = useState(false)
  useEscape(80, !!studio, () => enter(false))
  const [machineId, choose] = useState('bronze')
  const [trial, level] = useState(0)
  const [seed, setSeed] = useState(() => String(randomSeed()))
  const daily = dayKey()
  const dailyRun = mode === 'daily'
  const tower = mode === 'tower'
  const m = dailyRun ? 'bronze' : machineId
  const previewKit = (id: string) => {
    const gear = (mode === 'campaign' && equipment[id]) || basicGear(id)
    const deck = mode === 'campaign' ? gear.deck : basicGear().deck
    return (
      <small>
        {[gear.axes.head, gear.axes.body, gear.axes.tail].map((row) => parts[row[0]].name).join(' · ')}
        <br />
        <span className="deck-summary">
          {deck.length}
          {mode !== 'sandbox' ? '+1' : ''}牌　拨{deck.filter((k) => k === 'nudge').length}·锁
          {deck.filter((k) => k === 'lock').length}·聚{deck.filter((k) => k === 'gather').length}·转
          {deck.filter((k) => k === 'respin').length}
        </span>
      </small>
    )
  }
  if (!advanced)
    return (
      <div className="begin novice-start">
        <img src={art(wheelKey('bronze'))} alt="" />
        <h3>青铜古轮</h3>
        <p>{mode === 'sandbox' ? '三战定胜负，直面刑天。' : '自南山出发，沿途收集部位、手牌与法宝。'}</p>
        <button
          className="confirm"
          onClick={() =>
            restart({
              mode: mode === 'sandbox' ? 'sandbox' : 'campaign',
              seed: Number(seed),
              machineId: 'bronze',
              ...(mode === 'campaign' ? { legacy, gear: basicGear() } : {}),
            })
          }
        >
          踏入山海
        </button>
        {resume && (
          <button className="confirm resume-here" onClick={resume}>
            继续此模式
          </button>
        )}
        <div className="fine">
          {resume ? '踏入山海将替换此模式的进度' : '过首卷或完成一局，可整备机匣、挑战问道'}
        </div>
      </div>
    )
  return (
    <div className="begin">
      {studio &&
        createPortal(
          <Workshop
            legacy={legacy}
            machine={m}
            gear={equipment[m]}
            close={() => enter(false)}
            save={(g) => {
              equip(m, g)
              enter(false)
            }}
          />,
          document.querySelector('.game')!,
        )}
      <p>
        {tower ? (
          '从三轴起步，每四层迎战守关者。战后择路，气运耗尽即止。'
        ) : dailyRun ? (
          <span className="daily-edict">
            {ruleText(dailyFor(daily))}　{resultLine(stats.dailyBook?.[daily])}
          </span>
        ) : mode === 'sandbox' ? (
          '连战狌狌、青丘妖狐、刑天，战间恢复气运。'
        ) : (
          '混沌吞山，三印散落。踏遍南、西、北三山，降劫印精英、在铸炉铸印并于造物坛铭刻，方可进入大荒。'
        )}
      </p>
      <div className="machines">
        {Object.values(machines).map((item) => (
          <button
            key={item.id}
            onClick={() => choose(item.id)}
            disabled={dailyRun && item.id !== 'bronze'}
            className={(item.id === m ? 'chosen' : '') + (stats.trials?.[item.id] != null ? ' gilt' : '')}
          >
            {m === item.id && (
              <>
                <Corners />
                <CircleCheck />
              </>
            )}
            <img src={art(wheelKey(item.id))} alt="" />
            <strong>{item.name}</strong>
            {stats.trials?.[item.id] != null ? (
              <em className="recommended">天劫 · {stats.trials[item.id]}</em>
            ) : (
              item.id === 'bronze' && <em className="recommended">入门推荐</em>
            )}
            <span>{item.description}</span>
            {previewKit(item.id)}
          </button>
        ))}
      </div>
      {mode !== 'sandbox' && <Career id={m} />}
      <details open={mode !== 'campaign' || undefined}>
        <summary>高级设置　·　山海之种与天劫</summary>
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
            ? '四层开翼，八层开天象，守关任选一颗命星。'
            : trial && !dailyRun
              ? '累加前序天劫。' + trials[trial - 1].description
              : '每次在当前最高难度达成真结局，可开启下一重天劫。'}
        </div>
      </details>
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
            daily: dailyRun,
            mode: dailyRun ? 'campaign' : mode,
            trial: dailyRun || tower ? 0 : trial,
            machineId: m,
            ...(mode === 'campaign' ? { legacy, gear: equipment[m] } : {}),
          })
        }
      >
        踏入山海
      </button>
      {resume && (
        <button className="confirm resume-here" onClick={resume}>
          继续此模式
        </button>
      )}
      <div className="fine">
        {!dailyRun && (!seed || Number(seed) > 4294967295)
          ? '请输入 0 至 4294967295 的整数'
          : resume
            ? '踏入山海将替换此模式的进度'
            : '不同模式独立存档'}
      </div>
    </div>
  )
}

function Settings({
  advanced,
  inspect,
  toggleInspect,
  tutorial,
  prefs: p,
  change,
  journey: j,
  open,
  unlocked,
  home,
  onTitle,
}: Props) {
  return (
    <div className="preferences">
      <div className="veteran-row">
        <span>
          老手模式<small>立即解锁全部玩法与高级选项</small>
        </span>
        <button
          className="veteran"
          aria-label="老手模式"
          role="switch"
          aria-checked={!!p.veteran}
          onClick={() => change({ veteran: !p.veteran })}
        >
          {p.veteran ? '已开启' : '开启老手模式'}
        </button>
      </div>
      <div>
        <Volume2 />
        游戏声音<button onClick={() => change({ mute: !p.mute })}>{p.mute ? '已关闭' : '已开启'}</button>
      </div>
      {(['master', 'effects'] as const).map((key, i) => (
        <div key={key}>
          <Volume2 />
          <label htmlFor={key}>{i ? '音效' : '主'}音量</label>
          <input
            type="range"
            id={key}
            value={p[key] ?? 100}
            onChange={(e) => change({ [key]: Number(e.target.value) })}
          />
          <output>{p[key] ?? 100}%</output>
        </div>
      ))}
      <div>
        <Moon />
        山间琴音<button onClick={() => change({ music: !p.music })}>{p.music ? '已开启' : '已关闭'}</button>
      </div>
      <div>
        <Clock3 />
        演出速度
        <button
          onClick={() => change({ speed: p.speed === 1 ? 1.5 : p.speed === 1.5 ? 2 : p.speed === 2 ? 4 : 1 })}
        >
          × {p.speed}
        </button>
      </div>
      <div>
        <Sunrise />
        动态画面<button onClick={() => change({ motion: !p.motion })}>{p.motion ? '完整' : '精简'}</button>
      </div>
      <div>
        <Sunrise />
        画质 {degraded && <small role="status">{degraded}</small>}
        <select
          aria-label="画质"
          value={p.quality ?? 'auto'}
          onChange={(e) => change({ quality: e.target.value as Preferences['quality'] })}
        >
          <option value="auto">自动</option>
          <option value="high">高</option>
          <option value="medium">中</option>
          <option value="low">低</option>
        </select>
      </div>
      <div>
        <Wind />
        <label htmlFor="shake">震屏强度</label>
        <input
          id="shake"
          type="range"
          min="0"
          max="100"
          value={p.shake ?? 100}
          onChange={(e) => change({ shake: Number(e.target.value) })}
        />
        <output>{p.shake ?? 100}%</output>
      </div>
      <div>
        <Clock3 />
        总是播放完整演出
        <button role="switch" aria-checked={!!p.fullFx} onClick={() => change({ fullFx: !p.fullFx })}>
          {p.fullFx ? '已开启' : '已关闭'}
        </button>
      </div>
      <div>
        <Wind />
        鉴物模式
        <button aria-pressed={inspect} onClick={toggleInspect}>
          {inspect ? '已开启' : '已关闭'}
        </button>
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
      {advanced && (
        <p>
          {!onTitle &&
            '山海之种　' + j.initialSeed + '　·　天劫　' + j.battle.trial + ' / ' + trials.length + '　·　'}
          已解锁　{unlocked} 重
        </p>
      )}
      <div className="tabs">
        <button onClick={() => open('help')}>玩法指引</button>
        <button onClick={tutorial}>新手引导</button>
        {!onTitle && <button onClick={home}>保存并回到标题</button>}
      </div>
      <SaveTools />
    </div>
  )
}

function FilteredStack({ pile }: { pile: string[] }) {
  const [filters, set] = useState(['', '', ''])
  const labels: Record<string, string> = {
    starter: '初始',
    common: '普通',
    rare: '稀有',
    special: '特殊',
    uncommon: '罕见',
    legendary: '传说',
  }
  const keys = (id: string) => [
    String(cards[id].cost) + ' 费',
    labels[cards[id].rarity] ?? cards[id].rarity,
    cardType(id),
  ]
  const result = pile.filter((id) => filters.every((v, i) => !v || v === keys(id)[i]))
  return (
    <>
      <div className="stack-filters">
        {['费用', '稀有度', '类型'].map((label, i) => (
          <Tabs key={label} aria-label={label}>
            <b>{label}</b>
            {['', ...new Set(pile.map((id) => keys(id)[i]).sort())].map((v) => (
              <button
                key={v}
                aria-pressed={filters[i] === v}
                onClick={() => set(filters.map((f, j) => (i === j ? v : f)))}
              >
                {v || '全部'}
              </button>
            ))}
          </Tabs>
        ))}
      </div>
      <div className="stack">
        {result.map((id, i) => (
          <div className={'card' + (cards[id].upgraded ? ' tempered' : '')} key={id + i}>
            <CardFace id={id} cost={cards[id].cost} />
          </div>
        ))}
        {!result.length && (pile.length ? '没有符合条件的牌' : '此处暂无牌')}
      </div>
    </>
  )
}
export function Panels(props: Props) {
  const { panel, journey: j, open, previous } = props
  const [page, browse] = useState(0)
  const [confirm, ask] = useState<JourneyConfig>()
  const start = (cfg: JourneyConfig) => (props.resume && previous ? ask(cfg) : props.restart(cfg))
  useEscape(70, !!confirm, () => ask(undefined))
  if (confirm && previous)
    return (
      <div className="veil confirm-replace">
        <Dialog>
          <Corners />
          <h2>替换未完进度？</h2>
          <p>
            {modes[props.route]}　·　
            {previous.mode === 'challenge'
              ? '第 ' + previous.level + ' 关'
              : previous.mode === 'tower'
                ? '第 ' + previous.floor + ' 层'
                : volumeNames[previous.act - 1] + ' 第 ' + previous.step + ' 站'}
            　·　{previous.wins} 胜　气运 {previous.battle.hp}
          </p>
          <p>重开后，本局的卡牌、天赋与战斗进度将被覆盖。</p>
          <Tabs>
            <Button tone="Ghost" autoFocus onClick={() => ask(undefined)}>
              返回
            </Button>
            <Button tone="Danger" className="destructive" onClick={() => props.restart(confirm)}>
              确认覆盖
            </Button>
          </Tabs>
        </Dialog>
      </div>
    )
  const s = j.battle
  const close = () => open(null)
  const title =
    panel === 'start'
      ? !props.advanced && props.route === 'sandbox'
        ? '新手试炼'
        : modes[props.route]
      : panel === 'map' && j.mode === 'challenge'
        ? '问道 · ' + challenges[j.level - 1].name
        : titles[panel]
  const pile = panel === 'deck' ? s.deck : panel === 'draw' ? [...s.drawPile].sort() : s.discardPile
  return (
    <div className="veil" onClick={close}>
      <Sheet
        close={close}
        aria-label={title}
        className={'panel-' + panel + (!props.advanced && props.route === 'sandbox' ? ' novice' : '')}
      >
        <Corners />
        <h2>{title}</h2>
        {panel === 'gene' && (
          <GeneBook
            accept={props.acceptGene}
            preferred={j.battle.machineId}
            unfinished={props.unfinishedCampaign}
          />
        )}
        {panel === 'roots' && <Talents j={j} dispatch={props.dispatch} />}
        {panel === 'record' && (
          <>
            <div className="tabs library-tabs">
              {['降伏与战绩', '收藏与解锁图鉴', '自创异种名录', '天梯分榜', '放归大荒']
                .slice(0, props.advanced ? 5 : 2)
                .map((label, i) => (
                  <button className={page === i ? 'chosen' : ''} key={label} onClick={() => browse(i)}>
                    {label}
                  </button>
                ))}
            </div>
            {page === 4 ? (
              <Sanctuary legacy={props.legacy} update={props.updateLegacy} />
            ) : page === 3 ? (
              <Ladder stats={props.stats} />
            ) : page === 0 ? (
              <RecordBook stats={props.stats} appoint={props.appoint} />
            ) : page === 2 ? (
              <Bestiary j={j} stats={props.stats} appoint={props.appoint} />
            ) : (
              <Collection legacy={props.legacy} seals={props.stats.seals} />
            )}
          </>
        )}
        {panel === 'choose' && props.resume && (
          <button className="return-trial" onClick={props.resume}>
            继续未完的问道试炼
          </button>
        )}
        {panel === 'choose' && (
          <SelectTrial
            veteran={props.prefs.veteran}
            stats={props.stats}
            level={props.targetLevel}
            start={(level) => start({ mode: 'challenge', level, seed: 0 })}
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
            <FilteredStack key={panel} pile={pile} />
          </>
        )}
        {panel === 'book' && <Codex state={s} />}
        {panel === 'reels' && <ReelIndex s={s} />}
        {panel === 'laws' && (
          <div className="advanced-rules" style={{ width: 795 }}>
            {j.daily && (
              <p className="daily-rule">
                每日残卷 · {ruleText(j.daily)}
                <b>　{dailyStatus(j.daily, j.battle)}</b>
                <button className="daily-map" onClick={() => open('map')}>
                  查看舆图
                </button>
              </p>
            )}
            <FieldNotes j={j} />
          </div>
        )}
        {panel === 'help' && <Guide {...props} />}
        {panel === 'start' && <Start {...props} restart={start} />}
        {panel === 'settings' && <Settings {...props} />}
      </Sheet>
    </div>
  )
}
