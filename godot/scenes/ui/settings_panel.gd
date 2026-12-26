class_name SettingsPanel
extends CanvasLayer

## Reusable settings overlay (quality, shake, speed, volumes, full cinematic, simple FX, HTML save import).

signal closed
signal graphics_changed

var _root: Control

func _ready() -> void:
	layer = 110
	visible = false

func open() -> void:
	_build()
	visible = true

func _build() -> void:
	if _root != null:
		_root.queue_free()
	_root = Control.new()
	_root.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_root.mouse_filter = Control.MOUSE_FILTER_STOP
	add_child(_root)

	var dim := ColorRect.new()
	dim.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	dim.color = Color(0.03, 0.035, 0.05, 0.72)
	dim.gui_input.connect(func(ev):
		if ev is InputEventMouseButton and ev.pressed:
			_close()
	)
	_root.add_child(dim)

	var card := PanelContainer.new()
	card.position = Vector2(566, 110)
	card.custom_minimum_size = Vector2(788, 852)
	card.add_theme_stylebox_override("panel", InkTheme.box(Color("#1A2D2B"), InkTheme.AMBER, 4, 18, 10, InkTheme.INK_CORE, 32, 26))
	_root.add_child(card)

	var col := VBoxContainer.new()
	col.add_theme_constant_override("separation", 10)
	card.add_child(col)

	var hdr := HBoxContainer.new()
	var title := Label.new()
	title.text = "设置 · 造化调校"
	title.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	InkTheme.apply_label(title, 42, InkTheme.PAPER, "brush", 5, InkTheme.INK_CORE)
	hdr.add_child(title)
	var x_btn := Button.new()
	x_btn.text = "关闭"
	InkTheme.style_button(x_btn, "dark", 18)
	x_btn.pressed.connect(_close)
	hdr.add_child(x_btn)
	col.add_child(hdr)

	# Speed selector
	var spd_row := HBoxContainer.new()
	spd_row.add_theme_constant_override("separation", 10)
	var spd_lbl := Label.new()
	spd_lbl.text = "演播速度"
	spd_lbl.custom_minimum_size = Vector2(180, 36)
	InkTheme.apply_label(spd_lbl, 22, InkTheme.PAPER_WARM, "serif")
	spd_row.add_child(spd_lbl)
	for s_val in [1.0, 1.5, 2.0, 4.0]:
		var b := Button.new()
		b.text = ("%.1f×" % s_val) if fmod(s_val, 1.0) > 0.01 else ("%d×" % int(s_val))
		var active := absf(float(SaveManager.prefs.get("speed", 1.0)) - s_val) < 0.05
		InkTheme.style_button(b, "accent" if active else "dark", 18)
		var sv: float = float(s_val)
		b.pressed.connect(func():
			SaveManager.prefs["speed"] = sv
			SaveManager.save_all()
			_build()
		)
		spd_row.add_child(b)
	col.add_child(spd_row)

	var quality_row := HBoxContainer.new()
	quality_row.add_theme_constant_override("separation", 10)
	var quality_label := Label.new()
	quality_label.text = "画面品质"
	quality_label.custom_minimum_size = Vector2(180, 36)
	InkTheme.apply_label(quality_label, 22, InkTheme.PAPER_WARM, "serif")
	quality_row.add_child(quality_label)
	var options := {"auto":"自动", "low":"低", "medium":"中", "high":"高", "off":"原版"}
	for key in options:
		var b := Button.new()
		b.text = options[key]
		InkTheme.style_button(b, "accent" if SaveManager.prefs.quality == key else "dark", 18)
		b.pressed.connect(_choose_quality.bind(key))
		quality_row.add_child(b)
	col.add_child(quality_row)
	col.add_child(_make_toggle("立体效果", "depth_enabled", func(v):
		SaveManager.prefs.depth_enabled = v
		SaveManager.save_all()
		graphics_changed.emit()
	))

	# Sliders
	col.add_child(_make_slider("主音量", "master", 0.0, 100.0, func(v):
		SaveManager.prefs["master"] = v
		AudioDirector.apply_prefs()
		SaveManager.save_all()
	))
	col.add_child(_make_slider("音效音量", "effects", 0.0, 100.0, func(v):
		SaveManager.prefs["effects"] = v
		AudioDirector.apply_prefs()
		SaveManager.save_all()
	))
	col.add_child(_make_slider("镜头震动", "shake", 0.0, 1.5, func(v):
		SaveManager.prefs["shake"] = v
		SaveManager.save_all()
	))

	# Toggles
	col.add_child(_make_toggle("背景古乐", "music", func(v):
		SaveManager.prefs["music"] = v
		AudioDirector.apply_prefs()
		SaveManager.save_all()
	))
	col.add_child(_make_toggle("静音总闸", "mute", func(v):
		SaveManager.prefs["mute"] = v
		AudioDirector.apply_prefs()
		SaveManager.save_all()
	))
	col.add_child(_make_toggle("每次重播完整真灵演武", "full_cinematic", func(v):
		SaveManager.prefs["full_cinematic"] = v
		SaveManager.save_all()
	))
	col.add_child(_make_toggle("简约特效 (低性能设备)", "simple", func(v):
		SaveManager.prefs["simple"] = v
		SaveManager.save_all()
		graphics_changed.emit()
	))

	# Import HTML localStorage JSON
	var sep := HSeparator.new()
	col.add_child(sep)
	var imp_lbl := Label.new()
	imp_lbl.text = "导入网页版存档 JSON（粘贴后点击导入）"
	InkTheme.apply_label(imp_lbl, 18, InkTheme.AMBER_HI, "sans")
	col.add_child(imp_lbl)
	var edit := TextEdit.new()
	edit.add_theme_stylebox_override("normal",InkTheme.box(Color("#11211F")))
	edit.add_theme_font_override("font",InkTheme.font_sans())
	edit.add_theme_font_size_override("font_size",18)
	edit.add_theme_color_override("font_color", InkTheme.IVORY)
	edit.custom_minimum_size = Vector2(0, 96)
	edit.placeholder_text = "{\"shanhai.v1.run\": ...}"
	col.add_child(edit)
	var imp_row := HBoxContainer.new()
	var imp_status := Label.new()
	imp_status.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	InkTheme.apply_label(imp_status, 17, InkTheme.JADE_HI, "sans")
	imp_row.add_child(imp_status)
	var imp_btn := Button.new()
	imp_btn.text = "导入存档"
	InkTheme.style_button(imp_btn, "secondary", 18)
	imp_btn.pressed.connect(func():
		var ok := SaveManager.import_html_json(edit.text)
		imp_status.text = "导入成功！" if ok else "JSON 格式有误"
		imp_status.add_theme_color_override("font_color", InkTheme.JADE_HI if ok else InkTheme.CINNABAR_HI)
	)
	imp_row.add_child(imp_btn)
	col.add_child(imp_row)

func _choose_quality(key: String) -> void:
	SaveManager.prefs.quality = key
	SaveManager.save_all()
	graphics_changed.emit()
	if visible: _build()

func _make_slider(label_txt: String, key: String, mn: float, mx: float, cb: Callable) -> Control:
	var row := HBoxContainer.new()
	row.add_theme_constant_override("separation", 12)
	var lbl := Label.new()
	lbl.text = label_txt
	lbl.custom_minimum_size = Vector2(180, 32)
	InkTheme.apply_label(lbl, 22, InkTheme.PAPER_WARM, "serif")
	row.add_child(lbl)
	var sl := HSlider.new()
	sl.add_theme_stylebox_override("slider",InkTheme.box(Color("#58442B"),InkTheme.GILT,1,4,0,InkTheme.INK_CORE,4,5))
	sl.add_theme_stylebox_override("grabber_area",InkTheme.box(InkTheme.JADE,InkTheme.GILT,1,4,0,InkTheme.INK_CORE,4,5))
	sl.min_value = mn
	sl.max_value = mx
	sl.step = 0.05 if mx <= 2.0 else 5.0
	sl.value = float(SaveManager.prefs.get(key, mx))
	sl.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	sl.value_changed.connect(cb)
	row.add_child(sl)
	return row

func _make_toggle(label_txt: String, key: String, cb: Callable) -> Control:
	var chk := CheckButton.new()
	chk.text = label_txt
	chk.button_pressed = bool(SaveManager.prefs.get(key, false))
	chk.add_theme_font_override("font", InkTheme.font_sans_bold())
	chk.add_theme_font_size_override("font_size", 21)
	chk.add_theme_color_override("font_color", InkTheme.PAPER)
	chk.toggled.connect(cb)
	return chk

func _close() -> void:
	visible = false
	closed.emit()
