const motifs: Record<string, string> = {
  xuanyuan: 'M12 43L25 12 56 19 67 45 48 69 19 60Z M25 26L52 36 32 49 49 56M40 18L35 30 43 39 32 65',
  taiji:
    'M40 10A30 30 0 1 0 40 70A15 15 0 1 0 40 40A15 15 0 0 1 40 10A30 30 0 0 1 40 70M38 24h5v5h-5ZM38 53h5v5h-5Z',
  scroll: 'M14 15H25V66H14ZM25 20L56 16V60L25 63ZM56 10H66V66H56ZM28 49L36 35L43 41L53 26M28 54L52 51',
  staff: 'M21 70L42 33C26 7 67 3 64 22C57 46 42 23 54 20M26 70L48 34M29 46L42 51M34 39L45 44M39 29L21 18',
  stone: 'M9 48L27 17 53 12 71 42 56 63 29 67ZM27 17L31 44 56 63M31 44L53 12M31 44L71 42M9 48L31 44',
  pearl: 'M15 37A25 25 0 1 0 65 37A25 25 0 1 0 15 37M23 30Q26 18 43 20M14 68Q27 53 40 63T67 64',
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
          `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80"><circle cx="40" cy="40" r="39" fill="#1a1714"/><circle cx="40" cy="40" r="36" stroke="#c99e52" stroke-width="3" stroke-dasharray="64 2 3 1" fill="#263b35"/><circle cx="40" cy="40" r="32" stroke="#9e6338" stroke-dasharray="4 3" fill="none"/><defs><linearGradient id="au" x2=".35" y2="1"><stop stop-color="#9e6338"/><stop offset=".42" stop-color="#e8dec6"/><stop offset=".6" stop-color="#c99e52"/><stop offset="1" stop-color="#9e6338"/></linearGradient><pattern id="engrave" width="6" height="6" patternUnits="userSpaceOnUse"><path d="M-2 3L4 -3M0 7L7 0" stroke="#863920" stroke-width="2"/></pattern></defs><g transform="translate(7 7) scale(.82)"><path d="${motifs[id]}" fill="#40251a" stroke="#090707" stroke-width="6"/><path d="${motifs[id]}" fill="url(#engrave)" fill-rule="evenodd" stroke="url(#au)" stroke-width="3.6" stroke-linejoin="round"/><path d="M56 56L62 61L68 56L63 64L69 70L61 66L56 72L58 64Z" fill="#b83423"/></g></svg>`,
        ),
    )
  return cache.get(id)
}
