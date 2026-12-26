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
	for shader in ["bronze_stack","cabinet_metal","reel_cylinder","ink_cel_character","xuan_paper_grain","ink_fog_layer","ink_smear_trail","ink_impact_frame","shockwave_distort","ink_ribbon"]:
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
	await _check_playback(bs)
	bs.queue_free()
	await get_tree().process_frame
	_check_beast()
	await _check_effects()
	await _check_pilots()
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
