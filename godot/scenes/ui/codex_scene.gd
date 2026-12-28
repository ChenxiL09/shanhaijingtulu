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
	_return_payload = p.duplicate()
	if not p.has("owned_parts"):
		_return_payload.owned_parts = owned_parts(SaveManager.current_run.get("battle",{}).get("reels",[]))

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
	sc.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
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

static func owned_parts(reels: Array) -> Dictionary:
	var owned := {}
	for reel in reels:
		if not reel.unlocked: continue
		for slot in reel.slots:
			if slot.get("tempDisabledTurns",0) > 0: continue
			owned[slot.partId] = true
			var parent := str(DataDB.parts.get(slot.partId,{}).get("parentId",""))
			if parent: owned[parent] = true
	return owned

static func recipe_rows(payload: Dictionary) -> Array:
	var rows := []
	var owned: Dictionary = payload.get("owned_parts", {})
	for rid in DataDB.recipe_order+payload.get("worldRecipes",[]):
		var count := 0
		var req: Dictionary = DataDB.recipes[rid].requiredPartIds
		for axis in req:
			if req[axis].any(func(pid): return owned.has(pid)): count += 1
		var focus: bool = rid == payload.get("focus_recipe", "")
		var status := "听牌 · 差一轴" if focus else ("可凑成" if count == req.size() else ("差一轴" if count == req.size()-1 else "待收集"))
		rows.append({"id":rid, "focus":focus, "status":status, "rank":4 if focus else (count if count >= 2 else 0), "order":rows.size()})
	rows.sort_custom(func(a,b): return a.rank > b.rank if a.rank != b.rank else a.order < b.order)
	return rows

static func gilt_rim(parent: Control, area: Rect2, radius := 9) -> Panel:
	var style := StyleBoxFlat.new()
	style.draw_center = false
	style.set_corner_radius_all(radius)
	style.set_border_width_all(2)
	style.border_color = InkTheme.AMBER_HI
	style.shadow_color = Color("#FF6A2375")
	style.shadow_size = 7
	var rim := Panel.new()
	rim.position = area.position
	rim.size = area.size
	rim.mouse_filter = Control.MOUSE_FILTER_IGNORE
	rim.add_theme_stylebox_override("panel",style)
	parent.add_child(rim)
	return rim

static func _ingredient(card: Button, pid: String, owned: bool, at: Vector2, side: float) -> void:
	var part: Dictionary = DataDB.parts[pid]
	var frame := InkTheme.panel_at(card,Rect2(at,Vector2.ONE*side),InkTheme.JADE_DEEP if owned else Color("#525555"))
	frame.name = pid
	frame.mouse_filter = Control.MOUSE_FILTER_PASS
	frame.tooltip_text = "%s　%s　攻 %d / 盾 %d%s\n%s" % [part.name,InkPartTile.traits(part),part.baseAttack,part.baseShield,
		"　"+InkPartTile.mult_text(part.addMult) if part.addMult > 0 else "",part.description]
	var image := InkTheme.texture_at(frame,Rect2(3,3,side-6,side-6),DataDB.part_texture(pid))
	if owned:
		InkTheme.label_at(frame,Rect2(side-17,-4,19,21),"✓",16,InkTheme.AMBER_HI,"bold",4)
	else:
		var muted := StyleBoxFlat.new()
		muted.bg_color = Color("#44494E")
		muted.border_color = Color("#747878")
		muted.set_border_width_all(2)
		muted.set_corner_radius_all(6)
		frame.add_theme_stylebox_override("panel",muted)
		image.modulate = Color(.68,.68,.68,.65)
	var label := str(part.name).replace("四角灵鹿首","四角鹿首")
	InkTheme.label_at(frame,Rect2(0,side,side,18),label,11 if label.length()>3 and side<50 else 13,
		InkTheme.JADE_HI if owned else InkTheme.PAPER_DEEP,"bold")

static func recipe_card(rid: String, owned_parts: Dictionary, focus: bool, status_text: String, wide := false) -> Button:
	var r: Dictionary = DataDB.recipes[rid]
	var card := Button.new()
	card.name = rid
	var w := 690. if wide else 468.
	var x := 158. if wide else 116.
	card.custom_minimum_size = Vector2(w,174 if wide else 160)
	InkTheme.style_button(card,"primary" if focus else ("secondary" if status_text=="可凑成" else "dark"),16)
	card.mouse_filter = Control.MOUSE_FILTER_STOP if wide else Control.MOUSE_FILTER_IGNORE
	var art := InkTheme.panel_at(card,Rect2(12,16,x-24,card.custom_minimum_size.y-32),InkTheme.PAPER_WARM)
	InkTheme.texture_at(art,Rect2(Vector2(5,5),art.size-Vector2(10,24)),BeastRig.spirit_art(rid)).name = "Spirit"
	var mult := InkTheme.label_at(art,Rect2(art.size-Vector2(65,30),Vector2(62,27)),"×%.1f" % r.baseMult,16,InkTheme.AMBER_HI,"bold")
	mult.add_theme_stylebox_override("normal",InkTheme.box(InkTheme.CINNABAR_DEEP,InkTheme.GILT,2,5,0,Color.BLACK,0,0))
	if focus:
		var rim := gilt_rim(art,Rect2(Vector2.ZERO,art.size))
		rim.ready.connect(func():
			if SaveManager.prefs.simple or not InkDepth.new().quality(SaveManager.prefs,true,SaveManager.test_depth_quality): return
			var tw := rim.create_tween().set_loops().set_trans(Tween.TRANS_SINE)
			tw.tween_property(rim,"modulate:a",.32,.65)
			tw.tween_property(rim,"modulate:a",1.,.65))
	elif status_text == "可凑成":
		var outline := gilt_rim(art,Rect2(Vector2.ZERO,art.size))
		var style := outline.get_theme_stylebox("panel") as StyleBoxFlat
		style.border_color = InkTheme.JADE_HI
		style.shadow_color = Color("#32DE9870")
	var title := str(r.name)
	if wide and r.name != r.sealText: title += " · "+r.sealText
	InkTheme.label_at(card,Rect2(x,4,w-x-130,34),title,24,InkTheme.AMBER_HI,"brush").horizontal_alignment = HORIZONTAL_ALIGNMENT_LEFT
	if wide:
		var seen: bool = rid in SaveManager.archive.get("seals",[])
		InkTheme.label_at(card,Rect2(w-232,7,100,27),"✓ 已收录" if seen else "未逢",15,InkTheme.PAPER,"bold")
	var tint := InkTheme.JADE_DEEP if status_text=="可凑成" else (InkTheme.AMBER_DEEP if "差一轴" in status_text else InkTheme.INK_WASH)
	var badge := InkTheme.label_at(card,Rect2(w-125,7,112,28),status_text,14,InkTheme.IVORY,"bold")
	badge.add_theme_stylebox_override("normal",InkTheme.box(tint,InkTheme.GILT,2,6,0,Color.BLACK,0,0))
	var axes := ShanhaiWorldState.AXES.slice(0,r.requiredPartIds.size())
	var stride := (w-x+8.)/axes.size()
	var side := 58. if wide else 46.
	for i in axes.size():
		var options: Array = r.requiredPartIds[axes[i]]
		var start := x+i*stride
		if i: InkTheme.label_at(card,Rect2(start-20,47,20,38),"+",22,InkTheme.AMBER_HI,"bold")
		start += (stride-20.-(side+4.)*options.size()+4.)*.5
		for pid in options:
			_ingredient(card,pid,owned_parts.has(pid),Vector2(start,40),side)
			start += side+4.
	var desc := InkTheme.label_at(card,Rect2(x,side+61,w-x-12,46),"",15 if wide else 14,InkTheme.PAPER,"sans")
	desc.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	desc.horizontal_alignment = HORIZONTAL_ALIGNMENT_LEFT
	desc.text = r.get("description",r.get("hint",""))
	return card

static func recipe_line(rid: String, owned: Dictionary, px: int) -> HFlowContainer:
	var row := HFlowContainer.new()
	row.add_theme_constant_override("h_separation", 3)
	row.alignment = FlowContainer.ALIGNMENT_CENTER
	var req: Dictionary = DataDB.recipes[rid].requiredPartIds
	for axis in req:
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
			var btn := recipe_card(rid,_return_payload.get("owned_parts",{}),row.focus,row.status,true)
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
