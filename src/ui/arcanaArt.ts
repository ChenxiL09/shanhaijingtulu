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
  bellCast: [
    '#d59243',
    '#503221',
    `
    <path d="M-8-28Q-18-51 0-51T8-28M-25-22Q0-39 25-22L30 20 38 34Q0 19-38 34L-30 20Z"/>
    <path d="M-14 29Q0 51 14 29M-25-13Q0-25 25-13M-30 19Q0 7 30 19M-8-18V14M8-18V14M0-12 5-2 0 7-5-2Z"/>
    <path d="M-17-5H-22V1H-17ZM17-5H22V1H17ZM-39-8Q-48 0-42 13M39-8Q48 0 42 13M-48-16Q-61 0-50 21M48-16Q61 0 50 21" fill="none"/>`,
  ],
  foxGuide: [
    '#8cbaa4',
    '#143d3a',
    `
    <path d="M-8 38Q-59 37-51-17Q-44 10-20 11M8 38Q59 37 51-17Q44 10 20 11M-16 30Q-55-6-35-41Q-36-14-9-17M16 30Q55-6 35-41Q36-14 9-17M0-5Q-21-23 4-52Q-1-34 13-31Z"/>
    <path d="M0 45 -25 23-18 22-30 11-25 8-31-28-9-10Q0-13 9-10L31-28 25 8 30 11 18 22 25 23Z" fill="#fff5d2"/>
    <path d="M-19 3 -6 10-4 16-14 13ZM19 3 6 10 4 16 14 13ZM0-6 4 2 0 11-4 2ZM-4 31H4L0 36Z" fill="#a62d21"/>`,
  ],
  etch: [
    '#a7b59a',
    '#244c4d',
    `
    <path d="M-54 15-24-23-16-16 4-49 19-7 32-20 52 15Z M-54 20H51M-39 27H43M-32 34H11M22 34H37"/>
    <path d="M-22 11 4-49 2-27 10-9 0-15-7 0Z M-44 10-24-23-29-5Z"/>
    <path d="M-10 9H29V46H-10Z" fill="#9f2219"/>
    <path d="M-4 15H8L1 21V38H7V29H-5M14 14H23V39H13V27H20M17 19V24" fill="none"/>`,
  ],
  kinVow: [
    '#be5644',
    '#381722',
    `
    <path d="M0 44Q-17 36-29 15Q-56-7-38-47Q-39-17-22-10L-17-26-14-1-5-9-7 16L0 25 7 16 5-9 14-1 17-26 22-10Q39-17 38-47Q56-7 29 15Q17 36 0 44Z"/>
    <path d="M-37-23-35-5-21 13-14 14-9 27M37-23 35-5 21 13 14 14 9 27M-51 19Q-29 37-9 35M51 19Q29 37 9 35" fill="none"/>
    <path d="M0-46Q-24-12 0-12Q24-12 0-46Z" fill="#db4429"/>`,
  ],
  starMap: [
    '#a5baca',
    '#193550',
    `
    <circle r="37"/><path d="M-32-19A38 38 0 0 1 32-19M-41-26-33-18-20-21M32 19A38 38 0 0 1-32 19M41 26 33 18 20 21" fill="none"/>
    <ellipse rx="55" ry="15" transform="rotate(-28)" fill="none"/>
    <ellipse rx="15" ry="48" transform="rotate(-28)" fill="none"/>
    <path d="M0-24 5-5 19 0 5 5 0 24-5 5-19 0-5-5ZM27-28 30-34 33-28 39-25 33-22 30-16 27-22 21-25Z" fill="#f6c065"/>
    <path d="M-38 22-30 17-23 20-19 14-11 18" fill="none"/>`,
  ],
}

const cache = new Map<string, string>()
export function arcanaArt(id: string): string | undefined {
  if (id.endsWith('+')) id = id.slice(0, -1)
  const symbol = engravings[id]
  if (!symbol) return
  const cached = cache.get(id)
  if (cached) return cached
  const [light, dark, path] = symbol
  // A dry brush breaks up where the bristles run out of ink.
  let seed = Object.keys(engravings).indexOf(id) + 16
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const sun = random() > 0.5 ? 41 : -40
  const ridge = (base: number, n: number) => {
    const peaks = Array.from({ length: 9 }, () => random() * 28)
    const outline = Array.from({ length: 91 }, (_, i) => {
      const x = i * 2 - 90,
        t = i / 12,
        a = Math.floor(t)
      const y =
        base +
        Math.sin(i * 0.18 + n * 4) * 10 -
        peaks[a] * (1 - t + a) -
        peaks[a + 1] * (t - a) -
        random() * 5
      return [x, Math.round(y)]
    })
    return (
      '<path d="M' +
      outline.join('L') +
      'V72H-92Z"/><path fill="#e6d7bc" opacity=".58" d="' +
      outline.map(([x, y]) => 'M' + x + ' ' + y + 'l-6 10 3 -7Z').join('') +
      '"/>'
    )
  }
  const streaks = Array.from({ length: 82 }, (_, i) => {
    const a = ((i * 47) % 139) - 70,
      x = Math.floor(random() * 162 - 81),
      r = (random() * 1.6 + 0.12).toFixed(2)
    return `<path d="M${x} ${a}l${Math.round(random() * 60 + 6)} -4 -13 ${r}Z" fill="${i % 4 ? '#e6d7bc' : dark}" opacity=".45"/>`
  }).join('')
  const spray = Array.from({ length: 65 }, (_, i) => {
    const a = random() * 6.28,
      b = 41 + random() * 44
    return `<circle cx="${Math.round(Math.sin(a) * b)}" cy="${Math.round(Math.cos(a) * b * 0.8)}" r="${(0.4 + random() ** 3 * 2.4).toFixed(2)}" fill="${i % 5 ? '#141210' : '#C83622'}"/>`
  }).join('')
  const angle = Math.floor(random() * 29) - 14
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="360" height="280" viewBox="-90 -70 180 140">
  <defs>
  <filter id="rice" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".26 .42" numOctaves="3" seed="${seed % 127}" result="grain"/>
  <feDisplacementMap in="SourceGraphic" in2="grain" scale="3" xChannelSelector="R" yChannelSelector="B" result="dry"/>
  <feBlend in="dry" in2="grain" mode="multiply"/></filter>
  <linearGradient id="gold" x2=".7" y2="1"><stop stop-color="#c83622"/><stop offset=".47" stop-color="#dca746"/><stop offset="1" stop-color="#e6d7bc"/></linearGradient>
  <pattern id="cuts" width="9" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(-39)"><path fill="${light}" d="M0 0H9L1 2Z M3 3H8L8 4Z"/></pattern>
  <g id="subject">${path}</g></defs>
  <rect width="180" height="140" x="-90" y="-70" fill="#e6d7bc"/>
  <g filter="url(#rice)">
  <rect x="-90" y="-70" width="180" height="140" fill="#f2dfba"/>
  <circle cx="${sun}" cy="-28" r="31" fill="#C83622"/>
  <g fill="${light}" opacity=".47">${ridge(-3, 1)}</g>
  <g fill="${dark}" opacity=".83">${ridge(19, 2)}</g>
  <g fill="#141210">${ridge(54, 3)}</g>
  <path fill="${light}" d="M-92 39Q-37 13 26 20L18 15Q36 24 91 -24L76 3 92 -8Q45 27 -26 36L0 37 -92 66Z"/>
  ${spray}
  <g transform="translate(0 -4) rotate(${angle}) scale(1.04)" stroke-linejoin="round">
   <use href="#subject" stroke="#0d0b0a" stroke-width="8" fill="#141210"/>
   <use href="#subject" stroke="#dca746" stroke-width="3.4" fill="${dark}"/>
   <use href="#subject" stroke="#0d0b0a" stroke-width="2.2" fill="url(#cuts)" transform="translate(1.2 1)"/>
   <use href="#subject" stroke="#ffeec8" stroke-width="1.2" fill="none" stroke-dasharray="19 4 1 2"/>
  </g>${streaks}
  <path fill="#0d0b0a" d="M-90 24L-45 56 -49 47 -22 66 14 53 4 60 90 29V71H-90Z"/>
  <path fill="#c83622" d="M-76 -49h10v21h-10z"/><path stroke="#fff3cd" fill="none" d="M-74 -45h6l-4 3 2 4h-4v7h6v-5"/>
  </g></svg>`
  const url =
    'data:image/svg+xml,' +
    encodeURIComponent(svg).replaceAll("'", '%27').replaceAll('(', '%28').replaceAll(')', '%29')
  cache.set(id, url)
  return url
}
