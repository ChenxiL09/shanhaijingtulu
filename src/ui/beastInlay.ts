// Both the inventory and the beast use these same vector engravings. Their
// 160 × 160 native boards have no external dependencies, including offline.
const cache = new Map<string, string>()
const colors: Record<string, string> = {
  gouMang: '#4E7A6B',
  kuiniu: '#C99E52',
  flameHeel: '#B83423',
  goldHook: '#E8DEC6',
  prayer: '#C94932',
  shardRidge: '#497696',
  swordRack: '#E8DEC6',
  sandalwood: '#5B8767',
}
const each = (n: number, draw: (i: number) => string) => Array.from({ length: n }, (_, i) => draw(i)).join('')
function transform(t: string, children: string) {
  return '<g transform="' + t + '">' + children + '</g>'
}
function gem(x: number, y: number, r: number) {
  return (
    '<circle cx="' +
    x +
    '" cy="' +
    y +
    '" r="' +
    r +
    '" fill="url(#sun)" stroke="url(#gold)" stroke-width="3"/>'
  )
}
function claw(id: string) {
  const bull = id === 'kuiniu'
  const flare = id === 'flameHeel'
  const bird = flare || id === 'gouMang'
  const toes = bull ? 2 : flare ? 2 : bird ? 3 : 4
  const cuff =
    '<path d="M29 10Q52 25 99 13L113 72L105 106L23 95L14 83L20 78Z" fill="url(#burnished)"/>' +
    each(4, (i) =>
      transform(
        'translate(' + -i * 3 + ' ' + i * 17 + ')',
        '<path fill="url(#gold)" d="M28 9Q61 22 99 10L114 42L86 34L39 42L16 24Z"/><path d="M34 17Q54 26 100 16L103 29L79 25L36 34L24 24Z" fill="url(#burnished)"/><path d="M45 24L94 20L70 26L66 25L38 29Z" stroke="none" fill="currentColor"/><path d="M47 18L35 31M59 21L47 33M70 20L58 32M84 19L75 29" stroke="#e2b979" stroke-width="1"/>',
      ),
    ) +
    '<path d="M68 42L86 60L78 83L64 95L48 73L49 56Z" fill="url(#gold)"/>' +
    gem(67, 65, 11)
  const talon = bull
    ? '<path fill="url(#gold)" d="M-26 0L17 2L31 39L44 49Q25 57-24 49L-33 41Z"/><path fill="url(#burnished)" d="M-24 7L10 8L24 41L-24 39Z"/><path d="M-12 9L-17 34L-8 28L-6 24L2 25Z" stroke="none" fill="currentColor"/>'
    : '<path fill="url(#gold)" d="M-13-4C24-3 31 24 35 51C26 41 6 34-15 29L-21 15Z"/><path d="M3 7Q22 16 30 43L6 29Z" fill="url(#burnished)"/><path d="M13 11Q32 23 35 49" fill="none" stroke="#fff0ae"/><path d="M-4 4L2 28L-13 22L-15 10Z" fill="currentColor"/>'
  const flutes = each(bird ? 4 : 2, (i) =>
    transform(
      'translate(34 ' + (40 + i * 13) + ') rotate(' + (-34 - i * 10) + ') scale(' + (1 - i * 0.12) + ')',
      '<path d="M0 8Q-17-12-11-53Q-1-31 19-18L9-21L11 0Z" fill="url(#gold)"/><path d="M0-3L-8-43L10-9Z" fill="url(#burnished)"/><path d="M0 0L-4-24L4-4Z" stroke="none" fill="currentColor"/>',
    ),
  )
  const spurs = flare
    ? each(3, (i) =>
        transform(
          'translate(' + (44 - i * 7) + ' ' + (44 + 22 * i) + ') scale(' + (1 - 0.15 * i) + ')',
          '<path d="M0 0Q-32 2-34-41L-22-26L-22-43Q-2-35 0-12L8-17L3 8Z" fill="url(#gold)"/><path d="M-4 0L-31-34L-17-21L-19-31Z" fill="currentColor"/>',
        ),
      )
    : ''
  const nails = each(toes, (i) =>
    transform(
      'translate(' +
        (bull ? 96 - 49 * i : flare ? 96 - i * 41 : 111 - i * (bird ? 34 : 25)) +
        ' ' +
        (88 + 4 * i) +
        ') rotate(' +
        (bull ? -8 : -15 + 6 * i) +
        ') scale(' +
        (flare ? 1.29 : 1) +
        ')',
      talon,
    ),
  )
  return flutes + cuff + spurs + nails
}
function forest(id: string) {
  if (id === 'prayer')
    return each(3, (i) =>
      transform(
        'translate(' +
          (118 - 28 * i) +
          ' ' +
          (145 + i * 6) +
          ') rotate(' +
          (-5 - i * 11) +
          ') scale(' +
          (1 - i * 0.13) +
          ')',
        '<path d="M0 8L-2-130" stroke="url(#gold)" stroke-width="6"/><path fill="#7d150e" d="M-2-126C-40-109-47-148-91-113L-63-119L-92-96Q-68-106-62-71L-72-66Q-64-40-77-33C-47-31-55-79-2-65Z"/><path d="M-5-119Q-36-111-56-119L-68-111L-60-108Q-56-81-62-71L-45-76L-28-71L-7-72Z" stroke="url(#gold)" stroke-width="3" fill="url(#burnished)"/><path d="M-42-92L-31-110L-18-92L-31-78ZM-44-105L-37-111M-21-83L-17-87" stroke="#ffc468" stroke-width="2.3" fill="#943412"/>' +
          gem(-31, -94, 5) +
          gem(-2, -128, 5),
      ),
    )
  if (id === 'sandalwood')
    return (
      '<path d="M79 157Q97 90 55 45L73 52L73 10L88 72L158 48Q93 91 105 148Z" fill="url(#gold)"/>' +
      each(7, (i) =>
        transform(
          'translate(' +
            (73 + i * 2) +
            ' ' +
            (120 - 11 * i) +
            ') scale(' +
            (i % 2 ? -0.82 : 0.85) +
            ' .81) rotate(' +
            i * 7 +
            ')',
          '<path d="M0 12Q-32-19-72-28L-30-24L-12-46L-19-19L0-11Z" fill="url(#gold)"/>' +
            each(4, (j) =>
              transform(
                'translate(' + (-48 + j * 12) + ' ' + (-20 + j * 5) + ') rotate(' + (j % 2 ? 48 : -40) + ')',
                '<path d="M0 0Q-33 0-34-23Q-14-12-4-13Z" fill="url(#leaf)" stroke="#f5c369" stroke-width="1.2"/><path d="M0 0L-24-15" stroke="#d5c47a" stroke-width=".8"/>',
              ),
            ) +
            gem(-36, -21, 5),
        ),
      )
    )
  const ice = id === 'shardRidge'
  return (
    each(5, (i) =>
      transform(
        'translate(' +
          (49 + i * 18) +
          ' ' +
          (144 - i * 3) +
          ') rotate(' +
          (-26 + i * 8) +
          ') scale(' +
          (1 - Math.abs(i - 2) * 0.13) +
          ')',
        ice
          ? '<path d="M1 3L-21-92L-6-133L12-101L21-24Z" fill="url(#leaf)" stroke="#b6dcff"/><path d="M-6-133L-9-87L1 3L11-91Z" fill="url(#burnished)" stroke="currentColor"/><path d="M-17-93L-7-124L-12-45Z" fill="white" stroke="none"/>'
          : '<path d="M-7-35L-12-103L0-130L11-104L7-35Z" fill="url(#gold)"/><path d="M0-122L-4-42L6-47L9-104Z" fill="url(#burnished)" stroke="currentColor" stroke-width="1"/><path d="M-6 0L-9-32L-29-43L-22-56L0-47L22-56L29-43L9-32L6 0Z" fill="url(#gold)"/>' +
              gem(0, -41, 6),
      ),
    ) +
    '<path d="M13 132L84 104L147 122L117 149L37 150Z" fill="url(#gold)"/><path d="M28 133L84 111L133 123L114 141L40 144Z" fill="url(#burnished)"/>' +
    gem(81, 126, 12)
  )
}
export function partEngraving(id: string) {
  const tint = colors[id]
  if (!tint) return
  if (!cache.has(id)) {
    const geometry = ['prayer', 'shardRidge', 'swordRack', 'sandalwood'].includes(id) ? forest(id) : claw(id)
    const gradient = (id: string, stops: string[]) =>
      '<linearGradient id="' +
      id +
      '" x2=".8" y2=".9">' +
      stops.map((c, i) => '<stop offset="' + i / (stops.length - 1) + '" stop-color="' + c + '"/>').join('') +
      '</linearGradient>'
    const drawing =
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160" color="' +
      tint +
      '"><defs>' +
      gradient('gold', [
        '#371206',
        '#e4ad52',
        '#e6b779',
        '#fff8cf',
        '#976027',
        '#49250c',
        '#c97f27',
        '#e9b46a',
      ]) +
      gradient('burnished', ['#988669', '#433e35', '#232322', '#4a3022', '#977656']) +
      gradient('leaf', [tint, '#202e2c', tint, '#131d19']) +
      '<radialGradient id="sun"><stop stop-color="#fff"/><stop offset=".45" stop-color="' +
      tint +
      '"/><stop offset="1" stop-color="#17141a"/></radialGradient></defs><g stroke="#2b170e" stroke-width="1.5" stroke-linejoin="round">' +
      geometry +
      '</g></svg>'
    cache.set(id, 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(drawing))
  }
  return cache.get(id)
}
