// The miniature woodcuts are vector paths. Keeping each engraving self-contained
// lets it appear identically on a hand, in the market and in the portable build.
const engravings: Record<string, string> = {
  hibernate:
    '<path d="M-48-28H48L36-17V32L22 42H-22L-36 32V-17ZM-22-31V-43H22V-31M-34-10H34M-25 3Q-31 35 9 30T23 8Q-13-9-14 13T11 15H0"/>',
  unseal:
    '<path d="M-48-9H-10L-28 12H-8L-21 43H-44ZM48-9H23L14 8H29L-6 43H44ZM-2-50L-21 4H2L-8 33L30-4H11L32-50ZM-51-35L-35-22M47-35L38-22"/>',
  alchemy:
    '<path d="M-45 31L-35 10H-12L0 37L-27 47ZM-45 2Q-45-34-8-40L-17-51L11-39L-9-17L-8-28Q-26-28-45 2ZM10 14Q-14-51 24-16Q60-36 41 14L22 36ZM9 0L33 7L22 26ZM9 45Q43 40 54 8"/>',
  pebble:
    '<path d="M-47 5L-25-32L4-22L20 0L-6 22L-30 19ZM-25-32L-20-9L20 0M-20-9L-30 19M-54 27Q-25 49 20 29T54 30M22 18L43-4M27-9L43-30M11-26L22-45"/>',
  nudge:
    '<path d="M-54 11Q-64-10-36-10Q-35-28-14-22Q10-59 36-25Q62-20 45 0L23 3Q39-5 27-15Q6-19 6 1L-11 11Z"/><path d="M-48 24H2V11L53 30 1 49V37H-35L-13 30ZM-35-2L-5-7M-10-22L7-29" />',
  lock: '<path d="M-20-16V-32C-20-56 22-56 22-32V-15H11V-29C11-46-9-46-9-29V-16ZM-42-17H42L36 31 0 48-36 31Z"/><path fill="none" d="M-32-7H32L27 23 0 36-27 23ZM0 0L8 9 4 14 7 26H-7L-4 14-8 9ZM-19 0V17M19 0V17"/>',
  gather:
    '<path d="M-51 4Q-15 8 0 45Q-42 41-51 4ZM51 4Q15 8 0 45Q42 41 51 4ZM0-52Q-36-7 0 21Q36-7 0-52Z"/><path fill="none" d="M-42-33Q-25-34-25-16L-39-17Q-19-10-21 8M42-33Q25-34 25-16L39-17Q19-10 21 8M0-35V11M-31 19L-10 37M31 19L10 37"/>',
  respin:
    '<path d="M-36 25A46 46 0 0 1 31-34L42-46 44-12 11-9 22-23Q-22-50-36 25ZM36-1A39 39 0 0 1-19 41L-34 50-32 19-2 19-12 29Q16 43 36-1Z"/><circle r="13"/><path d="M-5-5H5V5H-5Z" fill="none"/>',
  wild: '<path d="M-43-43L-20-30Q0-49 20-30L43-43 33-3 25 28 0 51-25 28-33-3Z"/><path d="M-28-13-5 1-10 8-22 3ZM28-13 5 1 10 8 22 3ZM-9 23 0 18 9 23 0 29ZM0-30L5-20 0-7-5-20Z" fill="#fff4ce"/><path d="M-22 16L-41 24M22 16L41 24M-15 32L-27 39M15 32L27 39"/>',
  pick: '<circle cx="12" cy="-15" r="27"/><path d="M-10-49Q-60-42-31-6Q-73-37-10-49ZM-56 32Q-17 5 7 7L24 13Q28 18 7 19L23 22 56 0Q53 20 27 37L-17 42-35 50Z"/><path fill="none" d="M-52 3H-25L-16-3M34-38L45-47M47-26L58-30M-32 22L-14 37M-8 25L18 29"/>',
  bind: '<path d="M-40-19Q-45-10-34 0L-14 20Q4 31 14 12L6 4Q0 15-9 7L-31-15-20-33-11-24-3-32-17-47Q-27-54-42-30Z"/><path transform="rotate(180)" d="M-40-19Q-45-10-34 0L-14 20Q4 31 14 12L6 4Q0 15-9 7L-31-15-20-33-11-24-3-32-17-47Q-27-54-42-30Z"/><path d="M-11-12H11V12H-11ZM-4-4H4V4H-4Z"/>',
  triple: [-1, 0, 1]
    .map(
      (i) =>
        `<g transform="translate(${i * 35} ${i ? 14 : -16}) scale(.83) rotate(${i * 19})"><path d="M-21-36L-11-22Q0-30 11-22L21-36 18-4 23 10 9 26 0 37-9 26-23 10-18-4Z"/><path d="M-14-7L-4 0-10 3ZM14-7L4 0 10 3ZM-9 17H9L0 24Z" fill="none"/></g>`,
    )
    .join(''),
  graft:
    '<path d="M-18 48Q0 15-9-13L-34-32-11-24-9-48 3-22 28-39 7-6 3 27 18 46 0 39Z"/><path d="M-12 3Q-49 4-53-18Q-23-20-12 3M8 12Q28-25 53-13Q45 12 8 12M-25 12L15 24M-20 22L14 33M-32-38-53-48-43-28ZM21-29L47-49 45-31Z"/>',
  remake:
    '<path d="M-50-19L-26-43 1-17-20 7ZM48-27L23-44 6-12 28 4ZM-28 47L-15 15 15 11 24 44Z"/><path d="M-60 7Q-52 26-34 26L-37 15-22 32-46 42-40 32Q-61 30-60 7M30 31L42 14 32 12 51 3 57 22 49 18Q43 31 30 31M-31-30L-14-13M37-26L24-12M-9 23L11 22M-11 31L12 29"/>',
  blood:
    '<path d="M0-50C-9-28-29-6-29 8A29 29 0 0 0 29 8C29-9 11-31 0-50Z"/><path d="M-17-3Q-30 23 3 25L-7 16ZM-50-28Q-30-3-49-5Q-58-7-50-28ZM45-18Q28 5 45 5Q57 5 45-18ZM-32 39H28M-48 46H50" fill="#fff4ce"/>',
  repair:
    '<path d="M-46 35L31-44Q52-55 42-32ZM31-32L38-39"/><path fill="none" d="M35-40C-23-63 9-24-40-23Q-63-21-50-3M-20 47Q-5 7 46-9M-12 21L0 38M5 10L16 25M21 0L33 15M36-9L49 5"/>',
  marrow: `
    <path d="M-23 48L-12 20 46-43 29-11-12 33ZM-35 11 1 42M-25 30-45 50"/>
    <path d="M22 7C19 21 7 30 8 39C7 60 37 60 37 39C37 29 24 23 22 7Z" fill="#f16b43"/>
    <path d="M14 38Q14 46 21 48M-4 23 28-15"/>`,
  ransom: `
    <path d="M-41-34-7-46-14-7-3-4-13 43Q-37 28-41-7Z M8-44 42-35V-3Q42 31 2 47L20-9H7Z"/>
    <path d="M-31-27-19-32M-34-16-23-20M-32-4-23-9M31-26 18-31M32-15 23-19M31-5 26-7M-55-3H54M42-15 55-3 42 9" fill="none"/>`,
  furnace: '',
  escrow: `
    <path d="M0 49Q-10-2 23-47M-3 39Q-30 13-45 19Q-42 44-3 39M-2 14Q-40-2-31-28Q-5-22-2 14M1 22Q43 21 43-14Q6-10 1 22"/>
    <path d="M-25 30-7 37M-20-11-5 6M30 0 4 18M15-23Q-5-23 5-50Q18-45 15-23M16-22Q44-16 43-42Q23-47 16-22Z"/>`,
  tempest: `
    <path d="M1-49-29 2H-4L-21 56 40-16H8L27-49Z" fill="url(#gold)"/>
    <path d="M-19 32Q-64 20-45-20L-43-6M-45-20-56-13M29-33Q70-1 33 27L49 25M33 27 34 15M-22-34Q-57-33-55-13M29 42Q56 37 57 17" fill="none"/>`,
  abdicate: `
    <path d="M-37 21Q-40-10-4-18L-16-35 25-21-4 10-4-3Q-23 0-37 21M37-15Q39 10 1 20L14 37-30 21 0-10 0 4Q25 0 37-15" transform="rotate(-22)"/>
    <circle cx="-32" cy="-29" r="9"/><circle cx="32" cy="29" r="9"/>`,
  spoil: `
    <path d="M-33-18-13-31 0-16 16-31 34-17 0 27Z" fill="#ad3327"/>
    <path d="M8-54-12-6 1-7-7 28 17-14 3-11Z" fill="url(#gold)"/>
    <path d="M-7 45Q-56 13-51-21L-30 3-22 9-31 0-26-6-9 10ZM7 45Q56 13 51-21L30 3 22 9 31 0 26-6 9 10Z"/>`,
  almanac: `
    <path d="M-54 0Q0-59 54 0Q0 59-54 0Z"/>
    <circle r="22"/><path d="M0-22 5-5 23 0 5 5 0 24-5 5-23 0-5-5Z" fill="url(#gold)"/>
    <path d="M-25-30-34-42 0-34 16-46 26-31M-24 31-8 48 4 36 28 40 24 31" fill="none"/>`,
  ransomStone: `
    <path d="M-43-28-28-41-9-32 8-43 14-30 35-33 44-15 32 0 26-14-30-11-33 0Z"/>
    <path d="M-49-8-33 29-8 47 20 40 40 24 52-8 28 13 23-1 7 22-10 24-24 3-26 20Z"/>
    <path d="M-14-9 3-19 16-4 6 13-7 11Z M-10-2 0-4 9 2" fill="#85caba"/>`,
  pledge: `
    <path d="M-33-42H33L30-26 10-2 34 28 32 42H-32L-34 28-10-2-30-26Z"/>
    <path d="M-40-45H40M-40 45H40M-23-27H23L0 0ZM-23 35Q0 6 23 35Z" fill="url(#gold)"/>
    <path d="M0 4V17" stroke-dasharray="1 5"/>`,
  eclipse: `
    <circle cx="-10" cy="-7" r="32" fill="#dc5327"/><circle cx="9" cy="6" r="34" fill="#0b2330"/>
    <path d="M-3-25Q24-4 0 30Q51 12 23-20Z" fill="url(#gold)"/>
    <path d="M-39 22-51 33M-23 34-29 48M-8 40-8 53M36-29 47-42M24-37 28-52M5-42 6-55"/>`,
  gamble: `
    <path d="M0-49 42-24 42 23 0 49-42 24-42-24Z M-42-24 0 0 42-24M0 0V49"/>
    <g fill="url(#gold)"><circle cy="-24" r="6"/><circle cx="-28" cy="2" r="4"/><circle cx="-13" cy="23" r="4"/>
    <circle cx="29" cy="2" r="4"/><circle cx="14" cy="23" r="4"/><circle cx="21" cy="12" r="4"/></g>`,
  mirage: `
    <path d="M-54-4Q-33-48 0-42Q-11-29-1-21Q17-56 49-29Q4-11-10-3Z M-54 4Q-33 48 0 42Q-11 29-1 21Q17 56 49 29Q4 11-10 3Z"/>
    <path d="M-31-13-12-20M-31 13-12 20M-54 0H52M19-3 45-9M19 3 45 9"/>
    <circle cx="-23" cy="-24" r="2"/><circle cx="-23" cy="24" r="2"/>`,
  tide: `
    <path d="M-59 24Q-24 19-10-21Q5-53 37-32Q7-33 14-11L27-19Q38-8 28 2Q50 0 56 22Q31 4 12 26Q-21 52-59 24Z"/>
    <path d="M-30 26Q-17 24 3-10Q-1 10 18 12M-15 29Q8 13 14 20M-35 0-50-9M-24-19-32-27" fill="none"/>
    <circle cx="-34" cy="-9" r="4"/><circle cx="40" cy="-12" r="4"/>`,
  bellCast: `
    <path d="M-8-28Q-18-51 0-51T8-28M-25-22Q0-39 25-22L30 20 38 34Q0 19-38 34L-30 20Z"/>
    <path d="M-14 29Q0 51 14 29M-25-13Q0-25 25-13M-30 19Q0 7 30 19M-8-18V14M8-18V14M0-12 5-2 0 7-5-2Z"/>
    <path d="M-17-5H-22V1H-17ZM17-5H22V1H17ZM-39-8Q-48 0-42 13M39-8Q48 0 42 13M-48-16Q-61 0-50 21M48-16Q61 0 50 21" fill="none"/>`,
  foxGuide: `
    <path d="M-8 38Q-59 37-51-17Q-44 10-20 11M8 38Q59 37 51-17Q44 10 20 11M-16 30Q-55-6-35-41Q-36-14-9-17M16 30Q55-6 35-41Q36-14 9-17M0-5Q-21-23 4-52Q-1-34 13-31Z"/>
    <path d="M0 45 -25 23-18 22-30 11-25 8-31-28-9-10Q0-13 9-10L31-28 25 8 30 11 18 22 25 23Z" fill="#fff5d2"/>
    <path d="M-19 3 -6 10-4 16-14 13ZM19 3 6 10 4 16 14 13ZM0-6 4 2 0 11-4 2ZM-4 31H4L0 36Z" fill="#a62d21"/>`,
  etch: `
    <path d="M-54 15-24-23-16-16 4-49 19-7 32-20 52 15Z M-54 20H51M-39 27H43M-32 34H11M22 34H37"/>
    <path d="M-22 11 4-49 2-27 10-9 0-15-7 0Z M-44 10-24-23-29-5Z"/>
    <path d="M-10 9H29V46H-10Z" fill="#9f2219"/>
    <path d="M-4 15H8L1 21V38H7V29H-5M14 14H23V39H13V27H20M17 19V24" fill="none"/>`,
  kinVow: `
    <path d="M0 44Q-17 36-29 15Q-56-7-38-47Q-39-17-22-10L-17-26-14-1-5-9-7 16L0 25 7 16 5-9 14-1 17-26 22-10Q39-17 38-47Q56-7 29 15Q17 36 0 44Z"/>
    <path d="M-37-23-35-5-21 13-14 14-9 27M37-23 35-5 21 13 14 14 9 27M-51 19Q-29 37-9 35M51 19Q29 37 9 35" fill="none"/>
    <path d="M0-46Q-24-12 0-12Q24-12 0-46Z" fill="#db4429"/>`,
  starMap: `
    <circle r="37"/><path d="M-32-19A38 38 0 0 1 32-19M-41-26-33-18-20-21M32 19A38 38 0 0 1-32 19M41 26 33 18 20 21" fill="none"/>
    <ellipse rx="55" ry="15" transform="rotate(-28)" fill="none"/>
    <ellipse rx="15" ry="48" transform="rotate(-28)" fill="none"/>
    <path d="M0-24 5-5 19 0 5 5 0 24-5 5-19 0-5-5ZM27-28 30-34 33-28 39-25 33-22 30-16 27-22 21-25Z" fill="#f6c065"/>
    <path d="M-38 22-30 17-23 20-19 14-11 18" fill="none"/>`,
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
  id = id.replace(/\+$/, '')
  if (!Object.hasOwn(engravings, id)) return
  if (cache.has(id)) return cache.get(id)
  const index = Object.keys(engravings).indexOf(id)
  const color = ['blood', 'furnace', 'kinVow', 'spoil', 'marrow', 'lock', 'pick'].includes(id)
    ? '#B83423'
    : ['#2E5955', '#9E6338', '#497696', '#4E7A6B'][index % 4]
  const paper = '#E8DEC6',
    ink = '#1A1714'
  const subject = (id === 'furnace' ? vessel : engravings[id])
    .replace(/stroke="(?:#[0-9A-Fa-f]+|url\(#gold\))"/g, 'stroke="' + ink + '"')
    .replace(
      /fill="#([a-f0-9]{6})"/gi,
      (_, hex) => 'fill="' + (parseInt(hex.slice(0, 2), 16) > 221 ? paper : color) + '"',
    )
    .replaceAll('url(#verdigris)', 'url(#cuts)')
  const ticks = Array.from(
    { length: 40 },
    (_, i) => '<path transform="rotate(' + 9 * i + ')" d="M0-57l1 ' + (i % 5 ? 3 : 7) + ' -2 0Z"/>',
  ).join('')
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="360" height="280" viewBox="-90 -70 180 140">
 <defs>
 <filter id="rice" color-interpolation-filters="sRGB">
 <feTurbulence baseFrequency=".31 .51" numOctaves="2" seed="${index + 9}"/>
 <feColorMatrix type="saturate" values="0" result="grain"/>
 <feDisplacementMap in="SourceGraphic" in2="grain" scale="1.8" xChannelSelector="R" yChannelSelector="G"/>
 </filter>
 <pattern id="cuts" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(-37)"><rect width="6" height="6" fill="${paper}"/><path d="M0 0H6L0 3ZM3 4H6V5Z" fill="${color}"/></pattern>
 <pattern id="gold" width="4" height="5" patternUnits="userSpaceOnUse"><rect width="4" height="5" fill="${color}"/><path fill="${paper}" d="M0 0H4L0 1Z"/></pattern>
 <pattern id="fire" width="5" height="7" patternUnits="userSpaceOnUse"><rect width="5" height="7" fill="${color}"/><path d="M3 0L5 6H4Z" fill="${ink}"/></pattern>
 <g id="subject">${subject}</g></defs>
 <g filter="url(#rice)">
 <g transform="rotate(${index * 7})" fill="${color}" opacity=".65">${ticks}
 <circle r="59" stroke="${color}" stroke-width="1.2" stroke-dasharray="121 4 15 3" fill="none"/></g>
 <path fill="${ink}" opacity=".76" d="M-88 39L-72 28-68 32-50 8-53 22-45 30-37 25-25 47-87 53-55 44ZM40 42L57 22 59 29 75 4 90 26 75 17 69 34 86 42 47 50 61 39Z"/>
 <path fill="${paper}" d="M-90 31Q-64 37-37 31L-90 41M90 29Q69 35 44 34L90 41"/>
 <g transform="scale(.93)" stroke-linejoin="bevel" stroke-linecap="square">
 <use xlink:href="#subject" stroke="${color}" fill="${color}" transform="translate(2.1 1)" stroke-width="4.2"/>
 <use xlink:href="#subject" stroke="${ink}" fill="url(#cuts)" stroke-width="3.3"/>
 <use xlink:href="#subject" stroke="${ink}" fill="none" stroke-width="4.25" stroke-dasharray="8 9 4 15"/>
 </g>
 <path fill="${color}" d="M65-56h13v27H65z"/><path stroke="${paper}" stroke-width="1.8" fill="none" d="M68-52h7l-5 5v14h5v-9h-7"/>
 </g></svg>`
  const url =
    'data:image/svg+xml,' +
    encodeURIComponent(svg).replaceAll("'", '%27').replaceAll('(', '%28').replaceAll(')', '%29')
  cache.set(id, url)
  return url
}
