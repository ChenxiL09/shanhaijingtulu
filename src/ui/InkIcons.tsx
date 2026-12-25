import type { SVGProps } from 'react'

type InkProps = SVGProps<SVGSVGElement> & { size?: number | string }
// A solid ink keyline, a mineral wash, then a broken dry-brush highlight.
function carve(d: string) {
  return function Cut({ size = 24, strokeWidth, fill = 'none', ...rest }: InkProps) {
    return (
      <svg
        width={size}
        height={size}
        className="ink-icon"
        viewBox="0 0 32 32"
        fill={fill}
        stroke="currentColor"
        strokeWidth={Math.max(2.55, Number(strokeWidth) || 0)}
        strokeLinejoin="bevel"
        strokeLinecap="square"
        aria-hidden
        {...rest}
      >
        <path
          d={d}
          fillRule="evenodd"
          fill={fill === 'none' ? 'var(--icon-wash, currentColor)' : fill}
          fillOpacity={fill === 'none' ? 0.16 : 1}
          strokeWidth="4.2"
          stroke="var(--icon-ink,#141418)"
        />
        <path d={d} fill="none" strokeWidth="2.6" />
        <path
          d={d}
          transform="translate(-.5 -.6)"
          stroke="var(--icon-wash,#ffd47a)"
          fill="none"
          strokeWidth="1.18"
          strokeDasharray="5 9 1 4 7 12"
        />
      </svg>
    )
  }
}
export const Settings = carve(
  'M13 3h6l1 5 6-2 3 6-5 4 5 4-4 6-5-2-1 5h-6l-2-5-5 1-3-5 4-4-4-5 4-5 5 2Z M16 11l5 5-5 5-5-5Z',
)
export const Volume2 = carve('M3 12h6l8-7v22l-8-7H3zM22 12q4 4 0 8M25 6q10 10 0 20')
export const VolumeX = carve('M3 12h5l7-7v22l-7-7H3zM20 12l9 9m-9 0 9-10')
export const Heart = carve('M16 4Q23 15 26 19Q28 29 16 29Q3 29 6 18Z M10 19q0 6 5 6')
export const HeartPulse = carve('M16 27Q-4 11 8 6Q13 4 16 11Q21 2 27 8Q32 17 16 27ZM4 17h7l3-4 3 8 3-4h8')
export const Shield = carve('M4 6L16 3l12 3-2 15-10 8L6 21ZM16 6v19M9 12l7 4 7-4')
export const LockKeyhole = carve('M5 13l22-1v14L16 29 5 26ZM9 12V8Q15-1 23 8v4M16 17l2 2-2 5-2-5Z')
export const LockKeyholeOpen = carve('M5 14l21-1v13L16 29 5 26ZM10 12V8Q14-1 22 6M16 18v5')
export const BookOpen = carve('M3 6q7-2 13 3 7-4 13-3v19q-7-2-13 2-6-4-13-2ZM16 9v18M8 11v8M23 11v7')
export const ScrollText = carve('M6 4h20v23H6zM3 4h26M3 28h26M12 9v12M17 9v6m4-6v12')
export const Map = carve('M4 6l8-2 8 4 8-3v21l-8 2-9-4-7 3ZM8 18l5-6 4 5 4-7 4 7M13 21h10')
export const Sword = carve('M4 28l8-8-1-5L27 4l-2 8-11 10-4-1ZM6 15l11 11M4 25l3 4')
export const Swords = carve('M4 4l8 4 16 20M4 4l2 7 7 5M28 4l-8 4L4 28M28 4l-2 8-6 4M4 17l11 11M28 17L17 28')
export const Compass = carve('M16 2l10 4 4 10-5 10-9 4-10-5-4-9L6 6ZM23 9l-4 11-10 3 4-10ZM13 13l6 6')
export const ScanEye = carve('M3 12Q14 -2 26 12Q14 27 3 12ZM14 8l5 4-5 5-4-5ZM20 20l9 9')
export const Orbit = carve(
  'M5 16a11 11 0 1 1 22 0 11 11 0 1 1-22 0M3 25Q-1 21 14 11T29 7Q33 11 18 21T3 25M15 15l2 2',
)
export const Smartphone = carve('M9 3h14v26H9ZM10 7h12M10 23h12M16 26h1')
export const X = carve('M6 5l20 22M27 6L5 26')
export const ChevronRight = carve('M11 5l11 11-12 11 8-11Z')
export const ChevronLeft = carve('M21 5L9 16l13 11-8-11Z')
export const ChevronsRight = carve('M5 6l10 10L5 26M17 6l10 10-10 10')
export const ArrowRight = carve('M3 16h25M18 6l10 10-10 10M4 13l4 3-4 3')
export const Check = carve('M4 16l8 10L28 6 12 21Z')
const ring = 'M16 3a13 13 0 1 0 .1 0Z'
export const CircleCheck = carve(ring + 'M9 16l5 5 9-11')
export const CircleDot = carve(ring + 'M16 12l4 4-4 4-4-4Z')
export const Clock3 = carve(ring + 'M16 8v9h7')
export const HelpCircle = carve(ring + 'M11 12q0-5 6-4 9 3-1 10v1M16 23h.1')
export const Flame = carve('M5 21Q4 16 10 11L9 17Q17 10 14 3Q23 7 21 17L25 11Q32 27 18 29L17 19 11 28Z')
export const FlameKindling = carve('M9 20Q3 10 13 9l-1 5 6-11q12 12 2 17l-3-7-2 7ZM5 23l21 6M5 29l21-6')
export const Droplets = carve('M11 10Q-4 28 11 28T11 10ZM23 3q-11 14 0 14T23 3Z')
export const Waves = carve(
  'M3 23Q12 22 14 13T26 6Q16 9 23 16L26 12 29 19M4 28Q15 26 17 19Q20 25 29 24M3 17l6-5',
)
export const Wind = carve('M3 12h15C31 10 21 0 16 6M6 17h18q9 0 3-7M4 22h11q8 7-3 6')
export const Sun = carve(
  'M9 16a7 7 0 1 1 14 0 7 7 0 1 1-14 0ZM16 2v4m0 20v4M2 16h4m20 0h4M6 6l2 2m16 16 2 2M6 26l2-2M24 8l2-2',
)
export const Sunrise = carve('M4 21h24M8 20a8 8 0 0 1 16 0M16 4v4M3 9l4 4M25 13l4-4M8 26h16')
export const Moon = carve('M18 3Q-2 8 6 23Q19 37 29 16Q11 22 18 3Z')
export const Mountain = carve('M2 26l8-16 4 7L20 4l10 22ZM11 26l4-9M17 14l4-2 3 4')
export const CloudLightning = carve(
  'M10 20C-1 22 1 10 8 11Q14-3 23 10C31 8 33 21 23 20M17 12l-6 10h6l-3 8 9-13h-7Z',
)
export const Crown = carve('M3 9l7 5 6-10 6 10 7-6-4 17H7ZM9 20h14M16 13v3')
export const PawPrint = carve(
  'M6 24l10-10 10 10-3 4-7-2-7 2ZM5 11l3 6-5-2ZM11 5l3 6-4-1ZM21 5l-3 6 4-2ZM27 11l-3 6 5-2Z',
)
export const Star = carve('M16 3l4 9 10 1-8 6 2 10-8-6-9 6 3-10-8-6 10-1Z')
export const Sparkles = carve('M13 5l3 9 9 3-9 3-3 9-3-9-8-3 8-3ZM25 3v7M22 6h7')
export const Gem = carve('M4 12l5-7h14l5 7-12 16ZM4 12h24M16 5l-5 7 5 16 5-16Z')
export const Coins = carve('M3 13a10 10 0 1 1 20 0 10 10 0 1 1-20 0ZM10 10h6v6h-6ZM10 24Q29 37 29 15l-4-5')
export const Hammer = carve('M11 5l4-2 14 12-7 7-11-11-6 1ZM14 14L3 26l4 3 11-12')
export const Pickaxe = carve('M6 5q15-3 22 21L18 16 6 29 3 26l12-13Z')
export const Anchor = carve('M16 10a4 4 0 1 1 .1 0v18M8 14h16M4 18l2 6 10 5 10-6 2-6M4 18l5 2M28 17l-5 3')
export const Leaf = carve('M7 24Q1 7 28 4Q29 28 7 24ZM4 28l17-17M13 18h7')
export const Sprout = carve('M16 29V16Q5 19 3 6Q14 5 16 16Q16 4 29 3Q27 17 16 16M8 28h16')
export const Bird = carve('M3 10l6-2Q15 0 20 13L29 5l-3 13-7 3 8 6-12-3Q7 24 7 14ZM12 10h1M12 15q2 5 7 2')
export const Flower2 = carve('M16 28Q0 23 3 11l8 4 5-12 6 12 7-6Q32 24 16 28ZM11 15l5 13 6-13M4 28h24')
export const Feather = carve('M4 29L23 9M9 24l-1-8L20 4l9-1-2 11-5 2 1 3-10 6ZM15 18v-6')
export const Hand = carve('M9 27L3 16l3-2 5 5V7l3-1 2 11V3h3v13l3-10 3 1-2 11 4-5 2 2-7 13Z')
export const Dices = carve('M3 11l15-7 11 9-2 13-17 3-7-8ZM3 11l9 6 17-4M12 17l-2 12M16 10h1m0 12h1m4-3h1')
export const PenLine = carve('M6 24l3-8L22 3l6 5-14 14ZM5 28h23M17 9l5 5')
export const Stamp = carve('M5 21h22v6H5ZM9 19l4-5-3-7 6-4 6 4-3 7 4 5ZM4 30h24')
export const Zap = carve('M19 2L5 18h9l-2 12 15-17H17Z')
export const Link = carve('M10 12L5 17q-6 13 8 10l6-6M21 20l6-6Q32 2 20 4l-7 7M10 22l12-12')
export const Split = carve('M4 25L26 5m-8 0h9v8M4 6l8 7m7 6 7 7m-8 0h9v-8')
export const Infinity = carve('M16 16C-1-11-1 43 16 16S33 43 16 16Z')
export const Repeat2 = carve('M4 17v-7h24l-6-6m6 11v8H4l6 6')
export const RefreshCw = carve('M28 16Q28 4 15 4Q0 6 5 21Q16 37 27 21M20 12l8 4 1-9')
