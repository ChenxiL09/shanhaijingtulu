class_name ClashTooltip
extends PanelContainer

var pinned := false
var diagram := _CycleDiagram.new()
var rules: Array[Label] = []
var _axes: Array[Label] = []
var _warning: Label

func _ready() -> void:
	mouse_filter = MOUSE_FILTER_IGNORE
	custom_minimum_size = Vector2(418, 282)
	add_theme_stylebox_override("panel", InkTheme.box(Color("#182D2C"), InkTheme.GILT, 3, 10, 4, InkTheme.INK_CORE, 10, 8))
	var page := Control.new()
	page.mouse_filter = MOUSE_FILTER_IGNORE
	add_child(page)
	for i in 3:
		rules.append(InkTheme.label_at(page, Rect2(0, i*26, 398, 26), "", 18 if i == 0 else 16,
			[InkTheme.AMBER_HI, InkTheme.IVORY, InkTheme.JADE_HI][i], "bold"))
	diagram.mouse_filter = MOUSE_FILTER_IGNORE
	diagram.position = Vector2(4, 84)
	diagram.size = Vector2(182, 178)
	page.add_child(diagram)
	InkTheme.label_at(page, Rect2(184, 88, 212, 23), "相克 · 沿箭头看", 16, InkTheme.AMBER_HI)
	for i in 3:
		_axes.append(InkTheme.label_at(page, Rect2(187, 115+i*26, 206, 25), "", 16, InkTheme.IVORY, "bold"))
	InkTheme.label_at(page, Rect2(182, 199, 216, 23), "相生　木→火→土→金→水→木", 14, InkTheme.PAPER_WARM)
	_warning = InkTheme.label_at(page, Rect2(182, 223, 216, 42), "", 14, InkTheme.CINNABAR_HI, "bold")
	_warning.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	_warning.max_lines_visible = 2
	hide()

func bind_flag(flag: Control) -> void:
	flag.mouse_filter = MOUSE_FILTER_STOP
	flag.mouse_default_cursor_shape = CURSOR_HELP
	flag.mouse_entered.connect(show)
	flag.mouse_exited.connect(func():
		if not pinned: hide())
	flag.gui_input.connect(func(event: InputEvent):
		if event is InputEventMouseButton and event.button_index == MOUSE_BUTTON_LEFT and event.pressed:
			pinned = not pinned
			visible = pinned
			flag.accept_event())

func refresh(state: Dictionary, clash: Dictionary, caption: Label) -> void:
	var cl := clash if not clash.is_empty() else ShanhaiClash.matchup(state)
	diagram.element = cl.element
	diagram.weak_to = cl.weakTo
	diagram.count = cl.advantage.size()
	diagram.queue_redraw()
	var e := str(DataDB.element_names[cl.element])
	var w := str(DataDB.element_names[cl.weakTo])
	var summary := "需%s破招 (0/2)" % w
	var color := InkTheme.IVORY
	if cl.interrupted:
		summary = "双克破招 · 打断反击!"
		color = InkTheme.CINNABAR_HI
	elif diagram.count:
		summary = "%s克%s ×%s (1/2)" % [w, e, cl.factor]
		color = InkTheme.AMBER_HI
	caption.text = "敌招·%s ｜ %s" % [e, summary]
	caption.add_theme_color_override("font_color", color)
	rules[0].text = "本回合敌招为【%s】，【%s】克【%s】" % [e, w, e]
	rules[1].text = "首、躯、尾中 1 处%s令伤害 ×%s，2 处%s打断反击" % [w, DataDB.tactics.counter, w]
	var warning := str(cl.warning) if cl.has("warning") else ShanhaiClash._warning(state, cl, false)
	var hint := ShanhaiClash._hint_for(cl, float(cl.get("pierce", 0)))
	if cl.guarded: hint = "敌方护体 · 伤害 ×%s，用%s破除" % [cl.factor, w]
	var warn_first := not warning.is_empty() and not bool(cl.guarded) and warning.length() <= 23
	rules[2].text = warning if warn_first else hint
	rules[2].add_theme_color_override("font_color", InkTheme.CINNABAR_HI if cl.guarded or warn_first else InkTheme.JADE_HI)
	_warning.text = hint if warn_first else warning
	_warning.add_theme_color_override("font_color", InkTheme.JADE_HI if warn_first else InkTheme.CINNABAR_HI)
	for i in 3:
		var good: bool = i in cl.advantage
		var bad: bool = i in cl.disadvantage
		var status := "命中相克" if good else ("遭敌克制" if bad else "未命中")
		if not ShanhaiEvaluator.is_valid(state.reels[i]): status = "未生效"
		_axes[i].text = "%s轴　·　%s" % [DataDB.axis_names[state.reels[i].axis], status]
		_axes[i].add_theme_color_override("font_color", InkTheme.JADE_HI if good else (InkTheme.CINNABAR_HI if bad else InkTheme.PAPER_WARM))

class _CycleDiagram extends Control:
	const ORDER := ["metal", "wood", "earth", "water", "fire"]
	var element: String
	var weak_to: String
	var count := 0
	var clock := 0.
	var pulse := true

	func _process(delta: float) -> void:
		if not pulse or not is_visible_in_tree() or SaveManager.prefs.simple: return
		clock += delta
		queue_redraw()

	func _draw() -> void:
		var center := size*.5
		var points := {}
		for i in 5:
			points[ORDER[i]] = center + Vector2.UP.rotated(i*TAU/5.)*69.
		draw_arc(center, 69., 0., TAU, 72, Color(InkTheme.GILT,.25), 1., true)
		for el in ORDER:
			var next: String = DataDB.conquers[el]
			var hot: bool = el == weak_to and next == element
			var dir: Vector2 = points[el].direction_to(points[next])
			var a: Vector2 = points[el]+dir*21.
			var b: Vector2 = points[next]-dir*21.
			var ink := InkTheme.GILT
			if hot:
				ink = InkTheme.CINNABAR_HI if count >= 2 else InkTheme.AMBER_HI
				draw_line(a,b,Color(ink,.26+.12*sin(clock*4.)),12.,true)
			draw_line(a,b-dir*5.,ink,4.5 if hot else 1.8,true)
			var side := dir.orthogonal()*(6. if hot else 4.)
			draw_colored_polygon(PackedVector2Array([b,b-dir*10.+side,b-dir*10.-side]),ink)
		for el in ORDER:
			var p: Vector2 = points[el]
			var tone: Color = InkTheme.elem_colors(el)[1]
			draw_circle(p,20,InkTheme.INK_CORE,true,-1,true)
			draw_circle(p,18,InkTheme.AMBER_HI if el in [weak_to,element] else tone,true,-1,true)
			draw_circle(p,15,tone.darkened(.42),true,-1,true)
			draw_string(InkTheme.font_serif_bold(),p+Vector2(-16,7),DataDB.element_names[el],HORIZONTAL_ALIGNMENT_CENTER,32,18,InkTheme.IVORY)
		draw_string(InkTheme.font_brush(),center+Vector2(-39,7),"破招" if count >= 2 else "%d / 2" % count,HORIZONTAL_ALIGNMENT_CENTER,78,21,InkTheme.AMBER_HI)
