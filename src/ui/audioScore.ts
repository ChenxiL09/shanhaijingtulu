// One array per 4/4 bar. Each pair is an eighth-note offset and a
// semitone above C3. The last two scores add F sharp (变徵) to C D E G A.
type Bar = readonly (readonly [number, number])[]
interface Suite {
  name: string
  bpm: number
  bars: readonly Bar[]
}
export const suites = {
  south: {
    name: '南山 · 采玉',
    bpm: 72,
    bars: [
      [
        [0, 0],
        [3, 7],
        [4, 12],
        [6, 14],
      ],
      [
        [0, 16],
        [2, 14],
        [5, 7],
      ],
      [
        [0, 9],
        [1, 12],
        [4, 7],
        [7, 4],
      ],
      [
        [0, 2],
        [3, 4],
        [4, 0],
      ],
      [
        [0, 7],
        [2, 12],
        [3, 14],
        [5, 19],
      ],
      [
        [0, 16],
        [3, 12],
        [6, 9],
      ],
      [
        [0, 7],
        [2, 4],
        [5, 2],
        [6, 7],
      ],
      [
        [0, 0],
        [4, 12],
      ],
    ],
  },
  west: {
    name: '西山 · 叩关',
    bpm: 78,
    bars: [
      [
        [0, 2],
        [1, 9],
        [3, 14],
        [4, 9],
        [6, 2],
      ],
      [
        [0, 4],
        [2, 7],
        [3, 9],
        [6, 14],
      ],
      [
        [0, 19],
        [2, 16],
        [4, 14],
        [5, 9],
        [7, 7],
      ],
      [
        [0, 2],
        [3, 14],
        [6, 2],
      ],
      [
        [0, 9],
        [2, 14],
        [4, 21],
        [6, 16],
        [7, 14],
      ],
      [
        [0, 12],
        [1, 7],
        [3, 4],
        [4, 9],
        [7, 7],
      ],
      [
        [0, 4],
        [2, 7],
        [4, 14],
        [5, 9],
        [7, 14],
      ],
      [
        [0, 2],
        [1, 9],
        [4, 2],
      ],
    ],
  },
  north: {
    name: '北山 · 飞雪',
    bpm: 74,
    bars: [
      [
        [0, -3],
        [5, 4],
        [7, 7],
      ],
      [
        [0, 9],
        [4, 7],
        [6, 0],
      ],
      [
        [1, 2],
        [3, 4],
        [6, -3],
      ],
      [
        [0, -5],
        [4, -3],
      ],
      [
        [0, 9],
        [4, 16],
        [7, 14],
      ],
      [
        [0, 12],
        [6, 7],
      ],
      [
        [0, 4],
        [3, 2],
        [5, 0],
        [7, -5],
      ],
      [
        [0, -3],
        [6, 9],
      ],
    ],
  },
  wilds: {
    name: '大荒 · 倾天',
    bpm: 94,
    bars: [
      [
        [0, 7],
        [2, 0],
        [3, 6],
        [4, 7],
        [6, 14],
      ],
      [
        [0, 16],
        [3, 14],
        [5, 7],
        [7, 6],
      ],
      [
        [0, 4],
        [1, 7],
        [4, 12],
        [6, 9],
      ],
      [
        [0, 6],
        [2, 7],
        [4, 2],
        [5, 6],
        [7, 7],
      ],
      [
        [0, 14],
        [2, 7],
        [4, 16],
        [6, 19],
      ],
      [
        [0, 18],
        [1, 19],
        [3, 12],
        [4, 9],
        [6, 4],
      ],
      [
        [0, 6],
        [2, 9],
        [3, 14],
        [5, 12],
        [7, 7],
      ],
      [
        [0, 0],
        [3, 7],
        [4, 6],
        [7, 2],
      ],
    ],
  },
  mirror: {
    name: '混沌 · 返照',
    bpm: 98,
    bars: [
      [
        [0, 0],
        [1, 6],
        [2, 7],
        [4, 12],
        [5, 7],
        [7, 6],
      ],
      [
        [0, 2],
        [2, 9],
        [3, 14],
        [5, 9],
        [6, 6],
        [7, 2],
      ],
      [
        [0, 7],
        [1, 14],
        [3, 18],
        [4, 19],
        [6, 14],
      ],
      [
        [0, 12],
        [2, 6],
        [3, 4],
        [6, 0],
        [7, -5],
      ],
      [
        [0, 0],
        [2, 12],
        [3, 18],
        [4, 19],
        [5, 21],
        [7, 19],
      ],
      [
        [0, 18],
        [1, 12],
        [3, 9],
        [4, 6],
        [6, 7],
        [7, 12],
      ],
      [
        [0, 14],
        [1, 12],
        [2, 9],
        [3, 7],
        [4, 6],
        [6, 2],
      ],
      [
        [0, 0],
        [3, 6],
        [4, 7],
        [6, 0],
      ],
    ],
  },
} as const satisfies Record<string, Suite>
export type SuiteId = keyof typeof suites
export const musicFor = (act: number, enemy?: string, stage = 2): SuiteId =>
  enemy === 'chaos'
    ? stage === 1
      ? 'wilds'
      : 'mirror'
    : ((['south', 'west', 'north', 'wilds'] as const)[act - 1] ?? 'south')
export const voices = {
  taotie: [0.56, 55],
  fuzhu: [0.49, 440],
  yinglong: [0.54, 73],
  fox: [0.52, 330],
  fenghuang: [0.58, 659],
  bifang: [0.42, 185],
  xuanwu: [0.59, 65],
  qiongqi: [0.47, 98],
  baize: [0.51, 784],
  qilin: [0.57, 262],
} as const
export const reelPan = (index: number, count: number) => (count < 2 ? 0 : -0.6 + (1.2 * index) / (count - 1))
export const hallSeconds = 1.48

// Deterministic excitation, independent of the game's random stream.
export function stringSamples(rate: number, hz: number, seconds = 2.25, damping = 0.995) {
  const period = Math.max(2, Math.round(rate / hz - 0.5))
  const out = new Float32Array(Math.ceil(rate * seconds))
  let seed = 317,
    dc = 0
  for (let i = 0; i < period; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    out[i] = seed / 2147483648 - 1
    dc += out[i] / period
  }
  for (let i = 0; i < period; i++) out[i] -= dc
  // Karplus–Strong. The two-tap low pass contributes another half sample.
  for (let i = period; i < out.length; i++) {
    out[i] = 0.5 * damping * (out[i - period] + out[i - period - 1 < 0 ? period - 1 : i - period - 1])
  }
  return out
}
