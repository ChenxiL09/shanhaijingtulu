class_name InkDepth
extends RefCounted

enum Quality { OFF, LOW, MEDIUM, HIGH }
enum Feature { MACHINE = 1, BEAST = 2, SPIRIT = 4, STAGE = 8, BOSS = 16, EFFECTS = 32 }
const LEVELS := ["off", "low", "medium", "high"]

static func numeric_array(value: Variant, count: int) -> bool:
	if not value is Array or value.size() != count: return false
	for n in value:
		if not (n is float or n is int) or not is_finite(n): return false
	return true

static func project(depth_z: float, yaw: float, pitch: float, strength := 1.0) -> Vector2:
	return Vector2(sin(yaw), cos(yaw) * sin(pitch)) * depth_z * strength

static func joint_weight(distance_px: float, fixed_radius: float, free_radius: float) -> float:
	var t := clampf((distance_px - fixed_radius) / maxf(.001, free_radius - fixed_radius), 0, 1)
	return t * t * (3.0 - 2.0 * t)

# Both items must belong to the same viewport. Translation only applies to points.
static func between(source: CanvasItem, target: CanvasItem, point: Vector2) -> Vector2:
	return target.get_global_transform_with_canvas().affine_inverse() * (source.get_global_transform_with_canvas() * point)

static func local_delta(mesh: CanvasItem, stage: CanvasItem, stage_delta: Vector2) -> Vector2:
	var to_mesh := mesh.get_global_transform_with_canvas().affine_inverse() * stage.get_global_transform_with_canvas()
	return to_mesh.basis_xform(stage_delta)

var auto_level := Quality.MEDIUM
var _samples := PackedFloat32Array()
var _window_ms := 0.0
var _slow := 0
var _fast := 0

func quality(prefs: Dictionary, enabled: bool, forced := -1) -> int:
	if forced in [Quality.OFF, Quality.LOW, Quality.MEDIUM, Quality.HIGH]: return forced
	if not enabled or not prefs.get("depth_enabled", true): return Quality.OFF
	var level := LEVELS.find(prefs.get("quality", "auto"))
	if level < 0: level = auto_level
	return mini(level, Quality.LOW) if prefs.get("simple", false) else level

func reset_window() -> void:
	_window_ms = 0
	_samples.clear()
	_slow = 0
	_fast = 0

# Changing quality is deferred until the spin / director is idle.
func sample(frame_ms: float, safe: bool) -> bool:
	_samples.append(frame_ms)
	_window_ms += frame_ms
	if _window_ms < 2000: return false
	_samples.sort()
	var p95 := _samples[ceili(_samples.size() * .95) - 1]
	_window_ms = 0
	_samples.clear()
	_slow = _slow + 1 if p95 > (35.0 if auto_level == Quality.LOW else 22.0) else 0
	_fast = _fast + 1 if p95 <= 16.7 else 0
	if not safe: return false
	if _slow >= 3 and auto_level > Quality.OFF:
		auto_level -= 1
	elif _fast >= 10 and auto_level < Quality.MEDIUM:
		auto_level += 1
	else:
		return false
	reset_window()
	return true
