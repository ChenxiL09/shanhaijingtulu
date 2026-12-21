// Serve the build on the Mac's current private Wi-Fi address. The QR/status
// page has a separate loopback-only listener and never travels to the phone.
import { execFile, execFileSync } from 'node:child_process'
import { createReadStream, existsSync, readdirSync, readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { networkInterfaces } from 'node:os'
import { extname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const port = 8080
const root = fileURLToPath(new URL('../dist/', import.meta.url))
const qrScript = fileURLToPath(new URL('mobile-qr.swift', import.meta.url))
if (!existsSync(root + 'index.html')) throw new Error('先在项目中运行 npm run build')
const wifi = execFileSync('/usr/sbin/networksetup', ['-listallhardwareports'], { encoding: 'utf8' }).match(
  /Hardware Port: (?:Wi-Fi|AirPort)\s+Device: (en\d+)/,
)?.[1]
if (!wifi) throw new Error('未找到 Wi-Fi 网卡')
const types = {
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
  '.webp': 'image/webp',
  '.html': 'text/html; charset=utf-8',
}
const assets = new Set(
  readdirSync(root, { recursive: true, withFileTypes: true })
    .filter((f) => f.isFile() && types[extname(f.name)])
    .map((f) => resolve(f.parentPath, f.name).slice(root.length - 1)),
)
const entry = readFileSync(root + 'index.html', 'utf8').replace(
  '<div id="root"></div>',
  `
<div id="root" style="color:#edcb8b;text-align:center"><p>已连上电脑，正在加载山海造化轮…</p></div>
<script>
  var root=document.getElementById('root')
  root.removeAttribute('style')
  root.firstChild.style.cssText='margin:24vh 1em;color:#edcb8b;text-align:center'
  setTimeout(function(){
    if(root.firstChild && root.firstChild.tagName==='P'){
      root.firstChild.textContent='已连上电脑，但游戏尚未启动。请用新版 Safari 或 Chrome 打开，允许 JavaScript 后刷新。'
    }
  },15000)
  var check=setInterval(function(){
    if(document.querySelector('.game button')){
      clearInterval(check)
      fetch('/ready',{cache:'no-store'}).catch(function(){})
    }
  },500)
</script>`,
)
let ip = '',
  link = '',
  message = '',
  qr,
  server
function send(res, type, body, status = 200) {
  res.writeHead(status, {
    'Content-Type': type,
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  })
  res.end(body)
}
function serve(req, res) {
  const path = req.url.split('?')[0]
  if (!['GET', 'HEAD'].includes(req.method)) return send(res, types['.txt'], '', 405)
  const remote = req.socket.remoteAddress !== ip
  if (path === '/' || path === '/index.html') {
    if (remote) message = '已收到局域网设备的请求，正在加载游戏。'
    return send(res, types['.html'], entry)
  }
  if (path === '/ready') {
    if (remote) message = '局域网设备已加载游戏界面。'
    return send(res, types['.txt'], '', 204)
  }
  if (!assets.has(path)) return send(res, types['.txt'], '', 404)
  res.setHeader('Content-Type', types[extname(path)])
  res.setHeader('X-Content-Type-Options', 'nosniff')
  createReadStream(root + path.slice(1))
    .on('error', () => res.destroy())
    .pipe(res)
}
function refresh() {
  const next =
    networkInterfaces()[wifi]?.find(
      (a) => a.family === 'IPv4' && /^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(a.address),
    )?.address || ''
  if (next === ip) return
  server?.close()
  server?.closeAllConnections()
  ip = next
  link = ''
  qr = null
  message = ''
  if (!ip) return
  server = createServer(serve)
  server.once('error', (err) => {
    if (next === ip) message = '监听失败，请重启连接服务。' + err.code
    console.error(err.message)
  })
  server.listen(port, ip, () => {
    if (next !== ip) return
    link = 'http://' + ip + ':' + port + '/'
    console.log('手机浏览器访问 ' + link)
    execFile('/usr/bin/swift', [qrScript, link], { encoding: 'buffer' }, (err, data) => {
      if (!err && next === ip) qr = 'data:image/png;base64,' + data.toString('base64')
    })
  })
}
const page = `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><title>山海造化轮 · 手机连接</title>
<style>body{background:#0a1619;color:#f1dfbf;font:18px/1.65 system-ui;text-align:center;margin:5vh 20px}h1{font:36px serif;color:#edc985}b{display:block;color:#9de1cc}img{max-width:62vw;width:280px}code{font-size:22px}p{margin:12px auto;max-width:34em}</style>
<h1>山海造化轮 · 手机连接</h1><img id="qr" hidden alt="手机扫码打开游戏"><br><code id="link"></code><p><b id="status"></b></p>
<p>手机和 Mac 连同一 Wi-Fi，用手机相机扫码，在 Safari 或 Chrome 中打开。</p>
<p>若一直收不到请求，可开启手机个人热点，让 Mac 连上该热点，等上方二维码更新后重新扫码。切换网络后存档可能分开。</p>
<script>
async function update(){
  try{
    const state=await (await fetch('/status')).json()
    const img=document.getElementById('qr')
    if(state.qr && state.qr!==img.src)img.src=state.qr
    img.hidden=!state.qr
    document.getElementById('link').textContent=state.link || '等待 Mac 连接 Wi-Fi 或手机热点'
    document.getElementById('status').textContent=state.message || (state.link?'尚未收到其他设备的访问请求':'')
  }catch(e){document.getElementById('status').textContent='连接服务已停止，请重新运行。'}
}
update();setInterval(update,1500)
</script></html>`
const desk = createServer((req, res) => {
  if (req.headers.host !== '127.0.0.1:' + port) return send(res, types['.txt'], '', 403)
  if (req.url === '/status') return send(res, 'application/json', JSON.stringify({ link, qr, message }))
  send(res, types['.html'], page)
})
desk.listen(port, '127.0.0.1', () => {
  console.log('本机连接页 http://127.0.0.1:' + port + '/')
  refresh()
  setInterval(refresh, 1800)
})
