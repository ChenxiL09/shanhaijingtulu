// The miniature woodcuts are vector paths. Keeping each engraving self-contained
// lets it appear identically on a hand, in the market and in the portable build.
const engravings: Record<string, [string, string, string]> = {
  marrow: [
    '#ae3024',
    '#501c21',
    `
    <path d="M-23 48L-12 20 46-43 29-11-12 33ZM-35 11 1 42M-25 30-45 50"/>
    <path d="M22 7C19 21 7 30 8 39C7 60 37 60 37 39C37 29 24 23 22 7Z" fill="#f16b43"/>
    <path d="M14 38Q14 46 21 48M-4 23 28-15"/>`,
  ],
  ransom: [
    '#ae6a27',
    '#432418',
    `
    <path d="M-41-34-7-46-14-7-3-4-13 43Q-37 28-41-7Z M8-44 42-35V-3Q42 31 2 47L20-9H7Z"/>
    <path d="M-31-27-19-32M-34-16-23-20M-32-4-23-9M31-26 18-31M32-15 23-19M31-5 26-7M-55-3H54M42-15 55-3 42 9" fill="none"/>`,
  ],
  furnace: [
    '#e24f1d',
    '#551d1b',
    `
    <path d="M-39-11H39L34 23Q24 47 0 40Q-24 47-34 23Z M-27 33-32 50M27 33 32 50M-46-11H46"/>
    <path d="M-24-12Q-35-32-18-42L-17-28Q2-38-3-58Q23-44 13-26L29-39Q34-25 21-12Z" fill="#ffa744"/>
    <path d="M0 0 14 13 0 27-14 13Z M-38-5Q-62-19-49 10L-34 17M38-5Q62-19 49 10L34 17"/>`,
  ],
  escrow: [
    '#397760',
    '#0c3036',
    `
    <path d="M0 49Q-10-2 23-47M-3 39Q-30 13-45 19Q-42 44-3 39M-2 14Q-40-2-31-28Q-5-22-2 14M1 22Q43 21 43-14Q6-10 1 22"/>
    <path d="M-25 30-7 37M-20-11-5 6M30 0 4 18M15-23Q-5-23 5-50Q18-45 15-23M16-22Q44-16 43-42Q23-47 16-22Z"/>`,
  ],
  tempest: [
    '#5967a0',
    '#191932',
    `
    <path d="M1-49-29 2H-4L-21 56 40-16H8L27-49Z" fill="url(#gold)"/>
    <path d="M-19 32Q-64 20-45-20L-43-6M-45-20-56-13M29-33Q70-1 33 27L49 25M33 27 34 15M-22-34Q-57-33-55-13M29 42Q56 37 57 17" fill="none"/>`,
  ],
  abdicate: [
    '#d27a2d',
    '#3b2824',
    `
    <path d="M-37 21Q-40-10-4-18L-16-35 25-21-4 10-4-3Q-23 0-37 21M37-15Q39 10 1 20L14 37-30 21 0-10 0 4Q25 0 37-15" transform="rotate(-22)"/>
    <circle cx="-32" cy="-29" r="9"/><circle cx="32" cy="29" r="9"/>`,
  ],
  spoil: [
    '#ba4226',
    '#411523',
    `
    <path d="M-33-18-13-31 0-16 16-31 34-17 0 27Z" fill="#ad3327"/>
    <path d="M8-54-12-6 1-7-7 28 17-14 3-11Z" fill="url(#gold)"/>
    <path d="M-7 45Q-56 13-51-21L-30 3-22 9-31 0-26-6-9 10ZM7 45Q56 13 51-21L30 3 22 9 31 0 26-6 9 10Z"/>`,
  ],
  almanac: [
    '#28787f',
    '#092337',
    `
    <path d="M-54 0Q0-59 54 0Q0 59-54 0Z"/>
    <circle r="22"/><path d="M0-22 5-5 23 0 5 5 0 24-5 5-23 0-5-5Z" fill="url(#gold)"/>
    <path d="M-25-30-34-42 0-34 16-46 26-31M-24 31-8 48 4 36 28 40 24 31" fill="none"/>`,
  ],
  ransomStone: [
    '#938038',
    '#254238',
    `
    <path d="M-43-28-28-41-9-32 8-43 14-30 35-33 44-15 32 0 26-14-30-11-33 0Z"/>
    <path d="M-49-8-33 29-8 47 20 40 40 24 52-8 28 13 23-1 7 22-10 24-24 3-26 20Z"/>
    <path d="M-14-9 3-19 16-4 6 13-7 11Z M-10-2 0-4 9 2" fill="#85caba"/>`,
  ],
  pledge: [
    '#b7502b',
    '#532221',
    `
    <path d="M-33-42H33L30-26 10-2 34 28 32 42H-32L-34 28-10-2-30-26Z"/>
    <path d="M-40-45H40M-40 45H40M-23-27H23L0 0ZM-23 35Q0 6 23 35Z" fill="url(#gold)"/>
    <path d="M0 4V17" stroke-dasharray="1 5"/>`,
  ],
  eclipse: [
    '#cc4a25',
    '#33203a',
    `
    <circle cx="-10" cy="-7" r="32" fill="#dc5327"/><circle cx="9" cy="6" r="34" fill="#0b2330"/>
    <path d="M-3-25Q24-4 0 30Q51 12 23-20Z" fill="url(#gold)"/>
    <path d="M-39 22-51 33M-23 34-29 48M-8 40-8 53M36-29 47-42M24-37 28-52M5-42 6-55"/>`,
  ],
  gamble: [
    '#a3342d',
    '#2b1420',
    `
    <path d="M0-49 42-24 42 23 0 49-42 24-42-24Z M-42-24 0 0 42-24M0 0V49"/>
    <g fill="url(#gold)"><circle cy="-24" r="6"/><circle cx="-28" cy="2" r="4"/><circle cx="-13" cy="23" r="4"/>
    <circle cx="29" cy="2" r="4"/><circle cx="14" cy="23" r="4"/><circle cx="21" cy="12" r="4"/></g>`,
  ],
  mirage: [
    '#707bb3',
    '#1b2940',
    `
    <path d="M-54-4Q-33-48 0-42Q-11-29-1-21Q17-56 49-29Q4-11-10-3Z M-54 4Q-33 48 0 42Q-11 29-1 21Q17 56 49 29Q4 11-10 3Z"/>
    <path d="M-31-13-12-20M-31 13-12 20M-54 0H52M19-3 45-9M19 3 45 9"/>
    <circle cx="-23" cy="-24" r="2"/><circle cx="-23" cy="24" r="2"/>`,
  ],
  tide: [
    '#288d95',
    '#0b2437',
    `
    <path d="M-59 24Q-24 19-10-21Q5-53 37-32Q7-33 14-11L27-19Q38-8 28 2Q50 0 56 22Q31 4 12 26Q-21 52-59 24Z"/>
    <path d="M-30 26Q-17 24 3-10Q-1 10 18 12M-15 29Q8 13 14 20M-35 0-50-9M-24-19-32-27" fill="none"/>
    <circle cx="-34" cy="-9" r="4"/><circle cx="40" cy="-12" r="4"/>`,
  ],
}

const cache = new Map<string, string>()
export function arcanaArt(id: string): string | undefined {
  const symbol = engravings[id]
  if (!symbol) return
  const cached = cache.get(id)
  if (cached) return cached
  const [light, dark, path] = symbol
  const marks = Array.from(
    { length: 24 },
    (_, i) => `<path transform="rotate(${i * 15})" d="M0-70V-${i % 3 ? 67 : 63}"/>`,
  ).join('')
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="360" height="280" viewBox="-90 -70 180 140">
  <defs>
    <radialGradient id="bg"><stop stop-color="${light}"/><stop offset="1" stop-color="${dark}"/></radialGradient>
    <linearGradient id="gold" x2=".4" y2="1"><stop stop-color="#ffe6a7"/><stop offset=".36" stop-color="#fff6db"/><stop offset=".75" stop-color="#d59f54"/><stop offset="1" stop-color="#f9df91"/></linearGradient>
    <pattern id="rain" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(-33)"><path stroke="#ffcca4" stroke-width=".65" d="M0 0H7M0 3H2"/></pattern>
  </defs>
  <rect x="-90" y="-70" width="180" height="140" fill="url(#bg)"/>
  <rect x="-90" y="-70" width="180" height="140" fill="url(#rain)" opacity=".2"/>
  <g fill="none" stroke="#edcc8e" opacity=".65" transform="translate(0 -5)">
    <circle r="71" stroke-width=".6"/><circle r="62" stroke-width=".7"/><circle r="59" stroke-dasharray="1 4"/>${marks}
    <path d="M-96 23H-70Q-55 23-63 16Q-72 8-77 17M-92 27H-57M60-24H88M90-8H66Q57-8 57-15Q57-23 69-20Q76-15 68-13H62"/>
  </g>
  <g stroke="url(#gold)" stroke-width="2.7" stroke-linejoin="round" stroke-linecap="round" fill="${dark}" transform="translate(0 -6) scale(.94)">${path}</g>
  </svg>`
  const url =
    'data:image/svg+xml,' +
    encodeURIComponent(svg).replaceAll("'", '%27').replaceAll('(', '%28').replaceAll(')', '%29')
  cache.set(id, url)
  return url
}
