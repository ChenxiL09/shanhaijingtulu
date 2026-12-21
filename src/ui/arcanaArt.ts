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
  furnace: ['#a73a1b', '#40231d', ''],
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

// A smoke plume, burning contract and bronze ding form one engraved vignette.
// Metallic edges are drawn over the ink, so small cards retain a readable rim.
const vessel = `<g stroke-linejoin="round" stroke-linecap="round">
 <path d="M-70 37Q-37 48-15 42L60 46L30 49L71 51Q35 55-62 51L-23 48Z" fill="#1b211e"/>
 <path d="M-22 -6Q-61-30-40-44Q-37-32-31-35Q-36-50-11-63Q-21-53-14-47Q-7-43-7-29Q9-39 6-50Q34-35 22-19Q36-20 40-40Q51-25 32-12L46-21Q39 8 9 8Z"
 fill="url(#fire)" stroke="#a73318" stroke-width="1.7"/>
 <path d="M-21-4Q-41-16-38-29L-30-19Q-26-34-18-35Q-24-18-16-23Q-6-28-1-44Q2-33 11-30L4-11Q19-21 17-29Q26-23 28-11L23-5Z" fill="#ffdc8b"/>
 <path d="M-46-33Q-44-24-40-24L-39-16Q-55-23-46-33M-2-57Q1-52-7-47L-3-54M39-53Q41-48 34-45L35-51" fill="#c7371c"/>
 <g transform="translate(2 -29) rotate(23)" stroke="#261d15" stroke-width="1.5">
  <path fill="#eed7a7" d="M-24-15H26V12L17 9L12 17L6 12H-17L-23 4L-19-2L-25-6Z"/>
  <path d="M-20-12H24M-19 8H19M-12-9L-12-5M-8-10V3M-2-10V-6M-2-4V5M2-10V1M7-10V5M11-10V0" fill="none"/>
  <path d="M-16-7V5M16 -9V3" stroke="#b33e1e" stroke-width="3.6" stroke-dasharray="3 1"/>
  <path d="M22-17Q26-21 30-17V14Q27 20 22 14Z" fill="url(#gold)"/>
  <path d="M22-16Q26-12 30-17M23 11Q26 14 29 10" fill="none"/>
 </g>
 <path d="M-19 4Q-38-19-20-27L-18-15Q-11-14-9-31Q2-25 2-15L9-21Q7-8-1 5ZM13 4Q7-24 26-24L22-17L40-29L31-6Z" fill="url(#fire)"/>
 <path d="M-41-6L-32 30L-39 44L-34 47L-26 43L-17 35L16 36L24 45L33 47L32 33L40-6Z" fill="url(#verdigris)" stroke="#151915" stroke-width="3"/>
 <path d="M-43-5H42L41 2H-42ZM-32 30L-39 44L-34 46L-25 42L-19 33M24 32L30 44M-32 27Q0 39 32 27" stroke="url(#gold)" stroke-width="3.5" fill="none"/>
 <path d="M-42 12C-69 6-54-22-42-8L-36 7L-47 0M42 12C69 6 54-22 42-8L36 7L47 0" stroke="#1e201c" stroke-width="7" fill="none"/>
 <path d="M-43 10C-67 5-54-21-43-8L-40 2M43 10C67 5 54-21 43-8L40 2" stroke="url(#gold)" stroke-width="2.2" fill="none"/>
 ${[-1, 1]
   .map(
     (d) => `<g transform="scale(${d},1)" stroke="#dfb472" stroke-width="1.5" fill="none">
  <path d="M0 26L8 12L19 7L33 8L31 19L26 22L17 19L16 12L24 11L25 15L20 15M31 24L11 22L4 29M0 16V6H12L6 9Z"/>
  <path d="M35 8L34 19M5 30L21 29" stroke-width=".8"/>
 </g>`,
   )
   .join('')}
 <path d="M-29 4H33M-31 30Q-2 41 30 30" stroke="#daba77" stroke-width="1.2" stroke-dasharray="2 2" fill="none"/>
</g>`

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
  const sun = (seed % 2 ? 1 : -1) * Math.round(42 + random() * 13)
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
    return `<circle cx="${Math.round(Math.sin(a) * b)}" cy="${Math.round(Math.cos(a) * b * 0.8)}" r="${(0.4 + random() ** 3 * 1.4).toFixed(2)}" fill="${i % 5 ? '#141210' : '#C83622'}"/>`
  }).join('')
  const angle = Math.floor(random() * 29) - 14
  // Desaturate the fibres before blending. Raw turbulence is RGB noise,
  // which reads as coloured pixels rather than paper on a high DPI display.
  const iris = `<g transform="translate(0 -3) rotate(${angle}) scale(.96)" stroke-linejoin="round" stroke-linecap="round">
    <use href="#subject" stroke="#f9e8c5" stroke-width="6.5" fill="#1a2020" opacity=".82"/>
    <use href="#subject" stroke="#201d19" stroke-width="5" fill="url(#verdigris)"/>
    <use href="#subject" stroke="url(#gold)" stroke-width="2.35" fill="url(#cuts)"/>
    <use href="#subject" stroke="#fff3d6" stroke-width=".58" stroke-dasharray="23 2 6 4" fill="none"/>
  </g>`
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="360" height="280" viewBox="-90 -70 180 140">
  <defs>
  <filter id="rice" color-interpolation-filters="sRGB">
    <feTurbulence type="fractalNoise" baseFrequency=".27 .42" numOctaves="3" seed="${seed % 127}" result="grain"/>
    <feDisplacementMap in="SourceGraphic" in2="grain" scale="1.7" xChannelSelector="R" yChannelSelector="B" result="dry"/>
    <feColorMatrix in="grain" type="matrix" values=".19 .33 .1 0 .56 .19 .33 .1 0 .56 .19 .33 .1 0 .56 0 0 0 0 1" result="paper"/>
    <feBlend in="dry" in2="paper" mode="multiply"/>
  </filter>
  <radialGradient id="sheet"><stop stop-color="#ffeecd"/><stop offset="1" stop-color="#dbc198"/></radialGradient>
  <linearGradient id="fire" x2="0" y2="1"><stop stop-color="#9e2210"/><stop offset=".57" stop-color="#f46725"/><stop offset="1" stop-color="#ffe197"/></linearGradient>
  <linearGradient id="gold" x2=".24" y2=".97"><stop stop-color="#8e5225"/><stop offset=".27" stop-color="#f0d18e"/><stop offset=".5" stop-color="#ce903a"/><stop offset=".76" stop-color="#f8e5af"/><stop offset="1" stop-color="#a06928"/></linearGradient>
  <linearGradient id="verdigris" x2=".6" y2="1"><stop stop-color="#253633"/><stop offset=".72" stop-color="#172521"/><stop offset="1" stop-color="#44281d"/></linearGradient>
  <pattern id="cuts" width="7" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(-39)"><path fill="${light}" opacity=".71" d="M0 0H7L1 2Z M3 3H8L8 4Z"/></pattern>
  <g id="subject">${path}</g></defs>
  <rect width="180" height="140" x="-90" y="-70" fill="#d4bea0"/>
  <g filter="url(#rice)">
  <rect x="-91" y="-71" width="182" height="142" fill="url(#sheet)"/>
  <circle cx="${sun}" cy="-31" r="24" fill="#b3301d"/>
  <g fill="#474239" opacity=".35">${ridge(-8, 1)}</g>
  <g fill="#33312b" opacity=".77">${ridge(21, 2)}</g>
  <path d="M-95 8Q-53 1 -27 18Q-57 11-66 25Q-28 12 4 29Q-39 21-50 27L-89 37L-40 27Q-83 46-92 42Z M93-20Q51-19 47-2Q62-10 81-5Q34 5 34 19Q57 6 96 0Z" fill="#fff0d9" opacity=".8"/>
  <g fill="#19221e">${ridge(63, 3)}</g>
  <path d="M-91 36Q-34 20 37 40Q-48 32-95 47L-21 37Q-39 41-60 48Q-22 40 29 45Q-27 42-73 57L-55 49L-93 60Z M96 30Q59 35 53 42Q79 35 88 41Q50 41 19 57Q49 48 91 47Z" fill="#f6e9d3"/>
  <path fill="#6d5e4b" opacity=".44" d="M-90-30Q-44-53-20-42L-42-44Q-58-45-92-24M88-55Q32-44 42-40Q69-49 93-47Z"/>
  ${spray}
  ${id === 'furnace' ? vessel : iris}
  <g opacity=".36">${streaks}</g>
  <path d="M-86 70L-85 64L-76 66L-65 60L-63 62L-70 64L-45 58L-52 64Q-6 54 16 62Q71 50 92 56L92 74Z" fill="#272720" opacity=".83"/>
  <path fill="#ae301c" d="M-76 -49h10v21h-10z"/><path stroke="#fff3cd" fill="none" d="M-74 -45h6l-4 3 2 4h-4v7h6v-5"/>
  </g></svg>`
  const url =
    'data:image/svg+xml,' +
    encodeURIComponent(svg).replaceAll("'", '%27').replaceAll('(', '%28').replaceAll(')', '%29')
  cache.set(id, url)
  return url
}
