extends Node

const Shots := preload("res://tests/capture_shots.gd")
var _checks := 0
var _failures := 0
var _max_error := 0.0

func _check(ok: bool, label: String) -> void:
	_checks += 1
	if not ok:
		_failures += 1
		push_error(label)

func _ready() -> void:
	SaveManager.begin_test()
	SaveManager.prefs.mute = true
	AudioDirector.apply_prefs()
	get_tree().create_timer(120, true, false, true).timeout.connect(func(): get_tree().quit(2))
	_run.call_deferred()

func _run() -> void:
	_check(SaveManager.test_no_save and SaveManager.mark_fx_seen("probe"), "test isolation")
	SaveManager.current_run = {"test": true}
	SaveManager.archive.seals.append("test")
	SaveManager.begin_test()
	_check(SaveManager.current_run.is_empty() and SaveManager.seen_fx.is_empty() and SaveManager.archive.seals.is_empty(), "fresh test state")
	SaveManager.prefs.mute = true
	_check(DataDB.depth_texture("res://assets/art/bronze.png") == null, "outside depth directory")
	_check(DataDB.depth_texture("res://assets/depth/../art/bronze.png") == null, "non-canonical path")
	_check(DataDB.depth_texture("res://assets/depth/missing.png") == null, "missing optional texture")
	_check(DataDB.depth_profile("machine", "unknown").is_empty(), "unknown machine")
	for shader in ["bronze_stack","cabinet_metal","reel_cylinder","card_foil_tilt","ink_cel_character","xuan_paper_grain","ink_fog_layer","ink_smear_trail","ink_impact_frame","shockwave_distort","ink_ribbon"]:
		var resource := load("res://shaders/" + shader + ".gdshader") as Shader
		_check(resource != null and not resource.get_shader_uniform_list().is_empty(), "shader failed to parse " + shader)
	_check(absf(InkDepth.project(35, deg_to_rad(8), 0).x - 4.87) < .01, "radian projection")
	var tail := DataDB.depth_profile("parts", "tail")
	for x in [0, 40, 80, 120, 160]:
		_check(is_equal_approx(InkDepth.joint_weight(x, tail.fixedRadius, tail.freeRadius), clampf((x-40.)/80., 0, 1)), "tail weight")
	_check_quality()
	var j := Shots._make_fuzhu_battle()
	SceneRouter.current_payload = {"journey": j, "skip_intro": true}
	var bs := preload("res://scenes/battle/battle_scene.tscn").instantiate() as BattleScene
	add_child(bs)
	await get_tree().process_frame
	SaveManager.test_depth_quality = -1
	bs.settings_panel._choose_quality("high")
	_check_coordinates(bs)
	bs.settings_panel.open()
	await get_tree().process_frame
	var card := bs.settings_panel._root.get_child(1) as PanelContainer
	_check(card.get_rect().end.y <= 1080, "Settings extend below the viewport")
	bs.settings_panel._close()
	await _check_hardware(bs)
	await _check_cards(bs)
	var original := bs.state
	bs.depth_features = 63
	await _check_decisions(bs)
	await _check_widgets(bs)
	await _check_assembly(bs)
	bs._refresh_all(original)
	await _check_playback(bs)
	bs.queue_free()
	await get_tree().process_frame
	_check_beast()
	await _check_effects()
	await _check_pilots()
	await _check_m3()
	await _check_m4()
	await Shots.stop_audio()
	print("DEPTH RESULT: %d checks, %d failures, max coordinate error %.6f px" % [_checks, _failures, _max_error])
	get_tree().quit(0 if _failures == 0 else 1)

func _check_quality() -> void:
	var depth := InkDepth.new()
	_check(depth.quality({}, true) == InkDepth.Quality.MEDIUM, "auto default")
	_check(depth.quality({"quality":"high", "simple":true}, true) == InkDepth.Quality.LOW, "simple cap")
	_check(depth.quality({"quality":"off"}, true) == 0 and depth.quality({}, false) == 0, "off")
	_check(depth.quality({"quality":"high", "depth_enabled":false}, true) == 0, "saved switch")
	_check(depth.quality({"quality":"off"}, false, 3) == 3, "test override")
	for i in 240: depth.sample(25, false)
	_check(depth.auto_level == 2, "unsafe downgrade")
	for i in 80: depth.sample(25, true)
	_check(depth.auto_level == 1, "slow windows")
	for i in 150: depth.sample(40, true)
	_check(depth.auto_level == 0, "slow low")
	for i in 1250: depth.sample(16, true)
	_check(depth.auto_level == 1, "recovery after 20s")

func _check_coordinates(bs: BattleScene) -> void:
	var mesh := bs.beast._pivot
	var saved := mesh.transform
	mesh.transform = Transform2D(.27, Vector2(-.8, .72), 0, Vector2(32, -74))
	for resolution in [Vector2(1280,720), Vector2(1600,900), Vector2(1920,1080), Vector2(2560,1440), Vector2(2560,1080)]:
		var k := minf(resolution.x / 1920., resolution.y / 1080.)
		bs.stage_world.transform = Transform2D(.032, Vector2.ONE * k, 0, Vector2(-45, 18))
		bs.ui_layer.transform = Transform2D(-.013, Vector2.ONE * (k * .92), 0, Vector2(89, 23))
		var fx := bs.vfx
		fx._ui.get_parent().transform = Transform2D(.04,Vector2.ONE*.79,0,Vector2(49,82))
		var origin := bs.hand_fan._card_center_viewport(1)
		bs._card_origin = origin
		var ui_xf := fx._ui.get_global_transform_with_canvas()
		var at_chest := bs.beast.get_socket_world("chest")
		var emitted: Vector2 = bs.director.beat_scorer.beast_origin.call()
		_check((ui_xf*emitted).distance_to(bs.beast.get_canvas_transform()*at_chest)<.01,"Flying score origin")
		for control in [bs.atk_badge,bs.shd_badge,bs.mult_badge,bs.codex_btn,bs.intent_panel]:
			var point: Vector2 = control.get_global_transform_with_canvas()*(control.size*.5)
			_check((ui_xf*fx.ui_center(control)).distance_to(point)<.01,"Transformed UI center")
		_check((ui_xf*bs.director.card_fx.get_card_origin.call()).distance_to(origin)<.01,"Rotated card origin")
		var hit := fx.to_local(bs.enemy.get_hit_center_world())
		_check((fx._screen_uv(hit)*get_viewport().get_visible_rect().size).distance_to(fx.get_global_transform_with_canvas()*hit)<.01,"Screen pass UV")
		var p := Vector2(122, -87)
		var ui := InkDepth.between(mesh, bs.slot_machine, p)
		var delta := Vector2(-8, 4)
		var moved := InkDepth.between(mesh, bs.stage_world, p + InkDepth.local_delta(mesh, bs.stage_world, delta))
		_max_error = maxf(_max_error, p.distance_to(InkDepth.between(bs.slot_machine, mesh, ui)))
		_max_error = maxf(_max_error, moved.distance_to(InkDepth.between(mesh, bs.stage_world, p) + delta))
		_check(_max_error < .5, "coordinate conversion " + str(resolution))
		for d in bs.slot_machine._drums:
			var at := bs.slot_machine.get_reel_center_viewport(d.index)
			_check((ui_xf*bs.director.synth_fx.get_reel_pos.call(d.index)).distance_to(at)<.01,"Reel FX and hit disagree")
			_check(bs.slot_machine.reel_at(at) == d.index, "transformed hit " + str(resolution))
			var origin_world := bs.slot_machine.get_reel_window_center_world(d.index)
			var lip: Vector2 = bs.slot_machine._projected*bs.slot_machine.depth_profile.glassZ
			var expected: Vector2 = d.window.get_global_transform_with_canvas()*(d.window.size*.5+lip)
			_check((fx.get_canvas_transform()*origin_world).distance_to(expected)<.01,"Glass to world conversion")
			var gap: Vector2 = d.hit.get_global_transform_with_canvas() * Vector2(-8, 80)
			_check(bs.slot_machine.reel_at(gap) == -1, "gap must not hit an adjacent drum")
	bs.ui_layer.transform = Transform2D.IDENTITY
	bs.stage_world.transform = Transform2D.IDENTITY
	bs.vfx._ui.get_parent().transform = Transform2D.IDENTITY
	mesh.transform = saved

func _check_hardware(bs: BattleScene) -> void:
	var m := bs.slot_machine
	var strip: SubViewport = m._drums[0].vp
	var hit: Control = m._drums[0].hit
	var seal := bs.attack_btn
	_check(m._depth_active and m._quality == 3 and m._bearing.slices.size() == 8, "live quality change")
	_check(seal._has_point(Vector2(220,112)) and not seal._has_point(Vector2(222,112)), "seal radius")
	_check(m.position == Vector2(30,444) and m.size == Vector2(1860,342), "cabinet layout")
	_check(m._lever.get_rect() == Rect2(1735,53,101,202), "lever area")
	_check(m._front.find_children("*","Control",true,false).is_empty(), "hardware intercepted input")
	_check(m._rear.find_children("*","Control",true,false).is_empty(), "rear controls")
	for quality in ["off","low","medium","high"]:
		bs.settings_panel._choose_quality(quality)
		var level := InkDepth.LEVELS.find(quality)
		_check(m._depth_active == (level > 0) and is_instance_valid(seal._base) == (level > 0), "quality " + quality)
		_check(m._drums[0].vp == strip and m._drums[0].hit == hit, "quality changed interaction layer")
		_check(m._drums[0].mat.get_shader_parameter("blur_samples") == [11,3,7,11][level], "blur sample budget")
		if level == 0:
			_check(m._front.get_child_count() == 0 and m._drums[0].mat.get_shader_parameter("cylinder_depth") == 0, "original path")
			continue
		for part in m._stacks:
			_check(part.material == m._bronze and part.atlas == m._atlas, "shared material and texture")
			_check(part.slices.size() in [[1], [3,4,5], [6,7,8,9,10,11,12]][level-1], "slice budget")
		bs.cam_rig.set_test_view(6, -4)
		_check(m._projected.is_zero_approx() == (level == 1), "controlled view")
		_check(m._drums[0].hit == hit and m.reel_at(m.get_reel_center_viewport(0)) == 0, "stationary hit")
	bs.depth_enabled = false
	_check(not m._depth_active and not is_instance_valid(seal._base), "scene master switch")
	bs.depth_enabled = true
	bs.depth_features = 0
	_check(not m._depth_active, "feature switch")
	bs.depth_features = InkDepth.Feature.MACHINE
	SaveManager.prefs.simple = true
	bs.settings_panel.graphics_changed.emit()
	_check(m._quality == 1 and m._projected.is_zero_approx(), "simple mode")
	SaveManager.prefs.simple = false
	bs.apply_depth_settings()
	var profile := DataDB.depth_profile("machine", "bronze")
	var incomplete := profile.duplicate(true)
	incomplete.pieces.erase("cap")
	_check(not InkSpriteStack.valid_atlas(incomplete, m._atlas), "partial atlas must fall back")
	var invalid := profile.duplicate(true)
	invalid.pieces.cap.region[0] = m._atlas.get_width()
	_check(not InkSpriteStack.valid_atlas(invalid, m._atlas), "invalid atlas bounds")
	var atlas: String = profile.atlas
	profile.atlas = "res://assets/depth/missing.png"
	m._rebuild_cabinet_depth()
	_check(not m._depth_active and not is_instance_valid(seal._base), "missing file fallback")
	profile.atlas = atlas
	var fixture := bs.state.duplicate(true)
	for id in DataDB.machine_order:
		if id == "bronze": continue
		fixture.machineId = id
		m.update_state(fixture)
		_check(not m._depth_active and m._stacks.is_empty(), "unsupported machine " + str(id))
	m.update_state(bs.state, bs.preview)
	_check(m._depth_active, "restore bronze")
	await get_tree().process_frame
	var redraws := [0]
	for d in m._drums:
		d.vp.render_target_update_mode = SubViewport.UPDATE_DISABLED
		d.strip.draw.connect(func(): redraws[0] += 1)
	for i in 12:
		bs.cam_rig.set_test_view(i - 6, -2)
		await get_tree().process_frame
	_check(redraws[0] == 0 and strip.render_target_update_mode == SubViewport.UPDATE_DISABLED, "view refreshed strip")
	_check(m._projected.x > 0 and m._projected.y < 0, "mouse overrode test camera")
	bs.cam_rig.set_test_view(-90, 90)
	_check(is_equal_approx(m._view.x, deg_to_rad(-6)) and is_equal_approx(m._view.y, deg_to_rad(4)), "angle limits")
	for s in m._stacks:
		_check(s.projected_span().length() <= 1.5 * (s.slices.size() - 1), "slice gap")
	m.set_test_pose("lever", 1)
	_check(is_equal_approx(m._bearing.spin_angle, PI*.5), "bearing follows pull")
	m.set_test_pose("lever", 0)
	bs.cam_rig.reset_depth_pose()
	bs.cam_rig.target_yaw = .05
	bs.cam_rig.update_view(.1)
	_check(bs.cam_rig.view_yaw > 0 and bs.cam_rig.view_yaw < .05, "view smoothing")
	bs.cam_rig.set_test_view(3, 2)

func _check_cards(bs: BattleScene) -> void:
	var fan := bs.hand_fan
	var m := bs.slot_machine
	var five := Shots._make_5reel_12card_battle()
	for i in range(1, 13):
		var hand := five.battle.duplicate(true) as Dictionary
		hand.hand.resize(i)
		fan.update_state(hand)
		_check(fan._card_nodes.size() == i, "hand size " + str(i))
		await get_tree().process_frame
	fan.update_state(bs.state)
	await get_tree().process_frame
	bs.ui_layer.transform = Transform2D(.03, Vector2(.81,.81), 0, Vector2(100,75))
	var cached: Dictionary = fan._card_nodes[0]
	var face: SubViewport = cached.face.get_viewport()
	var reel: SubViewport = m._drums[0].vp
	face.render_target_update_mode = SubViewport.UPDATE_DISABLED
	reel.render_target_update_mode = SubViewport.UPDATE_DISABLED
	bs._refresh_all(bs.state.duplicate(true))
	_check(cached.holder==fan._card_nodes[0].holder and cached.mat==fan._card_nodes[0].mat and face.render_target_update_mode==SubViewport.UPDATE_DISABLED,"Recreated unchanged hand")
	_check(reel.render_target_update_mode==SubViewport.UPDATE_DISABLED,"Redrew unchanged strip")
	var edited := bs.state.duplicate(true)
	edited.costs[0] += 2
	edited.reels[0].slots[0].enchant = "crimson_gold"
	fan.update_state(edited)
	m.update_state(edited)
	_check(cached.holder==fan._card_nodes[0].holder and face.render_target_update_mode==SubViewport.UPDATE_ONCE and cached.face.cost==ShanhaiControls.card_cost(edited,0),"Stale cost or card viewport")
	_check(reel.render_target_update_mode==SubViewport.UPDATE_ONCE,"Stale strip enchant")
	bs._refresh_all(bs.state)
	var idx := int(bs.state.hand.find("nudge"))
	var holder: Control = fan._card_nodes[idx].holder
	var ev := InputEventMouseButton.new()
	ev.button_index = MOUSE_BUTTON_LEFT
	ev.pressed = true
	ev.position = holder.size * .5
	holder.gui_input.emit(ev)
	ev.pressed = false
	ev.position = holder.get_global_transform_with_canvas().affine_inverse() * m.get_reel_center_viewport(1)
	holder.gui_input.emit(ev)
	_check(fan._popup_active and fan.get_armed_index() == idx and m._armed, "drag onto reel")
	var popup := fan._popup.get_child(-1)
	_check(popup.get_child(0).text.contains(DataDB.axis_names.body) and popup.get_child(1).get_child_count() == 2, "nudge axis and choices")
	var key := InputEventKey.new()
	key.pressed = true
	key.keycode = KEY_ESCAPE
	bs._unhandled_input(key)
	_check(not fan._popup_active and not m._armed, "cancel arm")
	key.keycode = KEY_1 + int(bs.state.hand.find("pick"))
	bs._unhandled_input(key)
	m._drums[2].hit.pressed.emit()
	_check(fan._popup_active and fan._popup.get_child(-1).get_child(1).get_child_count() == bs.state.reels[2].slots.size(), "pick slot choices")
	fan.cancel_arm()
	bs.ui_layer.transform = Transform2D.IDENTITY

func _check_playback(bs: BattleScene) -> void:
	var m := bs.slot_machine
	var key := InputEventKey.new()
	key.pressed = true
	key.keycode = KEY_SPACE
	SaveManager.prefs.speed = 4.
	var expected := ShanhaiCombatReducer.reduce(bs.state, {"type":"spin"})
	var landings := []
	m.drum_stopped.connect(func(idx): landings.append(idx))
	bs._unhandled_input(key)
	_check(bs.director.busy, "space did not start spin")
	bs.director.accelerate()
	await bs.director.playback_finished
	_check(bs.state.seed == expected.state.seed and landings == [0,1,2], "space spin RNG or duplicate stop")
	for d in m._drums:
		_check(d.stop == expected.state.reels[d.index].currentIndex and d.roll == d.stop, "real spin end")
	var five := Shots._make_bronze_five()
	var counts := {}
	for n in [3,4,5,4,3,5]:
		var fixture: Dictionary = five.battle.duplicate(true)
		fixture.reels.resize(n)
		fixture.reels[0].locked = true
		fixture.reels[1].brokenTurns = 1
		fixture.reels[2].blinded = true
		fixture.reels[2].tempWildThisTurn = true
		var slots: Array = fixture.reels[2].slots
		slots.append(ShanhaiSetup.make_slot("duplicate", slots[0].partId))
		slots[-1].enchant = "crimson_gold"
		var before := JSON.stringify(fixture)
		m.update_state(fixture)
		await get_tree().process_frame
		_check(m._drums.size() == n and m._drums[0].rect.size.x == [423.,310.,242.][n-3], "axis width")
		_check(m.find_children("*","SubViewport",true,false).size() == n, "orphan viewports")
		var stack_count := m.find_children("*","InkSpriteStack",true,false).size()
		_check(stack_count == m._stacks.size() and stack_count == counts.get(n,stack_count), "orphan stacks")
		counts[n] = stack_count
		if n == 5:
			var area := 0.
			for part in m._stacks: area += part._size.x * part._size.y * part._tiles * part.slices.size()
			_check(area < 1.5 * m.size.x * m.size.y, "cabinet coverage")
			print("Five-drum stack coverage (bounding boxes): ", area, " px")
		_check(m._drums[0].pin_stack.visible and m._drums[1].reel.brokenTurns == 1, "lock and broken")
		_check(m._drums[2].mat.get_shader_parameter("blind") == 1. and m._drums[2].strip.reel.tempWildThisTurn, "blind/wild")
		var axes := ShanhaiControls.movable(fixture)
		var stops := {}
		for i in axes: stops[i] = fixture.reels[i].slots.size()-1
		var final_reels: Array = fixture.reels.duplicate(true)
		final_reels[2].currentIndex = stops[2]
		var exact := bs.director._stops([{"type":"spin"},{"type":"land","reel":2,"partId":slots[0].partId}],0,final_reels)
		_check(exact[2] == stops[2], "duplicate part must use exact slot")
		landings.clear()
		m.play_spin_anim(axes, -1, 1., stops)
		m._process(.3)
		_check(m._drums[0].speed == 0 and m._drums[1].speed == 0 and m._drums[2].speed > .8, "hold and spin")
		_check(m._drums[2].gears[0].spin_angle == m._drums[2].angle, "mechanical transmission")
		if n == 4:
			var travel: float = m._drums[2].roll
			m.set_depth_quality(InkDepth.Quality.OFF)
			m.set_depth_quality(InkDepth.Quality.HIGH)
			_check(m._drums[2].active and m._drums[2].roll == travel, "quality switch changed travel")
		m.accelerate_spin()
		for tick in 30: m._process(1./60.)
		_check(not m._spinning and landings == axes, "one land event per movable axis")
		for d in m._drums:
			_check(d.roll == stops.get(d.index,0) and d.speed == 0 and d.kick == 0 and d.window.position == d.rect.position, "aligned stop")
		_check(m._drums[2].strip.reel.slots[m._drums[2].stop].enchant == "crimson_gold", "enchantment")
		_check(JSON.stringify(fixture) == before, "rendering mutated battle")
		await get_tree().process_frame

func _check_beast() -> void:
	var j := Shots._make_bronze_five()
	var st: Dictionary = j.battle
	_check(st.machineId == "bronze" and st.maxHp == DataDB.machines.bronze.hp and st.reels[0].slots.size() == DataDB.initial_slots.head.size(), "Wrong bronze initialization")
	var before := JSON.stringify(st)
	SceneRouter.current_payload = {"journey":j, "skip_intro":true}
	var bs := preload("res://scenes/battle/battle_scene.tscn").instantiate() as BattleScene
	add_child(bs)
	var rig := bs.beast
	rig._rng.seed = 20261226
	var ids := Shots.PILOT
	_check(bs.depth_features == 63 and rig._depth_quality == 3 and rig._part_ids == ids, "Pilot not active")
	_check(rig._depth_meshes.size() == 5 and rig._tail_holder.position == Vector2(-133,-157), "dragon must use serpent anchors")
	var head := rig._head_holder.get_child(-1) as Polygon2D
	var tail := rig._tail_holder.get_child(0) as Polygon2D
	var enemy := bs.enemy._mesh
	var mats := rig._mats.duplicate()
	for i in 6: bs._refresh_all(st)
	_check(rig._mats == mats and rig._head_holder.get_child(-1) == head and bs.enemy._mesh == enemy, "Refresh rebuilt geometry")
	_check(head.uv.size() == head.polygon.size() and head.polygon.size() >= 81 and tail.polygon.size() >= 117, "Subdivided UV mesh")
	_check(rig._wing_holder.get_child(0).uv[0].x > 0, "Plume root faces away from body")
	_check(rig._body_mat.get_shader_parameter("tail_joint") == Vector4(-133,-157,40,120), "Body tail protection")
	_check(rig._body_mat.get_shader_parameter("feet_local") == Vector4(-147,-13,45,-10), "Foot protection")
	for item in rig._depth_meshes:
		var axis: int = item.material.get_meta("axis")
		_check(item.depth == [35,0,-20,-35,-60][axis] and item.mode == [1,2,1,1,3][axis], "Layer profile " + str(axis))
		_check(item.mesh.texture == DataDB.part_texture(ids[axis]) and item.mesh.is_visible_in_tree(), "Pilot part " + str(axis))
	_check_sockets(bs)
	_check_attachments(bs)
	_check_variants(bs)
	_check(JSON.stringify(st) == before, "Beast presentation changed battle state")
	bs.queue_free()

func _check_sockets(bs: BattleScene) -> void:
	var rig := bs.beast
	bs.depth_features = InkDepth.Feature.BEAST
	bs.cam_rig.set_test_view(90, -90)
	_check(not bs.slot_machine._depth_active and rig._depth_view.is_equal_approx(Vector2(deg_to_rad(10),deg_to_rad(-3))), "Independent actor clamp")
	bs.reset_depth_pose()
	var mouth := rig.get_muzzle_world()
	var aura := rig.get_socket_world("aura")
	var root := rig.get_socket_world("tail")
	bs.cam_rig.set_test_view(8, 0)
	var w := InkDepth.joint_weight(BeastRig.MUZZLE.length() * .8 * 1.04, 24, 95)
	_check((rig.get_muzzle_world() - mouth).distance_to(InkDepth.project(35,deg_to_rad(8),0)*w) < .001, "Muzzle weight mismatch")
	_check((rig.get_socket_world("aura") - aura).distance_to(InkDepth.project(-60,deg_to_rad(8),0)) < .001, "Free aura socket")
	_check(root == rig.get_socket_world("tail"), "Tail root parallax drift")
	rig.set_card_buffs(true, true, true, "shield")
	var vein := rig._buff_layer.get_child(4) as BeastRig._Vein
	var phantom := rig._buff_layer.get_child(1) as Polygon2D
	var start := phantom.global_position
	var mats := rig._mats.duplicate()
	rig.set_lineup(Shots.PILOT, "", false, true, [true,false,true,false,true], 72)
	_check(rig._mats == mats and rig._shield_val == 72 and rig._phantom_mats.size() == 2, "Status refreshed geometry")
	_check(rig._head_mat.get_shader_parameter("wild_iridescence") == 1.0 and rig._aura_mat.get_shader_parameter("is_blinded") == 1.0, "Blind/wild")
	_check(phantom.material.get_shader_parameter("is_blinded") == 1. and rig._buff_layer.get_child_count() == 7, "Triple/hold/gather")
	rig.set_lineup(Shots.PILOT, "", false, false, [], 0, 4)
	_check(rig._tail_mat.get_shader_parameter("is_blinded") > .5 and rig._head_mat.get_shader_parameter("wild_iridescence") == 0., "Sealed tail or stale wild")
	rig.trigger_windup()
	rig.trigger_hit(true)
	rig.perform_dash_strike(1166, 34)
	for i in 60:
		if i < 5: rig.trigger_assemble(i)
		rig._process(1./60.)
		_check(vein.to_global(vein.head).distance_to(rig.get_socket_world("head")) < .001 and vein.to_global(vein.tail).distance_to(rig.get_socket_world("tail")) < .001, "Moving graft endpoints")
		if i == 20: _check(phantom.global_position.distance_to(start) > 100, "Static triple head")
		# Sample an interior point of the shader's fixed zone, not just the pivot.
		var inv: Vector2 = rig._tail_mat.get_shader_parameter("joint_inverse")
		var locked := rig._tail_holder.to_global(inv * 20.)
		var expected := rig._assembly_root.to_global(rig._tail_holder.position + Vector2(20,0))
		_check(locked.distance_to(expected) < .001 and rig._tail_mat.get_shader_parameter("rest_scale").is_equal_approx(Vector2(.8,.8)), "Joint detached on frame " + str(i))
	_check(rig.dash.offset.is_zero_approx() and rig._mats == mats, "Dash failed to return or rebuilt mesh")
	rig.set_lineup(Shots.PILOT, "", true, true)
	_check(not rig._head_mat and not rig._head_holder.get_child_count() and rig._phantom_mats.is_empty() and rig._buff_layer.get_child_count() == 2, "Broken head residue")
	_check(rig.get_muzzle_world() == rig.get_socket_world("chest"), "Missing muzzle fallback")
	rig.set_card_buffs(false,false,false,"")
	rig.set_lineup(Shots.PILOT)
	rig.facing = -1.0
	rig._process(.016)
	var moved := rig._head_holder.to_global(rig._shift(rig._head_mat)) - rig._head_holder.global_position
	_check(moved.distance_to(InkDepth.project(35,deg_to_rad(8),0)) < .001, "Double mirrored projection")
	rig.facing = 1.0
	rig._process(.016)
	bs.reset_depth_pose()
	_check(rig._depth_view.is_zero_approx() and rig._shift(rig._head_mat).is_zero_approx(), "Actor pose reset")

func _check_attachments(bs: BattleScene) -> void:
	var rig := bs.beast
	var foot := DataDB.depth_profile("attachmentOverrides","forepaw")
	var rock := DataDB.depth_profile("attachmentOverrides","rock")
	for body in DataDB.parts:
		var def: Dictionary = DataDB.parts[body]
		if def.axis != "body": continue
		var key: String = def.get("parentId",def.assetKey)
		if not DataDB.skeletons.has(key): key = def.assetKey
		if not DataDB.skeletons.has(key): key = "sheep"
		var feet: Array = DataDB.feet[key]
		for id in foot.baseTail:
			rig.set_lineup(["tiger",body,id])
			var mesh := rig._tail_holder.get_child(0) as Polygon2D
			_check(mesh.texture == DataDB.base_part_texture(foot.baseTail[id]) and rig._part_ids[2] == id, "Base tail " + id)
			_check(rig._foot_inlay_holder.get_child_count() == 2, "Missing feet " + body + "/" + id)
			for i in 2:
				var paw := rig._foot_inlay_holder.get_child(i) as Polygon2D
				_check(paw.texture == DataDB.part_texture(id) and paw.position == Vector2(feet[i*2]-300, feet[i*2+1]-348), "Foot anchor " + body + "/" + id)
				_check(paw.material.get_shader_parameter("depth_mode") == 4 and paw.material.get_shader_parameter("outline_mode") == 2, "Rigid inlay with no duplicate outline")
		rig.set_lineup(["tiger",body,"rock"])
		rig._tail_rot.pos = .32
		rig._process(.01)
		var tail := rig._tail_holder.get_child(0) as Polygon2D
		var center := (tail.polygon[0] + tail.polygon[-1])*.5
		_check(center.is_equal_approx(Vector2(-72+float(rock.offsetXByBody.get(body,0)),-62)) and absf(rig._tail_holder.rotation) <= .05001, "Rock offset/rotation " + body)
		_check(rig._foot_inlay_holder.get_child_count() == 0 and rig._depth_meshes[0].depth == -8, "Stale feet or wrong rock depth")
	rig.set_lineup(["rock","rock","scorpion","rock","rock"])
	_check(rig._tail_holder.get_child(0).texture == DataDB.base_part_texture("bone") and rig._foot_inlay_holder.get_child_count() == 0, "Scorpion has no PNG")
	_check(rig._depth_meshes[0].depth == -60 and rig._depth_meshes[2].depth == -20 and rig._depth_meshes[-1].depth == 35, "Rock overrides leaked into another slot")

func _check_variants(bs: BattleScene) -> void:
	var rig := bs.beast
	var axes := ["head","body","tail","wing","aura"]
	var count := 0
	for id in DataDB.parts:
		var ids := Shots.PILOT.duplicate()
		var axis := axes.find(DataDB.parts[id].axis)
		ids[axis] = id
		rig.set_lineup(ids)
		var holder: Node2D = [rig._head_holder,rig._body_holder,rig._tail_holder,rig._wing_holder,rig._aura_holder][axis]
		var mesh := holder.get_child(-1) as Polygon2D
		_check(mesh.is_visible_in_tree() and mesh.texture and mesh.material and mesh.uv.size() == mesh.polygon.size(), "Part " + id)
		count += 1
	_check(count == 95, "Part count")
	for spirit in DataDB.recipe_order:
		rig.set_lineup(Shots.PILOT,spirit)
		_check(rig._whole_spirit and rig._depth_meshes.is_empty() and rig._spirit_holder.get_child_count() == 1 and rig._assembly_root.find_children("*","Polygon2D",true,false).is_empty(), "Spirit overlap " + spirit)
		rig.set_lineup(Shots.PILOT)
		_check(rig._depth_meshes.size() == 5 and not rig._spirit_holder.get_child_count(), "Stale spirit " + spirit)
	rig.set_lineup(["tiger","horse","kuiniu"])
	for level in [1,2,3]:
		bs.settings_panel._choose_quality(InkDepth.LEVELS[level])
		bs.cam_rig.set_test_view(8,0)
		_check(rig._foot_inlay_holder.get_child_count() == 2 and rig._tail_mat.get_shader_parameter("outline_samples") == (8 if level == 3 else 4), "Quality attachments/ink")
		_check(is_equal_approx(rig._tail_mat.get_shader_parameter("depth_strength"),[0.,.15,.75,1.][level]), "Quality projection")
	bs.depth_features = InkDepth.Feature.MACHINE
	_check(not rig._depth_quality and rig._depth_meshes.is_empty() and not rig._foot_inlay_holder.get_child_count(), "Disabled beast retained depth")
	var old := rig._tail_holder.get_child(0) as Polygon2D
	_check(old.texture == DataDB.part_texture("kuiniu") and old.polygon.size() == 63 and old.polygons.size() == 48, "Legacy tail fallback")
	_check(rig.get_muzzle_world().is_equal_approx(rig._head_holder.global_position + BeastRig.MUZZLE*.8), "Legacy muzzle fallback")
	var saved := DataDB.depth_visuals
	DataDB.depth_visuals = {}
	rig.set_depth_quality(InkDepth.Quality.HIGH)
	_check(not rig._depth_active and rig._tail_holder.get_child(0) == old, "Missing configuration fallback")
	DataDB.depth_visuals = saved
	bs.depth_features = InkDepth.Feature.BEAST | InkDepth.Feature.MACHINE
	bs.depth_enabled = false
	_check(not rig._depth_active and rig._tail_holder.get_child(0).texture == DataDB.part_texture("kuiniu"), "Master switch fallback")

func _check_pilots() -> void:
	var j := Shots._make_taotie_battle()
	SaveManager.test_depth_quality = 3
	SceneRouter.current_payload = {"journey":j,"skip_intro":true}
	var bs := preload("res://scenes/battle/battle_scene.tscn").instantiate() as BattleScene
	add_child(bs)
	bs.director.playback_finished.disconnect(bs._on_playback_finished)
	var beast := bs.beast
	var enemy := bs.enemy
	_check(bs.depth_features==63 and bs.depth_enabled,"P6 default features")
	SaveManager.test_depth_quality = -1
	for pref in ["high","medium","low","off","auto"]:
		bs.settings_panel._choose_quality(pref)
		var tier := 2 if pref=="auto" else InkDepth.LEVELS.find(pref)
		for flags in 64:
			bs.depth_features = flags
			var label := "%s mask %d" % [pref,flags]
			var layered := tier >= 2
			var fx := tier if flags&32 else 0
			var stage := layered and bool(flags&8)
			_check(bs.slot_machine._depth_active==(tier>0 and bool(flags&1)) and beast._depth_quality==(tier if flags&2 else 0),"Machine/beast "+label)
			_check((not beast._spirit_rig.is_empty())==(layered and bool(flags&4)) and enemy._layered==(layered and bool(flags&16)),"Portraits "+label)
			_check(bs.vfx.quality==fx and beast.dash.quality==fx and enemy.dash.quality==fx and bs.cam_rig.effects_enabled==(fx>=2),"Effects "+label)
			_check(bs.cam_rig.depth_enabled==stage and bs.stage._art.visible!=stage,"Stage "+label)
	for level in [0,1,2,3]:
		SaveManager.test_depth_quality = level
		bs.apply_depth_settings()
		_check(bs.vfx.quality==level and beast.dash.quality==level and enemy.dash.quality==level,"Effects quality "+str(level))
		_check(beast._spirit_holder.get_child_count()==1 and not beast._assembly_root.find_children("*","Polygon2D",true,false),"Spirit double exposure")
		_check((not beast._spirit_rig.is_empty())==(level>=2) and enemy._layered==(level>=2),"Quality fallback")
		_check(enemy.has_valid_visual() and enemy._pivot.get_child_count()==1,"Boss double exposure")
		if level<2:
			_check(beast._spirit_holder.get_child(0).texture==BeastRig.spirit_art("fuzhu") and enemy._mesh.texture==DataDB.enemy_texture("taotie"),"Original paintings")
			bs.stage.set_parallax(9.)
			_check(is_equal_approx(bs.stage._paint.get_shader_parameter("scroll"),9./1920.),"Original scroll")
		else:
			_check(enemy._materials.size()==(21 if level==3 else 12),"Metal side count")
			_check(InkRigLayers.valid(beast._spirit_rig) and beast._mats.size()==(13 if level==3 else 11),"Fuzhu layers")
			for rig in [beast._spirit_rig,enemy._rig]:
				_check(rig.root.find_children("*","SubViewport",true,false).is_empty(),"Layer viewport")
				for mesh in rig.meshes:
					var uv: Vector4 = mesh.material.get_shader_parameter("parent_uv_rect")
					_check(uv.z>0 and uv.w>0 and mesh.polygon.size()==mesh.uv.size() and mesh.material.shader!=null,"Crop UV "+str(mesh.name))
		_check_scrolls(bs,level)
	SaveManager.test_depth_quality = -1
	SaveManager.prefs.simple = true
	bs.apply_depth_settings()
	_check(not enemy._layered and not beast._spirit_rig and not bs.stage._depth_layers and bs.vfx.quality==1 and not bs.cam_rig.effects_enabled,"Simple original paintings")
	bs.director.synth_fx.summon("夫诸","water",.59,true)
	_check(beast._spirit_mat!=null and beast._spirit_holder.get_child_count()==1,"Simple summon")
	SaveManager.prefs.simple = false
	SaveManager.test_depth_quality = 3
	bs.apply_depth_settings()
	_check_portraits(bs)
	_check_fallbacks(bs)
	await _check_feast(bs)
	bs.queue_free()

func _check_scrolls(bs: BattleScene, level: int) -> void:
	var stage := bs.stage
	var cam := bs.cam_rig
	var hud := bs.slot_machine.get_global_transform_with_canvas()
	for act in range(1,5):
		stage.set_act(act)
		stage.set_eclipse(true,false)
		stage.set_spirit(bs.beast.position,"water")
		_check(stage._depth_layers.size()==[0,0,3,6][level] and stage._front_fog.visible==(level==3),"Fog/layer budget act "+str(act))
		_check(InkStage._warm_scroll.size()==stage._depth_layers.size(),"Only one scroll kept warm")
		_check(stage._paint.get_shader_parameter("chapter")==float(act-1) and stage._spirit.visible,"Chapter lighting")
		for layer in stage._depth_layers:
			_check(layer.node.material.get_shader_parameter("eclipse")==1. and layer.node.texture!=null,"Eclipse")
		stage.set_eclipse(false,true)
		if level<2: continue
		for side in [-1,1]:
			cam.set_test_view(side*12.,side*6.)
			var pan := cam.depth_pan
			var prev := 0.
			for layer in stage._depth_layers:
				var movement: Vector2 = layer.node.position-layer.base+pan
				_check(movement.distance_to(pan*float(layer.ratio))<.001 and movement.length()>prev,"Parallax order")
				prev = movement.length()
			var ground: Dictionary = stage._depth_layers[-1 if level==2 else -2]
			_check(bs.slot_machine.get_global_transform_with_canvas()==hud and ground.node.position==ground.base,"HUD / footing drift")
			var sky: TextureRect = stage._depth_layers[0].node
			var old := bs.stage_world.transform
			for roll in [-cam.max_roll,cam.max_roll]:
				for zoom in [1.,1.055]:
					var origin: Vector2 = CameraRig.CENTER-CameraRig.CENTER.rotated(roll)*zoom+pan+side*(cam.max_offset+Vector2(24,24))
					bs.stage_world.transform = Transform2D(roll,Vector2.ONE*zoom,0.,origin)
					for width in [1920,2560]:
						stage._layout_depth(width)
						stage.set_depth_pan(pan)
						var actual: Vector2 = sky.get_global_transform().basis_xform(sky.position-stage._depth_layers[0].base)
						_check(actual.distance_to(pan*(float(stage._depth_layers[0].ratio)-1.))<.001,"Parent transform double applied")
						for corner in [Vector2.ZERO,Vector2(width,0),Vector2(0,464),Vector2(width,464)]:
							_check(Rect2(Vector2.ZERO,sky.size).has_point(sky.get_global_transform().affine_inverse()*corner),"Scroll overscan")
			bs.stage_world.transform = old
			stage._layout_depth()
	cam.reset_depth_pose()
	if level>=2:
		cam.set_look_target(Vector2.ONE)
		cam._process(.2)
		_check(cam.depth_pan.length()>4.,"Look target")
		cam.set_look_target(Vector2.ZERO)
		for i in 90: cam._process(1./60.)
		_check(cam.depth_pan.length()<.001,"Pointer recenter")
		cam.reset_depth_pose()

func _check_portraits(bs: BattleScene) -> void:
	var b := bs.beast
	var e := bs.enemy
	for id in DataDB.recipe_order:
		b.set_lineup(b._part_ids,id)
		_check((not b._spirit_rig.is_empty())==(id=="fuzhu") and b._spirit_holder.get_child_count()==1,"Spirit routing "+str(id))
		if id!="fuzhu": _check(b._spirit_holder.get_child(0).texture==BeastRig.spirit_art(id),"Wrong spirit "+str(id))
	for id in DataDB.enemy_order:
		e.set_enemy(id)
		_check(e.has_valid_visual() and e._layered==(id=="taotie"),"Foe routing "+str(id))
	bs._refresh_all(bs.state)
	var limbs: Dictionary = b._spirit_rig.layers
	var boss: Dictionary = e._rig.layers
	var before := e._materials.duplicate()
	bs.boss_drama.show_boss("taotie",false,.5,e)
	_check(bs.boss_drama.visible and bs.boss_drama._portrait.texture==DataDB.enemy_texture("taotie"),"Boss intro portrait")
	bs.boss_drama._dismiss()
	_check(e._action=="roar","Boss intro roar")
	e._process(.55)
	e.set_enemy("taotie",67,"water",true)
	_check(before==e._materials and e.shield_amount()==67,"Rebuilt boss on status refresh")
	for i in 60: b._process(1./60.)
	var foot := b.get_socket_world("hoof")
	for i in 265: b._process(1./60.)
	_check(b.get_socket_world("hoof").distance_to(foot)<.01,"Idle hoof drift")
	var hoof := b.get_socket_world("hoof")
	var muzzle := b.get_muzzle_world()
	for angle in [-10,10]:
		bs.cam_rig.set_test_view(angle,3.)
		_check(b.get_socket_world("hoof").distance_to(hoof+bs.cam_rig.depth_pan)<.001,"Airborne idle hoof")
		_check(b.get_muzzle_world().distance_to(muzzle+bs.cam_rig.depth_pan)>1.,"Rigid muzzle")
		for rig in [b._spirit_rig,e._rig]:
			for link in rig.chain:
				if link.parent:
					_check(link.mesh.global_position.distance_to(link.parent.to_global(link.rest))<.001,"Detached "+str(link.mesh.name))
	bs.reset_depth_pose()
	b.summon_spirit(1.03)
	b._process(.39)
	_check(limbs.body.mesh.modulate.a==1. and limbs.horn_near.mesh.modulate.a==0.,"Summon order")
	b._process(.4)
	_check(limbs.horn_near.mesh.modulate.a>limbs.ornament.mesh.modulate.a,"Ornament timing")
	b._process(.3)
	b.summon_spirit(.59)
	b._process(.6)
	_check(limbs.ornament.mesh.modulate.a==1.,"Short summon")
	b.set_test_pose("strike",.18)
	_check(b.get_socket_world("hoof").distance_to(hoof)>10. and limbs.tail_near.angle!=limbs.tail_far.angle,"Hoof and tail pose")
	b.set_test_pose("strike",1.)
	b.set_shield(60)
	b.pulse_shield_block()
	_check(b._shield_val==60 and b._shield_rect.material.get_shader_parameter("hit_pulse")==1.,"Spirit shield")
	b.trigger_hit(true)
	b.dissolve_to(.95,.1)
	for mat in b._mats: _check(mat.get_shader_parameter("flash_amount")==1.,"Spirit flash")
	for tw in get_tree().get_processed_tweens():
		if tw.is_valid(): tw.custom_step(.11)
	for mat in b._mats: _check(is_equal_approx(mat.get_shader_parameter("dissolve_amount"),.95),"Spirit dissolve")
	e.trigger_break_shock()
	for mat in e._materials: _check(mat.get_shader_parameter("flash_amount")>.8,"Armor break")
	e.trigger_hit(true)
	for mat in e._materials: _check(mat.get_shader_parameter("flash_amount")==1.,"Boss flash")
	e.set_jaw_open(1.)
	_check(boss.jaw_lower.angle<0 and boss.jaw_upper.angle>0 and boss.mouth.scale.y>1.2,"Independent jaws")
	e.perform_dash_strike(580.,25.,1.,b)
	e._process(InkDash.CONTACT)
	_check(e.get_socket_world("claw").distance_to(b.get_socket_world("chest"))<.01 and e._rig.root.scale.x>1.1,"Claw impact")
	_check(e._smear_layer.get_child_count()==4 and e._smear_layer.get_child(0).get_child_count()==1,"Smear proxy")
	e._process(InkDash.FINISH)
	_check(e._claw_reach==0 and e._jaw_open==0 and e.dash.offset.is_zero_approx(),"Claw return")

func _check_fallbacks(bs: BattleScene) -> void:
	var saved := DataDB.depth_visuals
	DataDB.depth_visuals = saved.duplicate(true)
	DataDB.depth_visuals.spirits.fuzhu.layers[1].texture = "missing.png"
	DataDB.depth_visuals.foes.taotie.layers[1].parent = "invalid"
	DataDB.depth_visuals.stages.act4.high[0].id = "missing"
	bs.depth_features = 0
	bs.depth_features = 63
	_check(not bs.beast._spirit_rig and bs.beast._spirit_mat!=null,"Partial spirit fallback")
	_check(not bs.enemy._layered and bs.enemy.has_valid_visual(),"Partial boss fallback")
	_check(not bs.cam_rig.depth_enabled and bs.stage._art.visible,"Partial stage fallback")
	bs.stage.set_act(2)
	_check(bs.cam_rig.depth_enabled and bs.stage._depth_layers.size()==6,"Act reload after fallback")
	bs.stage.set_act(4)
	_check(not bs.cam_rig.depth_enabled and bs.stage._art.visible,"Missing act retained previous camera")
	DataDB.depth_visuals = saved
	bs.depth_features = 0
	bs.depth_features = 63
	bs.stage.set_act(1)
	bs._refresh_all(bs.state)

func _check_feast(bs: BattleScene) -> void:
	var e := bs.enemy
	var events := [{"type":"seal","text":"吞槽"},{"type":"seal","text":"归还"}]
	_check(EventDirector._captive_axis({},bs.state,events,"吞槽")==-1,"Ambiguous seal guessed a slot")
	SaveManager.prefs.speed = 4.
	await bs.director.play_events(bs.state,[{"type":"devour","amount":30}])
	_check(e._action.is_empty(),"Player devour triggered enemy")
	var seen := []
	for index in 64:
		var action := {"type":"attack"}
		if index==0: action = {"type":"lock","reel":0}
		elif bs.state.phase=="initial": action = {"type":"spin"}
		var result := ShanhaiCombatReducer.reduce(bs.state,action)
		_check(result.changed,"Feast reducer rejected "+str(action))
		if not result.changed: break
		for ev in result.events:
			if ev.type!="seal" or ev.text not in ["吞槽","归还"]: continue
			_check(EventDirector._captive_axis(bs.state.captive,result.state,result.events,ev.text)==0,"UID resolution")
			var slot: Dictionary = result.state.reels[0].slots[0]
			_check(result.state.captive.has("fz-h")==(ev.text=="吞槽") and (slot.get("tempDisabledTurns",0)>0)==(ev.text=="吞槽"),"Slot seal state")
		var expected := JSON.stringify(result.state)
		bs.director.play_events(result.state,result.events)
		bs.director.accelerate()
		while bs.director.busy:
			if e._action in ["swallow","release"] and e._action not in seen: seen.append(e._action)
			await get_tree().process_frame
		_check(JSON.stringify(bs.state)==expected,"Director changed battle result")
		if bs.state.phase=="won": break
	_check(seen==["swallow","release"] and e._captured and bs.state.phase=="won","Missing feast, return or capture "+str(seen))
	await get_tree().create_timer(.22).timeout
	for mat in e._materials: _check(mat.get_shader_parameter("dissolve_amount")>=1.,"Capture residue")
	bs._refresh_all(bs.state)
	bs.depth_features = 0
	bs.depth_features = 63
	_check(e._captured and not e._pivot.visible and not e._shield_rect.visible and not e._shadow.visible,"Captured boss resurrected")
	print("FEAST: ",seen," · ",bs.state.turn," turns · ",bs.state.phase)

func _check_effects() -> void:
	var j := Shots._make_bronze_five()
	SceneRouter.current_payload = {"journey":j,"skip_intro":true}
	SaveManager.test_depth_quality = -1
	SaveManager.prefs.quality = "auto"
	var bs := preload("res://scenes/battle/battle_scene.tscn").instantiate() as BattleScene
	add_child(bs)
	bs.director.playback_finished.disconnect(bs._on_playback_finished)
	await get_tree().process_frame
	var b := bs.beast
	var fx := bs.vfx
	_check(bs._depth_level==2 and fx.quality==2 and SaveManager.prefs.quality=="auto","Auto effect default")
	b.set_card_buffs(true,true,true,"shield")
	for q in [0,1,2,3]:
		bs.settings_panel._choose_quality(InkDepth.LEVELS[q])
		_check(fx.quality==q and b.dash.quality==q,"Manual tier "+str(q))
		if q:
			_check(fx._rear.z_index<b.z_index and b.z_index<fx._main.z_index and fx._main.z_index<fx._front.z_index,"Depth order")
		b.perform_dash_strike(1166.,29.,4.)
		b._process(InkDash.COIL/4.)
		_check(b.dash.ghosts==1 and (b.dash.depth_push<0.)==bool(q),"Coil sample")
		b._process((InkDash.CONTACT-InkDash.COIL+.0001)/4.)
		_check(b.dash.ghosts==4 and b._smear_layer.get_child_count()==4,"Skipped samples")
		_check((b.dash.turn_amount>0)==bool(q) and (b.dash.depth_push>0)==bool(q) and b.dash.offset.is_equal_approx(Vector2(700,0)),"Contact depth")
		_check(is_equal_approx(b.dash.view(Vector2(deg_to_rad(10.),0)).x,deg_to_rad(10.)),"Camera plus attack yaw limit")
		for ghost in b._smear_layer.get_children():
			_check(ghost.get_child_count()==[7,1,2,4][q],"Silhouette budget "+str(q))
			for quad in ghost.get_children():
				_check(quad is Sprite2D and quad.texture and quad.use_parent_material and not quad.material,"Unexpected actor mesh or material")
		b._process(.3)
		_check(b.dash.elapsed==InkDash.FINISH and b.dash.depth_push==0 and b.dash.turn_amount==0 and b.dash.offset.is_zero_approx(),"Return pose")
	bs.depth_features = 31
	_check(fx.effect_parent(InkVfxCanvas.EffectPlane.REAR)==fx and fx.effect_parent(InkVfxCanvas.EffectPlane.UI)==fx._ui,"Legacy world and UI routes")
	bs.depth_features = 63
	bs._refresh_all(bs.state)
	for i in 4: await get_tree().process_frame
	await _check_hitstop(bs)
	await _check_speeds(bs)
	bs.queue_free()
	await get_tree().process_frame

func _check_hitstop(bs: BattleScene) -> void:
	var b := bs.beast
	var fx := bs.vfx
	b.perform_dash_strike(1166.,29.)
	b._process(InkDash.CONTACT)
	var stamp: Node2D = b._smear_layer.get_child(0)
	var frozen := [b._time,bs.enemy._time,b.dash.elapsed,stamp.material.get_shader_parameter("age"),b._head_holder.transform]
	var camera_time := bs.cam_rig.time_sec
	bs.hitstop.trigger(.32)
	fx.trigger_impact_frame(fx.to_local(bs.enemy.get_hit_center_world()))
	fx.spawn_orb_arc(Vector2.ZERO,Vector2(90,80),"jade",.5)
	var tip: Node2D = fx._ui.get_child(-1)
	for i in 4: await get_tree().process_frame
	_check(frozen==[b._time,bs.enemy._time,b.dash.elapsed,stamp.material.get_shader_parameter("age"),b._head_holder.transform],"Hitstop drift")
	_check(not fx._impact.visible and bs.cam_rig.time_sec>camera_time and is_instance_valid(tip) and tip.position.x>0,"Screen, camera or HUD paused")
	while b.dash.elapsed<InkDash.FINISH: await get_tree().process_frame

func _check_speeds(bs: BattleScene) -> void:
	var fixture := bs.state.duplicate(true)
	var result := ShanhaiCombatReducer.reduce(fixture,{"type":"attack"})
	var events := JSON.stringify(result.events)
	var final := JSON.stringify(result.state)
	var click := InputEventMouseButton.new()
	click.pressed = true
	for rate in [1.,1.5,2.,4.,0.]:
		bs._refresh_all(fixture)
		SaveManager.prefs.speed = maxf(1.,rate)
		bs.director.play_events(result.state,result.events)
		if rate==1.:
			bs.settings_panel._choose_quality("low")
			_check(bs.vfx.quality==3 and bs.beast.dash.quality==3,"Tier changed during an attack")
		var clicked := false
		var contacted := false
		while bs.director.busy:
			var dash := bs.beast.dash
			if dash.elapsed>=InkDash.CONTACT and dash.elapsed<InkDash.RELEASE: contacted = true
			if rate==0. and not clicked and dash.elapsed<InkDash.CONTACT:
				bs._unhandled_input(click)
				clicked = true
				_check(bs.director._accel==3.,"Click acceleration")
			await get_tree().process_frame
		_check(rate>0 or clicked,"Missing click during dash")
		_check(contacted and bs.beast.dash.ghosts==4 and bs.beast.dash.offset.is_zero_approx(),"Strike at "+str(rate))
		_check(JSON.stringify(result.events)==events and JSON.stringify(bs.state)==final,"Event order or result mutation")
		_check(bs.cam_rig._kick.is_zero_approx() and bs.cam_rig.focus_point==CameraRig.CENTER and bs.cam_rig.zoom_punch==0.,"Camera did not settle")
		if rate==1.:
			_check(bs.vfx.quality==1 and bs.beast.dash.quality==1,"Pending tier not applied")
			bs.settings_panel._choose_quality("high")
	_check(InkRigLayers._grids.size()<=96 and bs.beast.dash._inks.size()==4,"Unbounded mesh or trail cache")

func _check_decisions(bs: BattleScene) -> void:
	var st: Dictionary = Shots._near_fuzhu().battle
	var tip := bs.clash_tooltip
	for n in 3:
		var sample := st.duplicate(true)
		if n == 0: sample.reels[0].slots[0].partId = "tiger"
		if n == 2: sample.reels[2].currentIndex = 1
		var frozen := JSON.stringify(sample)
		bs._refresh_all(sample)
		bs.intent_panel.mouse_entered.emit()
		await get_tree().process_frame
		_check(tip.visible and tip.rules.size()==3 and tip.diagram.count==n,"Clash count "+str(n))
		_check(tip.diagram.weak_to=="water" and tip.diagram.element=="fire" and DataDB.conquers[tip.diagram.weak_to]==tip.diagram.element,"Clash direction")
		_check(bs.intent_sub_lbl.text.contains(["需水破招 (0/2)","水克火 ×1.4 (1/2)","双克破招"][n]),"Clash explanation "+bs.intent_sub_lbl.text)
		_check(bs.intent_panel.size.x >= bs.intent_sub_lbl.position.x+bs.intent_sub_lbl.size.x,"Intent overflow")
		if n == 0: _check(tip._axes[0].text.contains("遭敌克制"),"Disadvantage flag")
		_check(JSON.stringify(sample)==frozen,"Clash UI mutated state")
		bs.intent_panel.mouse_exited.emit()
		_check(not tip.visible,"Unpinned tooltip persisted")
	var click := InputEventMouseButton.new()
	click.button_index = MOUSE_BUTTON_LEFT
	click.pressed = true
	bs.intent_panel.gui_input.emit(click)
	bs.intent_panel.mouse_exited.emit()
	_check(tip.pinned and tip.visible and tip.get_global_rect().end.y < 356,"Tooltip pin or HUD clearance")
	bs.intent_panel.gui_input.emit(click)
	_check(not tip.visible and not tip.pinned,"Tooltip did not unpin")
	var frozen := JSON.stringify(st)
	bs._refresh_all(st)
	_check(bs.recipe_hint.visible and bs.recipe_hint.text.contains("尾轴·鱼尾") and bs._near_recipes[0].recipeId=="fuzhu","Near Fuzhu")
	var payload := bs._recipe_payload()
	var rows := CodexScene.recipe_rows(payload)
	_check(rows[0].id=="fuzhu" and rows[0].focus and payload.owned_parts.has("deer"),"Focused codex with parent IDs")
	var ranked := CodexScene.recipe_rows({"owned_parts":{"face":true,"sheep":true,"claw":true,"horse":true,"deer":true}})
	_check(ranked[0].rank==3 and ranked[0].id=="taotie" and ranked[1].rank==2,"Owned part ranking")
	bs.recipe_hint.pressed.emit()
	await get_tree().process_frame
	_check(bs._modal_root != null and bs._modal_root.get_child(1).get_rect().end.y<1080,"Recipe guide")
	bs._close_modal()
	var probe := st.duplicate(true)
	probe.reels[0].slots[0].partId = "marsh"
	probe.reels[2].slots[1].partId = "koi"
	_check(BattleScene.near_recipes(probe)[0].recipeId=="fuzhu","Evolved head and tail inherit recipe")
	probe.reels[2].slots[1].tempDisabledTurns = 1
	_check(BattleScene.near_recipes(probe).is_empty(),"Sealed target")
	probe.reels[2].slots.remove_at(1)
	_check(BattleScene.near_recipes(probe).is_empty(),"Absent target")
	probe = st.duplicate(true)
	probe.reels[0].slots[0].partId = "tiger"
	probe.reels[0].tempWildThisTurn = true
	_check(BattleScene.near_recipes(probe).any(func(r): return r.recipeId=="fuzhu"),"Single wild")
	probe.reels[2].currentIndex = 1
	var trace := SynthChoreographer.formation_trace(probe,ShanhaiEvaluator.evaluate_formation(probe))
	_check(trace.contains("虎首 + 白马躯 + 鱼尾 → 夫诸（百搭代位）"),"Wild trace "+trace)
	probe.reels[1].brokenTurns = 1
	_check(BattleScene.near_recipes(probe).is_empty(),"Broken axis")
	_check(JSON.stringify(st)==frozen,"Recipe scan mutated state")
	var pure: Dictionary = Shots._lineup(["tiger","sheep","claw"],1).battle
	var cycle: Dictionary = Shots._lineup(["fox","serpent","bone"],1).battle
	_check(SynthChoreographer.formation_trace(pure,ShanhaiEvaluator.evaluate_formation(pure)).contains("走兽"),"Pure genus trace")
	_check(SynthChoreographer.formation_trace(cycle,ShanhaiEvaluator.evaluate_formation(cycle)).contains("木 → 火 → 土"),"Generating cycle trace")

func _check_widgets(bs: BattleScene) -> void:
	var fan := bs.hand_fan
	var st: Dictionary = Shots._near_fuzhu().battle
	bs._refresh_all(st)
	var frozen := JSON.stringify(st)
	fan._show_nudge_popup(3,2)
	await get_tree().process_frame
	var grid := fan._popup.get_child(0).get_child(1)
	_check(grid.get_child_count()==4,"Upgraded nudge")
	var base := ShanhaiResolution.preview(st)
	for i in 4:
		var d: int = [-2,-1,1,2][i]
		var tile := grid.get_child(i) as InkPartTile
		var target := posmod(d,st.reels[2].slots.size())
		var projected := ShanhaiCombatReducer.project_card(st,{"type":"card","index":3,"reel":2,"direction":d})
		var res: Dictionary = projected.result
		_check(tile.part_id==st.reels[2].slots[target].partId and tile.opts.target_idx==target and tile.art!=null,"Direction "+str(d))
		_check(tile.opts.total_atk==res.damage and tile.opts.total_shd==res.shield and tile.opts.delta_atk==res.damage-base.damage and tile.opts.delta_shd==res.shield-base.shield,"Preview deltas")
		_check(tile.size==InkPartTile.COMPACT and tile.find_children("*","SubViewport",true,false).is_empty(),"Tile geometry or extra viewport")
		if d==1:
			_check("可成真灵·夫诸!" in tile.opts.badges and "触发双克破招!" in tile.opts.badges and "命中相克 ×1.4" in tile.opts.badges,"Combined prediction")
	_check(JSON.stringify(st)==frozen,"Nudge projection mutated state")
	for i in 9: st.reels[2].slots.append(ShanhaiSetup.make_slot("extra"+str(i),"claw"))
	st.reels[2].slots[2].tempDisabledTurns = 1
	for axis in [0,2]:
		fan._show_pick_popup(4,axis)
		await get_tree().process_frame
		await get_tree().process_frame
		var bounds := fan._popup.get_global_rect()
		_check(Rect2(0,0,1920,1080).encloses(bounds) and not bounds.has_point(bs.slot_machine.get_reel_center_world(axis)),"Popup clearance "+str(bounds))
		if axis == 2:
			var scroll := fan._popup.get_child(0).get_child(1) as ScrollContainer
			var items := scroll.get_child(0).get_children()
			_check(items.size()==13 and items[1].opts.target_idx==1 and items[2].opts.target_idx==3 and items[1].opts.badges.has("可成真灵·夫诸!"),"Pick filters and predictions")
	fan.cancel_arm()
	var five := Shots._make_bronze_five()
	bs._refresh_all(five.battle)
	await get_tree().process_frame
	for i in 12:
		fan.highlight_card_for_shot(i)
		for t in 20: fan._process(.016)
		var previous := PackedVector2Array()
		for j in fan._card_nodes.size():
			var h: InkCardWidget = fan._card_nodes[j].holder
			var center := fan._card_center_viewport(j)
			_check(h._viewport.size==Vector2i(300,420) and h.mouse_filter==Control.MOUSE_FILTER_STOP and (h.get_global_transform_with_canvas().affine_inverse()*center).distance_to(h.size*.5)<.01,"Hand hit or sampling")
			var hull := h.get_global_transform()*PackedVector2Array([Vector2.ZERO,Vector2(h.size.x,0),h.size,Vector2(0,h.size.y)])
			if j: _check(Geometry2D.intersect_polygons(previous,hull).is_empty(),"Overlapping hit boxes at "+str([i,j]))
			previous = hull
			for pt in hull:
				_check(pt.x>145 and pt.x<1646 and pt.y>784 and pt.y<1080,"Full hand overflow "+str(pt))
		var active: InkCardWidget = fan._card_nodes[i].holder
		_check(active._tilt.x>.8 and active.shadow.position.y>15 and active.mat.get_shader_parameter("edge_layers")==3,"Dynamic tilt and shadow")
	fan.highlight_card_for_shot(-1)
	var widget := InkCardWidget.new()
	widget.setup("nudge+",{"cost_override":0,"badge_text":"已强化"})
	bs.ui_layer.add_child(widget)
	_check(widget.face.cost==0 and widget.face.badge=="已强化" and widget.face.trim==Color("#2F8C70"),"Shared card styling")
	for level in 4:
		widget.set_depth_quality(level)
		_check(widget.mat.get_shader_parameter("edge_layers")==[0,2,3,3][level],"Card quality "+str(level))
	var chosen := []
	widget.card_pressed.connect(func(id): chosen.append(id))
	var click := InputEventMouseButton.new()
	click.button_index = MOUSE_BUTTON_LEFT
	click.position = widget.size*.5
	click.pressed = true
	widget._gui_input(click)
	click.pressed = false
	widget._gui_input(click)
	_check(chosen==["nudge+"],"Collect signal")
	await widget.play_collect_fly(Vector2(1450,80))
	_check(not widget.visible and widget.mouse_filter==Control.MOUSE_FILTER_IGNORE,"Collect flight cleanup")
	widget.queue_free()

func _check_assembly(bs: BattleScene) -> void:
	var st: Dictionary = Shots._near_fuzhu().battle
	bs._refresh_all(st)
	var fx := bs.vfx
	var rig := bs.beast
	var director := bs.director
	var flown := []
	var on_flight := func(node):
		if node is Sprite2D: flown.append(node.texture)
	fx._flights.child_entered_tree.connect(on_flight)
	var play := ShanhaiCombatReducer.reduce(st,{"type":"card","index":3,"reel":2,"direction":1})
	var frozen := JSON.stringify(play.events)
	var fan := bs.hand_fan
	fan._trigger_card_click(3)
	fan.resolve_armed_on_reel(2)
	var tile := fan._popup.get_child(0).get_child(1).get_child(2) as InkPartTile
	var click := InputEventMouseButton.new()
	click.button_index = MOUSE_BUTTON_LEFT
	click.position = tile.size*.5
	click.pressed = true
	tile._gui_input(click)
	click.pressed = false
	tile._gui_input(click)
	while director.busy and director._flights.is_empty(): await get_tree().process_frame
	_check(not fan._popup.visible and rig._part_hide_mask==4 and not rig._tail_holder.visible and not rig._whole_spirit,"Only the new tail may be hidden")
	_check(flown==[DataDB.part_texture("fish")] and fx._flights.get_child_count()==2,"New part and ribbon")
	director.accelerate()
	if director.busy: await director.playback_finished
	_check(rig._whole_spirit and rig._spirit_id=="fuzhu" and rig._part_hide_mask==0 and rig._tail_holder.visible,"Summon before arrival")
	_check(bs.state==play.state and JSON.stringify(play.events)==frozen,"Tile click result")
	_check(SynthChoreographer.formation_trace(bs.state,bs.preview.formation)=="古方触发：四角灵鹿首 + 白马躯 + 鱼尾 → 夫诸","Recipe trace")
	flown.clear()
	SaveManager.prefs.simple = true
	bs.apply_depth_settings()
	_check(fan._card_nodes[0].mat.get_shader_parameter("thickness")==0.,"Simple card depth")
	st = Shots._near_fuzhu().battle
	st.phase = "initial"
	for r in st.reels: r.slots.resize(1)
	bs._refresh_all(st)
	var spin := ShanhaiCombatReducer.reduce(st,{"type":"spin"})
	SaveManager.prefs.speed = 4.
	await director.play_events(spin.state,spin.events)
	_check(flown.size()==3 and rig._part_hide_mask==0,"First spin must assemble even unchanged parts")
	flown.clear()
	var again := ShanhaiCombatReducer.reduce(spin.state,{"type":"spin"})
	await director.play_events(again.state,again.events)
	await get_tree().process_frame
	_check(again.changed and flown.is_empty() and fx._flights.get_child_count()==0,"Unchanged spin flew parts or left nodes")
	var multi: Dictionary = Shots._near_fuzhu().battle
	multi.hand[0] = "tempest"
	multi.costs[0] = 0
	bs._refresh_all(multi)
	var rolls := ShanhaiCombatReducer.reduce(multi,{"type":"card","index":0})
	var expected := []
	var ids := rig._part_ids.duplicate()
	for ev in rolls.events:
		if ev.type=="land" and ev.partId != ids[ev.reel]:
			expected.append(DataDB.part_texture(ev.partId))
			ids[ev.reel] = ev.partId
	var order := JSON.stringify(rolls.events)
	await director.play_events(rolls.state,rolls.events)
	_check(rolls.changed and expected.size()>3 and flown==expected,"Multi-spin compared against wrong lineup")
	_check(JSON.stringify(rolls.events)==order and director._flights.is_empty() and rig._part_hide_mask==0,"Event queue or flight cleanup")
	fx._flights.child_entered_tree.disconnect(on_flight)
	SaveManager.prefs.simple = false
	SaveManager.prefs.speed = 1.
	bs.apply_depth_settings()

func _check_m3() -> void:
	var baseline := _checks
	SaveManager.prefs.merge({"simple":false,"speed":1.,"shake":1.},true)
	SaveManager.test_depth_quality = 3
	var opening := ShanhaiSetup.create_battle({"enemyId":"xingtian","seed":56})
	SceneRouter.current_payload = {"battle":opening}
	var bs := preload("res://scenes/battle/battle_scene.tscn").instantiate() as BattleScene
	add_child(bs)
	var drama := bs.boss_drama
	var fx := bs.boss_fx
	var machine := bs.slot_machine
	var click := InputEventMouseButton.new()
	click.button_index = MOUSE_BUTTON_LEFT
	click.pressed = true
	click.position = Vector2(1830,600)
	var space := InputEventKey.new()
	space.pressed = true
	space.keycode = KEY_SPACE
	var esc := InputEventKey.new()
	esc.pressed = true
	esc.keycode = KEY_ESCAPE
	var dismissed := [0]
	drama.finished.connect(func(): dismissed[0] += 1)
	_check(drama.visible and not machine._drums[0].damaged,"Head broken before arrival")
	get_viewport().push_input(space,true)
	_check(dismissed[0]==1 and not drama.visible and not fx.visible and fx._skipped and machine._drums[0].damaged,"Verse skip did not commit the head")
	_check(not bs.director.busy and bs.state.phase=="initial" and not machine._dragging,"Space leaked to the lever")
	var bosses := DataDB.enemies.keys().filter(func(id): return DataDB.enemies[id].rank=="boss")
	_check(bosses.size()==7,"Boss verse coverage changed")
	for id in bosses:
		for second in [false,true]:
			var cue := "shift" if second else "enter"
			drama.show_boss(id,second,1.,bs.enemy)
			_check(not drama._verse_lbl.text.is_empty() and drama._verse_lbl.text==DataDB.boss_verses[id][cue],"Incorrect "+cue+" verse "+id)
			_check(drama._rule_badge.visible and drama._rule_badge.text==BossDrama.BOSS_RULE_TAGS[id],"Missing rule badge "+id)
			_check(drama._rule_badge.position.y >= drama._verse_lbl.get_rect().end.y and drama._rule_badge.get_rect().end.y<drama._slash_bar.size.y,"Badge layout "+id)
			get_viewport().push_input(click,true)
			_check(not drama.visible and drama.skipped,"Portrait did not skip "+id)
		_check(BossDrama.verse(id,"fall")==DataDB.boss_verses[id].fall and not BossDrama.verse(id,"fall").is_empty(),"Fall verse "+id)
	_check(dismissed[0]==15,"Duplicate verse finish")
	var saved_verses: Dictionary = DataDB.boss_verses.xingtian
	DataDB.boss_verses.xingtian = {"intro":"旧开场","phase2":"旧二阶","open":"旧通用"}
	_check(BossDrama.verse("xingtian","enter")=="旧开场" and BossDrama.verse("xingtian","shift")=="旧二阶","Legacy verse aliases")
	DataDB.boss_verses.xingtian = {"open":"旧通用"}
	_check(BossDrama.verse("xingtian","shift")=="旧通用","Legacy open alias")
	DataDB.boss_verses.xingtian = saved_verses
	for fast in [true,false]:
		SaveManager.prefs.simple = fast
		SaveManager.prefs.speed = 1. if fast else 4.
		bs._opening("xingtian")
		drama._timeline.custom_step(.55)
		_check(not drama.visible and not fx.visible and machine.body_doubled(),"Fast opening exceeded budget")
	SaveManager.prefs.speed = 1.
	# Exercise the actual timed transition and skip while the axe is in flight.
	bs._opening("xingtian")
	drama._timeline.custom_step(2.)
	_check(not drama.visible and fx.visible and not machine._drums[0].damaged,"Banner did not hand off to mechanism")
	fx._process(.39)
	get_viewport().push_input(esc,true)
	_check(fx._skipped and machine._drums[0].damaged and not bs.settings_panel.visible,"Esc escaped the intro")
	_check(bs.enemy._flight.transform==Transform2D.IDENTITY and bs.atk_badge.get_parent().visible,"Intro rig/HUD left displaced")
	var ids := bosses + ["dijiang","fox","gudiao","gudiaoElite","fei"]
	var ends := [0]
	fx.finished.connect(func(): ends[0] += 1)
	for id in ids:
		var s := ShanhaiSetup.create_battle({"enemyId":id,"seed":701})
		var frozen := JSON.stringify(s)
		bs._refresh_all(s)
		_check(bs.mechanism_btn.visible and bs.mechanism_btn.text=="机制" and not bs.mechanism_btn.get_global_rect().intersects(bs.enemy_hp_bar.get_global_rect()),"Mechanism hit area "+id)
		bs.mechanism_btn.pressed.emit()
		await get_tree().process_frame
		_check(bs._modal_root != null and bs._modal_root.find_children("*","Label",true,false).any(func(l): return l.text.contains(DataDB.enemies[id].title)),"Missing rules modal "+id)
		_check(bs._modal_root.get_child(1).get_rect().end.y<1080,"Mechanism modal too tall "+id)
		bs._unhandled_input(esc)
		_check(bs._modal_root == null and not bs.settings_panel.visible,"Rules modal would not close "+id)
		var line: String = BossDrama.BOSS_RULE_TAGS[id]
		_check(line.length()>0 and line.length()<=26,"Rule exceeds 26 characters "+id)
		var count := bs.vfx._ui.get_child_count()
		fx.play_intro(id,s)
		fx.set_process(false)
		fx._process(.32*fx._duration)
		_check(fx.visible and not fx._quick and bs.enemy._flight.transform != Transform2D.IDENTITY,"No distinct actor pose "+id)
		await get_tree().process_frame
		fx._process(.17*fx._duration)
		if id=="xingtian":
			_check(fx._impact.visible and fx._impact_frames==2 and bs.cam_rig.trauma>.8,"First axe impact")
			_check(machine.body_doubled() and machine._drums[0].window.rotation!=0. and machine._drums[0].mat.get_shader_parameter("fracture")==1.,"Axe fracture or ×2 missing")
			_check(fx._caption==BossMechanicFx.SEVER and fx._target.distance_to(bs.vfx.ui_point(machine.get_reel_window_center_world(0)))<1.,"Axe missed head")
			fx._process(.01)
			_check(fx._impact.visible and fx._impact_frames==1,"Lost second frame")
			fx._process(.01)
			_check(not fx._impact.visible,"Impact exceeded two frames")
		if id=="dijiang": _check(machine._drums[0].seal=="蔽","Opening mist never swept a reel")
		await get_tree().process_frame
		fx._process(.21*fx._duration)
		await get_tree().process_frame
		fx._process(fx._duration)
		_check(not fx._skipped and not fx.visible and not fx.is_processing_input() and bs.enemy._flight.transform==Transform2D.IDENTITY,"Timed intro did not settle "+id)
		if id=="dijiang": _check(machine._drums.all(func(d): return d.seal=="" and d.blind==0.),"Odd opening retained blind")
		for input in [click,space,esc]:
			fx.play_intro(id,s)
			if input==space: fx._process(.49*fx._duration)
			get_viewport().push_input(input,true)
			_check(fx._skipped and not fx.visible and not fx.is_processing() and not fx._impact.visible and not bs.director.busy,"Skip failed "+id)
			_check(bs.enemy._flight.transform==Transform2D.IDENTITY and bs.enemy._ground==Vector2.ZERO and bs.cam_rig.trauma==0.,"Skip pose residue "+id)
			_check(machine._drums[0].damaged==(id=="xingtian") and bs.vfx._ui.get_child_count()==count and fx.get_child_count()==1,"Stale state or leaked effect "+id)
		_check(JSON.stringify(s)==frozen,"Intro mutated combat "+id)
	_check(ends[0]==4*ids.size(),"Intro finish count")
	await _check_m3_turns(bs)
	await _check_m3_modes(bs)
	bs.queue_free()
	await get_tree().process_frame
	print("M3: ",_checks-baseline," checks · ",bosses.size()," bosses · ",ids.size()," enemy IDs")

func _check_m3_modes(bs: BattleScene) -> void:
	var fx := bs.boss_fx
	var m := bs.slot_machine
	var s := ShanhaiSetup.create_battle({"enemyId":"dijiang","seed":55})
	ShanhaiSetup.begin_turn(s)
	bs._refresh_all(s)
	for mode in [[3,false,1.],[2,false,1.],[1,false,1.],[1,true,1.],[0,false,1.],[3,false,4.]]:
		SaveManager.test_depth_quality = mode[0]
		SaveManager.prefs.simple = mode[1]
		SaveManager.prefs.speed = mode[2]
		bs.apply_depth_settings()
		var fast: bool = mode[0]==0 or mode[1] or mode[2]==4.
		fx.play_intro("dijiang",s)
		_check(fx._quick==fast and (not fast or fx._duration<=.6),"FX duration "+str(mode))
		fx._process(.61 if fast else .26)
		if fast: _check(not fx.visible and bs.enemy._flight.transform==Transform2D.IDENTITY,"Fast version stalled")
		else: fx.skip()
		_check(m._drums.all(func(d): return d.seal=="蔽" and d.mat.get_shader_parameter("blind")==1.),"Lost real blind on skip")
		_check(m._drums[0].mat.get_shader_parameter("blind_quality")==(0 if mode[1] else mini(2,mode[0])),"Wrong fog tier")
		_check(m._rule_strip.text==SlotMachine.BLIND_RULE and m._rule_strip.visible,"Missing blind instructions")
		await get_tree().process_frame
	SaveManager.test_depth_quality = 3
	SaveManager.prefs.speed = 1.
	bs.apply_depth_settings()

func _check_m3_turns(bs: BattleScene) -> void:
	var fx := bs.boss_fx
	var m := bs.slot_machine
	var cues := []
	fx.finished.connect(func(): cues.append(fx._cue))
	var s := ShanhaiSetup.create_battle({"enemyId":"xingtian","deck":["repair","repair","repair"]})
	bs._refresh_all(s)
	var head := m._drums[0]
	var saved_hit: Rect2 = head.hit.get_rect()
	m.set_axis_damaged(0,false,true)
	_check(head.shock==1. and not head.damaged,"No chain break on repair")
	m._process(.48)
	_check(not m.body_doubled() and head.window.rotation==0. and head.mat.get_shader_parameter("fracture")==0. and head.hit.get_rect()==saved_hit,"Reforge moved hit or left fracture")
	m.set_axis_damaged(0,true,false)
	var repair := ShanhaiCombatReducer.reduce(s,{"type":"card","index":0})
	_check(repair.changed and repair.state.reels[0].brokenTurns==0,"Real opening repair rejected")
	await bs.director.play_events(repair.state,repair.events)
	_check(cues.has("repair") and not head.damaged and head.window.rotation==0. and not bs.director.busy,"Repair event did not restore head")
	var staged: Dictionary = repair.state.duplicate(true)
	staged.stage = 2
	staged.enemyShield = 80
	await bs.director.play_events(staged,[{"type":"stage"}])
	_check(cues.has("armor") and bs.enemy.shield_amount()==80 and not head.damaged,"Armor caused a spurious fracture")
	for n in [4,8]:
		var st := ShanhaiSetup.create_battle({"enemyId":"xingtian","maxHp":999})
		st.turn = n
		st.phase = "modify"
		st.reels[0].brokenTurns = 0
		st.enemyMaxHp = 99999
		st.enemyHp = 99999
		ShanhaiSetup.set_intent(st)
		var countered := ShanhaiCombatReducer.reduce(st,{"type":"attack"})
		_check(ShanhaiClash.matchup(st).interrupted and countered.state.reels[0].brokenTurns==0,"Double metal should prevent sever")
		st.reels[2].currentIndex = 2 # Swap the metal claw for a fish.
		bs._refresh_all(st)
		var result := ShanhaiCombatReducer.reduce(st,{"type":"attack"})
		_check(result.changed and result.state.reels[0].brokenTurns==1,"Repeat sever fixture "+str(n))
		await bs.director.play_events(result.state,[result.events[-1]])
		_check(cues[-1]=="sever" and m._drums[0].damaged,"Missing repeat sever "+str(n))
		st = result.state.duplicate(true)
		st.phase = "modify"
		bs._refresh_all(st)
		result = ShanhaiCombatReducer.reduce(st,{"type":"attack"})
		await bs.director.play_events(result.state,[result.events[-1]])
		_check(cues[-1]=="repair" and not m._drums[0].damaged,"Missing timed recovery")
	var blind := ShanhaiSetup.create_battle({"enemyId":"dijiang","maxHp":999})
	bs._refresh_all(blind)
	var even := blind.duplicate(true)
	ShanhaiSetup.begin_turn(even)
	await bs.director.play_events(even,[{"type":"turn"}])
	_check(cues[-1]=="blind" and m._rule_strip.visible,"Even turn did not sweep")
	var clock: float = m._drums[0].mat.get_shader_parameter("time_sec")
	m._process(.1)
	_check(m._drums[0].mat.get_shader_parameter("time_sec")!=clock,"Stationary blind stopped flowing")
	SaveManager.prefs.speed = 4.
	var spin := ShanhaiCombatReducer.reduce(even,{"type":"spin"})
	await bs.director.play_events(spin.state,spin.events)
	for d in m._drums:
		var col: Color = InkTheme.elem_colors(ShanhaiEvaluator.current_part(d.reel).element)[2]
		_check(d.mat.get_shader_parameter("blind_elem_hint")==Vector3(col.r,col.g,col.b) and d.seal=="蔽","Wrong stopped element "+str(d.index))
	var odd := ShanhaiCombatReducer.reduce(spin.state,{"type":"attack"})
	bs.director.play_events(odd.state,odd.events)
	_check(m._drums[0].seal=="" and not m._rule_strip.visible,"Strike did not lift blind")
	m._process(.04)
	_check(m._drums[0].blind>0. and m._drums[0].blind<1.,"Veil did not dissipate")
	if bs.director.busy: await bs.director.playback_finished
	_check(m._drums.all(func(d): return d.blind==0. and d.mat.get_shader_parameter("blind_elem_hint")==Vector3.ZERO) and bs.state==odd.state,"Blind persisted after attack")
	SaveManager.prefs.speed = 1.
	for id in ["gudiao","gudiaoElite","fei","fox","gonggong"]:
		var st := ShanhaiSetup.create_battle({"enemyId":id,"maxHp":999})
		if id.begins_with("gudiao"): ShanhaiSetup.begin_turn(st)
		st.phase = "modify"
		st.enemyHp = 9999
		st.enemyMaxHp = 9999
		if id=="fei":
			for r in st.reels:
				r.slots[0].partId = "rock"
		bs._refresh_all(st)
		var result := ShanhaiCombatReducer.reduce(st,{"type":"attack"})
		var subset: Array = result.events.filter(func(ev): return ev.type in ["charm","land","turn"] or ev.get("text")=="天倾")
		var saved := JSON.stringify(result)
		cues.clear()
		await bs.director.play_events(result.state,subset)
		var expected := "charm" if id=="fox" else ("reverse" if id=="gonggong" else "rot")
		_check(cues==[expected] and JSON.stringify(result)==saved,"Missing or mutated "+id+" event "+str(cues))
		if id=="fox": _check(m._fox_axis==ShanhaiClash.fox_move(result.state).reel,"Fox target stale")
		if id=="gonggong": _check(m._reverse and "逆序" in m._rule_strip.text,"Wrong tide")
	var law := Shots._lineup(["fuzhuHead","horse","fish"],1,"luwu").battle as Dictionary
	law.law = "shield"
	law.spell.shield = 80
	bs._refresh_all(law)
	_check(bs.preview.lawMet and m._law_progress==1. and "/60" in m._rule_strip.text,"Shield edict progress")
	fx.play_cue("luwu",law,"law",1.)
	fx._process(.38)
	await get_tree().process_frame
	fx.skip()
	law.law = "cycle"
	bs._refresh_all(law)
	_check("/3" in m._rule_strip.text and m._law_progress<1.,"Wrong cycle edict")
	var good: Dictionary = Shots._lineup(["fuzhuHead","horse","fish"],1,"qiongqi").battle
	bs._refresh_all(good)
	_check(m._verdict=="善","Auspicious preview")
	good.reels[0].slots[0].partId = "ghost"
	bs._refresh_all(good)
	_check(m._verdict=="恶","Eldritch preview")
	var feast := ShanhaiSetup.create_battle({"enemyId":"taotie"})
	feast.previousLocks = [feast.reels[0].slots[0].uid]
	bs._refresh_all(feast)
	_check(m._drums[0].warning=="再锁被吞","Missing repeated-lock warning")
	feast.captive[feast.previousLocks[0]] = 250
	feast.captive[feast.reels[1].slots[1].uid] = 212
	bs._refresh_all(feast)
	_check("250" in m._drums[0].captive,"Missing captive UID")
	_check(EventDirector._captive_axes({},feast,"吞槽")==[0,1] and m._drums[1].strip.captive.size()==2,"Multi-slot feast lost a UID")
	_check(EventDirector._captive_axes(feast.captive,ShanhaiSetup.create_battle({"enemyId":"taotie"}),"归还")==[0,1],"Multi-slot return lost a UID")
	await get_tree().process_frame
	var sun := ShanhaiSetup.create_battle({"enemyId":"zhuyin"})
	bs._refresh_all(sun)
	var day := ShanhaiCombatReducer.reduce(sun,{"type":"spin"})
	bs.director.play_events(day.state,day.events)
	_check(m._day and m._flip>0. and "昼" in m._rule_strip.text,"Daylight failed to turn")
	await bs.director.playback_finished
	_check(m._flip==0. and bs.stage._paint.get_shader_parameter("eclipse")==0.,"Daylight did not settle")
	var mirror := ShanhaiSetup.create_battle({"enemyId":"chaos","trial":12})
	bs._refresh_all(mirror)
	for level in [2,3]:
		var next := mirror.duplicate(true)
		next.stage = level
		next.memorized = ["fuzhu"]
		next.shadow = next.reels.duplicate(true)
		await bs.director.play_events(next,[{"type":"stage"}])
		_check(cues[-1]=="mirror" and ("开镜" if level==2 else "双镜") in m._rule_strip.text and "夫诸" in m._rule_strip.text,"Wrong mirror stage")
		mirror = next

func _page_text(page: JourneyScene) -> Array:
	return page.ui_root.find_children("*","Control",true,false).filter(func(c): return c is Label or c is Button).map(func(c): return c.text)

func _page_button(page: JourneyScene, prefix: String) -> Button:
	for b in page.ui_root.find_children("*","Button",true,false):
		if b.text.begins_with(prefix): return b
	_check(false,"Missing action "+prefix)
	return null

func _page_widgets(page: JourneyScene) -> Array:
	return page.ui_root.find_children("*","Control",true,false).filter(func(c): return c is InkCardWidget or c is InkPartTile)

func _journey_page(page: JourneyScene, scene: String) -> Dictionary:
	var j := Shots._journey_fixture(scene)
	var original := JSON.stringify(j)
	page.journey = j
	page._render_current()
	await get_tree().process_frame
	await get_tree().process_frame
	_check(JSON.stringify(j)==original,"Preview mutated "+scene)
	for control in page.ui_root.find_children("*","Control",true,false):
		if control is Button or control is Label or control is InkCardWidget or control is InkPartTile:
			_check(Rect2(0,0,1920,1080).encloses(control.get_global_rect()),"Page overflow %s %s" % [scene,control.name])
	if scene in JourneyScene.LANDMARKS:
		for layer in ["Distant","Subject"]:
			var img := page.ui_root.find_child(layer,true,false) as TextureRect
			var name := "bg" if layer=="Distant" else "fg"
			_check(img!=null and img.texture!=null and img.texture.get_size()==Vector2(1280,460) and img.texture==JourneyScene._landmark(scene,name),"Layer "+scene+"/"+name)
	return j

func _check_m4() -> void:
	var baseline := _checks
	SaveManager.prefs.merge({"simple":false,"speed":1.},true)
	SaveManager.test_depth_quality = 3
	SceneRouter.current_payload = {"journey":Shots._journey_fixture("map")}
	var page := preload("res://scenes/journey/journey_scene.tscn").instantiate() as JourneyScene
	add_child(page)
	await _check_journey_map(page)
	await _check_spoils(page)
	await _check_rest(page)
	await _check_shrines(page)
	# Simulate absent optional imports without renaming any on-disk art.
	var cached := DataDB._tex_cache.duplicate()
	for layer in ["bg","fg","icon"]:
		DataDB._tex_cache["res://assets/depth/journey/rest_pine/"+layer+".png"] = null
	SaveManager.test_depth_quality = 0
	var j := await _journey_page(page,"map")
	_check(page.ui_root.find_child("Fallback",true,false)!=null,"Missing standee fallback")
	j.scene = "rest"
	page._render_current()
	await get_tree().process_frame
	_check(page.ui_root.find_child("Fallback",true,false)!=null and not page._moving(),"Static rest fallback")
	DataDB._tex_cache = cached
	page.queue_free()
	await get_tree().process_frame
	print("M4 CHECKS: ",_checks-baseline)

func _check_journey_map(page: JourneyScene) -> void:
	var j := await _journey_page(page,"map")
	var seen := {}
	var motion := InputEventMouseMotion.new()
	for act in range(1,5):
		if act!=1:
			j.act = act
			j.map = ShanhaiJourney.generate_act_map(2026,act)
			j.step = 0
			page._render_current()
			await get_tree().process_frame
		var stations := page.ui_root.find_children("Station*","Button",true,false)
		_check(stations.size()==j.map.size() and stations[0].get_parent().planes.size()==3,"Map layers and station count")
		for i in stations.size():
			var hit := stations[i] as Button
			var nd: Dictionary = j.map[i]
			var img := hit.find_child("Standee",true,false) as TextureRect
			var expected := DataDB.enemy_texture(nd.enemyId) if nd.has("enemyId") else JourneyScene._landmark(nd.kind,"icon")
			_check(img!=null and expected!=null and img.texture==expected,"Map art "+nd.id)
			if not nd.has("enemyId"):
				seen[nd.kind] = true
				_check(expected.get_size()==Vector2(512,512),"Icon dimensions "+nd.kind)
			_check(hit.disabled==(i!=j.step) and (hit.find_child("CurrentRing",true,false)!=null)==(i==j.step),"Reachable "+nd.id)
			_check(is_equal_approx(img.size.x,136.*{"boss":1.35,"elite":1.15}.get(nd.kind,1.)),"Standee size "+nd.id)
			if nd.cleared:
				_check(img.material.get_shader_parameter("saturation_boost")<.3 and hit.find_children("*","Label",true,false).any(func(l): return l.text=="已过"),"Cleared "+nd.id)
			if i: _check(not hit.get_rect().intersects(stations[i-1].get_rect()),"Station hit overlap "+nd.id)
			motion.position = hit.get_global_rect().get_center()
			get_viewport().push_input(motion,true)
			await get_tree().process_frame
			_check(is_instance_valid(page._info) and Rect2(0,0,1920,1080).encloses(page._info.get_global_rect()) and page._info.get_child(-1).text.length()>0,"Hover "+nd.id)
			_check(page._info!=null and Rect2(0,0,512,262).encloses(page._info.get_child(-1).get_rect()),"Intel overflow "+nd.id)
			motion.position = Vector2(60,120)
			get_viewport().push_input(motion,true)
			_check(page._info==null,"Tooltip dismissal "+nd.id)
	_check(seen.size()==5,"Five landmark families")
	for id in DataDB.enemies:
		_check(DataDB.enemy_texture(id)!=null,"Enemy portrait missing "+id)

func _check_spoils(page: JourneyScene) -> void:
	var j := await _journey_page(page,"reward")
	var widgets := _page_widgets(page)
	var cards := widgets.filter(func(w): return w is InkCardWidget)
	var tiles := widgets.filter(func(w): return w is InkPartTile)
	_check(cards.size()==3 and tiles.size()==3 and page.ui_root.find_children("*","SubViewport",true,false).size()==3,"Reward 3 + 3, no tile viewports")
	for i in 3:
		var card := cards[i] as InkCardWidget
		var tile := tiles[i] as InkPartTile
		_check(card.face.art==DataDB.card_texture(j.rewards.cards[i]) and card.face.art!=null and card.size==Vector2(210,294) and card.mat.get_shader_parameter("edge_layers")==3,"Full reward card")
		_check(tile.art!=null and tile.art==DataDB.part_texture(j.rewards.parts[i]) and tile.size==InkPartTile.FULL and not tile._description.is_empty(),"Full reward tile")
		for other in widgets:
			if other!=card: _check(not card.get_global_rect().intersects(other.get_global_rect()),"Reward card overlap")
			if other!=tile: _check(not tile.get_global_rect().intersects(other.get_global_rect()),"Reward tile overlap")
	var relic := page.ui_root.find_child("Relic",true,false) as TextureRect
	_check(relic.texture==DataDB.item_texture("taiji") and DataDB.relics.taiji.description in _page_text(page),"Relic preview")
	var old_gold := int(j.gold)
	var deck_size := j.battle.deck.size() as int
	cards[1].card_pressed.emit("triple")
	cards[0].card_pressed.emit("nudge")
	tiles[0].pressed.emit()
	_check(page._busy and cards[1]._collecting and _page_button(page,"收讫").disabled,"Flight locks pending choices")
	await get_tree().create_timer(.55).timeout
	_check(j.battle.deck.size()==deck_size+1 and j.battle.deck.back()=="triple" and "已入册 · 三头六臂" in _page_text(page),"Single card arrival and seal")
	var slots: Array = j.battle.reels[0].slots
	var count := slots.size()
	tiles = _page_widgets(page).filter(func(w): return w is InkPartTile)
	tiles[0].pressed.emit()
	tiles[1].pressed.emit()
	await get_tree().create_timer(.43).timeout
	_check(slots.size()==count+1 and slots.back().partId=="fuzhuHead" and ("已镌刻 · "+DataDB.parts.fuzhuHead.name) in _page_text(page),"Part in correct reel")
	_check(j.gold==old_gold and "taiji" not in j.battle.relics,"Early spoils credit")
	_page_button(page,"收讫").pressed.emit()
	page._continue_reward()
	_check(j.scene=="map" and j.step==1 and j.gold==old_gold+42 and j.battle.relics.count("taiji")==1,"Reward settlement once")
	j = Shots._journey_fixture("reward")
	j.rewards.parts[2] = "plume"
	j.rewards.relic = ""
	page.journey = j
	page._render_current()
	await get_tree().process_frame
	var wing := _page_widgets(page).back() as InkPartTile
	_check(wing.part_id=="plume" and not wing.opts.interactive and page.ui_root.find_child("Relic",true,false)==null,"Absent axis must not consume a reward")
	_check(j.rewards.parts.size()==3 and not j.rewards.has("chosenPart"),"Unengraved bone remains available")

func _check_rest(page: JourneyScene) -> void:
	var j := await _journey_page(page,"rest")
	var labels := _page_text(page)
	_check("36 / 95" in labels and "+38" in labels and "74 / 95" in labels,"Rest 36 + 38 = 74")
	var start := page.ui_root.find_child("CurrentHP",true,false) as ColorRect
	var preview := page.ui_root.find_child("Recovery",true,false) as ColorRect
	_check(is_equal_approx(start.size.x,1124.*36/95) and is_equal_approx(preview.size.x,1124.*38/95) and is_equal_approx(start.get_rect().end.x,preview.position.x),"Two-tone HP geometry")
	var heal := _page_button(page,"吐纳调息")
	heal.pressed.emit()
	heal.pressed.emit()
	await get_tree().create_timer(.18).timeout
	_check(heal.disabled and j.scene=="rest" and start.size.x>1124.*36/95 and start.size.x<1124.*74/95,"Heal in progress")
	await get_tree().create_timer(.37).timeout
	_check(j.battle.hp==74 and j.scene=="map" and j.step==8,"Heal completion advances once")
	for hp in [91,95]:
		j.scene = "rest"
		j.battle.hp = hp
		page._render_current()
		await get_tree().process_frame
		_check(("+%d" % (95-hp)) in _page_text(page) and "95 / 95" in _page_text(page),"Rest overflow "+str(hp))

func _check_shrines(page: JourneyScene) -> void:
	var j := await _journey_page(page,"forge")
	var pair := _page_widgets(page)
	_check(pair.size()==2 and pair[0].face.art!=null and pair[1].face.art!=null and pair[1]._card_id==pair[0]._card_id+"+","Forge comparison")
	var pick := _page_button(page,DataDB.cards.gather.name)
	pick.button_pressed = true
	pick.pressed.emit()
	_check(pair[0]._card_id=="gather" and pair[1]._card_id=="gather+","Changing forge selection")
	_page_button(page,"确认淬炼").pressed.emit()
	_check(j.battle.deck.count("gather+")==1 and j.step==3,"Upgrade exactly one copy")
	j.scene = "forge"
	j.battle.deck = ["nudge+","triple+"]
	page._render_current()
	await get_tree().process_frame
	_check(_page_widgets(page).is_empty() and _page_button(page,"确认淬炼").disabled,"No empty upgrade viewports")
	_page_button(page,"暂不淬炼").pressed.emit()
	_check(j.scene=="map","Can leave a completed forge")
	j = await _journey_page(page,"market")
	_check(_page_widgets(page)[0]._card_id=="triple" and page.ui_root.find_child("Lingzhi",true,false).texture!=null and "气血 36 / 95 → 66 / 95" in _page_text(page),"Market stock + heal")
	var purse := int(j.gold)
	_page_button(page,"购买灵芝").pressed.emit()
	await get_tree().process_frame
	_check(j.battle.hp==66 and j.gold==purse-30 and "气血 66 / 95 → 95 / 95" in _page_text(page),"Market refresh and overflow")
	_check(_page_button(page,"秘传残卷").disabled and _page_button(page,"购买灵芝").disabled,"Market affordability")
	j.gold = 40
	page._render_current()
	await get_tree().process_frame
	_page_button(page,"秘传残卷").pressed.emit()
	_check(j.gold==0 and j.battle.deck.back()=="triple","Buy triple for 40")
	j = await _journey_page(page,"event")
	_check("36 / 95 → 30 / 95" in _page_button(page,"取铜符").text and "36 / 95 → 51 / 105" in _page_button(page,"饮灵酿").text,"Event choice projection")
	_page_button(page,"饮灵酿").pressed.emit()
	_check(j.battle.hp==51 and j.battle.maxHp==105,"Event cap before healing")
	j.scene = "event"
	j.battle.hp = 1
	page._render_current()
	await get_tree().process_frame
	var token := _page_button(page,"取铜符")
	_check("1 / 105 → 1 / 105" in token.text,"Cannot die taking the token")
	token.pressed.emit()
	_check(j.battle.hp==1 and j.gold==purse+40,"Token credit and HP floor")
	j = await _journey_page(page,"altar")
	_check("36 / 95 → 60 / 95" in _page_button(page,"祈灵疗愈").text,"Altar preview")
	_page_button(page,"祈灵疗愈").pressed.emit()
	_check(j.battle.hp==60 and j.scene=="map","Altar heal")
	j.scene = "altar"
	for axis in ["wing","aura"]:
		var reel := ShanhaiSetup.start_reel(axis,DataDB.initial_slots[axis])
		reel.unlocked = false
		j.battle.reels.append(reel)
	page._render_current()
	await get_tree().process_frame
	_page_button(page,"启封 · 翼轴").pressed.emit()
	_check(j.battle.reels[3].unlocked and not j.battle.reels[4].unlocked and j.battle.hp==60,"Altar unseals only the selected reel")
