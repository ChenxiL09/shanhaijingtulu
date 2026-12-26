class_name CodexScene
extends Node2D

## 山海图鉴 (3 tabs: 十大真灵, 造化新种, 十系纯血) with live interactive BeastRig preview!

var stage: InkStage
var preview_beast: BeastRig
var list_box: VBoxContainer
var detail_name: Label
var detail_desc: Label
var _parts_line: HFlowContainer
var tab_idx: int = 0
var _tabs: Array[Button] = []
var _return_scene: String = "res://scenes/title/title_screen.tscn"
var _return_payload: Dictionary = {}

func _ready() -> void:
	add_child(InkTheme.make_world_environment())
	var p: Dictionary = SceneRouter.current_payload
	if p.has("return_scene"):
		_return_scene = str(p["return_scene"])
	_return_payload = p

	stage = InkStage.new()
	stage.act = 3
	stage.stage_width = 1920.0
	stage.stage_height = 1080.0
	add_child(stage)

	preview_beast = BeastRig.new()
	preview_beast.facing = 1.0
	preview_beast.rig_scale = 1.15
	preview_beast.position = Vector2(1380, 680)
	add_child(preview_beast)

	var ui := CanvasLayer.new()
	ui.layer = 15
	add_child(ui)

	var hdr := InkTheme.lacquer(ui,Rect2(22,10,1876,76),Color("#192D2BF5"))
	InkTheme.texture_at(hdr,Rect2(22,9,58,58),InkTheme.fitting(2))

	var hrow := HBoxContainer.new()
	hrow.position = Vector2(100,12)
	hrow.size = Vector2(1750,52)
	hrow.add_theme_constant_override("separation", 18)
	hdr.add_child(hrow)

	var ttl := Label.new()
	ttl.text = "山海图鉴"
	InkTheme.apply_label(ttl, 42, InkTheme.PAPER, "brush", 4, InkTheme.INK_CORE)
	hrow.add_child(ttl)

	var tabs := ["十大真灵", "造化新种", "十系纯血"]
	for i in range(tabs.size()):
		var b := Button.new()
		b.text = tabs[i]
		InkTheme.style_button(b, "accent" if i == 0 else "dark", 20)
		var ti := i
		b.pressed.connect(func():
			tab_idx = ti
			for j in _tabs.size(): InkTheme.style_button(_tabs[j],"accent" if j==ti else "dark",20)
			_populate_list()
		)
		_tabs.append(b)
		hrow.add_child(b)

	var spacer := Control.new()
	spacer.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	hrow.add_child(spacer)

	var back := Button.new()
	back.text = "返回"
	InkTheme.style_button(back, "primary", 20)
	back.pressed.connect(func(): SceneRouter.goto_scene(_return_scene, _return_payload))
	hrow.add_child(back)

	# Left scroll list
	var list_panel := PanelContainer.new()
	list_panel.position = Vector2(42, 108)
	list_panel.custom_minimum_size = Vector2(760, 910)
	list_panel.add_theme_stylebox_override("panel", InkTheme.box(Color("#EBDABAF7"), InkTheme.INK_CORE, 4, 16, 8, InkTheme.INK_CORE, 20, 20))
	ui.add_child(list_panel)

	var sc := ScrollContainer.new()
	sc.custom_minimum_size = Vector2(710, 860)
	list_panel.add_child(sc)

	list_box = VBoxContainer.new()
	list_box.add_theme_constant_override("separation", 10)
	sc.add_child(list_box)

	# Right detail placard beneath live BeastRig
	var det := PanelContainer.new()
	det.position = Vector2(880, 740)
	det.custom_minimum_size = Vector2(960, 278)
	det.add_theme_stylebox_override("panel", InkTheme.box(Color("#192A29F2"), InkTheme.AMBER, 3, 16, 8, InkTheme.INK_CORE, 26, 20))
	ui.add_child(det)
	var dv := VBoxContainer.new()
	dv.add_theme_constant_override("separation", 10)
	detail_name = Label.new()
	InkTheme.apply_label(detail_name, 46, InkTheme.AMBER_HI, "brush", 4, InkTheme.INK_CORE)
	dv.add_child(detail_name)
	detail_desc = Label.new()
	detail_desc.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	InkTheme.apply_label(detail_desc, 22, InkTheme.PAPER_WARM, "serif")
	dv.add_child(detail_desc)
	det.add_child(dv)

	_populate_list()

static func recipe_rows(payload: Dictionary) -> Array:
	var rows := []
	var owned: Dictionary = payload.get("owned_parts", {})
	for rid in DataDB.recipe_order:
		var count := 0
		var req: Dictionary = DataDB.recipes[rid].requiredPartIds
		for axis in ShanhaiEvaluator.CORE_AXES:
			if req[axis].any(func(pid): return owned.has(pid)): count += 1
		var focus: bool = rid == payload.get("focus_recipe", "")
		var status := "听牌 · 差一轴" if focus else ("可凑成" if count == 3 else ("差一轴" if count == 2 else ""))
		rows.append({"id":rid, "focus":focus, "status":status, "rank":4 if focus else (count if count >= 2 else 0), "order":rows.size()})
	rows.sort_custom(func(a,b): return a.rank > b.rank if a.rank != b.rank else a.order < b.order)
	return rows

static func recipe_line(rid: String, owned: Dictionary, px: int) -> HFlowContainer:
	var row := HFlowContainer.new()
	row.add_theme_constant_override("h_separation", 3)
	row.alignment = FlowContainer.ALIGNMENT_CENTER
	var req: Dictionary = DataDB.recipes[rid].requiredPartIds
	for axis in ShanhaiEvaluator.CORE_AXES:
		var options: Array = req[axis]
		for pid in options:
			var label := Label.new()
			var prefix := "或" if pid != options[0] else ("  +  " if axis != "head" else "")
			label.text = prefix + ("◆" if owned.has(pid) else "") + DataDB.parts[pid].name
			InkTheme.apply_label(label, px, InkTheme.JADE_HI if owned.has(pid) else InkTheme.PAPER_WARM, "bold")
			row.add_child(label)
	return row

func _populate_list() -> void:
	if _parts_line: _parts_line.visible = tab_idx == 0
	for c in list_box.get_children():
		c.queue_free()

	if tab_idx == 0:
		var rows := recipe_rows(_return_payload)
		for row in rows:
			var rid: String = row.id
			var r: Dictionary = DataDB.recipes[rid]
			var seen: bool = SaveManager.archive.get("seals", []).has(rid)
			var btn := Button.new()
			btn.text = "%s「%s」  %s　%s" % [r.name, r.sealText, ("✓ 已收录" if seen else "未逢"), row.status]
			btn.custom_minimum_size = Vector2(690, 72)
			var style := "primary" if row.focus else ("secondary" if row.rank == 3 or seen else ("accent" if row.rank == 2 else "ghost"))
			InkTheme.style_button(btn, style, 22)
			btn.pressed.connect(_show_spirit.bind(rid))
			list_box.add_child(btn)
			if rid == rows[0].id:
				_show_spirit(rid)
	elif tab_idx == 1:
		var sp: Dictionary = SaveManager.archive.get("species", {})
		if sp.is_empty():
			var l := Label.new(); l.text = "尚未缔造新种。在战斗中集齐任意异族组合并晋升即可永久收录。"
			l.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART; l.custom_minimum_size = Vector2(660, 120)
			InkTheme.apply_label(l, 22, InkTheme.INK_CORE, "serif"); list_box.add_child(l)
		else:
			for k in sp.keys():
				var rec: Dictionary = sp[k]
				var b := Button.new(); b.text = str(rec.get("name", k)); b.custom_minimum_size = Vector2(690, 66)
				InkTheme.style_button(b, "accent", 22); list_box.add_child(b)
	else:
		var els := ["metal", "wood", "water", "fire", "earth"]
		for el in els:
			var en := str(DataDB.element_names.get(el, el))
			var b := Button.new(); b.text = "纯血 · " + en; b.custom_minimum_size = Vector2(690, 66)
			InkTheme.style_button(b, "secondary", 22)
			var ek: String = str(el)
			b.pressed.connect(func():
				detail_name.text = "纯血 · " + str(DataDB.element_names.get(ek, ek))
				detail_desc.text = "三轴或更多部件归于同一「" + str(DataDB.element_names.get(ek, ek)) + "」行，即激发该系血脉共鸣与独立水墨大招。"
				preview_beast.set_lineup(["tiger", "sheep", "claw"], "", false, false)
				preview_beast.trigger_roar()
			)
			list_box.add_child(b)
		for g in ["beast", "scale", "bird", "deity", "eldritch"]:
			var gn := str(DataDB.genus_names.get(g, g))
			var b2 := Button.new(); b2.text = "纯宗 · " + gn; b2.custom_minimum_size = Vector2(690, 66)
			InkTheme.style_button(b2, "dark", 22)
			list_box.add_child(b2)

func _show_spirit(rid: String) -> void:
	var r: Dictionary = DataDB.recipes.get(rid, {})
	var title := str(r.get("name",rid))
	var seal := str(r.get("sealText",""))
	detail_name.text = title if title==seal else title+"  ·  "+seal
	if _parts_line: _parts_line.queue_free()
	_parts_line = recipe_line(rid, _return_payload.get("owned_parts", {}), 21)
	detail_desc.get_parent().add_child(_parts_line)
	detail_desc.get_parent().move_child(_parts_line, 1)
	detail_desc.text = "%s\n%s" % [r.loreText, r.description]
	preview_beast.set_lineup(["tiger", "sheep", "claw"], rid, false, false)
	preview_beast.trigger_roar()
