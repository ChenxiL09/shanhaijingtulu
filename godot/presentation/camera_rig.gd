class_name CameraRig
extends Node2D

## 2D Simplex-style multi-freq trauma shake + directional lunge zoom punch.

signal view_changed(yaw: float, pitch: float, pan: Vector2)

var view_yaw := 0.0
var view_pitch := 0.0
var target_yaw := 0.0
var target_pitch := 0.0
const CENTER := Vector2(960,230)
const PAN_LIMIT := Vector2(16,8)
var depth_pan := Vector2.ZERO
var target_pan := Vector2.ZERO
var focus_point := CENTER
var depth_enabled := false
var effects_enabled := false
var _kick := Vector2.ZERO
var _test_view := false
var trauma: float = 0.0
var max_offset: Vector2 = Vector2(28.0, 18.0)
var max_roll: float = 0.025
var decay: float = 2.6
var time_sec: float = 0.0
var base_pos: Vector2 = Vector2.ZERO
var push_offset: Vector2 = Vector2.ZERO
var zoom_punch: float = 0.0
var target_node: Node2D = null

func set_view_angles(yaw: float, pitch: float) -> void:
	if _test_view: return
	target_yaw = yaw
	target_pitch = pitch

func set_look_target(normalized: Vector2, strength := 1.) -> void:
	if _test_view: return
	var look := normalized.clamp(-Vector2.ONE, Vector2.ONE)
	target_pan = look * Vector2(11,5) * strength if depth_enabled else Vector2.ZERO
	set_view_angles(look.x*deg_to_rad(4.),look.y*deg_to_rad(2.))

func push_depth(amount: float, direction: Vector2) -> void:
	if not depth_enabled or _test_view: return
	_kick = (_kick + direction.normalized()*amount).clamp(-PAN_LIMIT,PAN_LIMIT)

func focus_actor(actor_position: Vector2, strength: float) -> void:
	if not depth_enabled or _test_view: return
	focus_point = CENTER.lerp(actor_position,clampf(strength,0,1))
	push_depth(11.*strength,CENTER-actor_position)

func impact_focus(at: Vector2, power: float) -> void:
	if not effects_enabled or _test_view: return
	focus_point = CENTER.lerp(at,power)
	if depth_enabled: push_depth(8.*power,CENTER-at)

func settle() -> void:
	if not effects_enabled or _test_view: return
	_kick = Vector2.ZERO
	focus_point = CENTER
	trauma = 0.
	zoom_punch = 0.
	push_offset = Vector2.ZERO
	depth_pan = target_pan if depth_enabled else Vector2.ZERO
	target_node.transform = Transform2D(0.,base_pos+depth_pan)
	view_changed.emit(view_yaw,view_pitch,depth_pan)

func clear_depth_motion() -> void:
	if target_node: target_node.position -= depth_pan
	depth_pan = Vector2.ZERO
	target_pan = Vector2.ZERO
	focus_point = CENTER
	_kick = Vector2.ZERO

func set_test_view(yaw_deg: float, pitch_deg: float) -> void:
	_test_view = true
	target_yaw = deg_to_rad(yaw_deg)
	target_pitch = deg_to_rad(pitch_deg)
	view_yaw = target_yaw
	view_pitch = target_pitch
	if target_node: target_node.position -= depth_pan
	depth_pan = Vector2(yaw_deg*2,pitch_deg*2).clamp(-PAN_LIMIT,PAN_LIMIT) if depth_enabled else Vector2.ZERO
	if target_node: target_node.position += depth_pan
	view_changed.emit(view_yaw, view_pitch, depth_pan)

func reset_depth_pose() -> void:
	_test_view = false
	view_yaw = 0
	view_pitch = 0
	target_yaw = 0
	target_pitch = 0
	clear_depth_motion()
	view_changed.emit(0, 0, depth_pan)

func update_view(dt: float) -> void:
	if _test_view: return
	var t := 1.0 - exp(-9.0 * dt)
	view_yaw = lerpf(view_yaw, target_yaw, t)
	view_pitch = lerpf(view_pitch, target_pitch, t)
	if depth_enabled or effects_enabled:
		focus_point = focus_point.lerp(CENTER,1.-exp(-3.*dt))
	if depth_enabled:
		_kick *= exp(-5.*dt)
		depth_pan = depth_pan.lerp((target_pan+_kick).clamp(-PAN_LIMIT,PAN_LIMIT),t)

func _ready() -> void:
	base_pos = target_node.position if target_node else position

func add_trauma(amount: float, dir: Vector2 = Vector2.ZERO) -> void:
	var shake_pref := float(SaveManager.prefs.get("shake", 1.0))
	if bool(SaveManager.prefs.get("simple", false)):
		shake_pref *= 0.25
	trauma = clampf(trauma + amount * shake_pref, 0.0, 1.0)
	if dir != Vector2.ZERO:
		push_offset += dir.normalized() * 24.0 * amount * shake_pref

func punch_zoom(amount: float) -> void:
	if bool(SaveManager.prefs.get("simple", false)):
		return
	zoom_punch = maxf(zoom_punch, amount)

func _process(delta: float) -> void:
	update_view(delta)
	time_sec += delta
	trauma = maxf(0.0, trauma - decay * delta)
	push_offset = push_offset.lerp(Vector2.ZERO, minf(1.0, delta * 14.0))
	zoom_punch = lerpf(zoom_punch, 0.0, minf(1.0, delta * 10.0))

	var sq := trauma * trauma
	var ox := sin(time_sec * 67.3) * 0.65 + sin(time_sec * 113.1 + 1.4) * 0.35
	var oy := cos(time_sec * 59.7 + 0.8) * 0.65 + sin(time_sec * 129.4) * 0.35
	var rot := sin(time_sec * 49.3 + 2.1) * max_roll * sq

	var t_node := target_node if target_node != null else self
	t_node.position = base_pos + Vector2(ox * max_offset.x, oy * max_offset.y) * sq + push_offset
	t_node.rotation = rot
	var sc := 1.0 + zoom_punch
	t_node.scale = Vector2(sc, sc)
	t_node.position += focus_point-focus_point.rotated(rot)*sc + depth_pan
	if not _test_view: view_changed.emit(view_yaw, view_pitch, depth_pan)
