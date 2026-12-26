class_name BossDrama
extends CanvasLayer

## Anime split-screen Boss intro & phase-2 shift banner quoting DataDB.boss_verses!

var _root: Control
var _dim: ColorRect
var _slash_bar: ColorRect
var _portrait: TextureRect
var _title_lbl: Label
var _verse_lbl: Label
var _tag_lbl: Label
var _dismissed: bool = false
var _actor: EnemyRig

func _ready() -> void:
	layer = 95
	visible = false

func _build() -> void:
	_root = Control.new()
	_root.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_root.mouse_filter = Control.MOUSE_FILTER_STOP
	_root.gui_input.connect(_on_input)
	add_child(_root)

	_dim = ColorRect.new()
	_dim.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_dim.color = Color(0.03, 0.035, 0.05, 0.72)
	_dim.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_root.add_child(_dim)

	_slash_bar = ColorRect.new()
	_slash_bar.position = Vector2(-100, 310)
	_slash_bar.size = Vector2(2120, 390)
	_slash_bar.rotation = -0.045
	var lacquer := ShaderMaterial.new()
	lacquer.shader = preload("res://shaders/ink_panel.gdshader")
	lacquer.set_shader_parameter("extent",_slash_bar.size)
	lacquer.set_shader_parameter("base",Color("#302122F7"))
	_slash_bar.material = lacquer
	_slash_bar.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_root.add_child(_slash_bar)

	var top_rule := ColorRect.new()
	top_rule.position = Vector2(0, 0)
	top_rule.size = Vector2(2120, 8)
	top_rule.color = InkTheme.CINNABAR
	_slash_bar.add_child(top_rule)

	var bot_rule := ColorRect.new()
	bot_rule.position = Vector2(0, 382)
	bot_rule.size = Vector2(2120, 8)
	bot_rule.color = InkTheme.AMBER
	_slash_bar.add_child(bot_rule)

	_portrait = TextureRect.new()
	_portrait.position = Vector2(1140, 220)
	_portrait.size = Vector2(560, 520)
	_portrait.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	_portrait.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	_portrait.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_root.add_child(_portrait)

	_tag_lbl = Label.new()
	_tag_lbl.position = Vector2(240, 360)
	InkTheme.apply_label(_tag_lbl, 28, InkTheme.AMBER_HI, "serif", 4, InkTheme.INK_CORE)
	_root.add_child(_tag_lbl)

	_title_lbl = Label.new()
	_title_lbl.position = Vector2(236, 404)
	InkTheme.apply_label(_title_lbl, 118, Color("#FFF7E8"), "brush", 10, InkTheme.INK_CORE)
	_root.add_child(_title_lbl)

	_verse_lbl = Label.new()
	_verse_lbl.position = Vector2(244, 548)
	_verse_lbl.custom_minimum_size = Vector2(860, 84)
	_verse_lbl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	InkTheme.apply_label(_verse_lbl, 30, InkTheme.PAPER_WARM, "serif", 3, InkTheme.INK_CORE)
	_root.add_child(_verse_lbl)

func show_boss(enemy_id: String, phase_two: bool = false, auto_dur: float = 2.0, actor: EnemyRig = null) -> void:
	_actor = actor
	var edef: Dictionary = DataDB.enemies.get(enemy_id, {})
	if edef.is_empty():
		return
	if not _root: _build()
	_dismissed = false
	_portrait.texture = DataDB.enemy_texture(enemy_id)
	_title_lbl.text = str(edef.get("name", enemy_id))
	_tag_lbl.text = "二阶苏醒 · 禁忌显形" if phase_two else ("大荒巨凶 · 卷终强敌" if str(edef.get("rank", "")) == "boss" else "山海异兽 · 拦路强敌")
	var v_entry = DataDB.boss_verses.get(enemy_id, "")
	if v_entry is Dictionary:
		_verse_lbl.text = str(v_entry.get("phase2" if phase_two else "intro", v_entry.get("open", "")))
	elif v_entry is Array and not v_entry.is_empty():
		_verse_lbl.text = str(v_entry[mini(1 if phase_two else 0, v_entry.size() - 1)])
	else:
		_verse_lbl.text = str(v_entry) if str(v_entry) != "" else str(edef.get("description", ""))

	visible = true
	_root.modulate.a = 0.0
	_slash_bar.position.x = -380.0
	_portrait.position.x = 1480.0
	var tw := create_tween()
	tw.set_parallel(true)
	if actor and actor._layered:
		_portrait.pivot_offset = _portrait.size*.5
		_portrait.scale = Vector2.ONE*.78
		tw.tween_property(_portrait,"scale",Vector2.ONE,.38).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	tw.tween_property(_root, "modulate:a", 1.0, 0.16)
	tw.tween_property(_slash_bar, "position:x", -100.0, 0.24).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_OUT)
	tw.tween_property(_portrait, "position:x", 1140.0, 0.28).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)

	await get_tree().create_timer(auto_dur).timeout
	if not _dismissed:
		_dismiss()

func _on_input(ev: InputEvent) -> void:
	if ev is InputEventMouseButton and ev.pressed:
		_dismiss()

func _dismiss() -> void:
	if _dismissed:
		return
	_dismissed = true
	if is_instance_valid(_actor): _actor.trigger_roar()
	var tw := create_tween()
	tw.tween_property(_root, "modulate:a", 0.0, 0.22)
	tw.tween_callback(func(): visible = false)
