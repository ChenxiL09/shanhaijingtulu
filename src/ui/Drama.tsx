import { EnemyPortrait } from './beastRegalia'
import { currentPart } from '../engine/evaluator'
import { useEffect, useId, useState, type CSSProperties } from 'react'
import { bossVerses, prologues } from '../data/bossRules'
import { volumeNames } from '../data/journey'
import { enemies } from '../data'
import type { BattleState } from '../engine/battleTypes'
import { Creature } from './Art'
import type { Motion } from './motion'
import { sound } from './audio'
import './drama.css'

export function Opening({ act, speed }: { act: number; speed: number }) {
  const [open, toggle] = useState(true)
  useEffect(() => {
    const timer = window.setTimeout(() => toggle(false), 2300 / speed)
    return () => clearTimeout(timer)
  }, [speed])
  if (!open) return null
  return (
    <button
      className="opening-leaf"
      style={{ '--pace': speed } as CSSProperties}
      onClick={() => toggle(false)}
    >
      <b>
        卷{'一二三终'[act - 1]}　{volumeNames[act - 1]}
      </b>
      <span>
        {prologues[act - 1]
          .split('。')
          .filter(Boolean)
          .map((line) => (
            <span key={line}>{line}。</span>
          ))}
      </span>
      <small>点按展卷</small>
    </button>
  )
}

const rays = Array.from({ length: 8 }, (_, i) => i)
const flecks = Array.from({ length: 54 }, (_, i) => i)
function Sever() {
  return (
    <svg className="sever" viewBox="0 0 1600 816">
      <g className="axe-edge">
        {[0, 1, 2].map((i) => (
          <path
            key={i}
            fill={['#161412', '#c99e52', '#e8dec6'][i]}
            transform={'translate(0 ' + i * 9 + ')'}
            d="M1538 55 Q960 112 344 343 L422 295 25 500Q785 212 1538 55"
          />
        ))}
        <path
          transform="translate(318,350) rotate(-25)"
          d="M-80 -15H348V1H-80Z M36 -119Q128 -59 130 105Q15 58 -84 107Q-33 -4 -68 -100Q-5 -55 36 -119"
          fill="#161412"
          stroke="#c99e52"
          strokeWidth="7"
        />
      </g>
      <g className="axe-cracks" stroke="#1a1714" strokeWidth="4" fill="none">
        <path d="M512 287 475 341 507 356 439 428 445 472 385 566 M439 428 378 431 294 501 M475 341 400 329 350 261M512 287 612 262 586 193 638 111" />
        {flecks.map((i) => (
          <ellipse
            key={i}
            cx={510 + Math.sin(i * 29) * i * 7}
            cy={289 + Math.cos(i * 9) * i * 3.6}
            transform="rotate(-24 510 289)"
            rx={(i % 9) * 1.8 + 1}
            ry={(i % 6) + 1}
            fill={i % 3 ? '#b83423' : '#161412'}
            stroke="none"
          />
        ))}
      </g>
    </svg>
  )
}
function Eclipse({ light }: { light: boolean }) {
  return (
    <svg viewBox="0 0 1600 816" className={light ? 'eyes dawn' : 'eyes dusk'}>
      {[1, -1].map((k) => (
        <g key={k} transform={'translate(800 101) scale(' + k + ' 1)'}>
          <g className="lid">
            <path
              d="M39 12 Q145 -96 341 -44 Q252 -32 234 -18 Q128 99 39 12"
              fill="#161412"
              stroke="#c99e52"
              strokeWidth="5"
            />
            <path d="M64 10 Q126 -50 237 -35Q154 63 64 10" fill="#c99e52" />
            <path d="M142 -31 Q123 -9 136 23 Q160 1 142 -31" fill="#1a1714" />
            <path d="M172 -22 294 -102 236 -25Z" fill="#e8dec6" opacity=".55" />
          </g>
        </g>
      ))}
      <path className="day-blade" d="M1060 -100 782 202 332 717 829 217Z" fill="#e8dec6" />
    </svg>
  )
}

function Mirror({ strike }: { strike: NonNullable<Motion['mirror']> }) {
  const key = useId().replaceAll(':', '')
  return (
    <svg className="copper-mirror" viewBox="-245 -245 490 490">
      <defs>
        <g id={key}>
          <circle r="212" fill="#182423" stroke="#c99e52" strokeWidth="8" />
          {[207, 198, 159, 151].map((r) => (
            <circle
              key={r}
              r={r}
              fill="none"
              stroke="#c99e52"
              strokeWidth="3"
              strokeDasharray={r === 198 ? '3 4' : ''}
            />
          ))}
          {rays.map((i) => (
            <g key={i} transform={'rotate(' + 45 * i + ')'} stroke="#c99e52" strokeWidth="5">
              {[0, 1, 2].map((j) => (
                <path
                  key={j}
                  transform={'translate(0 ' + j * 10 + ')'}
                  d={i & (1 << j) ? 'M-31 -188H31' : 'M-31 -188H-5M5 -188H31'}
                />
              ))}
            </g>
          ))}
          <circle r="148" fill="#9f987f" />
          <g className="reflection" opacity={0.5}>
            <svg x="-160" y="-143" width="320" height="255" viewBox="0 0 600 360">
              <Creature ids={strike.ids} broken={strike.broken} spirit={strike.spirit} />
            </svg>
          </g>
        </g>
      </defs>
      {rays.map((i) => (
        <g key={i} transform={'rotate(' + 45 * i + ')'}>
          <clipPath id={key + 's' + i}>
            <path d="M0 0 -25 -43 -23 -69 -55 -99 -92 -222 92 -222 31 -109 33 -65 13 -48Z" />
          </clipPath>
          <g className="shard" style={{ '--delay': i * 9 + 'ms' } as CSSProperties}>
            <g clipPath={'url(#' + key + 's' + i + ')'}>
              <use href={'#' + key} transform={'rotate(' + -45 * i + ')'} />
            </g>
            <path
              className="mirror-crack"
              d="M0 0 -25 -43 -23 -69 -55 -99 -92 -222"
              stroke="#e8dec6"
              strokeWidth="3"
              fill="none"
            />
          </g>
        </g>
      ))}
      <g className="mirror-core">
        {strike.ids.map((id, i) => (
          <g key={i} transform={'translate(' + (i - (strike.ids.length - 1) / 2) * 59 + ' 0)'}>
            <rect x="-27" y="-47" width="54" height="94" fill="#161412" stroke="#c99e52" strokeWidth="3" />
            <text y="10" textAnchor="middle" fill="#e8dec6" fontSize="32">
              {'首躯尾翼象'[i]}
            </text>
          </g>
        ))}
      </g>
    </svg>
  )
}

export function Drama({
  state: s,
  motion: m,
  simple,
}: {
  state: BattleState
  motion: Motion
  simple?: boolean
}) {
  const [entrance, enter] = useState(s.turn === 1 && s.phase === 'initial')
  const beat = m.drama?.beat ?? (entrance ? 'enter' : undefined)
  const verse = bossVerses[s.enemyId]
  useEffect(() => {
    if (entrance && s.enemyId === 'xingtian') sound('chain')
  }, [s.enemyId, entrance])
  if (!verse || !beat) return null
  const axe = s.enemyId === 'xingtian' && beat !== 'fall'
  return (
    <div
      key={beat + (m.drama?.index ?? '')}
      className={'drama ' + (axe ? 'axe-rite ' : '') + beat}
      onAnimationEnd={(e) => {
        if (e.currentTarget === e.target) enter(false)
      }}
    >
      {!simple && beat !== 'fall' && (
        <div className="versus" aria-hidden>
          <div className="vs-side vs-hero">
            <Creature ids={s.reels.map((r) => currentPart(r).id)} tier={3} />
          </div>
          <div className="vs-side vs-rival">
            <EnemyPortrait id={s.enemyId} />
          </div>
          <svg viewBox="0 0 330 380">
            <path
              d="M260 0L90 202 164 178 28 380 242 140 173 163Z"
              stroke="#141418"
              strokeWidth="16"
              fill="#fff1bd"
            />
          </svg>
          <strong>VS</strong>
        </div>
      )}
      {!simple && axe && <Sever />}
      {!simple && beat === 'shift' && s.enemyId === 'zhuyin' && <Eclipse light={s.daylight} />}
      {!simple && m.mirror && beat === 'shift' && <Mirror strike={m.mirror} />}
      <div className="boss-line">
        <b>{enemies[s.enemyId].name}</b>
        {verse[beat]}
      </div>
    </div>
  )
}
