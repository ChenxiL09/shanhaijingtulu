import { memo, useId } from 'react'
import { enemies } from '../data'
import { art } from './artSource'
import './beast.css'

export const jewel = {
  fire: '#C94932',
  earth: '#A87B4F',
  water: '#497696',
  metal: '#CFA558',
  wood: '#5B8767',
  wild: '#9E6338',
}
export const series = (n: number) => Array.from({ length: n }, (_, i) => i)
export function Metalwork({ id, color }: { id: string; color: string }) {
  return (
    <defs>
      <linearGradient id={id + 'gold'} x1="10%" x2="75%" y2="74%">
        {[
          '#421716',
          '#8d5224',
          '#e2a74d',
          '#fce8b3',
          '#b2792f',
          '#4e2a17',
          '#c79544',
          '#ffdb8b',
          '#7f371b',
        ].map((c, i) => (
          <stop key={i} offset={i / 8} stopColor={c} />
        ))}
      </linearGradient>
      <linearGradient id={id + 'steel'} x2=".8" y2="1">
        {['#f1d392', '#5b4c3d', '#232829', '#201217', '#0b090d', '#584635'].map((c, i) => (
          <stop key={i} offset={i / 5} stopColor={c} />
        ))}
      </linearGradient>
      <radialGradient id={id + 'glow'}>
        <stop stopColor="#fff" />
        <stop offset=".11" stopColor={color} />
        <stop offset=".38" stopColor={color} stopOpacity=".46" />
        <stop offset="1" stopColor={color} stopOpacity="0" />
      </radialGradient>
    </defs>
  )
}
export function Barb({ id, transform }: { id: string; transform: string }) {
  const gold = 'url(#' + id + 'gold)'
  return (
    <g transform={transform}>
      <path
        fill={gold}
        stroke="#33150f"
        strokeWidth="1.6"
        d="M-11 8Q-30-15-25-45T-35-95Q-17-80-14-60C-11-37 5-26 15-19L22-24Q23-13 15 3L1 16Z"
      />
      <path
        fill={'url(#' + id + 'steel)'}
        stroke="#e3a650"
        strokeWidth="1.5"
        d="M-9 4C-29-28-12-61-32-87C-10-66-24-49 9-17L4-15 13-8 3 8Z"
      />
      <path fill="none" stroke="#f3c573" d="M-13-21l13 8-2 7 6-2 3-6M-16-33l9 6 M-18-43l7 5M-19-52l5 3" />
      <path fill="currentColor" d="M-2 1l-9-17 7 4zM-2 0l6 1-1 4z" />
      <path fill="none" stroke="#fff2c5" d="M-34-92Q-23-78-23-64 M-26-29Q-23-8-13 1L0 11" />
    </g>
  )
}
export function Aegis({ id, transform }: { id: string; transform: string }) {
  return (
    <g transform={transform}>
      {series(3).map((i) => (
        <g key={i} transform={'translate(' + -i * 15 + ' ' + i * 10 + ') scale(' + (1 - i * 0.1) + ')'}>
          <path
            fill={'url(#' + id + 'gold)'}
            stroke="#311712"
            strokeWidth="1.6"
            d="M-46-11Q-28-30 5-22L23-28Q22-13 35-6Q27-3 20-5L15 9Q6 20-25 23L-17 16Q-24 6-48 5L-39-5Z"
          />
          <path
            fill={'url(#' + id + 'steel)'}
            stroke="#ebc578"
            d="M-37-10Q-19-22 6-17L18-22Q20-6 11 7Q4 15-15 19Q-15 8-39 2L-31-3Z"
          />
          <path
            stroke="#db9c44"
            fill="none"
            strokeWidth="1.3"
            d="M-31-9L-11-8 -8 8 1 5 7-3 -1-5 -2 0 1-1 M12-14L10-6 -14-13 -27-12"
          />
          <path fill="currentColor" d="M-30-5L-15-3 -11 3Z" />
        </g>
      ))}
      <path d="M-22 22Q-17 49-29 68L-25 72-20 62-20 76Q-11 66-19 22Z" fill="#a31e18" />
      <circle cy="22" cx="-20" r="6" fill={'url(#' + id + 'gold)'} stroke="#44210b" />
      <circle cy="22" cx="-20" r="3" fill="currentColor" />
    </g>
  )
}
export function Heaven({ id, x, y, r, tier }: { id: string; x: number; y: number; r: number; tier: number }) {
  const gold = 'url(#' + id + 'gold)'
  return (
    <g transform={'translate(' + x + ' ' + y + ') scale(' + r / 150 + ')'}>
      <circle fill={'url(#' + id + 'glow)'} opacity=".82" r="227" />
      <g className="beast-sun">
        {series(24).map((i) => (
          <g key={i} transform={'rotate(' + i * 15 + ')'}>
            <path fill={gold} opacity=".81" d="M-8-119L-4-131 0-149 4-131 8-119 0-125Z" />
            <path fill="currentColor" d={'M-3-138L0-' + (i % 3 ? 150 : 175) + ' 3-138 0-144Z'} />
            <path stroke="#e5ae65" fill="none" d="M-14-139l4-1 1 4-4 1M-14-119l8-10M14-119l-8-10" />
          </g>
        ))}
        {[111, 115, 131, 157].map((a, i) => (
          <circle
            key={a}
            r={a}
            fill="none"
            stroke={i === 1 ? 'currentColor' : gold}
            strokeWidth={i === 1 ? 4 : 1.4}
            strokeDasharray={i === 1 ? '3 10' : i === 3 ? '36 9 4 3' : undefined}
          />
        ))}
      </g>
      {tier > 3 &&
        series(24).map((i) => (
          <g key={i} transform={'rotate(' + i * 15 + ')'}>
            <path
              fill={gold}
              opacity=".76"
              d="M-8-142Q-15-164 0-205Q-5-175 5-165L17-175Q2-170 10-144L0-154Z"
            />
            <path fill="currentColor" d="M-5-181L-5-157L0-160L-2-168L-1-165Z M-10-175L-13-153L-10-154Z" />
            <path d="M-7-152L0-186L7-153" stroke="#ffdf9e" strokeWidth=".8" fill="none" />
            <circle cy="-169" r="14" fill={'url(#' + id + 'glow)'} />
          </g>
        ))}
    </g>
  )
}
export function EchoNeck({ id, x, y }: { id: string; x: number; y: number }) {
  const gold = 'url(#' + id + 'gold)'
  const metal = 'url(#' + id + 'steel)'
  return (
    <g transform={'translate(' + x + ' ' + y + ')'}>
      <path d="M-29-24C-21 61-32 83 17 127L77 86Q23 69 30-6Z" fill={metal} stroke={gold} strokeWidth="3" />
      {series(6).map((i) => (
        <g key={i} transform={'translate(' + i * i * 1.5 + ' ' + i * 18 + ') rotate(' + -i * 9 + ')'}>
          <path
            fill={metal}
            stroke={gold}
            strokeWidth="2.5"
            d="M-27-7Q-15 0 26-5L27 12L-4 25L-23 10L-36 12Z"
          />
          <path d="M-28 5L-7 17L19 8M-22 3L-6 11L17 3" fill="none" stroke={gold} strokeWidth="1.8" />
          <path d="M-13 4L-4 9L3 4L-5 6Z" fill="currentColor" />
        </g>
      ))}
    </g>
  )
}

type HaloType = 'fire' | 'earth' | 'metal' | 'water' | 'wood' | 'wild'
type Crest = 'quill' | 'helm' | 'wave' | 'comet' | 'cinder' | 'petal' | 'crown' | 'fang'
// Coordinates in the original 434 × 315 aspect-fit box. Grounded creatures
// compensate for transparent padding below the paw. Flying forms keep it.
const marks: Record<string, [tone: HaloType, crest: Crest, x: number, y: number, sole: number]> = {
  xingxing: ['fire', 'cinder', 163, 69, 1],
  lushu: ['metal', 'helm', 141, 78, 21],
  yulu: ['water', 'wave', 106, 89, 21],
  cangfeng: ['metal', 'fang', 92, 176, 0],
  gudiao: ['earth', 'quill', 104, 173, 0],
  gudiaoElite: ['earth', 'quill', 104, 173, 0],
  fox: ['fire', 'petal', 121, 214, 18],
  xingtian: ['fire', 'crown', 208, 81, 20],
  qiongqi: ['fire', 'fang', 107, 194, 18],
  baihu: ['water', 'wave', 125, 202, 15],
  zheng: ['earth', 'helm', 133, 197, 21],
  dijiang: ['earth', 'quill', 217, 161, 0],
  taotie: ['earth', 'fang', 146, 166, 18],
  luwu: ['metal', 'comet', 133, 146, 9],
  xuanwu: ['water', 'wave', 131, 163, 14],
  zhuyan: ['fire', 'cinder', 136, 103, 8],
  zhujian: ['metal', 'fang', 127, 175, 11],
  fei: ['wood', 'petal', 119, 138, 14],
  qitu: ['metal', 'quill', 111, 150, 0],
  xiangliu: ['water', 'wave', 219, 116, 16],
  gonggong: ['water', 'comet', 166, 72, 12],
  zhuyin: ['fire', 'wave', 215, 161, 0],
  chaos: ['wild', 'petal', 219, 110, 0],
}
function Nimbus({ id, mode, power }: { id: string; mode: Crest; power: number }) {
  const gold = 'url(#' + id + 'gold)'
  const glow = 'url(#' + id + 'glow)'
  const steel = 'url(#' + id + 'steel)'
  const wave = mode === 'wave' || mode === 'cinder'
  const petals = mode === 'petal' || mode === 'comet'
  const crown = mode === 'crown' || mode === 'quill'
  return (
    <g>
      {power > 2 && <Heaven id={id} x={217} y={153} r={power === 4 ? 151 : 132} tier={power} />}
      <g transform="translate(217 155)">
        {wave &&
          series(6).map((i) => (
            <g key={i} transform={'rotate(' + (21 + 58 * i) + ') scale(' + (i % 2 ? 0.88 : 1.03) + ')'}>
              <path
                fill="currentColor"
                opacity=".38"
                d="M96-46Q169-6 120 62Q159 35 143 2C175 11 159 98 73 126Q171 127 180 36Q182 92 139 116Q209 65 164-27Q181 39 159 8Q134-53 96-46"
              />
              <path
                d="M178 4Q202 68 151 104M181 57Q163 100 128 112M159 25Q170 78 108 113M192 20L191 62"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.3"
              />
              <path d="M155-3Q203 80 98 123Q197 78 155-3" fill="#fff4ce" />
              <circle cx="146" cy="90" r="31" fill={glow} />
            </g>
          ))}
        {petals &&
          series(9).map((i) => (
            <g key={i} transform={'rotate(' + (40 * i + 7) + ')'}>
              <path
                d="M-25-125Q-40-167 0-204Q27-171 25-135Q17-159 7-164Q19-129-2-87Z"
                fill={steel}
                stroke={gold}
                strokeWidth="2"
              />
              <path d="M0-199Q2-180-11-159Q-4-152 0-127Q2-154 16-161Q0-176 0-199" fill="currentColor" />
              <path d="M0-185L5-164L0-146L-5-164Z" fill="#211221" />
              <circle cy="-166" r="24" fill={glow} />
              <path d="M-2-160L0-177L2-160L0-157Z" fill="#fffbdc" />
            </g>
          ))}
        {crown &&
          series(9).map((i) => (
            <Barb
              key={i}
              id={id}
              transform={
                'rotate(' + (-78 + 18 * i) + ') translate(0 -93) scale(' + (i % 2 ? 0.63 : 0.97) + ')'
              }
            />
          ))}
        {!petals &&
          !wave &&
          !crown &&
          series(6).map((i) => (
            <Barb
              key={i}
              id={id}
              transform={
                'translate(33 21) rotate(' +
                (i * 14 + 16) +
                ') translate(0 -62) scale(' +
                (1.37 - i * 0.085) +
                ')'
              }
            />
          ))}
      </g>
    </g>
  )
}

// Antler bases, brow plates and wing roots share the same unscaled coordinate
// space as the underlying figure, even in the small bestiary view.
function RainVeil({ id }: { id: string }) {
  const glow = 'url(#' + id + 'glow)'
  return (
    <g fill="none" strokeLinecap="round">
      <path
        d="M17 252Q38-10 221-16C57 34 65 224 139 292Q51 239 47 121Q27 184 17 252"
        fill="#74ffed"
        opacity=".29"
      />
      <path d="M50 157Q84 34 166 16Q48 116 113 255Q77 202 83 142Z" fill="#8ce9ec" opacity=".46" />
      <path
        d="M30 172Q59 5 198-12M48 130Q47 222 98 260M149 28Q49 107 106 232"
        stroke="#d0fff4"
        strokeWidth="1.7"
      />
      <path d="M16 200Q26 95 76 49M258-8C330-7 399 89 399 160" stroke="#56b7dc" strokeWidth="3" />
      <ellipse cx="56" cy="147" rx="50" ry="122" fill={glow} opacity=".7" />
      {series(16).map((i) => {
        const x = 52 + i * 24
        const y = 8 + ((i * 53) % 73)
        return (
          <path
            key={i}
            className="rain-thread"
            stroke="#c4fffc"
            d={'M' + x + ' ' + y + 'l-39 153'}
            style={{ animationDelay: -i * 0.17 + 's' }}
          />
        )
      })}
    </g>
  )
}

function JadeCrown({ id }: { id: string }) {
  const jade = 'url(#' + id + 'jade)'
  const metal = 'url(#' + id + 'gold)'
  const mist = 'url(#' + id + 'glow)'
  return (
    <g>
      <defs>
        <linearGradient id={id + 'jade'} x1="0" x2=".42" y2="1">
          {['#fbfff4', '#65d5c6', '#1e5361', '#afe8bb', '#367369', '#082a34'].map((c, i) => (
            <stop key={i} offset={i / 5} stopColor={c} />
          ))}
        </linearGradient>
        <g id={id + 'antler'}>
          <path
            fill={jade}
            stroke="#1d3838"
            strokeWidth="1.8"
            strokeLinejoin="round"
            d="M-8 4C-15-14 4-30 25-42Q33-47 25-61Q14-81 24-99Q21-67 39-59Q51-53 68-73Q61-97 71-106Q66-91 77-80Q112-76 130-119Q129-88 99-73Q122-68 147-91Q143-65 88-65Q66-62 54-45Q82-36 118-57Q104-34 64-35Q39-37 25-25Q50-16 63-21Q45-9 18-18Q7-12 8 4Z"
          />
          <path
            fill="none"
            stroke="#e5ffed"
            strokeWidth="1.7"
            d="M-4-2Q-3-20 29-39Q44-47 30-61M36-43Q56-50 73-73Q112-74 126-104M44-41Q78-35 102-47M88-68L123-72"
          />
          <path
            fill="none"
            stroke="#967644"
            strokeWidth="1.4"
            d="M17-23Q47-43 64-55L78-68Q106-66 127-76M-7-18L10-8M-10-10L8-3"
          />
          {[
            [70, -74, 17],
            [113, -75, 41],
            [46, -46, 66],
            [27, -56, -33],
            [102, -48, 50],
            [83, -69, -5],
          ].map(([x, y, r], i) => (
            <g key={i} transform={'translate(' + x + ' ' + y + ') rotate(' + r + ')'}>
              <path d="M0 0Q-12-17 1-28Q12-13 0 0" fill={jade} stroke="#d9c58d" strokeWidth="1.2" />
              <path d="M0 0L1-23M1-7L5-15M0-12L-3-16" stroke="#e5ffea" strokeWidth=".8" />
            </g>
          ))}
          {[
            [96, -66, 31],
            [62, -37, 24],
            [31, -18, 20],
          ].map(([x, y, n], i) => (
            <g key={i} transform={'translate(' + x + ' ' + y + ')'}>
              <path d={'M0 0v' + n} stroke="#f9d285" strokeDasharray="3 1" strokeWidth="1.65" />
              <path d={'M0 ' + (n - 8) + 'q-10 12 0 15q10-3 0-15Z'} fill={jade} stroke="#afeee8" />
              <circle cy={n + 1} r="12" fill={mist} />
            </g>
          ))}
          <path d="M-12 0L-12-8L-3-6L4-14L9-8L10 2L0 9Z" fill={metal} stroke="#372415" />
        </g>
      </defs>
      <use href={'#' + id + 'antler'} transform="translate(109 77) scale(-.64 .76) rotate(3)" />
      <use href={'#' + id + 'antler'} transform="translate(119 75) rotate(5) scale(1.06 .83)" />
      <path d="M89 91L106 72L126 64L115 80L113 88L106 83Z" fill={metal} stroke="#3b1b17" />
      <path fill={jade} stroke="#efffdb" d="M94 87L112 71L106 82Z" />
      <ellipse cx="106" cy="89" rx="18" ry="7" fill={mist} />
      <path d="M103 91L111 86L108 90Z" fill="#fffff0" />
      <g className="rain-thread" fill="none" strokeLinecap="round">
        <path
          d="M35 123L22 163M82 30L76 48M191 55L183 90M259 38L250 67M330 173L319 203M290 74L287 88M86 167L79 193M214 222L205 255M379 163L370 194"
          stroke="#92e8f1"
          strokeWidth="1.7"
        />
      </g>
      <g transform="translate(155 136) rotate(-16)">
        <path d="M-24 1Q-11 1 0 43Q13 17 30 3L5 8L-9-8Z" fill={jade} stroke={metal} strokeWidth="3" />
        <path d="M-10 3L0 14L20 8M-4 13L0 24L10 16" stroke="#a5fbd7" strokeWidth="2" fill="none" />
        <circle cy="11" r="6" stroke={metal} strokeWidth="3" fill="#1b707d" />
        <circle cy="11" r="22" fill={mist} />
      </g>
      <g className="beast-glint">
        <path
          d="M274 140Q350 130 355 214Q364 193 351 157Q383 227 338 249Q370 232 377 208Q391 277 311 275Q397 260 357 232Q324 207 330 172Q323 148 274 140"
          fill="#6ce9e7"
          opacity=".48"
        />
        <path
          d="M310 145Q347 165 341 208Q364 253 316 266M338 240Q369 237 373 201M353 160Q357 182 365 190"
          stroke="#cdfdf4"
          fill="none"
          strokeWidth="2"
        />
      </g>
    </g>
  )
}

function BladePlumage({ id }: { id: string }) {
  const gold = 'url(#' + id + 'gold)'
  const silver = 'url(#' + id + 'silver)'
  const steel = 'url(#' + id + 'steel)'
  return (
    <g strokeLinejoin="round">
      <defs>
        <linearGradient id={id + 'silver'} x1=".39" y1="0" x2=".5" y2="1">
          {['#172832', '#7190a1', '#e3faf8', '#a8c4cc', '#415468', '#283444', '#d7e4dd'].map((color, i) => (
            <stop key={i} offset={i / 6} stopColor={color} />
          ))}
        </linearGradient>
        <g id={id + 'blade'}>
          <path
            d="M-6-13Q32-33 72-24L64-21L121-22L109-18L169-23Q128 6 86 7L96 10L44 8L54 13L-4 12Z"
            fill={silver}
            stroke="#192023"
            strokeWidth="2.3"
          />
          <path d="M-1-8Q59-8 166-22Q98 2 16 4L44 0L1 1Z" fill={steel} />
          <path d="M10-13L55-15L66-19L61-15L140-20L39-10Z" fill="#fff9cf" />
          <path
            d="M2 7Q90 7 154-16M29-7L42-17M39-9L50-17M54-9L61-14M78-10L96-17"
            stroke="#d6a15b"
            strokeWidth="1.8"
            fill="none"
          />
          <path
            d="M56-5L66 4M69-6L79 3M87-8L96 1M102-10L111-3M123-13L128-10M135-15L139-13"
            stroke="#aaac9a"
            strokeWidth=".9"
          />
          <path d="M-8-14L17-20L33-13L23-12L43-4L13 12L-6 12Z" fill={gold} stroke="#442413" />
          <path d="M0-11L28-4L9 7L18-2Z" fill="#183242" />
        </g>
      </defs>
      <g className="wing-rear" transform="translate(7 11)">
        {series(6).map((i) => (
          <use
            key={i}
            href={'#' + id + 'blade'}
            transform={
              'translate(' +
              (128 + i * 7) +
              ' ' +
              (112 - i * 6) +
              ') rotate(' +
              (-142 + 10 * i) +
              ') scale(' +
              (i === 0 ? 0.65 : 0.9 - i * 0.035) +
              ' .64)'
            }
          />
        ))}
        <path
          d="M110 116Q133 78 169 65L163 74L180 67L170 83Q142 90 131 126L128 116L112 138Z"
          fill={steel}
          stroke={gold}
          strokeWidth="3"
        />
        <path d="M115 114Q128 90 160 78L138 93L152 88L133 105L127 102Z" fill={silver} />
        {series(5).map((i) => (
          <circle key={i} cx={130 + i * 8} cy={116 - i * 10} r="2.6" fill={gold} stroke="#512512" />
        ))}
      </g>
      <g className="wing-near" transform="translate(-9 8)">
        {series(8).map((i) => (
          <use
            key={i}
            href={'#' + id + 'blade'}
            transform={
              'translate(' +
              (249 + 5 * i) +
              ' ' +
              (59 + i * 7) +
              ') rotate(' +
              (-24 + i * 12) +
              ') scale(' +
              (1.17 - i * 0.035) +
              ' .92)'
            }
          />
        ))}
        {series(7).map((i) => (
          <use
            key={i}
            href={'#' + id + 'blade'}
            transform={
              'translate(' +
              (252 + 3 * i) +
              ' ' +
              (61 + i * 7) +
              ') rotate(' +
              (-17 + i * 12) +
              ') scale(' +
              (0.69 - i * 0.016) +
              ' .62)'
            }
          />
        ))}
        <g transform="translate(250 74) rotate(17)">
          <Aegis id={id} transform="scale(-1.07 1.07)" />
          <path d="M-20-11L6-26L-8 0L8 15L-19 5Z" fill={gold} stroke="#5b341e" />
          <circle cx="-6" cy="-6" r="8" fill="#1d454c" stroke={gold} strokeWidth="3" />
          <circle cx="-6" cy="-6" r="12" fill={'url(#' + id + 'glow)'} />
        </g>
      </g>
      <path
        d="M73 181L93 162L131 155L167 134L141 159L159 155L112 182L119 172L100 176L93 171Z"
        fill={gold}
        stroke="#41260d"
        strokeWidth="1.6"
      />
      <path d="M89 171L102 159L138 151L118 164L131 162L99 173Z" fill={silver} stroke="#28323a" />
      <path
        d="M77 180Q36 187 57 215Q52 196 91 187L83 184L94 179L83 176Z"
        fill={gold}
        stroke="#372117"
        strokeWidth="1.6"
      />
      <path d="M53 205L61 193L82 185L65 187Z" fill="#fff3c6" />
      <path
        d="M85 186L100 191Q124 197 136 213L125 192L154 197L126 178L106 180Z"
        fill={silver}
        stroke="#292b2c"
      />
      <path d="M98 185L123 182L115 186L135 193Z" fill="#344650" />
      <path d="M78 181L111 165L99 179L89 182Z" fill="#121a20" stroke="#a66130" />
      <path d="M84 180L103 171L93 180Z" fill="#ffcb6b" />
      <path d="M87 178L97 175L94 178Z" fill="#fffeed" />
      <g className="beast-glint">
        <ellipse cx="94" cy="176" rx="43" ry="9" fill={'url(#' + id + 'glow)'} />
        <path
          d="M250 45L285 21L321 12M326 94L366 87L406 92M220 117L249 134L262 119"
          stroke="#fbe8bf"
          strokeWidth="2"
          fill="none"
        />
      </g>
    </g>
  )
}

export const EnemyBeast = memo(function EnemyBeast({
  stage = false,
  id,
  tier = 0,
  intent,
  moodState,
}: {
  stage?: boolean
  moodState?: string
  id: string
  tier?: number
  intent?: string
}) {
  const prefix = useId()
  const enemy = enemies[id]
  const power = Math.max(0, Math.min(4, Math.floor(tier)))
  const [tone, mode, x, y, sole] = marks[id] ?? marks.xingxing
  const color = jewel[tone]
  const scale = stage ? [1, 0.94, 0.98, 1, 1.045][power] : [1, 0.68, 0.91, 1.06, 1.19][power]
  const flare = 'url(#' + prefix + 'glow)'
  return (
    <svg
      role="img"
      aria-label={enemy.name}
      className={'enemy-effigy beast-rank-' + power + ' effigy-' + id}
      data-intent={intent}
      data-mood={moodState}
      viewBox="0 0 434 315"
      overflow="visible"
      style={{ color }}
    >
      {(!stage || id === 'yulu' || id === 'cangfeng') && <Metalwork id={prefix} color={color} />}
      <g transform={'translate(' + (power === 4 ? -24 : 0) + ' 0)'}>
        {!stage && power >= 2 && (
          <g
            transform={power === 2 ? 'translate(37 41) scale(.83)' : undefined}
            opacity={power === 2 ? 0.7 : 1}
          >
            <Nimbus id={prefix} mode={mode} power={power} />
          </g>
        )}
        <g
          transform={
            'translate(217 314) scale(' + scale + ') translate(-217 ' + (power ? sole - 314 : -314) + ')'
          }
        >
          {id === 'yulu' && intent === '骤雨' && <RainVeil id={prefix} />}
          <image
            href={art('foes/' + enemy.assetKey)}
            width="434"
            height="315"
            preserveAspectRatio="xMidYMax meet"
          />
          {moodState && (
            <>
              <clipPath id={prefix + 'crack'}>
                <ellipse cx="222" cy="171" rx="130" ry="115" />
              </clipPath>
              <path
                clipPath={'url(#' + prefix + 'crack)'}
                d="M168 40L216 117 182 122 235 177 230 212 272 236 306 345 M230 212L165 201 137 245M182 122L138 126 89 169M235 177L296 123 270 81"
                fill="none"
                stroke="#161412"
                strokeWidth="3"
                opacity=".8"
              />
              <InkVapour />
            </>
          )}
          {id === 'yulu' && <JadeCrown id={prefix} />}
          {id === 'cangfeng' && <BladePlumage id={prefix} />}
          {!stage && power > 1 && (
            <g transform={'translate(' + x + ' ' + y + ') rotate(-9)'} className="beast-glint">
              <ellipse rx={power > 2 ? 48 : 29} ry={power > 2 ? 28 : 21} fill={flare} opacity=".67" />
              {power > 2 && <ellipse rx="80" ry="3" fill={flare} />}
            </g>
          )}
        </g>
      </g>
    </svg>
  )
})

export function EnemyPortrait({ id, className, alt = '' }: { id: string; className?: string; alt?: string }) {
  if (id !== 'yulu' && id !== 'cangfeng')
    return <img className={className} src={art('foes/' + enemies[id].assetKey)} alt={alt} />
  return (
    <span aria-hidden={!alt} className={'variant-beast ' + (className ?? '')}>
      <EnemyBeast id={id} />
    </span>
  )
}

// An enamel thread follows the outside edge of the shoulder, with a
// moving highlight in the creature's current elemental colour.
export function Filigree({ id, x, y, carved }: { id: string; x: number; y: number; carved: boolean }) {
  const face = 'M-105 1 Q-79 5-55 21 C-37 32-4 9-8-8 Q-15-22-28-15 Q-35-6-24-5 Q-21-8-23-10'
  const thread = 'M-107 6 Q-86 6-62 25 C-32 46 1 12-4-10Q-7-27-24-21'
  const gold = 'url(#' + id + 'gold)'
  return (
    <g transform={'translate(' + x + ' ' + y + ')'}>
      <path fill="none" stroke="#26120e" strokeWidth="5.2" d={face} />
      <path fill="none" stroke={gold} strokeWidth="3.8" d={face} />
      <path fill="none" stroke="#f2d39a" strokeWidth="1.4" d={thread} />
      <g className="beast-silk">
        <path d={face} fill="none" stroke="currentColor" strokeWidth="3" strokeDasharray="6 10 20 126" />
        <path d={face} fill="none" stroke="white" strokeWidth="1.4" strokeDasharray="5 14 5 138" />
      </g>
      {series(6).map((i) => (
        <path
          key={i}
          fill={gold}
          d="M0 0L4 5L0 13L-4 5Z"
          transform={
            'translate(' +
            (-87 + i * 12) +
            ' ' +
            (15 + Math.sin(i * 0.6) * 15) +
            ') scale(' +
            (i === 3 ? 1 : 0.57) +
            ')'
          }
        />
      ))}
      {carved && (
        <g transform="translate(-52 32)">
          <circle r="12" fill={gold} stroke="#382317" strokeWidth="2" />
          <path d="M0-12L15 0L0 14L-15 0Z" fill={'url(#' + id + 'steel)'} stroke="#ca9954" />
          <circle r="5" fill="currentColor" stroke="gold" />
          <ellipse rx="25" ry="11" fill={'url(#' + id + 'glow)'} />
          <path
            d="M-4 10Q-5 33-16 48L-12 47L-1 28L-10 50L-5 48L2 31L-2 49Q11 27 2 10"
            fill="#982514"
            stroke="#641006"
          />
        </g>
      )}
    </g>
  )
}

const seals: Record<string, [string, string, string]> = {
  fenghuang: ['鳳', '#b83423', 'M0 0 Q-48 -45 -16 -103 Q-8 -63 19 -88 Q11 -21 0 0'],
  bifang: ['方', '#c94932', 'M0 0 L-32 -40 -8 -38 -18 -100 24 -54 7 -62Z'],
  xuanwu: ['玄', '#497696', 'M0 0 L-23 -21 -19 -63 0 -77 19 -63 23 -21Z'],
  qiongqi: ['窮', '#9e6338', 'M0 0 Q-60 -41 -34 -96 L-23 -50 30 -61Z'],
  baize: ['澤', '#4e7a6b', 'M0 0 Q-15 -38 -50 -30 C-75 -76 18 -102 24 -50 Q40 -24 0 0'],
  qilin: ['麟', '#c99e52', 'M0 0 Q-25 -14 -33 -61 L-13 -48 0 -102 12 -48 31 -61 Q17 -14 0 0'],
}
export function SpiritHalo({ id }: { id: string }) {
  const [seal, pigment, mark] = seals[id]
  return (
    <g transform="translate(296 174)" className="spirit-halo">
      <circle r="153" stroke="#c99e52" strokeWidth="4" fill="none" strokeDasharray="39 2 3 1" />
      {Array.from({ length: 16 }, (_, i) => (
        <g key={i} transform={'rotate(' + 22.5 * i + ') translate(0 -117) scale(.68)'}>
          <path d={mark} stroke="#1a1714" strokeWidth={4} fill={pigment} />
          <path d="M0 0V-54L-10 -36" fill="none" stroke="#e8dec6" strokeWidth={3} />
        </g>
      ))}
      <g transform="translate(212 -144) rotate(9)">
        <path d="M-27 -29H27V29H-26Z" fill="#b83423" stroke="#e8dec6" strokeWidth="3" />
        <text y="14" fill="#e8dec6" fontSize="40" fontFamily="STKaiti,serif" textAnchor="middle">
          {seal}
        </text>
      </g>
    </g>
  )
}
export function InkVapour() {
  return (
    <g className="ink-vapour" fill="none">
      {Array.from({ length: 7 }, (_, i) => (
        <path
          key={i}
          transform={'translate(' + (75 + 50 * i) + ' 313)'}
          d="M-14 1Q20 -30 -8 -50T9 -126Q-6 -82 9 -62T-14 1"
          fill={i % 2 ? '#161412' : '#482524'}
          style={{ animationDelay: -i * 0.31 + 's' }}
        />
      ))}
    </g>
  )
}
