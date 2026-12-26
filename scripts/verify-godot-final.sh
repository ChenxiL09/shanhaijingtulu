#!/usr/bin/env bash
# Run from a clean project copy. BENCH=smoke reduces only the timing runs.
set -euo pipefail
cd "$(dirname "$0")/.."
root=$PWD
dest=$root/.test/godot-v2.1-final
godot_bin=$(command -v godot)
templates='Godot/export_templates/4.8.stable'
source_templates="$HOME/Library/Application Support/$templates"
if [[ $(uname -s) != Darwin ]]; then
  templates=godot/export_templates/4.8.stable
  source_templates="${XDG_DATA_HOME:-$HOME/.local/share}/$templates"
fi
mkdir -p "$dest/windows"
work=$(mktemp -d "$dest/run.XXXXXXXX")
echo "Working directory $work"
export HOME="$work/home" TMPDIR="$work/tmp" XDG_CACHE_HOME="$work/cache"
export XDG_CONFIG_HOME="$work/config" XDG_DATA_HOME="$work/data"
mkdir -p "$work"/{godot,home,tmp,cache,config,data,logs,probe}
target_templates="$XDG_DATA_HOME/$templates"
if [[ $(uname -s) == Darwin ]]; then target_templates="$HOME/Library/Application Support/$templates"; fi
mkdir -p "$target_templates"
cp "${GODOT_TEMPLATES:-$source_templates}"/windows_*x86_64*.exe "$target_templates/"
rsync -a --exclude=.godot --exclude=build --exclude=screenshots godot/ "$work/godot/"
hashes=docs/Godot-v2.1立体化/保护文件.sha256
shasum -a 256 --check "$hashes" > "$work/logs/before.log"
node scripts/build-godot-bronze.mjs --check | tee "$work/logs/bronze.log"
node scripts/build-godot-layers.mjs --check | tee "$work/logs/layers.log"
node scripts/check-godot-depth.mjs --out="$work/attachments.json" | tee "$work/logs/attachments.log"

run_godot() {
  local log="$work/logs/$1.log"
  echo "Running $1"
  shift
  "$godot_bin" "$@" >"$log" 2>&1 || { tail -50 "$log"; return 1; }
  if grep -E 'ERROR:|Parse Error|Compilation failed' "$log" | grep -vF 'Condition "ret != noErr"'; then return 1; fi
  case "$log" in
    */golden*.log|*/depth.log|*/base.log|*/shots-*.log) grep -E 'RESULT: .*, 0 failures(,|$)' "$log" ;;
    */pack.log) grep -F 'EMBEDDED PACK RESULT: true' "$log" ;;
  esac
}

cd "$work"
base=(--headless --path godot)
run_godot import "${base[@]}" --import
run_godot golden "${base[@]}" res://tests/run_golden.tscn -- --no-save
run_godot golden-off "${base[@]}" res://tests/run_golden.tscn -- --no-save --depth-quality=off
run_godot depth "${base[@]}" res://tests/depth_checks.tscn -- --no-save
run_godot base "${base[@]}" res://tests/capture_shots.tscn -- --no-save
for q in high medium low off; do
  run_godot "shots-$q" "${base[@]}" res://tests/capture_shots.tscn -- --suite=all --no-save --depth-quality="$q" --out="$work/shots/$q"
done
exe="$dest/windows/山海造化轮.exe"
run_godot export "${base[@]}" --export-release "Windows Desktop" "$work/山海造化轮.exe"
file "$work/山海造化轮.exe" | grep -E 'PE32\+.*x86[-_]64'
(cd probe && run_godot pack --headless --main-pack "$work/山海造化轮.exe" --script "$root/scripts/check-godot-pack.gd" -- --no-save)
mv "$work/山海造化轮.exe" "$exe"
cp godot/LICENSES.txt "$dest/windows/"
shasum -a 256 "$exe" | tee "$work/logs/exe.sha256"

bench=(--runs=3)
if [[ ${BENCH:-full} == smoke ]]; then
  bench=(--scenario=idle3,idle5,spin,attack,switch --seconds=2 --count=2 --runs=1)
fi
for q in high medium low off; do
  run_godot "bench-$q" "${base[@]}" --disable-vsync --max-fps 0 res://tests/depth_bench.tscn -- --no-save --depth-quality="$q" "${bench[@]}" --out="$work/bench"
  test -s "$work/bench/$q.json"
done
cd "$root"
test -z "$(find "$HOME" "$XDG_DATA_HOME" -name shanhai_save.json -print -quit)"
shasum -a 256 --check "$hashes" > "$work/logs/after.log"
cmp "$work/logs/before.log" "$work/logs/after.log"
echo "Verified $(wc -l < "$hashes") protected files. Logs and benchmarks in $work"
