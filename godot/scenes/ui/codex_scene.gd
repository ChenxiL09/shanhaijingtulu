class_name CodexScene
extends Node2D

## 山海图鉴 (3 tabs: 十大真灵, 造化新种, 十系纯血) with live interactive BeastRig preview!

var stage: InkStage
var preview_beast: BeastRig
var list_box: VBoxContainer
var detail_name: Label
var detail_desc: Label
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

func _populate_list() -> void:
	for c in list_box.get_children():
		c.queue_free()

	if tab_idx == 0:
		for i in range(DataDB.recipe_order.size()):
			var rid := str(DataDB.recipe_order[i])
			var r: Dictionary = DataDB.recipes[rid]
			var seen: bool = SaveManager.archive.get("seals", []).has(rid)
			var btn := Button.new()
			btn.text = "%s「%s」  %s" % [str(r.get("name", rid)), str(r.get("sealText", "")), ("✓ 已收录" if seen else "未逢")]
			btn.custom_minimum_size = Vector2(690, 72)
			InkTheme.style_button(btn, "secondary" if seen else "ghost", 22)
			var r_key := rid
			btn.pressed.connect(func(): _show_spirit(r_key))
			list_box.add_child(btn)
			if i == 0:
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
	var parts: Array[String] = []
	for axis in ["head","body","tail"]:
		var options: Array[String] = []
		for id in r["requiredPartIds"][axis]: options.append(str(DataDB.parts[id]["name"]))
		parts.append("或".join(options))
	detail_desc.text = "%s\n%s\n%s" % [str(r.get("loreText","")),"　·　".join(parts),str(r.get("description",""))]
	preview_beast.set_lineup(["tiger", "sheep", "claw"], rid, false, false)
	preview_beast.trigger_roar()
