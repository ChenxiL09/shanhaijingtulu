class_name TitleScene
extends Node2D

## Main Title Screen (run/main_scene) for《山海造化轮》Godot 4《雾山五行》Edition
## - Full-screen living InkStage + HDR ACES Bloom
## - Slowly turning bronze 造化轮 + live BeastRig cycling random/guardian beasts every 6s
## - MaShanZheng calligraphic title + vermilion seal
## - Hanging wooden mode plaques + bottom utility pills

var stage: InkStage
var wheel: TextureRect
var showcase_beast: BeastRig
var settings_panel: SettingsPanel
var _world_dialog: CanvasLayer
var _cycle_timer: float = 0.0
var _sample_idx: int = 0

const SHOWCASE_BEASTS: Array = [
	{"parts": ["tiger", "sheep", "claw"], "spirit": "fuzhu"},
	{"parts": ["tiger", "sheep", "claw"], "spirit": "yinglong"},
	{"parts": ["tiger", "sheep", "claw"], "spirit": "taotie"},
	{"parts": ["tiger", "sheep", "claw"], "spirit": "fox"},
	{"parts": ["qiongqiHead", "beast", "thunderTail", "plume", "thunder"], "spirit": ""},
]

func _ready() -> void:
	add_child(InkTheme.make_world_environment())
	AudioDirector.set_music("scroll", 1)

	stage = InkStage.new()
	stage.act = 1
	stage.stage_width = 1920.0
	stage.stage_height = 1080.0
	add_child(stage)

	# Giant softly rotating bronze wheel watermark behind the living beast
	wheel = TextureRect.new()
	wheel.texture = DataDB.wheel_texture("bronze")
	wheel.position = Vector2(121,139)
	wheel.size = Vector2(838,838)
	wheel.pivot_offset = Vector2(419,419)
	wheel.modulate = Color(1.0, 0.95, 0.84, 0.58)
	wheel.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	wheel.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	wheel.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(wheel)

	showcase_beast = BeastRig.new()
	showcase_beast.facing = 1.0
	showcase_beast.rig_scale = 1.47
	showcase_beast.position = Vector2(540, 927)
	add_child(showcase_beast)
	_apply_showcase(0)

	settings_panel = SettingsPanel.new()
	add_child(settings_panel)

	var ui := CanvasLayer.new()
	ui.layer = 20
	add_child(ui)

	InkTheme.lacquer(ui,Rect2(960,80,818,880),Color("#182B29DE"))
	for side in [969.,1751.]:
		InkTheme.lacquer(ui,Rect2(side,62,19,915),Color("#79532A"))
	# Title calligraphy + vermilion stamp (left-aligned hero composition clearing the beast!)
	var seal_bg := Panel.new()
	seal_bg.position = Vector2(1017, 132)
	seal_bg.size = Vector2(68, 124)
	seal_bg.add_theme_stylebox_override("panel", InkTheme.box(InkTheme.CINNABAR, InkTheme.INK_CORE, 3, 8, 5, InkTheme.INK_CORE))
	ui.add_child(seal_bg)
	var seal_lbl := Label.new()
	seal_lbl.text = "造\n化"
	seal_lbl.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	seal_lbl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	seal_lbl.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	InkTheme.apply_label(seal_lbl, 34, Color("#FFF7E8"), "brush", 2, InkTheme.INK_CORE)
	seal_bg.add_child(seal_lbl)

	var title_lbl := Label.new()
	title_lbl.position = Vector2(1101, 108)
	title_lbl.text = "山海造化轮"
	InkTheme.apply_label(title_lbl, 116, Color("#FAF4E6"), "brush", 12, InkTheme.INK_CORE)
	ui.add_child(title_lbl)

	var sub_lbl := Label.new()
	sub_lbl.position = Vector2(1116, 263)
	sub_lbl.text = "转青铜古轮　·　聚山海真灵"
	InkTheme.apply_label(sub_lbl, 28, InkTheme.AMBER_HI, "serif", 4, InkTheme.INK_CORE)
	ui.add_child(sub_lbl)

	# Hanging wooden mode plaques (right column)
	var plaques := VBoxContainer.new()
	plaques.position = Vector2(1057, 340)
	plaques.custom_minimum_size = Vector2(626, 0)
	plaques.add_theme_constant_override("separation", 18)
	ui.add_child(plaques)

	var world := _make_plaque("大荒游历 · 开放世界", "primary", 36)
	world.custom_minimum_size.y = 82
	world.pressed.connect(_show_world_slots)
	plaques.add_child(world)
	var heading := Label.new()
	heading.text = "古卷别录"
	heading.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	InkTheme.apply_label(heading, 30, Color("#C99E52"), "brush")
	plaques.add_child(heading)

	var classics := HBoxContainer.new()
	classics.add_theme_constant_override("separation", 14)
	plaques.add_child(classics)
	if not SaveManager.current_run.is_empty():
		var cont := _make_plaque("继续上局（四卷）" if SaveManager.current_run.get("mode") == "campaign" else "继续上局", "accent", 24)
		cont.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		cont.pressed.connect(func():
			var run: Dictionary = SaveManager.current_run
			var dest := "res://scenes/journey/journey_scene.tscn" if str(run.get("scene", "battle")) != "battle" else "res://scenes/battle/battle_scene.tscn"
			SceneRouter.goto_scene(dest, {"journey": run})
		)
		classics.add_child(cont)

	var b_camp := _make_plaque("经典四卷游历", "secondary", 24)
	b_camp.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	b_camp.pressed.connect(func():
		var j := ShanhaiJourney.create_journey({"mode": "campaign", "seed": randi() % 999999, "machineId": "bronze"})
		SceneRouter.goto_scene("res://scenes/journey/journey_scene.tscn", {"journey": j})
	)
	classics.add_child(b_camp)

	var row1 := HBoxContainer.new()
	row1.add_theme_constant_override("separation", 14)
	var b_chal := _make_plaque("问道三十六关", "secondary", 24)
	b_chal.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	b_chal.pressed.connect(func(): SceneRouter.goto_scene("res://scenes/ui/trials_scene.tscn"))
	row1.add_child(b_chal)

	var b_tower := _make_plaque("无尽天梯", "secondary", 24)
	b_tower.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	b_tower.pressed.connect(func():
		var j := ShanhaiJourney.create_journey({"mode": "tower", "seed": randi() % 999999, "machineId": "bronze"})
		SceneRouter.goto_scene("res://scenes/battle/battle_scene.tscn", {"journey": j})
	)
	row1.add_child(b_tower)
	plaques.add_child(row1)

	var row2 := HBoxContainer.new()
	row2.add_theme_constant_override("separation", 14)
	var b_daily := _make_plaque("每日残卷", "dark", 22)
	b_daily.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	b_daily.pressed.connect(func():
		var d := Time.get_date_dict_from_system()
		var ds := int(d["year"]) * 10000 + int(d["month"]) * 100 + int(d["day"])
		var j := ShanhaiJourney.create_journey({"mode": "sandbox", "seed": ds, "machineId": "kunlun"})
		SceneRouter.goto_scene("res://scenes/battle/battle_scene.tscn", {"journey": j})
	)
	row2.add_child(b_daily)

	var b_sand := _make_plaque("三关试炼", "dark", 22)
	b_sand.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	b_sand.pressed.connect(func():
		var j := ShanhaiJourney.create_journey({"mode": "sandbox", "seed": 143, "machineId": "bronze"})
		SceneRouter.goto_scene("res://scenes/battle/battle_scene.tscn", {"journey": j})
	)
	row2.add_child(b_sand)
	plaques.add_child(row2)

	# Bottom utility pills
	var utils := HBoxContainer.new()
	utils.position = Vector2(1057, 811)
	utils.custom_minimum_size = Vector2(626, 60)
	utils.add_theme_constant_override("separation", 14)
	ui.add_child(utils)

	var u_codex := _make_plaque("山海图鉴", "ghost", 20)
	u_codex.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	u_codex.pressed.connect(func(): SceneRouter.goto_scene("res://scenes/ui/codex_scene.tscn"))
	utils.add_child(u_codex)

	var u_roots := _make_plaque("命星工坊", "ghost", 20)
	u_roots.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	u_roots.pressed.connect(func(): SceneRouter.goto_scene("res://scenes/ui/roots_scene.tscn"))
	utils.add_child(u_roots)

	var u_set := _make_plaque("设置", "ghost", 20)
	u_set.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	u_set.pressed.connect(func(): settings_panel.open())
	utils.add_child(u_set)

	InkTheme.texture_at(ui,Rect2(1338,877,64,64),InkTheme.fitting(2))
	var payload := SceneRouter.current_payload
	if payload.has("world_result"):
		_enter_world(int(payload.world_slot), payload.world_result)

func _make_plaque(txt: String, variant: String, font_sz: int) -> Button:
	var b := Button.new()
	b.text = txt
	b.custom_minimum_size = Vector2(0, 68 if font_sz >= 28 else 56)
	InkTheme.style_button(b, variant, font_sz)
	return b

func _apply_showcase(idx: int) -> void:
	var s: Dictionary = SHOWCASE_BEASTS[idx % SHOWCASE_BEASTS.size()]
	showcase_beast.set_lineup(s["parts"], str(s["spirit"]), false, false)
	showcase_beast.trigger_roar()

func _process(delta: float) -> void:
	wheel.rotation += 0.08 * delta
	_cycle_timer += delta
	if _cycle_timer >= 6.0:
		_cycle_timer = 0.0
		_sample_idx = (_sample_idx + 1) % SHOWCASE_BEASTS.size()
		_apply_showcase(_sample_idx)

func _close_world_dialog() -> void:
	if _world_dialog:
		_world_dialog.hide()
		_world_dialog.queue_free()
		_world_dialog = null

func _unhandled_input(event: InputEvent) -> void:
	if _world_dialog and event.is_action_pressed("ui_cancel"):
		_close_world_dialog()
		get_viewport().set_input_as_handled()

func _dialog(title: String) -> Panel:
	_close_world_dialog()
	_world_dialog = CanvasLayer.new()
	_world_dialog.layer = 30
	add_child(_world_dialog)
	var dim := ColorRect.new()
	dim.color = Color("#161412C9")
	dim.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_world_dialog.add_child(dim)
	var panel := InkTheme.panel_at(dim, Rect2(460, 250, 1000, 580), Color("#1A1714"))
	InkTheme.texture_at(panel, Rect2(42, 34, 60, 60), InkTheme.fitting(2))
	InkTheme.label_at(panel, Rect2(110, 26, 780, 76), title, 42, InkTheme.PAPER_WARM, "brush")
	_dialog_button(panel, Rect2(865, 40, 94, 54), "关闭", _close_world_dialog, "dark")
	return panel

func _dialog_button(parent: Control, rect: Rect2, title: String, action: Callable, style := "primary") -> Button:
	var btn := _make_plaque(title, style, 25 if style == "primary" else 21)
	btn.position = rect.position
	btn.size = rect.size
	btn.pressed.connect(action)
	parent.add_child(btn)
	return btn

func _show_world_slots(message := "") -> void:
	var panel := _dialog("大荒游历 · 选择存档")
	for info in SaveManager.list_world_slots():
		var slot := int(info.slot)
		var row := InkTheme.panel_at(panel, Rect2(40, 124 + (slot - 1) * 130, 920, 116), Color("#2E5955"))
		InkTheme.label_at(row, Rect2(8, 15, 94, 85), "壹贰叁"[slot - 1], 44, Color("#C99E52"), "brush")
		var description := "尚未启程"
		if info.status == "empty":
			_dialog_button(row, Rect2(564, 27, 180, 62), "新建游历", _new_world.bind(slot))
		else:
			description = "存档受损，已停止覆盖"
			if info.status != "corrupt":
				description = "%s　兽阶 %d　%s\n第 %d 年 %d 月 %d 日　种子 %d" % [
					DataDB.world_region(info.regionId).name, info.realmTier, DataDB.machines[info.machineId].name,
					info.year, info.month, info.day, info.seed]
				if info.status == "backup": description += "（备份）"
				_dialog_button(row, Rect2(564, 27, 180, 62), "继续游历", _enter_world.bind(slot))
			_dialog_button(row, Rect2(760, 27, 138, 62), "删除存档", _confirm_delete.bind(slot), "dark")
		var text := InkTheme.label_at(row, Rect2(110, 10, 450, 96), description, 20, InkTheme.PAPER_WARM)
		text.horizontal_alignment = HORIZONTAL_ALIGNMENT_LEFT
	InkTheme.label_at(panel, Rect2(40, 512, 920, 46), message, 20, Color("#C99E52"))

func _confirm_delete(slot: int) -> void:
	var panel := _dialog("删除存档")
	InkTheme.label_at(panel, Rect2(50, 170, 900, 120), "删除第 %d 卷的游历记录与备份？\n删除后无法恢复。" % slot, 28, InkTheme.PAPER_WARM)
	_dialog_button(panel, Rect2(242, 386, 235, 68), "保留存档", _show_world_slots, "secondary")
	_dialog_button(panel, Rect2(523, 386, 235, 68), "确认删除", func():
		_show_world_slots("存档已删除" if SaveManager.delete_world_slot(slot) else "删除失败，请重试"))

func _new_world(slot: int) -> void:
	var panel := _dialog("第 %d 卷 · 凡胎初生" % slot)
	var machine := OptionButton.new()
	InkTheme.style_button(machine, "secondary", 24)
	machine.get_popup().add_theme_font_override("font", InkTheme.font_serif_bold())
	machine.get_popup().add_theme_font_size_override("font_size", 22)
	machine.position = Vector2(312, 134)
	machine.size = Vector2(512, 62)
	InkTheme.label_at(panel, Rect2(136, 134, 160, 62), "起始机匣", 24, InkTheme.PAPER_WARM)
	panel.add_child(machine)
	for id in DataDB.machine_order: machine.add_item(DataDB.machines[id].name)
	var desc := InkTheme.label_at(panel, Rect2(60, 210, 880, 52), "", 21, Color("#C99E52"))
	machine.item_selected.connect(func(i): desc.text = DataDB.machines[DataDB.machine_order[i]].description)
	machine.item_selected.emit(0)
	InkTheme.label_at(panel, Rect2(136, 282, 160, 62), "世界种子", 24, InkTheme.PAPER_WARM)
	var seed_input := LineEdit.new()
	seed_input.name = "WorldSeed"
	seed_input.position = Vector2(312, 282)
	seed_input.size = Vector2(366, 62)
	seed_input.add_theme_font_size_override("font_size", 25)
	seed_input.add_theme_stylebox_override("normal", InkTheme.box(Color("#161412"), Color("#C99E52")))
	seed_input.text = str(randi())
	panel.add_child(seed_input)
	_dialog_button(panel, Rect2(694, 282, 130, 62), "随机", func(): seed_input.text = str(randi()), "dark")
	var hint := InkTheme.label_at(panel, Rect2(60, 356, 880, 50), "首、躯、尾三轴启封　·　始于太山避疫营", 21, InkTheme.PAPER_WARM)
	_dialog_button(panel, Rect2(190, 442, 235, 72), "返回选卷", _show_world_slots, "secondary")
	_dialog_button(panel, Rect2(455, 442, 355, 72), "启程游历", _create_world.bind(slot, machine, seed_input, hint))

func _create_world(slot: int, machine: OptionButton, seed_input: LineEdit, hint: Label) -> void:
	var raw := seed_input.text.strip_edges()
	if not raw.is_valid_int() or raw.length() > 10 or raw.to_int() < 0 or raw.to_int() > ShanhaiRng.MASK32:
		hint.text = "请输入 0 到 4294967295 之间的整数种子"
		return
	var world := ShanhaiWorldState.create_new(slot, raw.to_int(), DataDB.machine_order[machine.selected])
	if SaveManager.list_world_slots()[slot - 1].status != "empty" or not SaveManager.save_world_slot(slot, world):
		hint.text = "写入失败，请检查存档槽与可用空间"
		return
	_enter_world(slot)

func _enter_world(slot: int, result := {}) -> void:
	var world := SaveManager.load_world_slot(slot)
	if world.is_empty():
		_show_world_slots("未能读取该卷，存档未被改写")
		return
	if ResourceLoader.exists(ShanhaiBattleBridge.MAP_SCENE):
		SceneRouter.goto_scene(ShanhaiBattleBridge.MAP_SCENE, {"world_slot": slot, "world_result": result})
		return
	var panel := _dialog("大荒画卷尚在绘制（M1）")
	var stats := "%s　·　%s　·　兽阶 %d\n气运 %d / %d　　妖丹 %d　　悟点 %d" % [
		DataDB.world_region(world.regionId).name, DataDB.machines[world.machineId].name, world.realmTier,
		world.hp, ShanhaiWorldState.effective_max_hp(world), world.gold, world.insight]
	if world.injuryDaysLeft > 0: stats += "　　伤势 %d 日" % world.injuryDaysLeft
	InkTheme.label_at(panel, Rect2(30, 118, 940, 110), stats, 25, InkTheme.PAPER_WARM)
	var note := "实战会保存战果，切磋不会损失气运或妖丹"
	if result.has("lost_gold"): note = "遁回%s　·　损失 %d 妖丹　·　伤势期间气运上限降低 20%%" % [DataDB.world_town(result.town_id).name, result.lost_gold]
	elif result.has("gold"): note = "收获 %d 妖丹、%d 悟点，%d 件战利品已入行囊" % [result.gold, result.insight, result.drops.size()]
	elif result.has("affinity"): note = "切磋收手　·　好感 +%d　·　获赠 %d 件" % [result.affinity, result.drops.size()]
	InkTheme.label_at(panel, Rect2(30, 240, 940, 62), note, 22, Color("#C99E52"))
	_dialog_button(panel, Rect2(220, 325, 560, 78), "进入 M0 开放世界测试战", _test_battle.bind(world, false))
	_dialog_button(panel, Rect2(220, 427, 270, 64), "与夫诸切磋", _test_battle.bind(world, true), "secondary")
	_dialog_button(panel, Rect2(510, 427, 270, 64), "返回选卷", _show_world_slots, "dark")

func _test_battle(world: Dictionary, spar: bool) -> void:
	var encounter := {"kind": "spar", "entity_id": "fuzhu"} if spar else {"kind": "wild", "enemy_id": "xingxing"}
	var payload := ShanhaiBattleBridge.pack_battle_payload(world, encounter)
	if payload: SceneRouter.goto_scene("res://scenes/battle/battle_scene.tscn", payload)
