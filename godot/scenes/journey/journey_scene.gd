class_name JourneyScene
extends Node2D

## Ink-scroll Campaign Journey Scene:
## - Route map across 4 Acts (南山经/西山经/北山经/大荒海内经)
## - Post-battle spoils (gold + card + part + relic)
## - 天工铸炉 Forge (upgrade card / enchant slot)
## - 造物坛 Altar (add part / unlock Wing & Aura axes!)
## - 鬼市 Ghost Market (buy card / relic / heal)
## - 山海奇遇 Event & 松崖歇息 Rest & Chronicle Ending

var journey: Dictionary = {}
var stage: InkStage
var ui_root: Control

func _ready() -> void:
	add_child(InkTheme.make_world_environment())
	var payload: Dictionary = SceneRouter.current_payload
	if payload.has("journey") and payload["journey"] is Dictionary:
		journey = payload["journey"]
	elif not SaveManager.current_run.is_empty():
		journey = SaveManager.current_run
	else:
		journey = ShanhaiJourney.create_journey({"mode": "campaign", "seed": 2026, "machineId": "bronze"})

	var act := clampi(int(journey.get("act", 1)), 1, 4)
	AudioDirector.set_music("scroll", act)

	stage = InkStage.new()
	stage.act = act
	stage.stage_width = 1920.0
	stage.stage_height = 1080.0
	add_child(stage)

	var layer := CanvasLayer.new()
	layer.layer = 15
	add_child(layer)

	ui_root = Control.new()
	ui_root.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	layer.add_child(ui_root)

	_render_current()

func _render_current() -> void:
	for c in ui_root.get_children():
		c.queue_free()

	var sc := str(journey.get("scene", "map"))
	var act := clampi(int(journey.get("act", 1)), 1, 4)
	stage.set_act(act)

	# Top bar
	var hdr := InkTheme.lacquer(ui_root,Rect2(22,10,1876,76),Color("#192D2BF5"))
	InkTheme.texture_at(hdr,Rect2(22,9,58,58),InkTheme.fitting(2))

	var row := HBoxContainer.new()
	row.position = Vector2(100,12)
	row.size = Vector2(1750,52)
	row.add_theme_constant_override("separation", 20)
	hdr.add_child(row)

	var vol_lbl := Label.new()
	vol_lbl.text = "卷%d · %s" % [act, str(DataDB.volume_names[mini(act - 1, DataDB.volume_names.size() - 1)])]
	InkTheme.apply_label(vol_lbl, 34, InkTheme.AMBER_HI, "brush", 3, InkTheme.INK_CORE)
	row.add_child(vol_lbl)

	var b_state: Dictionary = journey.get("battle", {})
	var stat_lbl := Label.new()
	stat_lbl.text = "气血 %d/%d   贝币 %d   胜场 %d" % [int(b_state.get("hp", 80)), int(b_state.get("maxHp", 80)), int(journey.get("gold", 50)), int(journey.get("wins", 0))]
	stat_lbl.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	InkTheme.apply_label(stat_lbl, 22, InkTheme.PAPER, "serif")
	row.add_child(stat_lbl)

	var home_b := Button.new()
	home_b.text = "返回主屏"
	InkTheme.style_button(home_b, "dark", 18)
	home_b.pressed.connect(func(): SceneRouter.goto_scene("res://scenes/title/title_screen.tscn"))
	row.add_child(home_b)

	match sc:
		"reward": _render_reward()
		"forge": _render_forge()
		"altar": _render_altar()
		"market": _render_market()
		"event": _render_event()
		"rest": _render_rest()
		"ending": _render_ending()
		_: _render_map()

func _make_scroll_panel(w: float = 1520.0, h: float = 760.0) -> VBoxContainer:
	var pc := PanelContainer.new()
	pc.position = Vector2((1920.0 - w) * 0.5, 130.0)
	pc.custom_minimum_size = Vector2(w, h)
	pc.add_theme_stylebox_override("panel", InkTheme.box(Color("#F2E5C8F7"), InkTheme.INK_CORE, 5, 18, 12, Color(0.05, 0.05, 0.08, 0.85), 40, 32))
	ui_root.add_child(pc)
	var v := VBoxContainer.new()
	v.add_theme_constant_override("separation", 20)
	pc.add_child(v)
	return v

func _render_map() -> void:
	var v := _make_scroll_panel(1640, 740)
	var t := Label.new()
	t.text = "山海行旅图 · 择路而行"
	t.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	InkTheme.apply_label(t, 48, InkTheme.INK_CORE, "brush")
	v.add_child(t)

	var nodes: Array = journey.get("map", [])
	var cur_step := int(journey.get("step", 0))
	var track := ScrollContainer.new()
	track.custom_minimum_size = Vector2(1560, 440)
	v.add_child(track)

	var canvas := Control.new()
	canvas.custom_minimum_size = Vector2(maxi(1540, nodes.size() * 142 + 120), 400)
	track.add_child(canvas)

	# Winding ink path connecting nodes
	var path_line := Line2D.new()
	var scenery := InkTheme.texture_at(canvas,Rect2(0,0,1540,395),preload("res://assets/art/mountains.png"))
	var slice := AtlasTexture.new()
	slice.atlas = scenery.texture
	slice.region = Rect2(0,314*(clampi(int(journey.get("act",1)),1,4)-1)+3,1254,304)
	scenery.texture = slice
	scenery.modulate = Color(1,1,1,.39)
	path_line.width = 5.0
	path_line.default_color = Color("#4A3F32")
	var pts := PackedVector2Array()
	for i in range(nodes.size()):
		var px := 105.0 + i * 144.0
		var py := 200.0 + sin(float(i) * 1.15) * 86.0
		pts.append(Vector2(px, py))
	var route := Curve2D.new()
	for i in pts.size(): route.add_point(pts[i],Vector2(-44,0),Vector2(44,0))
	path_line.points = route.get_baked_points()
	canvas.add_child(path_line)

	for i in range(nodes.size()):
		var nd: Dictionary = nodes[i]
		var k := str(nd.get("kind", "battle"))
		var cleared := bool(nd.get("cleared", false))
		var reachable := (i == cur_step)
		var btn := Button.new()
		btn.position = pts[i] - Vector2(60, 50)
		btn.size = Vector2(122, 106)
		btn.text = "%s\n%s" % ["已过" if cleared else ("此行" if reachable else _node_glyph(k)),str(nd.get("label",k))]
		var var_name := "primary" if (reachable and k == "boss") else ("accent" if reachable else ("secondary" if cleared else "dark"))
		InkTheme.style_button(btn, var_name, 19)
		if cleared:
			btn.add_theme_stylebox_override("disabled", InkTheme.box(InkTheme.JADE_DEEP, InkTheme.INK_CORE, 3, 12, 3, InkTheme.INK_CORE, 8, 6))
			btn.add_theme_color_override("font_disabled_color", Color("#E4FFF6"))
		btn.disabled = not reachable
		if reachable:
			var marker := InkTheme.texture_at(canvas,Rect2(pts[i]-Vector2(84,84),Vector2(168,168)),InkTheme.fitting(1))
			marker.pivot_offset = marker.size*.5
			marker.create_tween().set_loops().tween_property(marker,"rotation",TAU,27.).from(0.)
		var n_idx := i
		btn.pressed.connect(func(): _enter_node(n_idx))
		canvas.add_child(btn)

	var legend := Label.new()
	legend.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	legend.text = "行至第 %d / %d 站　·　战胜异兽可得兽骨与灵牌，前往造物坛可启封翼轴与象轴。" % [mini(cur_step + 1, nodes.size()), nodes.size()]
	legend.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	InkTheme.apply_label(legend, 20, Color("#4A3C2C"), "serif")
	v.add_child(legend)

func _node_glyph(k: String) -> String:
	match k:
		"battle": return "战"
		"elite": return "精英"
		"boss": return "卷主"
		"forge": return "铸"
		"altar": return "祭"
		"market": return "市"
		"event": return "遇"
		"rest": return "休"
	return "●"

func _enter_node(idx: int) -> void:
	var nd: Dictionary = journey["map"][idx]
	var k := str(nd["kind"])
	if k in ["battle", "elite", "boss"]:
		var b_prev: Dictionary = journey["battle"]
		var eid := str(nd.get("enemyId", "xingxing"))
		var nb := ShanhaiSetup.create_battle({
			"seed": int(journey["initialSeed"]) + idx * 77 + int(journey["act"]) * 1009,
			"enemyId": eid,
			"machineId": str(b_prev.get("machineId", "bronze")),
			"deck": b_prev.get("deck", DataDB.initial_deck).duplicate(),
			"reels": b_prev.get("reels", []).duplicate(true),
			"relics": b_prev.get("relics", []).duplicate(),
			"hp": int(b_prev.get("hp", 80)),
			"maxHp": int(b_prev.get("maxHp", 80)),
			"campaign": true,
		})
		journey["battle"] = nb
		journey["scene"] = "battle"
		SaveManager.current_run = journey
		SaveManager.save_all()
		SceneRouter.goto_scene("res://scenes/battle/battle_scene.tscn", {"journey": journey})
	else:
		journey["scene"] = k
		SaveManager.current_run = journey
		SaveManager.save_all()
		_render_current()

func _finish_step() -> void:
	var cur := int(journey.get("step", 0))
	if cur < journey["map"].size():
		journey["map"][cur]["cleared"] = true
	journey["step"] = cur + 1
	if int(journey["step"]) >= journey["map"].size():
		var next_act := int(journey.get("act", 1)) + 1
		if next_act > 4:
			journey["scene"] = "ending"
		else:
			journey["act"] = next_act
			journey["step"] = 0
			journey["map"] = ShanhaiJourney.generate_act_map(int(journey["initialSeed"]), next_act)
			journey["scene"] = "map"
	else:
		journey["scene"] = "map"
	SaveManager.current_run = journey
	SaveManager.save_all()
	_render_current()

func _render_reward() -> void:
	var v := _make_scroll_panel(1420, 720)
	var rew: Dictionary = journey.get("rewards", {})
	var t := Label.new()
	t.text = "大捷赐礼 · 贝币 +%d" % int(rew.get("gold", 30))
	t.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	InkTheme.apply_label(t, 44, InkTheme.CINNABAR, "brush")
	v.add_child(t)

	var h1 := Label.new()
	h1.text = "择一灵牌入册"
	InkTheme.apply_label(h1, 24, InkTheme.INK_CORE, "serif")
	v.add_child(h1)
	var c_row := HBoxContainer.new()
	c_row.add_theme_constant_override("separation", 18)
	for cid in rew.get("cards", []):
		var cd: Dictionary = DataDB.cards.get(str(cid), {})
		var b := Button.new()
		b.text = "%s (%d气)\n%s" % [str(cd.get("name", cid)), int(cd.get("cost", 1)), str(cd.get("description", ""))]
		b.custom_minimum_size = Vector2(408, 130)
		b.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		InkTheme.style_button(b, "secondary", 18)
		var c_key := str(cid)
		b.pressed.connect(func():
			journey["battle"]["deck"].append(c_key)
			rew["cards"] = []
			_render_current()
		)
		c_row.add_child(b)
	v.add_child(c_row)

	var h2 := Label.new()
	h2.text = "择一兽骨镌入转轮"
	InkTheme.apply_label(h2, 24, InkTheme.INK_CORE, "serif")
	v.add_child(h2)
	var p_row := HBoxContainer.new()
	p_row.add_theme_constant_override("separation", 18)
	for pid in rew.get("parts", []):
		var pd: Dictionary = DataDB.parts.get(str(pid), {})
		var b := Button.new()
		var ax := str(pd.get("axis", "head"))
		b.text = "%s · %s轴\n攻%d 盾%d" % [str(pd.get("name", pid)), str(DataDB.axis_names.get(ax, ax)), int(pd.get("baseAttack", 0)), int(pd.get("baseShield", 0))]
		b.custom_minimum_size = Vector2(360, 100)
		InkTheme.style_button(b, "accent", 18)
		var p_key := str(pid)
		b.pressed.connect(func():
			for r in journey["battle"]["reels"]:
				if str(r["axis"]) == ax:
					r["slots"].append(ShanhaiSetup.make_slot("rew-" + str(randi()), p_key))
					break
			rew["parts"] = []
			_render_current()
		)
		p_row.add_child(b)
	v.add_child(p_row)

	var go := Button.new()
	go.text = "收讫 · 继续行旅"
	go.custom_minimum_size = Vector2(340, 68)
	InkTheme.style_button(go, "primary", 28)
	go.pressed.connect(func():
		journey["gold"] = int(journey.get("gold", 0)) + int(rew.get("gold", 30))
		var rel := str(rew.get("relic", ""))
		if rel != "" and not journey["battle"]["relics"].has(rel):
			journey["battle"]["relics"].append(rel)
		_finish_step()
	)
	v.add_child(go)

func _render_forge() -> void:
	var v := _make_scroll_panel(1300, 660)
	var t := Label.new(); t.text = "天工铸炉 · 淬炼牌骨"; t.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	InkTheme.apply_label(t, 44, InkTheme.CINNABAR, "brush"); v.add_child(t)
	var deck: Array = journey["battle"]["deck"]
	var row := GridContainer.new(); row.columns = 4; row.add_theme_constant_override("h_separation", 12); row.add_theme_constant_override("v_separation", 12)
	for i in range(mini(deck.size(), 12)):
		var cid := str(deck[i])
		var upg := DataDB.upgrade_card_id(cid)
		var b := Button.new()
		b.text = str(DataDB.cards.get(cid, {}).get("name", cid)) + (" → +" if upg != cid else " (已极)")
		b.custom_minimum_size = Vector2(260, 64)
		b.disabled = (upg == cid)
		InkTheme.style_button(b, "accent" if upg != cid else "dark", 18)
		var idx := i; var u_id := upg
		b.pressed.connect(func():
			journey["battle"]["deck"][idx] = u_id
			_finish_step()
		)
		row.add_child(b)
	v.add_child(row)
	var skip := Button.new(); skip.text = "暂不淬炼 · 离炉"; InkTheme.style_button(skip, "dark", 20); skip.pressed.connect(_finish_step); v.add_child(skip)

func _render_altar() -> void:
	var v := _make_scroll_panel(1200, 620)
	var t := Label.new(); t.text = "造物坛 · 扩轴铸灵"; t.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	InkTheme.apply_label(t, 44, InkTheme.JADE_DEEP, "brush"); v.add_child(t)
	var reels: Array = journey["battle"]["reels"]
	for i in range(reels.size()):
		if not bool(reels[i].get("unlocked", false)):
			var ax_n := str(DataDB.axis_names.get(str(reels[i]["axis"]), ""))
			var b := Button.new()
			b.text = "启封第 %d 轴 · %s轴" % [i + 1, ax_n]
			b.custom_minimum_size = Vector2(460, 78)
			InkTheme.style_button(b, "primary", 24)
			var r_idx := i
			b.pressed.connect(func():
				reels[r_idx]["unlocked"] = true
				_finish_step()
			)
			v.add_child(b)
	var heal_b := Button.new(); heal_b.text = "祈灵疗愈 · 气血 +24"; b_fix(heal_b)
	InkTheme.style_button(heal_b, "secondary", 22)
	heal_b.pressed.connect(func():
		journey["battle"]["hp"] = mini(int(journey["battle"]["maxHp"]), int(journey["battle"]["hp"]) + 24)
		_finish_step()
	)
	v.add_child(heal_b)

func b_fix(b: Button) -> void:
	b.custom_minimum_size = Vector2(460, 70)

func _render_market() -> void:
	var v := _make_scroll_panel(1200, 620)
	var t := Label.new(); t.text = "山海鬼市 · 奇珍易贝"; t.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	InkTheme.apply_label(t, 44, InkTheme.SPECIAL_PURPLE, "brush"); v.add_child(t)
	var hb := HBoxContainer.new(); hb.add_theme_constant_override("separation", 24)
	var buy_heal := Button.new(); buy_heal.text = "山精灵芝 (30贝)\n气血 +30"; buy_heal.custom_minimum_size = Vector2(300, 120)
	buy_heal.disabled = int(journey["gold"]) < 30
	InkTheme.style_button(buy_heal, "secondary", 20)
	buy_heal.pressed.connect(func():
		journey["gold"] = int(journey["gold"]) - 30
		journey["battle"]["hp"] = mini(int(journey["battle"]["maxHp"]), int(journey["battle"]["hp"]) + 30)
		_render_current()
	)
	hb.add_child(buy_heal)
	var buy_card := Button.new(); buy_card.text = "秘传残卷 (40贝)\n习得「三头六臂」"; buy_card.custom_minimum_size = Vector2(300, 120)
	buy_card.disabled = int(journey["gold"]) < 40
	InkTheme.style_button(buy_card, "accent", 20)
	buy_card.pressed.connect(func():
		journey["gold"] = int(journey["gold"]) - 40
		journey["battle"]["deck"].append("triple")
		_render_current()
	)
	hb.add_child(buy_card)
	v.add_child(hb)
	var leave := Button.new(); leave.text = "收市 · 续行"; InkTheme.style_button(leave, "primary", 24); leave.pressed.connect(_finish_step); v.add_child(leave)

func _render_event() -> void:
	var v := _make_scroll_panel(1120, 560)
	var t := Label.new(); t.text = "山海奇遇"; t.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	InkTheme.apply_label(t, 44, InkTheme.INK_CORE, "brush"); v.add_child(t)
	var desc := Label.new(); desc.text = "苍崖云雾间，古巫遗下一枚刻满星宿的铜符与一碗琥珀灵酿……"
	desc.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART; desc.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	InkTheme.apply_label(desc, 26, Color("#3B3126"), "serif"); v.add_child(desc)
	var c1 := Button.new(); c1.text = "取铜符 · 贝币 +40，气血 -6"; InkTheme.style_button(c1, "accent", 22)
	c1.pressed.connect(func():
		journey["gold"] = int(journey["gold"]) + 40
		journey["battle"]["hp"] = maxi(1, int(journey["battle"]["hp"]) - 6)
		_finish_step()
	); v.add_child(c1)
	var c2 := Button.new(); c2.text = "饮灵酿 · 气血上限 +10，回血 +15"; InkTheme.style_button(c2, "secondary", 22)
	c2.pressed.connect(func():
		journey["battle"]["maxHp"] = int(journey["battle"]["maxHp"]) + 10
		journey["battle"]["hp"] = mini(int(journey["battle"]["maxHp"]), int(journey["battle"]["hp"]) + 15)
		_finish_step()
	); v.add_child(c2)

func _render_rest() -> void:
	var v := _make_scroll_panel(980, 480)
	var t := Label.new(); t.text = "松崖歇息"; t.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	InkTheme.apply_label(t, 44, InkTheme.JADE_DEEP, "brush"); v.add_child(t)
	var heal := Button.new(); heal.text = "吐纳调息 · 恢复 40% 气血"; heal.custom_minimum_size = Vector2(420, 82)
	InkTheme.style_button(heal, "secondary", 24)
	heal.pressed.connect(func():
		var gain := int(ceil(float(journey["battle"]["maxHp"]) * 0.4))
		journey["battle"]["hp"] = mini(int(journey["battle"]["maxHp"]), int(journey["battle"]["hp"]) + gain)
		_finish_step()
	); v.add_child(heal)

func _render_ending() -> void:
	var v := _make_scroll_panel(1120, 560)
	var t := Label.new(); t.text = "山海平定 · 纪年终卷"; t.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	InkTheme.apply_label(t, 56, InkTheme.CINNABAR, "brush"); v.add_child(t)
	var msg := Label.new(); msg.text = "共胜 %d 场 · 收集贝币 %d · 万灵归位" % [int(journey.get("wins", 0)), int(journey.get("gold", 0))]
	msg.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	InkTheme.apply_label(msg, 28, InkTheme.INK_CORE, "serif"); v.add_child(msg)
	var home := Button.new(); home.text = "凯旋归山"; InkTheme.style_button(home, "primary", 28)
	home.pressed.connect(func():
		SaveManager.current_run = {}
		SaveManager.save_all()
		SceneRouter.goto_scene("res://scenes/title/title_screen.tscn")
	); v.add_child(home)
