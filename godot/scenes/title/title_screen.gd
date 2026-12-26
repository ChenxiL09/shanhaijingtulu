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
	plaques.position = Vector2(1057, 365)
	plaques.custom_minimum_size = Vector2(626, 414)
	plaques.add_theme_constant_override("separation", 14)
	ui.add_child(plaques)

	if not SaveManager.current_run.is_empty():
		var cont := _make_plaque("继续上局", "primary", 32)
		cont.pressed.connect(func():
			var run: Dictionary = SaveManager.current_run
			var dest := "res://scenes/journey/journey_scene.tscn" if str(run.get("scene", "battle")) != "battle" else "res://scenes/battle/battle_scene.tscn"
			SceneRouter.goto_scene(dest, {"journey": run})
		)
		plaques.add_child(cont)

	var b_camp := _make_plaque("山海游历 · 四卷长征", "primary" if SaveManager.current_run.is_empty() else "accent", 30)
	b_camp.pressed.connect(func():
		var j := ShanhaiJourney.create_journey({"mode": "campaign", "seed": randi() % 999999, "machineId": "bronze"})
		SceneRouter.goto_scene("res://scenes/journey/journey_scene.tscn", {"journey": j})
	)
	plaques.add_child(b_camp)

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
