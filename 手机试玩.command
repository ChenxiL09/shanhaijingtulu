#!/bin/zsh
set -eu
cd "${0:A:h}"
export PATH="$HOME/.local/bin:/opt/homebrew/bin:/usr/local/bin:$PATH"
url='http://127.0.0.1:8080/'
is_running() {
  /usr/bin/curl --noproxy '*' -fsS --max-time 1 "$url" 2>/dev/null | /usr/bin/grep -q '山海造化轮 · 手机连接'
}
if is_running; then
  open "$url"
  exit 0
fi
if [[ ! -f dist/index.html ]]; then
  npm run build
fi
node scripts/mobile.mjs &
pid=$!
trap 'kill "$pid" 2>/dev/null || true' EXIT
for i in {1..40}; do
  if is_running; then
    open "$url"
    echo '保持此窗口开启。按 Control+C 可停止本次启动的手机服务。'
    wait "$pid"
    exit 0
  fi
  kill -0 "$pid" 2>/dev/null || break
  sleep 0.25
done
echo '手机服务启动失败，请查看上面的错误信息。'
exit 1
