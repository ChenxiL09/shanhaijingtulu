class_name OverworldQualityGovernor
extends RefCounted

const LIMIT_MS := [INF, 20.0, 16.5, 17.5]
var level := InkDepth.Quality.MEDIUM
var ceiling := InkDepth.Quality.MEDIUM
var _samples := PackedFloat32Array()
var _window := 0.0
var _slow := 0
var _fast := 0

func configure(prefs: Dictionary) -> void:
	var quality := InkDepth.LEVELS.find(prefs.get("quality", "auto"))
	ceiling = InkDepth.Quality.MEDIUM if quality < 0 else quality
	if prefs.get("simple", false): ceiling = mini(ceiling, InkDepth.Quality.LOW)
	if not prefs.get("depth_enabled", true): ceiling = InkDepth.Quality.OFF
	level = ceiling
	_samples.clear()
	_window = 0.0
	_slow = 0
	_fast = 0

func sample(ms: float) -> bool:
	_samples.append(ms)
	_window += ms
	if _window < 2000.0: return false
	_samples.sort()
	var p95 := _samples[ceili(_samples.size()*0.95)-1]
	_window = 0.0
	_samples.clear()
	_slow = _slow+1 if p95 > LIMIT_MS[level] else 0
	_fast = _fast+1 if p95 <= 13.5 else 0
	if _slow >= 3 and level > InkDepth.Quality.OFF: level -= 1
	elif _fast >= 10 and level < ceiling: level += 1
	else: return false
	_slow = 0
	_fast = 0
	return true
