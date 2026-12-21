import { defineConfig } from 'vite'

import { createRequire } from 'node:module'
import { readFileSync, writeFileSync, mkdirSync, readdirSync } from 'node:fs'
import { resolve } from 'node:path'
const subset = createRequire(import.meta.url)('subset-font')
export default defineConfig(async () => {
  const file = '@fontsource/noto-serif-sc/files/noto-serif-sc-chinese-simplified-600-normal.woff2'
  const text = readdirSync('src', { recursive: true, encoding: 'utf8' })
    .filter((f) => /\.(tsx?|css)$/.test(f))
    .map((f) => readFileSync('src/' + f, 'utf8'))
    .join('')
  const chars = [...new Set(text.match(/[^\x00-\xff]/gu))].sort().join('')
  const path = resolve('.test/edition-sc.woff2')
  mkdirSync('.test', { recursive: true })
  writeFileSync(path, await subset(readFileSync('node_modules/' + file), chars, { targetFormat: 'woff2' }))
  return {
    resolve: { alias: { [file]: path } },
    base: './',
    build: {
      target: 'es2022',
      rollupOptions: {
        output: {
          // Keep the framework cacheable when only gameplay or the art changes.
          manualChunks(id: string) {
            if (id.includes('/node_modules/')) return 'framework'
            if(id.includes('/src/data/'))return 'catalog'
          },
        },
      },
    },
  }
})
