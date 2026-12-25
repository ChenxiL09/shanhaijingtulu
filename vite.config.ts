import { defineConfig } from 'vite'

import { createRequire } from 'node:module'
import { readFileSync, writeFileSync, mkdirSync, readdirSync } from 'node:fs'
import { resolve } from 'node:path'
const subset = createRequire(import.meta.url)('subset-font')
export default defineConfig(async () => {
  const text = readdirSync('src', { recursive: true, encoding: 'utf8' })
    .filter((f) => /\.(tsx?|css)$/.test(f))
    .map((f) => readFileSync('src/' + f, 'utf8'))
    .join('')
  const chars = [...new Set(text.match(/[^\x00-\xff]/gu))].sort().join('')
  const alias: Record<string, string> = {}
  mkdirSync('.test', { recursive: true })
  const names =
    '山海造化轮经南西北东大荒内序章天命星游历问道战回合重转抽牌弃手攻盾击后气运精灵锁定部位首躯尾翼象蜕变开卷图鉴宝库法新种印血五行相生同源异纯克制双破招真降世伏初习神兽风雨云水火金木土夫诸饕餮应龙九尾狐凤凰毕方玄武穷奇白泽麒麟狌狌烛阴混沌教庭乾坤开始继续试炼无尽梯演外篇每日残确认取取消胜负已成再来一次收下选择封掌中雷断裂归惊天劫霜雪玉莲造物坛鬼市铸炉秘境装配整理机匣行囊道途道别归途'
  for (const [name, w, alphabet] of [
    ['noto-sans-sc', 500, chars],
    ['noto-sans-sc', 700, chars],
    ['ma-shan-zheng', 400, names],
  ] as const) {
    const file = '@fontsource/' + name + '/files/' + name + '-chinese-simplified-' + w + '-normal.woff2'
    const path = resolve('.test/' + name + '-' + w + '.woff2')
    writeFileSync(
      path,
      await subset(readFileSync('node_modules/' + file), alphabet, { targetFormat: 'woff2' }),
    )
    alias[file] = path
  }
  return {
    resolve: { alias },
    base: './',
    build: {
      target: 'es2022',
      modulePreload: false,
      rollupOptions: {
        output: {
          // Keep the framework cacheable when only gameplay or the art changes.
          manualChunks(id: string) {
            if (id.includes('/node_modules/'))
              return /\/(react|react-dom|scheduler)\//.test(id) ? 'framework' : 'pixi'
            if (id.includes('/src/data/')) return 'catalog'
          },
        },
      },
    },
  }
})
