const motifs: Record<string, string> = {
  sundial: 'M16 59Q41 43 67 58Q42 73 16 59ZM32 56L52 11L47 52L36 61ZM20 39L9 33M58 40L71 27M25 28L20 16',
  shackle:
    'M19 38L62 34L59 58L41 68L21 57ZM26 35C19 3 65 4 56 35L49 36C56 13 27 13 33 36ZM41 42L47 49L41 57L36 49Z',
  ash: 'M17 69Q24 16 66 9L56 30L67 23L56 43L43 47L49 49ZM15 73L58 20L25 62Z',
  cocoon:
    'M41 11C63 18 70 60 42 69C10 62 18 24 41 11M27 28L58 43L26 51L58 59M56 28L23 39L54 50L32 65M40 11L25 5',
  mirror:
    'M22 21L41 12L60 20L70 38L62 56L42 67L22 60L12 40ZM41 21A19 19 0 1 1 40 21ZM29 34L47 27M34 53L54 41',
  thorn: 'M13 21L30 42L41 13L51 43L68 21L60 56L40 65L19 55ZM18 49L64 49M41 39L36 45L41 51L46 45Z',
  jadeRing:
    'M14 42A19 19 0 1 1 49 48L39 43A9 9 0 1 0 27 48L27 60Q16 56 14 42ZM40 31A19 19 0 1 1 34 52L43 47A9 9 0 1 0 44 40Z',
  shellDrum:
    'M16 26Q41 13 65 24L61 54Q42 70 19 56ZM17 26Q38 42 64 24M21 33L28 55L39 34L47 57L60 33M21 7L57 46',
  featherKnife: 'M17 64L26 50L26 36L69 10Q64 42 36 52L21 69ZM17 38L41 61M28 48L64 16',
  inkPot: 'M14 53L34 13L68 29L45 70ZM23 48L36 24L57 32L42 57ZM23 57L59 10',
  die: 'M39 10L67 25L64 55L39 71L14 53L13 25ZM13 25L39 43L67 25M39 43V71M34 24L41 19L47 24L40 30ZM25 40L29 44M24 50L28 54M50 48L54 45',
  bellTree: 'M24 66L45 11L52 14L30 68ZM22 12L70 28L51 57L46 42L31 53L36 28L20 34ZM31 16L24 50L13 63',
}
const cache = new Map<string, string>()
export function treasureIcon(id: string) {
  if (!Object.hasOwn(motifs, id)) return
  if (!cache.has(id))
    cache.set(
      id,
      'data:image/svg+xml,' +
        encodeURIComponent(
          `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80"><defs><linearGradient id="au" x2=".35" y2="1"><stop stop-color="#a46223"/><stop offset=".44" stop-color="#fff0bc"/><stop offset=".64" stop-color="#cd7f38"/><stop offset=".92" stop-color="#ebc573"/></linearGradient><pattern id="engrave" width="6" height="6" patternUnits="userSpaceOnUse"><path d="M-2 3L4 -3M0 7L7 0" stroke="#863920" stroke-width="2"/></pattern></defs><path d="${motifs[id]}" fill="#40251a" stroke="#090707" stroke-width="6"/><path d="${motifs[id]}" fill="url(#engrave)" fill-rule="evenodd" stroke="url(#au)" stroke-width="3.6" stroke-linejoin="round"/><path d="M56 56L62 61L68 56L63 64L69 70L61 66L56 72L58 64Z" fill="#e0532c"/></svg>`,
        ),
    )
  return cache.get(id)
}
