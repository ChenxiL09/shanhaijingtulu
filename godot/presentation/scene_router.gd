extends Node

## Manages smooth ink brush-wipe scene transitions (never hard white-screen cuts!).

var _overlay_layer: CanvasLayer
var _wipe_rect: ColorRect
var _busy: bool = false
var current_payload: Dictionary = {}
var debug_panel: DebugPanel

func _ready() -> void:
	_overlay_layer = CanvasLayer.new()
	_overlay_layer.layer = 119
	_overlay_layer.process_mode = Node.PROCESS_MODE_ALWAYS
	add_child(_overlay_layer)

	_wipe_rect = ColorRect.new()
	_wipe_rect.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_wipe_rect.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_wipe_rect.color = Color(0.075, 0.078, 0.095, 1.0)
	_wipe_rect.visible = false
	var shader := load("res://shaders/scroll_transition.gdshader") if ResourceLoader.exists("res://shaders/scroll_transition.gdshader") else null
	if shader != null:
		var mat := ShaderMaterial.new()
		mat.shader = shader
		mat.set_shader_parameter("progress", 0.0)
		_wipe_rect.material = mat
	_overlay_layer.add_child(_wipe_rect)
	debug_panel = DebugPanel.new()
	debug_panel.name = "DebugPanel"
	add_child(debug_panel)

func goto_scene(path: String, payload: Dictionary = {}, instant: bool = false) -> void:
	if _busy and not instant:
		return
	current_payload = payload
	if instant or _wipe_rect.material == null:
		get_tree().change_scene_to_file(path)
		return
	_busy = true
	_wipe_rect.visible = true
	var mat := _wipe_rect.material as ShaderMaterial
	var tw := create_tween()
	tw.set_pause_mode(Tween.TWEEN_PAUSE_PROCESS)
	tw.tween_method(func(v: float): mat.set_shader_parameter("progress", v), 0.0, 1.0, 0.24).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_IN_OUT)
	tw.tween_callback(func(): get_tree().change_scene_to_file(path))
	tw.tween_interval(0.06)
	tw.tween_method(func(v: float): mat.set_shader_parameter("progress", v), 1.0, 2.0, 0.28).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_OUT)
	tw.tween_callback(func():
		_wipe_rect.visible = false
		mat.set_shader_parameter("progress", 0.0)
		_busy = false
	)
