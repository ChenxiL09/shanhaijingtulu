// Pack the same tested Vite output for double-click play with no web server.
// Binary assets are shared between element sources and CSS to keep only one
// copy of each WebP. There are no remote requests or runtime module imports.
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { rollup } from 'rollup'
import { join, dirname } from 'node:path'

const read = (path) => readFileSync(path, 'utf8')
const data = (file, mime) => 'data:' + mime + ';base64,' + readFileSync(file).toString('base64')
const assets = Object.fromEntries(
  readdirSync('dist/art', { recursive: true })
    .filter(
      (f) =>
        f.endsWith('.webp') &&
        !/^(iron|lacquer|jade|paper|fibres|land[234]?)\.webp$/.test(f) &&
        !f.startsWith('cards/') &&
        !f.startsWith('items/'),
    )
    .map((f) => [f.replaceAll('\\', '/').slice(0, -5), data(join('dist/art', f), 'image/webp')]),
)
const entry = read('dist/index.html')
const jsPath = entry.match(/<script[^>]* src="([^"]+\.js)"/)?.[1]
const cssPath = entry.match(/<link rel="stylesheet"[^>]* href="([^"]+\.css)"/)?.[1]
if (!jsPath || !cssPath) throw Error('Missing Vite entry')
const bundle = await rollup({ input: join('dist', jsPath) })
const { output } = await bundle.generate({ format: 'es', inlineDynamicImports: true, compact: true })
await bundle.close()
if (output.length !== 1 || output[0].imports.length) throw Error('Offline bundle has external dependencies')
const js = output[0].code
const styles = read(join('dist', cssPath)).replace(/url\(([^)]+)\)/g, (original, path) => {
  if (path.startsWith('#') || path.startsWith('data:')) return original
  if (path.endsWith('.woff2')) return 'url(' + data(join('dist', dirname(cssPath), path), 'font/woff2') + ')'
  const key = path.split('/art/')[1]?.slice(0, -5)
  if (!assets[key]) throw Error('Unknown stylesheet dependency ' + path)
  return 'var(--image-' + key + ')'
})
const notices = [
  'react',
  'react-dom',
  'scheduler',
  '@fontsource/noto-sans-sc',
  '@fontsource/ma-shan-zheng',
  '@fontsource/outfit',
  'pixi.js',
  'eventemitter3',
  'earcut',
  'ismobilejs',
  'tiny-lru',
  'parse-svg-path',
  'colord',
]
  .map((id) => id + '\n' + read(join('node_modules', id, id === 'colord' ? 'LICENSE.md' : 'LICENSE')))
  .join('\n\n')
writeFileSync('dist/LICENSES.txt', notices)
const source = entry
  .replace(/<link rel="(?:stylesheet|icon|modulepreload)"[^>]*>|<script[^>]*><\/script>/g, '')
  .replace(/^ +$/gm, '')
  .replace('</head>', () => '<style>' + styles + '</style></head>')
  .replace(
    '</body>',
    () => `<script type="text/plain" id="licenses">${notices}</script>
    <script>
    window.shanhaiArt=${JSON.stringify(assets)}
    for(const [key, value] of Object.entries(window.shanhaiArt)){
      if(!key.includes('/'))document.documentElement.style.setProperty('--image-'+key,'url('+value+')')
    }
    </script>
    <script type="module">${js.replace(/<\/script/gi, '<\\/script')}</script></body>`,
  )
mkdirSync('builds', { recursive: true })
writeFileSync('builds/山海造化轮.html', source)
console.log(
  '离线版已生成 · ' +
    Object.keys(assets).length +
    ' 张图 · ' +
    (Buffer.byteLength(source) / 1048576).toFixed(1) +
    ' MiB',
)
