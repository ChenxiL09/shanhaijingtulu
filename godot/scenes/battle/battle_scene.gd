class_name BattleScene
extends Node2D

## Stage and camera live on the world canvas. HUD, mechanical console and cards are screen locked.

@export_group("Depth Rendering")
@export var depth_enabled := true:
	set(value):
		depth_enabled = value
		if is_node_ready(): _request_depth_settings()
@export_flags("Machine", "Beast", "Spirit", "Stage", "Boss", "Effects") var depth_features: int = InkDepth.Feature.MACHINE | InkDepth.Feature.BEAST | InkDepth.Feature.SPIRIT | InkDepth.Feature.STAGE | InkDepth.Feature.BOSS | InkDepth.Feature.EFFECTS:
	set(value):
		depth_features = value
		if is_node_ready(): _request_depth_settings()
@export_range(0.0, 1.5, 0.05) var depth_strength := 1.0
@export_range(0.0, 15.0, 0.5) var max_actor_yaw := 10.0
@export_range(0.0, 8.0, 0.5) var max_actor_pitch := 3.0

var _depth := InkDepth.new()
var _depth_level: int = InkDepth.Quality.OFF
var _warmup := 5.0
var _pointer_inside := true

var journey: Dictionary = {}
var _overworld_ctx: Dictionary = {}
var _saved_boss_result := {}
var state: Dictionary = {}
var preview: Dictionary = {}
var turn_start: Dictionary

var stage: InkStage
var cam_rig: CameraRig
var hitstop: HitstopController
var stage_world: Node2D
var beast: BeastRig
var enemy: EnemyRig
var vfx: InkVfxCanvas
var director: EventDirector
var boss_drama: BossDrama
var boss_fx: BossMechanicFx
var mechanism_btn: Button
var settings_panel: SettingsPanel

var ui_layer: CanvasLayer
var slot_machine: SlotMachine
var hand_fan: HandFan

# HUD labels/bars
var hud_act_lbl: Label
var hud_hp_bar: _Health
var hud_hp_lbl: Label
var hud_gold_lbl: Label
var hud_relic_box: HBoxContainer
var hud_turn_lbl: Label
var hud_law_lbl: Label
var hud_speed_btn: Button
var codex_btn: Button

# Arena widgets
var player_shd_lbl: Label
var enemy_name_lbl: Label
var enemy_hp_bar: _Health
var enemy_hp_lbl: Label
var enemy_shd_lbl: Label
var intent_panel: Control
var intent_main_lbl: Label
var intent_sub_lbl: Label
var clash_tooltip: ClashTooltip
var stance_btn: Button
var recipe_hint: Button
var _hint_rim: Panel
var _hint_part: TextureRect
var _hint_spirit: TextureRect
var _hint_result: Label
var _near_recipes: Array = []
var atk_badge: PanelContainer
var atk_val_lbl: Label
var shd_badge: PanelContainer
var shd_val_lbl: Label
var mult_badge: PanelContainer
var mult_val_lbl: Label
var _flames: _Flames
var _card_origin := Vector2(960,900)

# Bottom action & piles
var draw_lbl: Label
var disc_lbl: Label
var exh_lbl: Label
var undo_btn: Button
var attack_btn: WarSealButton
var estimate_lbl: Label
var tutorial_lbl: Label
var _modal_root: Control = null
var _lethal_confirmed: bool = false

func _ready() -> void:
	# Selective bloom above the paper-white level
	add_child(InkTheme.make_world_environment())

	# Load journey/battle from SceneRouter payload or fresh default battle
	var payload: Dictionary = SceneRouter.current_payload
	if payload.get("return_mode") == "overworld":
		_overworld_ctx = {"return_mode": "overworld", "world_slot": payload.world_slot, "encounter": payload.encounter}
		journey = payload.journey_compat
		state = payload.battle
	elif payload.has("journey") and payload["journey"] is Dictionary:
		journey = payload["journey"]
		state = journey["battle"]
	elif payload.has("battle") and payload["battle"] is Dictionary:
		state = payload["battle"]
	else:
		journey = ShanhaiJourney.create_journey({"mode": "sandbox", "seed": 143, "machineId": "bronze"})
		state = journey["battle"]

	var restored: Array[String] = []
	if _overworld_ctx.is_empty():
		restored = JourneyScene._ensure_act_reels(journey)
	turn_start = payload.get("turn_start",state).duplicate(true)
	_build_stage_world()
	_build_ui_layer()
	slot_machine.depth_quality_changed.connect(attack_btn.set_depth_quality)
	cam_rig.view_changed.connect(_on_view_changed)

	director = EventDirector.new()
	add_child(director)
	director.bind_refs(
		stage, beast, enemy, vfx, cam_rig, hitstop, slot_machine,
		func(r_idx: int): return vfx.from_viewport(slot_machine.get_reel_center_viewport(r_idx)),
		func(): return vfx.ui_center(intent_panel),
		func(): return vfx.from_viewport(_card_origin),
		func(): return vfx.ui_center(codex_btn),
		atk_badge, shd_badge, mult_badge
	)
	director.beat_scorer.get_relic_pos = func(id: String):
		var idx: int = state.get("relics",[]).find(id)
		if idx < 0 or hud_relic_box.get_child_count()==0: return vfx.ui_center(hud_relic_box)
		var chip := hud_relic_box.get_child(mini(idx,hud_relic_box.get_child_count()-1)) as Control
		return vfx.ui_center(chip)
	director.ui_refresh_requested.connect(func(st: Dictionary): _refresh_all(st))
	director.playback_finished.connect(_on_playback_finished)
	director.playback_started.connect(func():
		tutorial_lbl.hide()
		recipe_hint.hide()
		clash_tooltip.hide())
	director.playback_finished.connect(func(_st: Dictionary):
		clash_tooltip.visible = clash_tooltip.pinned
		tutorial_lbl.visible = not clash_tooltip.visible)

	boss_drama = BossDrama.new()
	add_child(boss_drama)
	director.boss_drama = boss_drama
	boss_fx = director.boss_fx
	boss_fx.visibility_changed.connect(func():
		atk_badge.get_parent().visible = not boss_fx.visible
		tutorial_lbl.visible = not (boss_fx.visible or director.busy or clash_tooltip.visible))
	settings_panel = SettingsPanel.new()
	add_child(settings_panel)
	settings_panel.graphics_changed.connect(_request_depth_settings)
	apply_depth_settings()

	var act := maxi(1, int(journey.get("act", 1)))
	var eid := str(state.get("enemyId", "xingxing"))
	var erank := str(DataDB.enemies.get(eid, {}).get("rank", "normal"))
	AudioDirector.set_music("boss" if erank == "boss" else "battle", act, eid)

	_refresh_all(state)
	if (eid in BossDrama.BOSS_RULE_TAGS or payload.get("debug_intro",false)) and state.turn == 1 and state.phase == "initial" and not payload.get("skip_intro",false):
		await _opening(eid)
	if restored: JourneyScene._show_expand_notice(ui_layer,restored,true)

func _opening(eid: String) -> void:
	var speed := maxf(.5,float(SaveManager.prefs.speed))
	var quick := boss_fx.is_quick(speed)
	var skip_only_simple := bool(SaveManager.prefs.get("simple",false)) or not vfx.quality
	var timing: Dictionary = DataDB.depth_visuals.get("bossIntro",{})
	var duration := minf(.5,timing.get("quick",.42)) if quick else float(timing.get("verse",1.65))/speed
	if not skip_only_simple and eid == "xingtian": slot_machine.set_axis_damaged(0,false,false)
	boss_drama.show_boss(eid,false,duration)
	await boss_drama.finished
	await boss_fx.play_intro(eid,state,skip_only_simple)

func _request_depth_settings() -> void:
	if director.busy:
		if not director.playback_finished.is_connected(_after_playback):
			director.playback_finished.connect(_after_playback,CONNECT_ONE_SHOT)
	else:
		apply_depth_settings()

func _after_playback(_state: Dictionary) -> void:
	apply_depth_settings()

func apply_depth_settings() -> void:
	_depth.reset_window()
	_depth_level = _depth.quality(SaveManager.prefs, depth_enabled, SaveManager.test_depth_quality)
	vfx.quality = _depth_level if depth_features & InkDepth.Feature.EFFECTS else 0
	hand_fan.set_depth_quality(vfx.quality)
	clash_tooltip.diagram.pulse = vfx.quality > 0
	cam_rig.effects_enabled = vfx.quality >= InkDepth.Quality.MEDIUM
	for actor in [beast,enemy]:
		actor.dash.quality = vfx.quality
		actor.dash.yaw_limit = deg_to_rad(max_actor_yaw)
		actor.z_index = 1 if vfx.quality else 0
	slot_machine.set_depth_quality(_depth_level if depth_features & InkDepth.Feature.MACHINE else InkDepth.Quality.OFF)
	beast.set_depth_quality(_depth_level if depth_features & InkDepth.Feature.BEAST else 0,
		_depth_level if depth_features & InkDepth.Feature.SPIRIT else 0)
	stage.set_depth_quality(_depth_level if depth_features & InkDepth.Feature.STAGE else 0)
	enemy.set_depth_quality(_depth_level if depth_features & InkDepth.Feature.BOSS else 0)
	if _depth_level <= InkDepth.Quality.LOW or not depth_features:
		reset_depth_pose()
	else:
		_on_view_changed(cam_rig.view_yaw, cam_rig.view_pitch, cam_rig.depth_pan)

func reset_depth_pose() -> void:
	cam_rig.reset_depth_pose()
	slot_machine.reset_depth_pose()
	attack_btn.reset_depth_pose()
	beast.reset_depth_pose()
	enemy.reset_depth_pose()
	stage.set_depth_pan(Vector2.ZERO)

func _on_view_changed(yaw: float, pitch: float, pan: Vector2) -> void:
	if slot_machine._depth_active:
		slot_machine.set_view_angles(yaw * depth_strength, pitch * depth_strength)
		attack_btn.set_view_angles(yaw * depth_strength, pitch * depth_strength)
	if cam_rig.depth_enabled: stage.set_depth_pan(pan)
	if hitstop.remaining > 0.: return
	if beast._depth_quality or beast._spirit_rig or enemy._layered:
		var limits := Vector2(deg_to_rad(max_actor_yaw), deg_to_rad(max_actor_pitch))
		var view := (Vector2(yaw, pitch) * depth_strength).clamp(-limits, limits)
		beast.set_view_angles(view.x, view.y)
		enemy.set_view_angles(view.x,view.y)

func _process(dt: float) -> void:
	if recipe_hint.visible:
		_hint_rim.modulate.a = 1. if SaveManager.prefs.simple or not vfx.quality else .68+.32*sin(cam_rig.time_sec*4.)
	if not depth_features: return
	if _depth_level > 0 and not SaveManager.prefs.simple:
		var pointer := Vector2.ZERO
		if _pointer_inside and get_window().has_focus():
			if DisplayServer.is_touchscreen_available():
				pointer = Vector2(sin(cam_rig.time_sec*.69),cos(cam_rig.time_sec*.47))*.17
			elif cam_rig.depth_enabled:
				pointer = get_viewport().get_mouse_position()*2./get_viewport_rect().size - Vector2.ONE
			else:
				pointer = slot_machine.get_local_mouse_position()*2./slot_machine.size - Vector2.ONE
		pointer = pointer.clamp(-Vector2.ONE,Vector2.ONE)
		if cam_rig.depth_enabled:
			cam_rig.set_look_target(pointer,depth_strength)
		else:
			var profile := slot_machine.depth_profile
			cam_rig.set_view_angles(deg_to_rad(profile.get("yawDeg",4.))*pointer.x,deg_to_rad(profile.get("pitchDeg",2.))*pointer.y)
	if SaveManager.test_no_save or SaveManager.prefs.quality != "auto" or SaveManager.prefs.simple: return
	if not depth_enabled or not SaveManager.prefs.depth_enabled: return
	if _warmup > 0 or not get_window().has_focus() or dt > .5:
		_warmup = maxf(0, _warmup - dt)
		_depth.reset_window()
	elif _depth.sample(dt * 1000.0, not director.busy and not slot_machine._spinning and not slot_machine._dragging and hand_fan._drag_idx < 0 and not enemy._captured):
		apply_depth_settings()

func _notification(what: int) -> void:
	if what == NOTIFICATION_WM_MOUSE_EXIT: _pointer_inside = false
	if what == NOTIFICATION_WM_MOUSE_ENTER: _pointer_inside = true
	if what == NOTIFICATION_PAUSED or what == NOTIFICATION_APPLICATION_FOCUS_OUT:
		_depth.reset_window()

func _build_stage_world() -> void:
	stage_world = Node2D.new()
	stage_world.position = Vector2.ZERO
	add_child(stage_world)

	cam_rig = CameraRig.new()
	cam_rig.base_pos = stage_world.position
	cam_rig.target_node = stage_world
	add_child(cam_rig)

	hitstop = HitstopController.new()
	add_child(hitstop)

	var act := maxi(1, int(journey.get("act", 1)))
	stage = InkStage.new()
	stage.act = act
	stage.stage_width = 1920.0
	stage.stage_height = 464.0
	stage_world.add_child(stage)
	stage.depth_changed.connect(func(active: bool):
		cam_rig.depth_enabled = active
		if not active: cam_rig.clear_depth_motion())

	beast = BeastRig.new()
	beast.facing = 1.0
	beast.rig_scale = 0.80
	beast.position = Vector2(466, 413)
	stage_world.add_child(beast)

	enemy = EnemyRig.new()
	enemy.rig_scale = 0.81
	enemy.position = Vector2(1430, 413)
	stage_world.add_child(enemy)

	vfx = InkVfxCanvas.new()
	stage_world.add_child(vfx)
	hitstop.actors = [beast, enemy, vfx]
	beast.landed.connect(func(): vfx.spawn_ink_splatter(beast.position, "earth", 11, .48, beast.position.y + 4))

func _build_ui_layer() -> void:
	ui_layer = CanvasLayer.new()
	ui_layer.layer = 10
	add_child(ui_layer)

	InkTheme.lacquer(ui_layer, Rect2(0,448,1920,632),Color("#1B2827"),false)
	var info := InkTheme.panel_at(ui_layer,Rect2(16,10,746,60),Color("#182A29F7"))
	hud_act_lbl = InkTheme.label_at(info,Rect2(11,5,203,48),"",21)
	hud_hp_bar = _health_bar(info,Rect2(222,17,214,26))
	hud_hp_lbl = InkTheme.label_at(info,Rect2(225,6,208,46),"",22,InkTheme.IVORY,"heavy",4)
	hud_gold_lbl = InkTheme.label_at(info,Rect2(446,6,94,46),"",20,InkTheme.AMBER_HI,"bold")
	hud_relic_box = HBoxContainer.new()
	hud_relic_box.position = Vector2(543,11)
	hud_relic_box.add_theme_constant_override("separation",4)
	info.add_child(hud_relic_box)
	player_shd_lbl = InkTheme.label_at(ui_layer,Rect2(29,77,143,37),"",21,InkTheme.JADE_HI,"bold",6)

	var turn := InkTheme.panel_at(ui_layer,Rect2(831,6,258,56),Color("#513326"))
	hud_turn_lbl = InkTheme.label_at(turn,Rect2(8,2,242,51),"",23)
	hud_law_lbl = InkTheme.label_at(turn,Rect2(126,4,120,48),"",20,InkTheme.JADE_HI,"bold")
	var tools := HBoxContainer.new()
	tools.position = Vector2(1482,13)
	tools.size = Vector2(420,44)
	tools.alignment = BoxContainer.ALIGNMENT_END
	tools.add_theme_constant_override("separation",6)
	ui_layer.add_child(tools)
	stance_btn = Button.new()
	stance_btn.position = Vector2(1110,9)
	stance_btn.size = Vector2(228,49)
	InkTheme.style_button(stance_btn,"primary",19)
	stance_btn.pressed.connect(_dispatch.bind({"type":"stance"}))
	ui_layer.add_child(stance_btn)
	codex_btn = _tool(tools,"图鉴",_open_codex_overlay)
	_tool(tools,"古方",_open_recipe_guide)
	hud_speed_btn = _tool(tools,"1×",_cycle_speed)
	_tool(tools,"设置",func(): settings_panel.open())
	_tool(tools,"主屏",func(): SceneRouter.goto_scene("res://scenes/title/title_screen.tscn"))

	var foe := InkTheme.panel_at(ui_layer,Rect2(1224,66,678,54),Color("#302220F5"))
	enemy_name_lbl = InkTheme.label_at(foe,Rect2(10,4,192,44),"",22)
	enemy_hp_bar = _health_bar(foe,Rect2(207,14,350,26))
	enemy_hp_lbl = InkTheme.label_at(foe,Rect2(209,3,346,46),"",22,InkTheme.IVORY,"heavy",4)
	enemy_shd_lbl = InkTheme.label_at(foe,Rect2(560,3,106,45),"",20,InkTheme.JADE_HI,"bold")
	mechanism_btn = Button.new()
	mechanism_btn.position = Vector2(1125,70)
	mechanism_btn.size = Vector2(91,46)
	mechanism_btn.text = "机制"
	InkTheme.style_button(mechanism_btn,"primary",19)
	mechanism_btn.pressed.connect(_open_mechanism)
	ui_layer.add_child(mechanism_btn)
	intent_panel = _Flag.new()
	intent_panel.position = Vector2(1598,130)
	intent_panel.size = Vector2(304,121)
	ui_layer.add_child(intent_panel)
	intent_main_lbl = InkTheme.label_at(intent_panel,Rect2(30,11,244,34),"",22,Color("#381610"))
	intent_sub_lbl = InkTheme.label_at(intent_panel,Rect2(16,72,272,32),"",16,InkTheme.IVORY,"bold",3)
	InkTheme.label_at(intent_panel,Rect2(258,12,30,30),"？",21,InkTheme.CINNABAR_DEEP,"bold")
	clash_tooltip = ClashTooltip.new()
	clash_tooltip.z_index = 35
	ui_layer.add_child(clash_tooltip)
	clash_tooltip.bind_flag(intent_panel)
	var at := Vector2((1920.-clash_tooltip.size.x)*.5, 66)
	clash_tooltip.position = at.clamp(Vector2.ZERO, Vector2(1920,1080) - clash_tooltip.size)
	tutorial_lbl = InkTheme.label_at(ui_layer,Rect2(642,300,636,40),"",18,InkTheme.IVORY,"bold",5)
	clash_tooltip.visibility_changed.connect(func():
		tutorial_lbl.visible = not clash_tooltip.visible and not director.busy)
	var badge_row := HBoxContainer.new()
	badge_row.position = Vector2(661,356)
	badge_row.size = Vector2(598,76)
	badge_row.alignment = BoxContainer.ALIGNMENT_CENTER
	badge_row.grow_horizontal = Control.GROW_DIRECTION_BOTH
	badge_row.add_theme_constant_override("separation",6)
	ui_layer.add_child(badge_row)
	var ab := _make_stat_badge("攻","0",Color("#772C20"))
	atk_badge = ab[0]; atk_val_lbl = ab[1]; badge_row.add_child(atk_badge)
	var sb := _make_stat_badge("盾","0",Color("#155449"))
	shd_badge = sb[0]; shd_val_lbl = sb[1]; badge_row.add_child(shd_badge)
	var mb := _make_stat_badge("倍","×1.0",Color("#88551F"))
	mult_badge = mb[0]; mult_val_lbl = mb[1]; badge_row.add_child(mult_badge)
	_flames = _Flames.new()
	mult_badge.add_child(_flames)

	slot_machine = SlotMachine.new()
	slot_machine.position = Vector2(30, 444)
	slot_machine.spin_requested.connect(_on_spin)
	slot_machine.lock_toggled.connect(_on_lock)
	slot_machine.reel_clicked.connect(_on_reel_clicked)
	slot_machine.guide_requested.connect(_open_recipe_guide)
	slot_machine.machine_info_requested.connect(_open_machine_info)
	ui_layer.add_child(slot_machine)
	_build_recipe_hint()

	# Band 4: Left Piles & Undo | Center HandFan | Right Attack CTA Dock
	var piles := VBoxContainer.new()
	piles.position = Vector2(22, 815)
	piles.custom_minimum_size = Vector2(126, 232)
	piles.add_theme_constant_override("separation", 10)
	ui_layer.add_child(piles)

	draw_lbl = _make_pile_lbl(piles, "牌库 0", InkTheme.AZURE)
	disc_lbl = _make_pile_lbl(piles, "弃牌 0", InkTheme.WOOD)
	exh_lbl = _make_pile_lbl(piles, "焚毁 0", InkTheme.CINNABAR_DEEP)
	undo_btn = Button.new()
	undo_btn.text = "撤回"
	undo_btn.custom_minimum_size = Vector2(126, 44)
	InkTheme.style_button(undo_btn, "dark", 18)
	undo_btn.pressed.connect(_on_undo)
	piles.add_child(undo_btn)

	hand_fan = HandFan.new()
	hand_fan.reel_at = slot_machine.reel_at
	hand_fan.reel_center = slot_machine.get_reel_center_viewport
	hand_fan.position = Vector2(162, 792)
	hand_fan.card_play_requested.connect(_on_card_play)
	hand_fan.arm_changed.connect(func(armed: bool, legal: Array): slot_machine.set_card_target_mode(armed, legal))
	ui_layer.add_child(hand_fan)
	slot_machine.can_preview = func():
		return hand_fan._drag_idx < 0 and not hand_fan._popup_active and not director.busy \
			and not (boss_drama.visible or boss_fx.visible or settings_panel.visible or _modal_root)

	estimate_lbl = InkTheme.label_at(ui_layer,Rect2(1630,800,268,37),"",21,InkTheme.IVORY,"bold",3)
	attack_btn = WarSealButton.new()
	attack_btn.position = Vector2(1652,841)
	attack_btn.size = Vector2(224,224)
	attack_btn.pressed.connect(_on_attack)
	ui_layer.add_child(attack_btn)

func _build_recipe_hint() -> void:
	recipe_hint = Button.new()
	recipe_hint.position = slot_machine.position + Vector2(1238,-9)
	recipe_hint.size = Vector2(378,56)
	recipe_hint.z_index = 5
	InkTheme.style_button(recipe_hint,"primary",17)
	var base := InkTheme.panel_at(recipe_hint,Rect2(1,4,376,55),Color("#431913"))
	base.show_behind_parent = true
	recipe_hint.add_theme_font_override("font",InkTheme.font_sans_bold())
	for mode in ["normal","hover","pressed"]:
		var skin := recipe_hint.get_theme_stylebox(mode)
		skin.content_margin_left = 82
		skin.content_margin_right = 60
		skin.content_margin_top = 3
		skin.content_margin_bottom = 25
		recipe_hint.add_theme_color_override("font_color" if mode=="normal" else "font_"+mode+"_color",Color("#FFE09A"))
	var paper := InkTheme.panel_at(recipe_hint,Rect2(8,6,44,44),InkTheme.PAPER_WARM)
	_hint_part = InkTheme.texture_at(paper,Rect2(1,1,42,42),null)
	InkTheme.label_at(recipe_hint,Rect2(53,5,32,44),"→",26,InkTheme.AMBER_HI,"bold",2)
	_hint_result = InkTheme.label_at(recipe_hint,Rect2(82,27,236,23),"",14,InkTheme.IVORY,"bold",2)
	var coin := CodexScene.gilt_rim(recipe_hint,Rect2(323,5,46,46),23)
	var disc := coin.get_theme_stylebox("panel") as StyleBoxFlat
	disc.draw_center = true
	disc.bg_color = InkTheme.PAPER_WARM
	_hint_spirit = InkTheme.texture_at(coin,Rect2(1,1,44,44),null)
	_hint_rim = CodexScene.gilt_rim(recipe_hint,Rect2(Vector2.ZERO,recipe_hint.size))
	recipe_hint.pressed.connect(_open_recipe_guide)
	recipe_hint.hide()
	ui_layer.add_child(recipe_hint)

func _tool(row: HBoxContainer, txt: String, action: Callable) -> Button:
	var b := Button.new()
	b.text = txt
	b.custom_minimum_size = Vector2(77,44)
	InkTheme.style_button(b,"dark",20)
	b.pressed.connect(action)
	row.add_child(b)
	return b

func _health_bar(holder: Node, area: Rect2) -> _Health:
	var hp := _Health.new()
	hp.position = area.position
	hp.size = area.size
	holder.add_child(hp)
	return hp

func _make_stat_badge(tag: String, val: String, col: Color) -> Array:
	var pc := PanelContainer.new()
	pc.custom_minimum_size = Vector2(192, 76)
	pc.add_theme_stylebox_override("panel", InkTheme.box(col, InkTheme.GILT, 3, 12, 6, InkTheme.INK_CORE, 8, 3))
	var h := HBoxContainer.new()
	h.alignment = BoxContainer.ALIGNMENT_CENTER
	h.add_theme_constant_override("separation", 6)
	var crest := _Crest.new()
	crest.tag = tag
	crest.tint = col
	crest.custom_minimum_size = Vector2(49,58)
	h.add_child(crest)
	var vl := Label.new()
	vl.text = val
	InkTheme.apply_label(vl, 39, Color("#FFF9ED"), "heavy", 7, InkTheme.INK_CORE)
	h.add_child(vl)
	pc.add_child(h)
	return [pc, vl]

func _make_pile_lbl(parent: Control, txt: String, col: Color) -> Label:
	var pc := PanelContainer.new()
	pc.add_theme_stylebox_override("panel", InkTheme.box(InkTheme.LACQUER.lerp(col, .17), InkTheme.INK_CORE, 2, 10, 3, InkTheme.INK_CORE, 10, 7))
	var l := Label.new()
	l.text = txt
	l.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	InkTheme.apply_label(l, 19, InkTheme.IVORY, "serif")
	pc.add_child(l)
	parent.add_child(pc)
	return l

func _refresh_all(st: Dictionary) -> void:
	state = st
	preview = ShanhaiResolution.preview(state) if str(state.get("phase", "")) == "modify" else {}
	var eid := str(state.get("enemyId", "xingxing"))
	var edef: Dictionary = DataDB.enemies.get(eid, {})
	var act := maxi(1, int(journey.get("act", 1)))

	# Stage eclipse mood for Zhuyin
	stage.set_eclipse(eid in ["zhuyin","zhulong_boss"], bool(state.get("daylight", false)))

	# Top HUD
	hud_act_lbl.text = "%s · 第%d战" % [str(DataDB.volume_names[mini(act - 1, DataDB.volume_names.size() - 1)]), int(journey.get("wins", 0)) + 1]
	hud_hp_bar.set_hp(float(state["hp"]),float(state["maxHp"]))
	hud_hp_lbl.text = "%d/%d" % [int(state.get("hp", 0)), int(state.get("maxHp", 80))]
	hud_gold_lbl.text = "贝 %d" % int(journey.get("gold", 0))
	if _overworld_ctx:
		hud_act_lbl.text = DataDB.world_region(_overworld_ctx.encounter.region_id).name
		hud_gold_lbl.text = "丹 %d" % int(journey.gold)
	for c in hud_relic_box.get_children(): c.queue_free()
	var owned: Array = state.get("relics", [])
	for rid in owned.slice(0,4):
		var rdef: Dictionary = DataDB.relics.get(str(rid), {})
		var rb := PanelContainer.new()
		rb.tooltip_text = str(rdef.get("name", rid)) + "\n" + DataDB.relic_text(state["relics"], str(rid))
		rb.add_theme_stylebox_override("panel", InkTheme.box(Color("#252B36"), InkTheme.AMBER, 1, 6, 0, Color.TRANSPARENT, 6, 2))
		var rl := Label.new()
		rl.text = str(rdef.get("name", rid)).substr(0, 2)
		if owned.size() > 4 and rid == owned[3]:
			rl.text = "+" + str(owned.size()-3)
			rb.tooltip_text = ""
			for extra in owned.slice(3):
				rb.tooltip_text += str(DataDB.relics.get(extra,{}).get("name",extra)) + "　" + DataDB.relic_text(owned,str(extra)) + "\n"
		InkTheme.apply_label(rl, 17, InkTheme.AMBER_HI, "serif")
		rb.add_child(rl)
		hud_relic_box.add_child(rb)

	hud_turn_lbl.text = "第 %d 回合" % int(state.get("turn", 1))
	var law_txt := ""
	if str(state.get("climate", "")) != "":
		law_txt += "天时:" + str(DataDB.element_names.get(str(state["climate"]), state["climate"])) + " "
	if eid in ["zhuyin","zhulong_boss"]:
		law_txt += "昼" if bool(state.get("daylight", false)) else "夜"
	stance_btn.visible = state.phase=="modify" and ShanhaiWorldBosses.eye_active(state)
	stance_btn.text = "纵目 · 昼攻　切夜守 V" if state.get("eyeDay",true) else "纵目 · 夜守　切昼攻 V"
	hud_law_lbl.text = law_txt
	hud_turn_lbl.size.x = 242 if law_txt.is_empty() else 116
	var spd := float(SaveManager.prefs.get("speed", 1.0))
	hud_speed_btn.text = ("%.1f×" % spd) if fmod(spd, 1.0) > 0.01 else ("%d×" % int(spd))

	# Player rig & Enemy rig
	var reels: Array = state.get("reels", [])
	var ids: Array = []
	var wild_flags: Array = []
	var broken_axes := 0
	for r in reels:
		if not bool(r.get("unlocked", false)): continue
		var slots: Array = r.get("slots", [])
		var cur := int(r.get("currentIndex", 0))
		if int(r.get("brokenTurns", 0)) > 0: broken_axes |= 1 << ids.size()
		ids.append(str(slots[cur]["partId"]) if not slots.is_empty() else "sheep")
		wild_flags.append(bool(r.get("tempWildThisTurn", false)))
	var sp_id := str(preview.get("formation", {}).get("recipeId", "")) if str(preview.get("formation", {}).get("kind", "")) == "spirit" else ""
	var blinded := false
	for r in reels:
		if bool(r.get("blinded", false)): blinded = true
	beast.set_lineup(ids, sp_id, int(reels[0].get("brokenTurns", 0)) > 0, blinded, wild_flags, int(state.get("shield", 0)), broken_axes)
	beast.set_mood(float(state.get("hp", 1)) <= float(state.get("maxHp", 80)) * 0.3, false)
	var spell: Dictionary = state.get("spell", {})
	var grafted := str(reels[2].get("copiedEffectsFrom","")) == "head"
	var gather := director.card_fx.gather_kind
	beast.set_card_buffs(bool(spell.get("triple", false)), grafted, float(spell.get("hold", 0.0)) > 0.0, gather)
	stage.set_spirit(beast.position,str(SynthChoreographer.SPIRIT_ELEMENT.get(sp_id,"")))

	player_shd_lbl.text = ("护盾 %d" % int(state.get("shield", 0))) if int(state.get("shield", 0)) > 0 else ""

	var e_el := ShanhaiClash.element_at(state)
	enemy.set_enemy(eid, int(state.get("enemyShield", 0)), e_el, false)
	enemy_name_lbl.text = str(state.get("rival",{}).get("npcName",edef.get("name", eid))) + [""," · 二阶"," · 三阶"][int(state.get("stage",1))-1]
	mechanism_btn.visible = eid in BossDrama.BOSS_RULE_TAGS
	enemy_hp_bar.set_hp(float(state["enemyHp"]),float(state["enemyMaxHp"]))
	enemy_hp_lbl.text = "%d/%d" % [int(state.get("enemyHp", 0)), int(state.get("enemyMaxHp", 100))]
	enemy_shd_lbl.text = ("甲 %d" % int(state.get("enemyShield", 0))) if int(state.get("enemyShield", 0)) > 0 else ""

	var intent: Dictionary = state.get("intent", {})
	var ia := int(intent.get("attack", 0))
	var ish := int(intent.get("shield", 0))
	intent_main_lbl.text = str(intent.get("name","蓄势"))
	if eid in ShanhaiBosses.REGIONAL and preview.has("regionalCue"):
		ia = int(preview.clash.incoming)
		intent_main_lbl.text = preview.regionalCue.get_slice(" · ",0)
	intent_panel.set("values", Vector2i(ia,ish))
	intent_panel.queue_redraw()
	clash_tooltip.refresh(state, preview.get("clash", {}), intent_sub_lbl)
	_near_recipes = near_recipes(state) if not preview.is_empty() else []
	recipe_hint.visible = not _near_recipes.is_empty()
	if recipe_hint.visible:
		var first: Dictionary = _near_recipes[0]
		var extra := " (+%d)" % (_near_recipes.size()-1) if _near_recipes.size() > 1 else ""
		recipe_hint.text = "听牌  差【%s轴·%s】" % [DataDB.axis_names[first.missingAxis],first.missingPartNames[0]]
		_hint_result.text = "成真灵「%s」%s" % [first.name,extra]
		_hint_part.texture = DataDB.part_texture(first.missingPartId)
		_hint_spirit.texture = BeastRig.spirit_art(first.recipeId)
		var lines := PackedStringArray()
		for hit in _near_recipes:
			lines.append("%s轴 · %s  →  %s" % [DataDB.axis_names[hit.missingAxis]," / ".join(hit.missingPartNames),hit.name])
		recipe_hint.tooltip_text = "\n".join(lines)

	# Center kinetic scoring badges
	if not preview.is_empty():
		var f: Dictionary = preview.get("formation", {})
		var dmg := int(preview.get("hpDamage", 0))
		var shd := int(preview.get("shield", 0))
		var mult := float(preview.get("mult", 1.0)) * float(preview.get("xMult", 1.0))
		atk_val_lbl.text = str(dmg)
		shd_val_lbl.text = str(shd)
		mult_val_lbl.text = "×%.2f" % mult
		_flames.visible = mult >= 4.0
		var cl: Dictionary = preview.get("clash", {})
		var loss := int(cl.get("loss", 0))
		estimate_lbl.text = "预估失血 %d%s" % [loss, "（危！）" if int(cl.get("hpAfter", 1)) <= 0 else ""]
		estimate_lbl.add_theme_color_override("font_color", InkTheme.CINNABAR_HI if int(cl.get("hpAfter", 1)) <= 0 else InkTheme.PAPER_WARM)
		var interrupted := bool(cl.get("interrupted",false))
		var lethal := dmg >= int(state.get("enemyHp",0)) and ShanhaiResolution.phase_floor(state) == 0
		attack_btn.caption = "降灵" if sp_id != "" else ("破阵" if interrupted else "出击")
		attack_btn.empowered = mult >= 4.0 or sp_id != ""
		if lethal or interrupted:
			estimate_lbl.text = ("必杀" if lethal else "破招") + "  ·  预估失血 %d" % loss
		attack_btn.disabled = false
	else:
		atk_val_lbl.text = "—"
		shd_val_lbl.text = "—"
		mult_val_lbl.text = "×1.0"
		_flames.visible = false
		attack_btn.caption = "出击"
		attack_btn.empowered = false
		estimate_lbl.text = "先转动转轮"
		attack_btn.disabled = true

	# Tutorial whisper
	if int(journey.get("wins", 0)) == 0 and int(state.get("turn", 1)) == 1:
		if str(state.get("phase", "")) == "initial":
			tutorial_lbl.text = "下拉朱红拉杆  ·  或按空格启轮"
		elif int(state.get("spinsLeft", 0)) > 0:
			tutorial_lbl.text = "点选兽骨上锁  ·  出牌或重转  ·  按战印出击"
		else:
			tutorial_lbl.text = "按战印出击  ·  以五行相克破招"
	else:
		tutorial_lbl.text = ""

	# Piles & undo
	draw_lbl.text = "牌库 %d" % state.get("drawPile", []).size()
	disc_lbl.text = "弃牌 %d" % state.get("discardPile", []).size()
	exh_lbl.text = "焚毁 %d" % state.get("exhaustPile", []).size()
	undo_btn.disabled = (state.get("undo", null) == null or bool(state.get("undoUsed", false)))

	slot_machine.update_state(state, preview)
	hand_fan.update_state(state)

func _dispatch(action: Dictionary) -> void:
	if boss_drama.visible or boss_fx.visible or _modal_root != null: return
	if director.busy:
		director.accelerate()
		return
	var res := ShanhaiBattleBridge.commit_action(state,action) if _overworld_ctx else ShanhaiCombatReducer.reduce(state, action)
	if not bool(res.get("changed", false)):
		return
	var next_state: Dictionary = res["state"]
	if _overworld_ctx:
		ShanhaiWorldState.clamp_slot_growth(next_state)
	if not journey.is_empty():
		journey["battle"] = next_state
		if _overworld_ctx.is_empty():
			SaveManager.current_run = journey
			SaveManager.save_all()
	_lethal_confirmed = false
	director.play_events(next_state, res["events"])

func _on_spin() -> void:
	_dispatch({"type": "spin"})

func _on_lock(reel_idx: int) -> void:
	_dispatch({"type": "lock", "reel": reel_idx})

func _on_reel_clicked(reel_idx: int) -> void:
	if hand_fan.get_armed_index() >= 0:
		hand_fan.resolve_armed_on_reel(reel_idx)

func _on_card_play(idx: int, params: Dictionary, origin: Vector2) -> void:
	_card_origin = origin
	var act := {"type": "card", "index": idx}
	for k in params.keys():
		act[k] = params[k]
	_dispatch(act)

func _on_undo() -> void:
	_dispatch({"type": "undo"})

func _on_attack() -> void:
	if str(state.get("phase", "")) != "modify":
		return
	if not preview.is_empty() and int(preview.get("clash", {}).get("hpAfter", 1)) <= 0 and not _lethal_confirmed:
		_lethal_confirmed = true
		estimate_lbl.text = "再按战印确认搏命"
		estimate_lbl.add_theme_color_override("font_color", InkTheme.CINNABAR_HI)
		return
	_dispatch({"type": "attack"})

func _on_playback_finished(st: Dictionary) -> void:
	state = st
	if state.turn != turn_start.turn:
		turn_start = state.duplicate(true)
	if state.get("pendingSpecies", null) != null:
		_open_promote_modal()
		return
	var phase := str(state.get("phase", ""))
	if phase == "won":
		if _overworld_ctx.is_empty():
			SaveManager.record_strike(int(preview.get("hpDamage", 0)), str(preview.get("formation", {}).get("recipeId", "")), str(state.get("enemyId", "")), true)
		_open_result_modal(true)
	elif phase == "lost":
		_open_result_modal(false)

func _unhandled_input(ev: InputEvent) -> void:
	if boss_drama.visible or boss_fx.visible: return
	if _modal_root != null:
		if ev is InputEventKey and ev.pressed and ev.keycode == KEY_ESCAPE and _modal_root.get_meta("dismissible"): _close_modal()
		return
	if ev is InputEventMouseButton and ev.pressed and director.busy:
		director.accelerate()
		return
	if not (ev is InputEventKey and ev.pressed and not ev.echo):
		return
	match ev.keycode:
		KEY_SPACE: _on_spin()
		KEY_ENTER, KEY_KP_ENTER: _on_attack()
		KEY_Z: _on_undo()
		KEY_V:
			if stance_btn.visible: _dispatch({"type":"stance"})
		KEY_ESCAPE:
			if clash_tooltip.visible:
				clash_tooltip.pinned = false
				clash_tooltip.hide()
			elif hand_fan.get_armed_index() >= 0 or hand_fan._popup_active:
				hand_fan.cancel_arm()
			else:
				settings_panel.open()
		_:
			var num: int = int(ev.keycode - KEY_1)
			if num >= 0 and num < 9 and num < state.get("hand", []).size():
				hand_fan._trigger_card_click(num)

func _cycle_speed() -> void:
	var spds := [1.0, 1.5, 2.0, 4.0]
	var cur := float(SaveManager.prefs.get("speed", 1.0))
	var idx := 0
	for i in range(spds.size()):
		if absf(spds[i] - cur) < 0.05:
			idx = (i + 1) % spds.size()
			break
	SaveManager.prefs["speed"] = spds[idx]
	SaveManager.save_all()
	_refresh_all(state)

func _open_modal(title_txt: String, body: Control, w: float = 760.0, h: float = 520.0, dismissible := true) -> void:
	_close_modal()
	clash_tooltip.pinned = false
	clash_tooltip.hide()
	hand_fan.cancel_arm()
	_modal_root = Control.new()
	_modal_root.set_meta("dismissible", dismissible)
	_modal_root.z_index = 60
	_modal_root.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_modal_root.mouse_filter = Control.MOUSE_FILTER_STOP
	ui_layer.add_child(_modal_root)

	var dim := ColorRect.new()
	dim.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	dim.color = Color(0.02, 0.025, 0.04, 0.72)
	_modal_root.add_child(dim)

	var panel := PanelContainer.new()
	panel.position = Vector2((1920.0 - w) * 0.5, (1080.0 - h) * 0.5)
	panel.custom_minimum_size = Vector2(w, h)
	panel.add_theme_stylebox_override("panel", InkTheme.box(Color("#1A1F28"), InkTheme.AMBER, 4, 18, 10, InkTheme.INK_CORE, 28, 22))
	_modal_root.add_child(panel)

	var col := VBoxContainer.new()
	col.add_theme_constant_override("separation", 14)
	panel.add_child(col)

	var hdr := HBoxContainer.new()
	var tl := Label.new()
	tl.text = title_txt
	tl.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	InkTheme.apply_label(tl, 38, InkTheme.PAPER, "brush", 5, InkTheme.INK_CORE)
	hdr.add_child(tl)
	var cb := Button.new()
	cb.text = "关闭"
	cb.visible = dismissible
	InkTheme.style_button(cb, "dark", 18)
	cb.pressed.connect(_close_modal)
	hdr.add_child(cb)
	col.add_child(hdr)
	col.add_child(body)

func _close_modal() -> void:
	if _modal_root != null:
		_modal_root.queue_free()
		_modal_root = null

static func near_recipes(st: Dictionary) -> Array:
	var trio: Array = st.get("reels", []).slice(0,3)
	if trio.size() < 3 or trio.any(func(r): return r.get("blinded",false)): return []
	var hits := []
	for rid in DataDB.recipe_order + st.get("worldRecipes",[]):
		var recipe: Dictionary = DataDB.recipes[rid]
		trio = st.reels.slice(0,recipe.requiredPartIds.size())
		if trio.size()!=recipe.requiredPartIds.size() or ShanhaiWorldBosses.matches(trio,rid): continue
		for i in trio.size():
			var reel: Dictionary = trio[i]
			if not reel.unlocked or reel.brokenTurns > 0: continue
			var accepted: Array = recipe.requiredPartIds[reel.axis]
			var names: Array[String] = []
			var ids: Array[String] = []
			var candidate := trio.duplicate()
			candidate[i] = reel.duplicate()
			for j in reel.slots.size():
				var slot: Dictionary = reel.slots[j]
				if j == reel.currentIndex or slot.get("tempDisabledTurns",0) != 0: continue
				var part: Dictionary = DataDB.parts[slot.partId]
				if slot.partId not in accepted and part.get("parentId","") not in accepted: continue
				# Validate the other two axes and the single wild allowance in the evaluator.
				candidate[i].currentIndex = j
				if ShanhaiWorldBosses.matches(candidate, rid) and slot.partId not in ids:
					names.append(part.name)
					ids.append(slot.partId)
			if ids:
				hits.append({"recipeId":rid, "name":recipe.name, "missingAxis":reel.axis, "missingPartNames":names,
					"missingPartId":ids[0], "missingPartIds":ids})
				break
	hits.sort_custom(func(a,b):
		var diff := float(DataDB.recipes[a.recipeId].baseMult) - float(DataDB.recipes[b.recipeId].baseMult)
		if diff == 0.: return DataDB.recipe_order.find(a.recipeId) < DataDB.recipe_order.find(b.recipeId)
		return diff > 0.)
	return hits

func _recipe_payload() -> Dictionary:
	return {"worldRecipes":state.get("worldRecipes",[]),"owned_parts":CodexScene.owned_parts(state.reels), "focus_recipe":_near_recipes[0].recipeId if _near_recipes else ""}

func _open_recipe_guide() -> void:
	var scroll := ScrollContainer.new()
	scroll.custom_minimum_size = Vector2(980, 552)
	scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	scroll.size_flags_vertical = Control.SIZE_EXPAND_FILL
	var grid := GridContainer.new()
	grid.columns = 2
	grid.add_theme_constant_override("h_separation", 16)
	grid.add_theme_constant_override("v_separation", 12)
	var payload := _recipe_payload()
	for row in CodexScene.recipe_rows(payload):
		grid.add_child(CodexScene.recipe_card(row.id,payload.owned_parts,row.focus,row.status))
	scroll.add_child(grid)
	_open_modal("古方 · 山海真灵" if payload.worldRecipes else "古方 · 十大真灵", scroll, 1040, 684)

func _open_machine_info() -> void:
	var mid := str(state.get("machineId", "bronze"))
	var mdef: Dictionary = DataDB.machines.get(mid, {})
	var l := Label.new()
	l.text = "%s\n\n%s\n\n%s" % [str(mdef.get("name", mid)), str(mdef.get("tagline", "")), str(mdef.get("description", ""))]
	l.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	InkTheme.apply_label(l, 22, InkTheme.PAPER_WARM, "serif")
	_open_modal("机关匣铭文", l, 620, 340)

func _open_mechanism() -> void:
	var id: String = state.enemyId
	var data: Dictionary = DataDB.enemies[id]
	var lines := PackedStringArray([data.description])
	match id:
		"xingtian": lines.append("修复牌可提前接回首轴。一阶每逢第 4、8… 回合结算将再断首一回合，双克可阻。")
		"yinglong_boss","zhulong_boss","xiangliu_boss":
			lines.append("二阶 · "+data.shiftTitle+"　"+data.shiftDescription)
			if data.has("finalTitle"): lines.append("三阶 · "+data.finalTitle+"　"+data.finalDescription)
		"kuiniu_boss","taotie_boss","qiongqi_boss": lines.append("二阶 · "+data.shiftTitle+"　"+data.shiftDescription)
		"qiongqi": lines.append("祥瑞指夫诸和应龙。混成或带诡异部位时优先判恶。")
		"luwu": lines.append("天律每回合更换。首、躯、尾依次相生，或本次造化护盾达到 60，按机台显示的当回合律令判定。")
		"gonggong": lines.append("从最后一根已解锁的轴开始，逐轴倒推。反转顺序的灵牌可以把次序翻回。")
		"chaos":
			if not state.get("campaign",false):
				lines[0] = "闭窍时古方基础倍率减半，自创真灵伤害 ×1.3。开镜后再用已记录古方，普通伤害只剩两成并反伤 12，双克可破。"
			lines.append("开镜后复制造化轮。试炼 12 起可入双镜，取两次镜映中伤害较高者。")
			var names := PackedStringArray()
			for rid in state.get("memorized",[]): names.append(DataDB.recipes[rid].name)
			if names: lines.append("已记录　"+"、".join(names))
		"dijiang": lines.append("偶数回合蔽轮，出击后散去。轮窗边缘微光对应当前停位的五行。")
		"fox": lines.append("奇数回合拨 +1 格，偶数回合拨 −1 格。白泽免疫魅惑。")
		"fei_boss": lines.append("净泉 %d / 3　·　二阶每 %d 回合施疫，锁轴可避。"%[state.plagueInterval-1,state.plagueInterval])
	var hint := ShanhaiPressure.pressure_hint(state)
	if hint: lines.append("本回合　"+hint)
	var body := Label.new()
	body.text = "\n\n".join(lines)
	body.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	InkTheme.apply_label(body,22,InkTheme.PAPER_WARM,"serif")
	_open_modal("%s · %s" % [data.name,data.title],body,820,408)

func _open_codex_overlay() -> void:
	if director.busy: return
	var payload := _recipe_payload()
	payload.return_scene = "res://scenes/battle/battle_scene.tscn"
	payload.skip_intro = true
	payload.turn_start = turn_start
	if _overworld_ctx:
		payload.merge(_overworld_ctx)
		payload.battle = state
		payload.journey_compat = journey
	elif journey.is_empty(): payload.battle = state
	else: payload.journey = journey
	SceneRouter.goto_scene("res://scenes/ui/codex_scene.tscn", payload)

func _open_promote_modal() -> void:
	var pid := str(state["pendingSpecies"])
	var rec: Dictionary = state["customSpecies"][pid]
	var body := VBoxContainer.new()
	body.add_theme_constant_override("separation", 12)
	var name_ed := LineEdit.new()
	name_ed.text = str(rec.get("name", "新种"))
	name_ed.max_length = DataDB.species_name_limit
	body.add_child(name_ed)
	var row := HBoxContainer.new()
	row.add_theme_constant_override("separation", 12)
	for tid in ShanhaiProgression.offered_talents(state):
		var tdef: Dictionary = DataDB.talents.get(str(tid), {})
		var btn := Button.new()
		btn.text = "%s\n%s" % [str(tdef.get("name", tid)), str(tdef.get("description", ""))]
		btn.custom_minimum_size = Vector2(210, 120)
		InkTheme.style_button(btn, "secondary", 16)
		var t_key := str(tid)
		btn.pressed.connect(func():
			_close_modal()
			_dispatch({"type": "promote", "talent": t_key, "name": name_ed.text})
		)
		row.add_child(btn)
	body.add_child(row)
	_open_modal("造化新种 · 赐名授赋", body, 740, 340, _overworld_ctx.is_empty())

func claim_rewards() -> void:
	journey["wins"] = int(journey.get("wins", 0)) + 1
	journey["rewards"] = ShanhaiJourney.roll_rewards(journey)
	journey["scene"] = "reward"
	SaveManager.current_run = journey
	SaveManager.save_all()
	SceneRouter.goto_scene("res://scenes/journey/journey_scene.tscn", {"journey": journey})

func _open_result_modal(won: bool) -> void:
	if _overworld_ctx:
		_open_world_result(won)
		return
	var body := VBoxContainer.new()
	body.alignment = BoxContainer.ALIGNMENT_CENTER
	body.add_theme_constant_override("separation", 18)
	var msg := Label.new()
	msg.text = ("收妖大捷！" + str(DataDB.enemies[state["enemyId"]]["name"]) + " 已入山海图卷") if won else "元神受创 · 本局止步于此"
	msg.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	InkTheme.apply_label(msg, 28, InkTheme.AMBER_HI if won else InkTheme.CINNABAR_HI, "serif")
	body.add_child(msg)
	if won and state.enemyId in DataDB.boss_verses:
		var farewell := Label.new()
		farewell.text = BossDrama.verse(state.enemyId,"fall")
		farewell.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		InkTheme.apply_label(farewell,23,InkTheme.PAPER_WARM,"serif")
		body.add_child(farewell)

	var btns := HBoxContainer.new()
	btns.alignment = BoxContainer.ALIGNMENT_CENTER
	btns.add_theme_constant_override("separation", 18)
	if won and not journey.is_empty() and str(journey.get("mode", "")) == "campaign":
		var rew_b := Button.new()
		rew_b.text = "领取战利品 · 续行游历"
		InkTheme.style_button(rew_b, "primary", 24)
		rew_b.pressed.connect(claim_rewards)
		btns.add_child(rew_b)
	else:
		var retry_b := Button.new()
		retry_b.text = "再战一局"
		InkTheme.style_button(retry_b, "primary", 24)
		retry_b.pressed.connect(func():
			var nj := ShanhaiJourney.create_journey({"mode": str(journey.get("mode", "sandbox")), "seed": randi() % 999999, "machineId": str(state.get("machineId", "bronze"))})
			SceneRouter.goto_scene("res://scenes/battle/battle_scene.tscn", {"journey": nj})
		)
		btns.add_child(retry_b)
	var home_b := Button.new()
	home_b.text = "返回主屏"
	InkTheme.style_button(home_b, "dark", 22)
	home_b.pressed.connect(func(): SceneRouter.goto_scene("res://scenes/title/title_screen.tscn"))
	btns.add_child(home_b)
	body.add_child(btns)
	_open_modal("大捷 · 收卷" if won else "败退 · 归山", body, 680, 290)

func _open_world_result(won: bool) -> void:
	var spar: bool = _overworld_ctx.encounter.kind == "spar"
	var body := VBoxContainer.new()
	body.add_theme_constant_override("separation", 30)
	var msg := Label.new()
	msg.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	InkTheme.apply_label(msg, 23, InkTheme.PAPER_WARM, "serif")
	msg.text = "战利品将随卷入囊，游历进度自动保存。" if won else "遁回城镇灵泉，损失 15% 妖丹，重伤五日。"
	if won and (state.enemyId in DataDB.world_enemy_order or _overworld_ctx.encounter.get("challenge_id")=="chaos"):
		msg.text = BossDrama.verse(state.enemyId,"fall")
		# Persist the pending choice even if the window closes on the victory screen.
		if (_overworld_ctx.encounter.kind == "boss" or _overworld_ctx.encounter.get("challenge_id")=="chaos") and SaveManager.active_world.get("slot") == _overworld_ctx.world_slot:
			_saved_boss_result = ShanhaiWorldEconomy.settle_battle(SaveManager.active_world,state,_overworld_ctx.encounter,true)
			if not _saved_boss_result: msg.text = "存档未写入，请检查可用空间后点收卷重试。"
	if spar: msg.text = "切磋点到为止，气运与妖丹无损。"
	body.add_child(msg)
	var go := Button.new()
	go.text = "收卷归途 · 回到大荒" if won else "元神遁归 · 返城休整"
	if spar: go.text = "切磋收手 · 互道珍重"
	go.custom_minimum_size.y = 70
	InkTheme.style_button(go, "primary", 28)
	go.pressed.connect(_return_to_world.bind(won, go, msg))
	body.add_child(go)
	var title := "大捷 · 收卷" if won else "败退 · 归山"
	if spar: title = "切磋 · 胜" if won else "切磋 · 负"
	_open_modal(title, body, 680, 290, false)

func _return_to_world(won: bool, button: Button, msg: Label) -> void:
	if button.disabled or SceneRouter._busy: return
	var slot := int(_overworld_ctx.world_slot)
	var world := SaveManager.active_world
	if world.get("slot") != slot:
		msg.text = "当前存档槽已改变，未写入本次战果。"
		return
	var result := _saved_boss_result if _saved_boss_result else ShanhaiWorldEconomy.settle_battle(world, state, _overworld_ctx.encounter, won)
	if result.is_empty():
		msg.text = "存档失败，请检查可用空间后重试。"
		return
	button.disabled = true
	var path := ShanhaiBattleBridge.MAP_SCENE
	if not ResourceLoader.exists(path):
		print("M0 大荒结算 · 第 %d 卷 " % slot, result)
		path = "res://scenes/title/title_screen.tscn"
	SceneRouter.goto_scene(path, {"world_slot": slot, "world_result": result})

class _Crest extends Control:
	var tag: String
	var tint: Color
	func _draw() -> void:
		draw_set_transform(size*.5)
		var gold := InkTheme.GILT
		var dark := InkTheme.INK_CORE
		var shape: PackedVector2Array
		match tag:
			"攻":
				shape = PackedVector2Array([Vector2(-20,-20),Vector2(0,-26),Vector2(20,-20),Vector2(20,16),Vector2(0,25),Vector2(-20,16)])
				for side in [-1.,1.]:
					var dir := Vector2(.69*side,-.73)
					var blade := PackedVector2Array([dir*39,dir*28+dir.orthogonal()*4,-dir*26,-dir*28,dir*28-dir.orthogonal()*4])
					draw_colored_polygon(blade,gold)
					draw_line(dir*36,dir*19,InkTheme.IVORY,1.6,true)
					draw_line(-dir*29,-dir*38,gold,4,true)
					draw_line(-dir*26-dir.orthogonal()*6,-dir*26+dir.orthogonal()*6,gold,3,true)
			"盾":
				shape = PackedVector2Array([Vector2(-22,-19),Vector2(0,-26),Vector2(22,-19),Vector2(19,9),Vector2(12,19),Vector2(0,28),Vector2(-12,19),Vector2(-19,9)])
			_:
				shape = PackedVector2Array([Vector2(-20,-17),Vector2(20,-17),Vector2(24,-3),Vector2(20,12),Vector2(12,19),Vector2(-12,19),Vector2(-20,12),Vector2(-24,-3)])
				for side in [-1.,1.]:
					draw_line(Vector2(side*11,13),Vector2(side*16,24),gold,5,true)
					draw_line(Vector2(side*12,-22),Vector2(side*7,-27),gold,3,true)
				draw_line(Vector2(-23,-21),Vector2(23,-21),gold,3,true)
		draw_colored_polygon(shape,tint.darkened(.48))
		shape.append(shape[0])
		draw_polyline(shape,dark,6.,true)
		draw_polyline(shape,gold,3.,true)
		draw_polyline(shape.slice(0,3),InkTheme.AMBER_HI,1.6,true)
		for i in shape.size(): shape[i] *= .83
		draw_polyline(shape,tint.lightened(.19),1.5,true)
		draw_string_outline(InkTheme.font_brush(),Vector2(-22,11),tag,HORIZONTAL_ALIGNMENT_CENTER,44,30,3,dark)
		draw_string(InkTheme.font_brush(),Vector2(-22,10),tag,HORIZONTAL_ALIGNMENT_CENTER,44,30,InkTheme.IVORY)

class _Health extends Control:
	var ratio := -1.0
	var lag := 0.0
	var tween: Tween
	func set_hp(hp: float, full: float) -> void:
		var next := clampf(hp/maxf(full,1),0,1)
		if is_equal_approx(ratio,next): return
		if tween: tween.kill()
		if next < ratio:
			tween = create_tween()
			tween.tween_interval(.19)
			tween.tween_method(func(f: float): lag = f; queue_redraw(),lag,next,.36)
		else:
			lag = next
		ratio = next
		queue_redraw()
	func _draw() -> void:
		draw_rect(Rect2(Vector2.ZERO,size),Color("#100F12"))
		draw_rect(Rect2(Vector2.ZERO,size),InkTheme.GILT,false,2)
		for i in range(0,int(size.x),9):
			draw_line(Vector2(i,1),Vector2(i+4,5),Color("#EAC591"),2)
			draw_line(Vector2(i+4,size.y-4),Vector2(i,size.y),Color("#EAC591"),2)
		var w := size.x-6
		draw_rect(Rect2(3,4,lag*w,size.y-8),Color("#FFE8CC"))
		draw_rect(Rect2(3,4,ratio*w,size.y-8),Color("#921F18"))
		draw_rect(Rect2(3,4,ratio*w,10),Color("#D94329"))
		draw_rect(Rect2(3,5,ratio*w,2),Color("#FF9962"))
		for i in range(5,int(ratio*w)-6,12):
			draw_polyline(PackedVector2Array([Vector2(i,14),Vector2(i+5,19),Vector2(i+11,14)]),Color("#FAD59950"),1.4,true)

class _Flag extends Control:
	var values: Vector2i
	func _draw() -> void:
		draw_set_transform(Vector2.ZERO, 0., Vector2(size.x/236., 1.))
		var corners := PackedVector2Array([Vector2(6,6),Vector2(230,6),Vector2(219,115),Vector2(118,105),Vector2(18,115)])
		draw_colored_polygon(corners,Color("#91261B"))
		draw_polyline(corners,Color("#291714"),5,true)
		draw_colored_polygon(PackedVector2Array([Vector2(9,8),Vector2(227,8),Vector2(219,72),Vector2(173,70),Vector2(95,75),Vector2(17,71)]),Color("#F6E3BB"))
		draw_line(Vector2(0,5),Vector2(236,5),Color("#362114"),10)
		draw_line(Vector2(2,3),Vector2(234,3),InkTheme.GILT,3)
		draw_set_transform(Vector2((size.x-236.)*.5, 0))
		var ink := Color("#902818")
		draw_line(Vector2(46,63),Vector2(55,54),ink,4)
		draw_line(Vector2(42,54),Vector2(54,66),ink,3)
		draw_colored_polygon(PackedVector2Array([Vector2(49,55),Vector2(64,42),Vector2(62,51),Vector2(54,60)]),ink)
		draw_colored_polygon(PackedVector2Array([Vector2(134,47),Vector2(145,43),Vector2(156,47),Vector2(153,60),Vector2(145,66),Vector2(137,60)]),Color("#15584A"))
		draw_polyline(PackedVector2Array([Vector2(137,49),Vector2(145,46),Vector2(153,49)]),InkTheme.IVORY,1.5,true)
		for i in 2:
			draw_string(InkTheme.font_num_heavy(),Vector2(70+92*i,64),str(values[i]),0,-1,23,InkTheme.INK_CORE)

class _Flames extends Node2D:
	var time := 0.0
	func _process(dt: float) -> void:
		time += dt
		if visible: queue_redraw()
	func _draw() -> void:
		for i in 14:
			var x := i*12+17
			var t := floorf(time*14)*.38+i*4.
			var h := (11+9*sin(t))*(1.-absf(i-6.5)/10.)
			for k in 3:
				var tip := Vector2(x+sin(t)*7,-h*(1.-.29*k))
				var waist := Vector2(x,2).lerp(tip,.42)
				var fringe := Vector2(5.-k*1.5,0)
				draw_colored_polygon(PackedVector2Array([Vector2(x-9+k*3,2),waist-fringe,tip,waist+fringe,Vector2(x+9-k*3,2)]),[Color("#311B13"),Color("#DD5322"),Color("#FFCE62")][k])
