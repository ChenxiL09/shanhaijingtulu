import { partEngraving } from './beastInlay'
import { art } from './artSource'
import { arcanaArt } from './arcanaArt'
import { memo, useId } from 'react'
import {
  InkVapour,
  SpiritHalo,
  Barb,
  Aegis,
  Metalwork,
  Heaven,
  jewel,
  EchoNeck,
  Filigree,
} from './beastRegalia'
export { EnemyBeast } from './beastRegalia'
import { parts, inlays, recipes, baseCardId } from '../data'
import { currentPart } from '../engine/evaluator'
import { moltNames } from '../data/transformations'
import type { ReelState } from '../types/game'

// Use fragments rather than extra image downloads to distinguish inlaid
// variants. This also works on the portable edition's embedded WebP URLs.
export const partArt = (id: string) =>
  partEngraving(id) ?? art('parts/' + parts[id].assetKey) + (inlays[id] ? '#inlay-' + id : '')
const variantStyles = Object.entries(inlays)
  .filter(([id, v]) => id !== 'bronzeHide' && v.socket !== 'spine' && v.socket !== 'forepaw')
  .map(
    ([id, v]) =>
      'img[src$="#inlay-' +
      id +
      '"], .game img[src$="#inlay-' +
      id +
      '"], .creature .slice.art-' +
      id +
      '{filter:url(#ink-cut) hue-rotate(' +
      v.tint +
      'deg) saturate(.82)}',
  )
  .join('\n')
export const cardArt = (id: string) => arcanaArt(baseCardId(id))!

export function PartLore({ id }: { id: string }) {
  const p = parts[id]
  if (p.description !== '高额基础攻防，无额外词条。') return <>{p.description ?? p.loreFragment}</>
  return (
    <>
      <i className="part-lore">{p.loreFragment}</i>
      <span className="part-rule">{p.description}</span>
    </>
  )
}

export function Corners() {
  return (
    <>
      {[0, 1, 2, 3].map((i) => (
        <svg
          key={i}
          className={'corner cr' + i}
          width="37"
          height="37"
          viewBox="0 0 37 37"
          fill="none"
          stroke="currentColor"
          aria-hidden
        >
          <path d="M1 36V12h11V1h24M6 28V6h22M12 6l6 6-6 6-6-6" />
          <path fill="currentColor" d="M12 10l2 2-2 2-2-2zM2 2h4v4H2zM1 34l2-5H1M34 1l-5 2V1" />
        </svg>
      ))}
    </>
  )
}

export const Zodiac = memo(function Zodiac() {
  return (
    <svg className="zodiac" viewBox="-250 -250 500 500" aria-hidden>
      <g fill="none" stroke="currentColor">
        {[232, 224, 218, 202, 166, 162, 158, 126].map((r) => (
          <circle key={r} r={r} strokeWidth={r === 202 || r === 166 ? 2.5 : 1.2} />
        ))}
        <circle r="230" strokeWidth={4} strokeDasharray="1.5,6.03" />
        {Array.from({ length: 120 }, (_, i) => (
          <path
            key={i}
            transform={'rotate(' + 3 * i + ')'}
            d={'M0 -219v' + (i % 5 ? 7 : 15)}
            strokeWidth={i % 5 ? 1.3 : 3}
          />
        ))}
        {Array.from('子丑寅卯辰巳午未申酉戌亥').map((r, i) => (
          <g key={i} transform={'rotate(' + i * 30 + ')'}>
            <text
              stroke="none"
              fill="currentColor"
              fontFamily="var(--brush)"
              textAnchor="middle"
              y="-175"
              fontSize="23"
            >
              {r}
            </text>
            <path
              transform="rotate(15)"
              d="M0 -166v-14l-4-4 4-4 4 4-4 4m0 -8v-14M0 -159L80 -138V-80L0 -158"
            />
            <path d="M0 -241l4 8-4 8-4-8z" fill="currentColor" />
          </g>
        ))}
        {Array.from({ length: 8 }, (_, i) => (
          <g key={i} transform={'rotate(' + 45 * i + ')'}>
            {[0, 1, 2].map((x) => (
              <path
                key={x}
                strokeWidth={5}
                transform={'translate(0 ' + 8 * x + ')'}
                d={(i >> x) & 1 ? 'M-17 -150h34' : 'M-17 -150h14m6 0h14'}
              />
            ))}
          </g>
        ))}
      </g>
    </svg>
  )
})

import { skeletons, feet } from './rig/poseSpec'
import { WatchEye, Socket, Ground, Ruff, Coverts } from './anatomy'
export const Creature = memo(
  function Creature({
    stage = false,
    ids,
    broken = false,
    spirit,
    moodState,
    tier = 0,
  }: {
    stage?: boolean
    ids: string[]
    broken?: boolean
    spirit?: string
    moodState?: string
    tier?: number
  }) {
    const prefix = useId()
    const [head, body, tail, wing, aura] = ids
    const torso = moltNames[body] ? parts[body].parentId! : parts[body]?.assetKey
    const { headAnchor, tailAnchor, wingAnchor, ink } = skeletons[torso] ?? skeletons.sheep
    const { x: hx, y: hy } = headAnchor
    const [bx, by, fx, fy] = feet[torso] ?? feet.sheep
    const rank = tier
      ? Math.min(
          4,
          Math.max(Math.floor(tier), spirit ? 3 : ids.some((id) => parts[id]?.tier === 'evolved') ? 2 : 1),
        )
      : 0
    const cub = rank === 1 && !stage
    const scale = stage ? [1, 0.96, 0.98, 1, 1.02][rank] : [1, 0.68, 0.87, 0.98, 1.055][rank]
    const color = jewel[parts[aura || head].element]
    const long = ['deer', 'snake', 'marsh', 'fuzhuHead', 'dragonHead', 'xiangliuHead', 'moonFox'].includes(
      moltNames[head] ? parts[head].parentId! : parts[head]?.assetKey,
    )
    const img = (id: string, x: number, y: number, width: number, height: number) =>
      id && (
        <image
          key={id}
          href={partArt(id)}
          x={x}
          y={y}
          width={width}
          height={height}
          preserveAspectRatio="none"
          className={'slice art-' + id + ' tier-' + parts[id].tier}
        />
      )
    const paw = inlays[tail]?.socket === 'forepaw'
    const dorsal = inlays[wing]?.socket === 'spine'
    const plumes = {
      metal: 'wings',
      wood: 'swift',
      water: 'iceWing',
      fire: 'dijiangWing',
      earth: 'plume',
      wild: 'swift',
    }
    const mantle: Record<string, string> = {
      fenghuang: 'plume',
      bifang: 'dijiangWing',
      xuanwu: 'iceWing',
      baize: 'prayer',
      qilin: 'swift',
      qiongqi: 'swordRack',
    }
    const feather = mantle[spirit ?? ''] ?? plumes[parts[head].element]
    const echo = !stage && !broken && rank === 4 && !['face', 'xiangliuHead'].includes(head)
    const headPiece = img(head, -95, -(long ? 138 : 114), long ? 232 : 222, long ? 233 : 211)
    const whole = spirit && ['taotie', 'fuzhu', 'yinglong', 'fox'].includes(spirit)
    return (
      <svg
        data-mood={moodState}
        className={'creature beast-rank-' + rank}
        role="img"
        aria-label={ids.map((id) => parts[id].name).join('、')}
        viewBox="0 0 600 360"
        overflow="visible"
        style={{ color }}
      >
        {(!stage || (!whole && !!inlays[head])) && <Metalwork id={prefix} color={color} />}
        {!stage && spirit && !whole && <SpiritHalo id={spirit} />}
        {moodState?.includes('danger') && (
          <g transform="translate(22 -15) scale(1.22 1.14)">
            <InkVapour />
          </g>
        )}
        {!stage && (aura || rank >= 3) && (
          <Heaven id={prefix} x={307} y={173} r={rank === 4 ? 159 : 138} tier={rank} />
        )}
        {aura && (
          <g data-socket="aura" opacity={stage ? 0.28 : 0.65}>
            {img(aura, 149, 6, 227, 230)}
          </g>
        )}
        <Ground size={scale} />
        <g transform={`translate(300 348) scale(${scale}) translate(-300 -348)`}>
          <g className="woodcut" style={{ transformOrigin: (bx + fx) / 2 + 'px ' + Math.max(by, fy) + 'px' }}>
            <g className="ribcage">
              <Socket at={wingAnchor} kind="wing">
                {!stage && rank >= 3 && (!wing || dorsal) && (
                  <g transform={feather === 'plume' ? 'scale(-1 1)' : undefined}>
                    {img(feather, feather === 'plume' ? 0 : -288, -185, 311, 214)}
                  </g>
                )}
                {!stage &&
                  rank === 2 &&
                  !wing &&
                  !spirit &&
                  img(parts[head].element === 'fire' ? 'dijiangWing' : 'wings', -170, -105, 189, 143)}
                {wing && !dorsal && (
                  <g transform={wing === 'plume' ? 'scale(-1 1)' : undefined}>
                    {img(wing, wing === 'plume' ? -20 : -256, -174, 279, 205)}
                  </g>
                )}
                {dorsal && img(wing, -142, -149, 187, 178)}
              </Socket>
              {whole ? (
                <image
                  data-socket="body"
                  key={spirit}
                  className="spirit-art"
                  href={art('spirits/' + spirit)}
                  width="582"
                  height="362"
                  x="12"
                  y="-11"
                  preserveAspectRatio="xMidYMax meet"
                />
              ) : (
                <>
                  {echo && (
                    <>
                      <EchoNeck id={prefix} x={hx - 127} y={86} />
                      <g transform={`translate(${hx - 126} 88) scale(.66) rotate(-19)`}>{headPiece}</g>
                    </>
                  )}
                  <Socket at={tailAnchor} kind="tail">
                    <g transform={cub ? 'scale(.75)' : undefined}>
                      {img(
                        paw
                          ? (
                              {
                                flameHeel: 'cinder',
                                gouMang: 'brush',
                                goldHook: 'thunderTail',
                                kuiniu: 'claw',
                              } as Record<string, string>
                            )[tail]
                          : tail,
                        -174,
                        -164,
                        211,
                        194,
                      )}
                    </g>
                  </Socket>
                  <g data-socket="body">{img(body, 108, 103, 383, 245)}</g>
                  <Socket at={tailAnchor} kind="root">
                    <Ruff ink={ink} tip={jewel[parts[tail].element]} tail />
                  </Socket>
                  {!broken && (
                    <Socket at={headAnchor} kind="neck">
                      <Ruff
                        ink={jewel[parts[body].element]}
                        tip={jewel[parts[head].element]}
                        armored={rank > 1}
                      />
                      {inlays[head] && (
                        <Barb id={prefix} transform="translate(-23 -48) rotate(-58) scale(1.14)" />
                      )}
                      {!stage && !echo && (rank >= 2 || inlays[head]) && (
                        <Barb id={prefix} transform="translate(-15 -52) rotate(-39) scale(1.49)" />
                      )}
                      <g transform={cub ? 'translate(-6 8) scale(1.035)' : undefined}>
                        {headPiece}
                        {moodState?.includes('watch') && <WatchEye long={long} />}
                      </g>
                    </Socket>
                  )}
                  {!stage && (rank > 1 || inlays[body]) && (
                    <>
                      <Aegis
                        id={prefix}
                        transform={`translate(${hx - 84} ${hy + 26}) scale(${rank >= 3 ? 1.02 : 0.76})`}
                      />
                      <Filigree id={prefix} x={hx - 98} y={hy + 17} carved={!!inlays[body]} />
                    </>
                  )}
                  {((stage && !!wing && !dorsal) || (!stage && rank >= 2 && (!dorsal || rank >= 3))) && (
                    <Socket at={wingAnchor} kind="wing">
                      <Coverts ink={jewel[parts[wing || body].element]} spirit={spirit} id={prefix} />
                    </Socket>
                  )}
                  {paw &&
                    [
                      [bx, by],
                      [fx, fy],
                    ].map(([x, y], i) => <g key={i}>{img(tail, x - 36, y - 79, 86, 89)}</g>)}
                </>
              )}
            </g>
          </g>
        </g>
      </svg>
    )
  },
  (a, b) =>
    a.stage === b.stage &&
    a.tier === b.tier &&
    a.spirit === b.spirit &&
    a.broken === b.broken &&
    a.moodState === b.moodState &&
    a.ids.length === b.ids.length &&
    a.ids.every((id, i) => id === b.ids[i]),
)

export function Totem({ id }: { id: string }) {
  const recipe = recipes[id]
  return <Creature spirit={id} ids={Object.values(recipe.requiredPartIds).map((row) => row[0])} tier={3} />
}
export function Beast({
  reels,
  spirit,
  tier,
  moodState,
}: {
  moodState?: string
  reels: ReelState[]
  spirit?: string
  tier?: number
}) {
  if (reels[0].blinded) return <div className="blind-beast">无相</div>
  return (
    <Creature
      stage
      spirit={spirit}
      moodState={moodState}
      tier={tier}
      ids={reels.map((r) => currentPart(r).id)}
      broken={reels[0].brokenTurns > 0}
    />
  )
}

export const Motes = memo(function Motes() {
  return (
    <div className="motes" aria-hidden>
      {Array.from({ length: 54 }, (_, i) => (
        <i
          key={i}
          style={{
            left: ((i * 173) % 100) + '%',
            bottom: ((i * 11) % 80) + '%',
            animationDelay: -(i * 1.93) + 's',
            animationDuration: 6 + (i % 9) + 's',
          }}
        />
      ))}
    </div>
  )
})

export function SpriteFilter() {
  return (
    <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden>
      <style>{variantStyles}</style>
      <filter id="bronze-patina" colorInterpolationFilters="sRGB">
        <feColorMatrix type="saturate" values=".46" />
        <feComponentTransfer>
          <feFuncR type="table" tableValues=".05 .08 .11 .16 .24 .37 .54 .69 .85" />
          <feFuncG type="table" tableValues=".05 .12 .17 .21 .31 .42 .51 .63 .76" />
          <feFuncB type="table" tableValues=".04 .08 .12 .16 .23 .28 .36 .45 .56" />
          <feFuncA type="table" tableValues="0 0 0 .12 .40 .62 .8 .94 1" />
        </feComponentTransfer>
      </filter>
      <filter id="block-print" x="-6%" y="-10%" width="112%" height="122%" colorInterpolationFilters="sRGB">
        <feTurbulence type="fractalNoise" baseFrequency=".38 .14" numOctaves="1" seed="8" result="fiber" />
        <feDisplacementMap
          in="SourceGraphic"
          in2="fiber"
          scale="2.1"
          xChannelSelector="R"
          yChannelSelector="G"
          result="gouge"
        />
        <feColorMatrix type="saturate" values=".59" />
        <feComponentTransfer result="carved">
          <feFuncR type="table" tableValues=".05 .09 .16 .39 .43 .65 .78 .91 .95" />
          <feFuncG type="table" tableValues=".04 .08 .14 .31 .37 .56 .65 .81 .87" />
          <feFuncB type="table" tableValues=".035 .066 .12 .24 .30 .45 .54 .68 .76" />
        </feComponentTransfer>
        <feOffset in="SourceAlpha" dx="-1.3" dy="-1.8" result="rim" />
        <feFlood floodColor="#e6d7bc" floodOpacity=".76" />
        <feComposite in2="rim" operator="in" />
        <feComposite in="carved" operator="over" />
      </filter>
      <filter id="ink-silhouette" colorInterpolationFilters="sRGB">
        <feFlood floodColor="#141418" />
        <feComposite in2="SourceGraphic" operator="in" />
      </filter>
      <filter id="ink-cut" colorInterpolationFilters="sRGB">
        <feColorMatrix type="saturate" values=".91" />
        <feComponentTransfer>
          <feFuncA type="table" tableValues="0 0 0 .12 .40 .62 .8 .94 1" />
        </feComponentTransfer>
      </filter>
    </svg>
  )
}
