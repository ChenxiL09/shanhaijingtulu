import type { BattleReport } from '../engine/report'

const ink = '#1A1714',
  paper = '#E8DEC6',
  gold = '#C99E52',
  cinnabar = '#B83423',
  mountain = '#2E5955'
const serif = '"Noto Serif SC","Songti SC","STSong",serif'

function asData(blob: Blob) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(blob)
  })
}

// SVG images used as canvas sources cannot fetch subresources. Resolve each
// image to a local data URI, including the portable edition's embedded atlas.
async function portrait(svg: SVGSVGElement) {
  const copy = svg.cloneNode(true) as SVGSVGElement
  copy.setAttribute('viewBox', '-20 -18 640 393')
  copy.setAttribute('width', '1920')
  copy.setAttribute('height', '1179')
  await Promise.all(
    [...copy.querySelectorAll('image')].map(async (node, i) => {
      const src = node.href.baseVal.split('#')[0]
      if (src.startsWith('data:')) node.setAttribute('href', src)
      else {
        const response = await fetch(src)
        if (!response.ok) throw Error('部位缺失')
        node.setAttribute('href', await asData(await response.blob()))
      }
      const filter = getComputedStyle(svg.querySelectorAll('image')[i]).filter
      if (filter.includes('hue-rotate')) node.style.filter = filter.slice(filter.indexOf('hue-rotate'))
    }),
  )
  const img = new Image()
  img.src = await asData(new Blob([new XMLSerializer().serializeToString(copy)], { type: 'image/svg+xml' }))
  await img.decode()
  return img
}

export async function renderReport(data: BattleReport, svg: SVGSVGElement) {
  const canvas = document.createElement('canvas')
  const { width: w, height: h } = data
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')!
  const typography =
    '山海造化轮战绩卷终局本命兽上古自创真灵历史最高一击胜场出击回合机匣天劫法宝共鸣山海之种' +
    JSON.stringify(data)
  const [beast] = await Promise.all([portrait(svg), document.fonts.load('700 40px ' + serif, typography)])
  const text = (
    s: string,
    x: number,
    y: number,
    size: number,
    color = ink,
    max = 870,
    align: CanvasTextAlign = 'center',
  ) => {
    ctx.fillStyle = color
    ctx.font = '700 ' + size + 'px ' + serif
    ctx.textAlign = align
    ctx.textBaseline = 'middle'
    ctx.fillText(s, x, y, max)
  }
  function rect(x: number, y: number, width: number, height: number, color: string, stroke = 0) {
    if (stroke) {
      ctx.strokeStyle = color
      ctx.lineWidth = stroke
      ctx.strokeRect(x, y, width, height)
    } else {
      ctx.fillStyle = color
      ctx.fillRect(x, y, width, height)
    }
  }
  function rule(x: number, y: number, x1: number, y1: number, color: string, size = 2) {
    ctx.strokeStyle = color
    ctx.lineWidth = size
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(x1, y1)
    ctx.stroke()
  }
  function disc(x: number, y: number, r: number, color: string, width = 0) {
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    if (width) {
      ctx.strokeStyle = color
      ctx.lineWidth = width
      ctx.stroke()
    } else {
      ctx.fillStyle = color
      ctx.fill()
    }
  }
  function seal(s: string, x: number, y: number) {
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(-0.055)
    rect(-52, -52, 104, 104, cinnabar)
    rect(-47, -47, 94, 94, paper, 3)
    Array.from(s).forEach((c, i) => text(c, i < 2 ? 21 : -21, i % 2 ? 21 : -21, 38, paper))
    ctx.restore()
  }
  let state = Number(data.seed)
  const rand = () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296
  rect(0, 0, w, h, paper)
  const tint = ctx.createRadialGradient(540, 628, 210, 540, 793, 938)
  tint.addColorStop(0, '#f4edd988')
  tint.addColorStop(0.68, '#b49a6505')
  tint.addColorStop(1, '#7a4d2e55')
  ctx.fillStyle = tint
  ctx.fillRect(0, 0, w, h)
  for (let i = 0; i < 56000; i++) {
    const x = rand() * w,
      y = rand() * h
    if (i % 6 === 0)
      rule(
        x,
        y,
        x + rand() * 27 - 13,
        y + rand() * 20 - 10,
        i % 12 ? '#5834130e' : '#fff8d942',
        rand() + 0.33,
      )
    else rect(x, y, rand() * 2 + 1, rand() * 2, i % 2 ? '#45210911' : '#ffffed38')
  }
  rect(34, 34, w - 68, h - 68, ink, 5)
  rect(46, 46, w - 92, h - 92, ink, 2)
  rect(58, 58, w - 116, h - 116, '#9e6338', 1)
  for (const [x, y, dir, up] of [
    [47, 47, 1, 1],
    [1033, 47, -1, 1],
    [47, 1573, 1, -1],
    [1033, 1573, -1, -1],
  ]) {
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(dir, up)
    ctx.strokeStyle = mountain
    ctx.lineWidth = 5
    ctx.stroke(new Path2D('M0 76H17V17H72V57H38V37H52M17 76H93V17H135M72 0V17M0 110H37V77'))
    ctx.restore()
  }
  text('山 海 造 化 轮', 486, 151, 77)
  seal('山海战绩', 889, 148)
  rule(119, 230, 960, 230, ink, 3)
  rule(119, 239, 960, 239, ink, 1)
  text(data.mode + '　·　' + data.chapter + '　·　' + data.title, 540, 287, 33, mountain)
  // A carved astrolabe over two receding ridges. Keep the centre open for
  // the silhouette, with strokes densest near the margins of the page.
  ctx.save()
  ctx.beginPath()
  ctx.rect(79, 328, 922, 539)
  ctx.clip()
  disc(881, 405, 58, cinnabar)
  for (let layer = 0; layer < 2; layer++) {
    const line: number[] = []
    for (let x = 77; x <= 1006; x += 4) {
      const edge = Math.abs(x - 540) / 461
      line.push(
        790 +
          layer * 87 -
          edge *
            (336 +
              38 * Math.sin(x / 37 + layer * 2) +
              27 * Math.cos(x / 14) +
              12 * Math.sin(x / 8) +
              rand() * 8),
      )
    }
    ctx.beginPath()
    ctx.moveTo(77, 874)
    line.forEach((y, i) => ctx.lineTo(77 + i * 4, y))
    ctx.lineTo(1006, 874)
    ctx.fillStyle = layer ? '#2e59555c' : '#4e7a6b49'
    ctx.fill()
    for (let k = 0; k < 26; k++) {
      ctx.beginPath()
      line.forEach((y, i) =>
        ctx.lineTo(77 + i * 4, y + k * 7 + Math.sin(k / 4 + i / 6) * k * 1.1 + rand() * 4),
      )
      ctx.lineWidth = k % 4 === 0 ? 1.7 : 0.8
      ctx.strokeStyle = layer ? '#1a17146b' : '#2e59555a'
      ctx.stroke()
    }
  }
  ctx.translate(540, 595)
  for (const r of [212, 223, 252, 258]) disc(0, 0, r, '#895c2d99', r === 252 ? 3 : 1.5)
  for (let i = 0; i < 96; i++) {
    ctx.rotate(Math.PI / 48)
    rule(0, -226, 0, i % 4 ? -232 : -248, '#845625af', i % 4 ? 1 : 3)
  }
  ctx.restore()
  ctx.drawImage(beast, 112, 323, 856, 526)
  rect(79, 846, 922, 10, mountain)
  rect(79, 861, 922, 3, ink)
  const tag = data.custom ? '冠名真灵' : data.spirit ? '上古真灵' : '终局本命'
  rect(114, 891, 65, 95, cinnabar)
  Array.from(tag).forEach((c, i) => text(c, i < 2 ? 161 : 132, i % 2 ? 960 : 918, 27, paper))
  text(data.name, 555, 922, 58, ink, 706)
  text(data.lineup.join('　·　'), 555, 984, 26, mountain, 715)
  rect(86, 1033, 908, 183, ink)
  rect(95, 1042, 890, 165, gold, 2)
  text('历 史 最 高 一 击', 353, 1080, 28, gold)
  text(data.record.toLocaleString('en-US'), 353, 1154, 84, paper, 440)
  rule(600, 1063, 600, 1186, gold)
  text('本局最高　' + data.runBest, 786, 1092, 30, paper, 340)
  text(data.wins + ' 胜　·　' + data.turns + ' 次出击', 786, 1152, 27, gold, 339)
  function label(s: string, content: string, x: number, y: number, max: number) {
    rect(x, y - 23, 95, 46, mountain)
    text(s, x + 48, y, 25, paper)
    text(content, x + 115, y, 29, ink, max, 'left')
  }
  label('机 匣', data.machine, 106, 1275, 291)
  label('天 劫', data.trial, 559, 1275, 293)
  const compact = (a: string[], limit: number) =>
    a.slice(0, limit).join('、') + (a.length > limit ? ' 等' + a.length + '件' : '')
  label('法 宝', compact(data.relics, 5) || '素手入山', 106, 1349, 747)
  label(
    data.pairs.length ? '共 鸣' : '轮 槽',
    data.pairs.join('、') || data.ids.length + ' 轴　' + compact(data.enchants, 5),
    106,
    1423,
    748,
  )
  rule(109, 1473, 968, 1473, ink, 2)
  text('山 海 之 种　·　' + data.seed, 540, 1522, 34, cinnabar)
  return canvas
}

export async function exportReport(data: BattleReport, svg: SVGSVGElement) {
  const canvas = await renderReport(data, svg)
  const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, 'image/png'))
  if (!blob) throw Error('导出失败')
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = '山海造化轮-' + data.name + '-' + data.seed + '.png'
  document.body.append(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(link.href), 30000)
}
