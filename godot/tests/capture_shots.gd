extends Node

## Run with Vulkan for PNGs. With --headless, the same fixtures and geometry assertions run without readback.
const PILOT := ["qiongqiHead", "dragon", "thunderTail", "plume", "thunder"]
const BATTLE := "res://scenes/battle/battle_scene.tscn"
const JOURNEY := "res://scenes/journey/journey_scene.tscn"
var _current: Node
var _gpu := false
var _count := 0
var _errors := 0
var _out_dir := ""
var _suite := "base"

func _ready() -> void:
	SaveManager.begin_test()
	process_mode = Node.PROCESS_MODE_ALWAYS
	_gpu = DisplayServer.get_name() != "headless"
	_out_dir = ProjectSettings.globalize_path("res://screenshots")
	for arg in OS.get_cmdline_user_args():
		if arg.begins_with("--out="): _out_dir = ProjectSettings.globalize_path(arg.trim_prefix("--out="))
		if arg.begins_with("--suite="): _suite = arg.get_slice("=", 1)
		if arg.begins_with("--depth-quality="): _check(SaveManager.test_depth_quality >= 0, "Invalid depth quality")
	_check(_suite in ["base", "depth", "all"], "Invalid suite")
	if _errors:
		get_tree().quit(1)
		return
	if SaveManager.test_depth_quality < 0:
		SaveManager.test_depth_quality = InkDepth.Quality.OFF if _suite == "base" else InkDepth.Quality.HIGH
	if _gpu: DirAccess.make_dir_recursive_absolute(_out_dir)
	get_tree().create_timer(140.,true,false,true).timeout.connect(func():
		push_error("capture_shots timeout")
		get_tree().quit(2))
	get_tree().root.gui_disable_input = true
	SaveManager.prefs.merge({"mute":true,"speed":1.,"shake":1.,"simple":false,"full_cinematic":true},true)
	AudioDirector.apply_prefs()
	AudioDirector.process_mode = Node.PROCESS_MODE_ALWAYS
	get_tree().paused = true
	call_deferred("_run_all")

func _check(ok: bool, message: String) -> void:
	if not ok:
		push_error(message)
		_errors += 1

func _wait_frames(n: int) -> void:
	for i in n:
		if _gpu: await RenderingServer.frame_post_draw
		else: await get_tree().process_frame

# Fixed time sampling, independent of monitor refresh, PNG encoding cost and first-use shader compilation.
func _step(seconds: float) -> void:
	var ticks := maxi(1,ceili(seconds*60.))
	var dt := seconds/ticks
	for i in ticks:
		_tick(_current,dt)
		for tw in get_tree().get_processed_tweens():
			if tw.is_valid(): tw.custom_step(dt)

func _tick(node: Node,dt: float) -> void:
	if node.is_queued_for_deletion(): return
	if node.get_script() and node.is_processing() and node.has_method("_process"):
		node.call("_process",dt)
	for child in node.get_children(): _tick(child,dt)

func _mount(path: String,payload: Dictionary = {}) -> Node:
	if is_instance_valid(_current):
		_current.queue_free()
		await _wait_frames(2)
	SceneRouter.current_payload = payload
	_current = (load(path) as PackedScene).instantiate()
	_current.process_mode = Node.PROCESS_MODE_PAUSABLE
	get_tree().root.add_child(_current)
	if _current is BattleScene:
		_current.beast._rng.seed = 20261226
		_current.enemy._rng.seed = 20261226
		_current.cam_rig.set_test_view(0, 0)
	await _wait_frames(3)
	_step(.32)
	await _wait_frames(2)
	return _current

func _save_shot(filename: String) -> void:
	await _wait_frames(1 if "impact_frame" in filename else 3)
	if _gpu:
		var img := get_viewport().get_texture().get_image()
		_check(img != null and not img.is_empty(),filename+" missing viewport")
		if img == null or img.is_empty(): return
		_check(img.get_size() == Vector2i(get_viewport().get_texture().get_size()), filename+" incomplete framebuffer")
		if img.get_format() in [Image.FORMAT_RGBAH,Image.FORMAT_RGBH,Image.FORMAT_RGBAF,Image.FORMAT_RGBF,Image.FORMAT_RGBE9995]:
			img.convert(Image.FORMAT_RGBA8)
			img.linear_to_srgb()
		_check(img.save_png(_out_dir.path_join(filename))==OK,"Could not save "+filename)
		print("SAVED SHOT: ",filename," ",img.get_size())
	else:
		print("CHECKED SCENE: ",filename)
	_count += 1

static func _make_fuzhu_battle() -> Dictionary:
	var j := ShanhaiJourney.create_journey({"mode": "sandbox", "seed": 143, "machineId": "bronze"})
	var b: Dictionary = j["battle"]
	b["phase"] = "modify"
	b["spinsLeft"] = 2
	b["energy"] = 3
	b["maxEnergy"] = 3
	b["shield"] = 28
	b["enemyShield"] = 24
	b["relics"] = ["stone", "sundial", "oil"]
	# Match the live head, body and tail recipe.
	b["reels"][0]["slots"][0] = ShanhaiSetup.make_slot("fz-h", "fuzhuHead")
	b["reels"][0]["currentIndex"] = 0
	b["reels"][1]["slots"][0] = ShanhaiSetup.make_slot("fz-b", "horse")
	b["reels"][1]["currentIndex"] = 0
	b["reels"][2]["slots"][0] = ShanhaiSetup.make_slot("fz-t", "fish")
	b["reels"][2]["currentIndex"] = 0
	b["hand"] = ["triple", "graft", "eclipse", "nudge", "pick", "wild"]
	b["costs"] = [1, 1, 1, 1, 1, 1]
	j["battle"] = b
	j["act"] = 1
	return j

static func _make_5reel_12card_battle() -> Dictionary:
	var j := ShanhaiJourney.create_journey({"mode": "campaign", "seed": 777, "machineId": "kunlun"})
	j["act"] = 2
	var b: Dictionary = j["battle"]
	b["phase"] = "modify"
	b["spinsLeft"] = 1
	b["energy"] = 4
	b["maxEnergy"] = 4
	b["enemyId"] = "taotie"
	b["enemyHp"] = 280
	b["enemyMaxHp"] = 320
	b["enemyShield"] = 40
	b["shield"] = 36
	b["relics"] = ["stone", "sundial", "mill", "oil"]
	return _fill_five(j)

static func _make_bronze_five() -> Dictionary:
	var j := ShanhaiJourney.create_journey({"mode": "campaign", "seed": 777, "machineId": "bronze"})
	j.battle.phase = "modify"
	j.battle.spinsLeft = 1
	j.battle.energy = 4
	return _fill_five(j)

static func _fill_five(j: Dictionary) -> Dictionary:
	var b: Dictionary = j.battle
	var axes := ["head", "body", "tail", "wing", "aura"]
	var parts := PILOT
	while b["reels"].size() < 5:
		var ai: int = b["reels"].size()
		b["reels"].append(ShanhaiSetup.start_reel(axes[ai], ["plume","swift","wings","dijiangWing"] if ai==3 else ["thunder","drought","night","meteor"]))
	for i in range(5):
		b["reels"][i]["unlocked"] = true
		if b["reels"][i]["slots"].is_empty():
			b["reels"][i]["slots"].append(ShanhaiSetup.make_slot("r5-" + str(i), parts[i]))
		else:
			b["reels"][i]["slots"][0] = ShanhaiSetup.make_slot("r5-" + str(i), parts[i])
		b["reels"][i]["currentIndex"] = 0
	b["reels"][0]["locked"] = true
	b["reels"][1]["slots"][0]["enchant"] = "crimson_gold"
	b["hand"] = ["triple", "graft", "eclipse", "ransom", "nudge", "pick", "wild", "tempest", "bind", "gather", "marrow", "respin+"]
	b["costs"] = [1, 1, 1, 1, 0, 1, 1, 2, 1, 1, 0, 1]
	j["battle"] = b
	return j


func _battle(j: Dictionary) -> BattleScene:
	var bs := await _mount(BATTLE,{"journey":j,"skip_intro":true}) as BattleScene
	_check(bs.hand_fan._card_nodes.size()==j["battle"]["hand"].size(),"Incomplete fan")
	_check_hand(bs)
	var plate_end := 0.
	for badge in [bs.atk_badge,bs.shd_badge,bs.mult_badge]:
		var rect: Rect2 = badge.get_global_rect()
		_check(rect.position.x>=plate_end and rect.end.y<444,"Overlapping combat seal")
		plate_end = rect.end.x
	var previous := 0.
	for drum in bs.slot_machine._drums:
		_check(drum.rect.position.x>previous and drum.rect.end.x<1605,"Reel overlap")
		previous = drum.rect.end.x
		_check(drum.vp.size.y==1100,"Strip must contain five rows")
	return bs

func _check_hand(bs: BattleScene) -> void:
	for card in bs.hand_fan._card_nodes:
		var h: Control = card.holder
		var vp := h.get_child(1) as SubViewport
		_check(vp.size==Vector2i(300,420),"Incorrect card supersampling")
		for corner in [Vector2.ZERO,Vector2(h.size.x,0),h.size,Vector2(0,h.size.y)]:
			var p: Vector2 = h.get_global_transform()*corner
			_check(p.y<1080 and p.y>784 and p.x>145 and p.x<1646,"Card outside desk "+str(p))

static func _lineup(parts: Array, volume: int, foe: String = "xingxing") -> Dictionary:
	var j := _make_fuzhu_battle()
	j["act"] = volume
	var b: Dictionary = j["battle"]
	b["enemyId"] = foe
	var def: Dictionary = DataDB.enemies[foe]
	b["enemyHp"] = def["hp"]
	b["enemyMaxHp"] = def["hp"]
	var intent: Dictionary = def["intents"][0]
	b["intent"] = {"name":intent.get("name","蓄势"),"attack":int(intent.get("damage",0)),"shield":int(intent.get("shield",0))}
	for i in parts.size():
		b["reels"][i]["slots"][0] = ShanhaiSetup.make_slot("shot-"+str(i),parts[i])
	return j

func _attack_frame(bs: BattleScene, id: String, el: String, melee: bool) -> void:
	bs.tutorial_lbl.hide()
	_check(str(bs.preview.formation.get("recipeId",""))==id,"Mismatched recipe "+id)
	var hit := bs.vfx.to_local(bs.enemy.get_hit_center_world())
	var attack := bs.director.attack_fx
	bs.stage.set_dim(.25,.1)
	if melee:
		bs.beast.perform_dash_strike(bs.enemy.position.x-264,34.)
		_step(InkDash.CONTACT+.001)
		_check(absf(bs.beast.dash.offset.x-700)<.1 and bs.beast._smear_layer.get_child_count()==4,"Dash did not reach contact with four imprints")
		bs.beast.set_process(false)
	elif id!="": bs.beast.trigger_roar()
	var start := bs.vfx.to_local(bs.beast.get_muzzle_world())
	attack.cast(id,el,start,hit,1.,melee)
	if not melee: _step(.10 if el=="thunder" else (.285 if el=="fire" else .145))
	attack.impact(hit,el,int(bs.preview.get("hpDamage",0)),1.,true)
	_step(.123)

func _run_all() -> void:
	for filename in DirAccess.get_files_at("res://shaders"):
		if filename.ends_with(".gdshader"):
			var shader := load("res://shaders/"+filename) as Shader
			shader.get_shader_uniform_list()
	var expected := 0
	if _suite in ["base", "all"]:
		expected += 14
		await _run_base()
	if _suite in ["depth", "all"]:
		expected += 50
		get_tree().paused = true
		SaveManager.prefs.merge({"speed":1., "simple":false}, true)
		await _run_depth()
	get_tree().paused = false
	if is_instance_valid(_current): _current.queue_free()
	await stop_audio()
	print("CAPTURE RESULT: ",_count," ", "PNGs" if _gpu else "headless scene checks",", ",_errors," failures")
	get_tree().quit(0 if _errors==0 and _count==expected and expected>0 else 1)

static func stop_audio() -> void:
	for player in AudioDirector.get_children():
		if player is AudioStreamPlayer:
			player.stop()
			player.stream = null
	await AudioDirector.get_tree().create_timer(.24,true,false,true).timeout

func _run_base() -> void:
	await _mount("res://scenes/title/title_screen.tscn")
	await _save_shot("01_title.png")
	var fuzhu := _make_fuzhu_battle()
	var bs := await _battle(fuzhu)
	await _save_shot("02_battle_idle_fuzhu.png")
	var five := _make_5reel_12card_battle()
	bs = await _battle(five)
	bs.hand_fan.highlight_card_for_shot(5)
	_step(.31)
	_check_hand(bs)
	await _save_shot("03_battle_5reel_12cards.png")
	bs.hand_fan.highlight_card_for_shot(-1)
	bs.tutorial_lbl.hide()
	bs.stage.set_dim(.18,.12)
	bs.beast.set_mood(false,true)
	var spin := ShanhaiCombatReducer.reduce(bs.state,{"type":"spin"})
	_check(spin["changed"],"Spin fixture rejected")
	var stops := bs.director._stops(spin["events"],0,spin["state"]["reels"])
	bs.slot_machine.play_spin_anim(ShanhaiControls.movable(bs.state),4,1.,stops)
	_step(.362)
	for d in bs.slot_machine._drums:
		_check(d.speed==0 if d.index==0 else d.speed>.88 and d.roll < -2,"Spin/hold mismatch")
	await _save_shot("04_spin_blur_suspense.png")
	_step(1.32)
	for d in bs.slot_machine._drums:
		_check(d.stop==spin["state"]["reels"][d.index]["currentIndex"] and d.speed==0,"Incorrect stop")
	bs = await _battle(fuzhu)
	bs.tutorial_lbl.hide()
	bs.director.synth_fx.summon("夫诸","water",1.03,true,SynthChoreographer.formation_trace(bs.state,bs.preview.formation))
	_step(.36)
	await _save_shot("05_synth_fuzhu.png")
	var melee := _lineup(["qiongqiHead","beast","thunderTail"],1)
	bs = await _battle(melee)
	_attack_frame(bs,"","metal",true)
	await _save_shot("06_attack_beast_smear.png")
	bs = await _battle(fuzhu)
	_attack_frame(bs,"fuzhu","water",false)
	await _save_shot("07_attack_fuzhu_wave.png")
	var dragon := _lineup(["dragonHead","dragon","thunderTail"],3,"gonggong")
	bs = await _battle(dragon)
	_attack_frame(bs,"yinglong","thunder",false)
	await _save_shot("08_attack_yinglong_thunder.png")
	bs.vfx.trigger_impact_frame(bs.enemy.position-Vector2(0,110))
	await _save_shot("09_attack_impact_frame.png")
	bs = await _battle(melee)
	bs.tutorial_lbl.hide()
	bs.beast.set_card_buffs(true,true,false,"attack")
	bs.vfx.spawn_stamp_banner(Vector2(953,191),"三头 · 嫁接",InkTheme.GILT,58,.85)
	_step(.28)
	await _save_shot("10_card_triple_graft.png")
	var journey := ShanhaiJourney.create_journey({"mode":"campaign","seed":2026})
	journey["step"] = 2
	for i in 2: journey["map"][i]["cleared"] = true
	await _mount(JOURNEY,{"journey":journey})
	await _save_shot("11_journey_map.png")
	SaveManager.archive["seals"] = ["taotie","fuzhu","yinglong","fox"]
	var saved := SaveManager.current_run
	SaveManager.current_run = journey
	var codex := await _mount("res://scenes/ui/codex_scene.tscn") as CodexScene
	_check(codex._return_payload.owned_parts==CodexScene.owned_parts(journey.battle.reels) and codex._return_payload.owned_parts.has("deer"),"Title codex missed saved parts")
	SaveManager.current_run = saved
	codex._show_spirit("yinglong")
	_step(.32)
	await _save_shot("12_codex.png")
	bs = await _battle(_lineup(["dragonHead","blaze","phoenix"],2))
	_attack_frame(bs,"fenghuang","fire",false)
	await _save_shot("13_attack_fenghuang_fire.png")
	var four := _make_5reel_12card_battle()
	four["act"] = 2
	four["battle"]["reels"].pop_back()
	bs = await _battle(four)
	_check(bs.slot_machine._drums.size()==4,"Four-reel fixture changed")
	await _save_shot("14_battle_4reel.png")
	if not _gpu: await _exercise(bs)

func _run_depth() -> void:
	var bs := await _battle(_make_fuzhu_battle())
	var machine := bs.slot_machine
	var active := SaveManager.test_depth_quality != InkDepth.Quality.OFF
	_check(machine._depth_active == active, "Bronze depth did not follow quality")
	await _save_shot("15_bronze_front.png")
	for side in [-1, 1]:
		bs.cam_rig.set_test_view(side * 6., side * 4.)
		_step(.1)
		for d in machine._drums:
			_check(machine.reel_at(machine.get_reel_center_viewport(d.index)) == d.index, "Projected hit drift")
		await _save_shot("16_bronze_left.png" if side < 0 else "17_bronze_right.png")
	machine.set_test_pose("lever", 1.)
	await _save_shot("18_bronze_lever.png")
	machine.set_test_pose("lever", 0.)
	var result := ShanhaiCombatReducer.reduce(bs.state, {"type":"spin"})
	_check(result.changed, "Bronze spin rejected")
	var stops := bs.director._stops(result.events, 0, result.state.reels)
	machine.play_spin_anim(ShanhaiControls.movable(bs.state), -1, 1., stops)
	_step(.36)
	await _save_shot("19_bronze_spinning.png")
	_step(1.2)
	for d in machine._drums:
		_check(d.roll == result.state.reels[d.index].currentIndex, "Bronze stop mismatch")
	machine.pulse_lock(1, true)
	_step(.16)
	_check(machine._drums[1].pin == 1., "Lock pin failed to settle")
	await _save_shot("20_bronze_lock.png")
	var five := _make_bronze_five()
	bs = await _battle(five)
	bs.cam_rig.set_test_view(-3, 2)
	await _save_shot("21_bronze_five.png")
	var requested := SaveManager.test_depth_quality
	await _beast_shots(bs, active)
	await _pilot_shots(requested)
	await _effect_shots(requested)
	await _journey_shots()
	await _decision_shots()
	await _mechanism_shots()
	await _v23_shots()
	five.battle.reels.pop_back()
	SaveManager.test_depth_quality = InkDepth.Quality.LOW
	bs = await _battle(five)
	_check(bs.slot_machine._drums.size() == 4 and bs.slot_machine._bearing.slices.size() == 1, "Low bake")
	_check(not bs.stage._depth_layers and not bs.enemy._layered and not bs.beast._spirit_rig,"Low detail fallback")
	await _save_shot("38_depth_low.png")

func _beast_shots(bs: BattleScene, active: bool) -> void:
	var rig := bs.beast
	_check(rig._part_ids == PILOT and not rig._whole_spirit and rig._depth_active == active, "Bronze pilot lineup")
	bs.cam_rig.set_test_view(0, 0)
	await _save_shot("22_beast_neutral.png")
	for side in [-1, 1]:
		bs.cam_rig.set_test_view(10.0 * side, 3.0 * side)
		_check(not active or signf(rig._shift(rig._head_mat).x) == side, "Head parallax direction")
		await _save_shot("23_beast_left.png" if side < 0 else "24_beast_right.png")
	for i in 5:
		rig.trigger_assemble(i)
		_step(.048)
	await _save_shot("25_beast_assemble.png")
	_step(.45)
	rig.perform_dash_strike(bs.enemy.position.x - 264, 34)
	_step(InkDash.CONTACT + .001)
	_check(absf(rig.dash.offset.x - 700) < .1, "Pilot contact")
	await _save_shot("26_beast_dash.png")
	_step(.65)
	_check(rig.dash.offset.is_zero_approx(), "Pilot dash return")
	rig.set_card_buffs(true, true, false, "attack")
	_step(.23)
	_check(rig._buff_layer.find_children("*","Polygon2D",true,false).size() == 2, "Missing phantom heads")
	await _save_shot("27_beast_graft.png")
	rig.set_card_buffs(false, false, false, "")
	for id in ["rock", "kuiniu"]:
		var state := bs.state.duplicate(true)
		state.reels[1].slots[0].partId = "horse"
		state.reels[2].slots[0].partId = id
		bs._refresh_all(state)
		_step(.16)
		_check(rig._foot_inlay_holder.get_child_count() == (2 if active and id == "kuiniu" else 0), "Foot inlay count")
		await _save_shot("28_rock_attachment.png" if id == "rock" else "29_kuiniu_attachment.png")
	var broken := _make_bronze_five()
	broken.battle.reels[0].brokenTurns = 1
	broken.battle.reels[2].blinded = true
	broken.battle.spell.triple = true
	bs._refresh_all(broken.battle)
	_step(.1)
	_check(rig._head_holder.get_child_count() == 0 and rig._blinded and rig._phantom_mats.is_empty(), "Broken and blind")
	await _save_shot("29a_beast_broken_blind.png")
	# Match frame 22's seed, pose and camera without inheriting the dash or buff springs.
	SaveManager.test_depth_quality = InkDepth.Quality.OFF
	bs = await _battle(_make_bronze_five())
	rig = bs.beast
	_check(not rig._depth_active and rig._depth_meshes.is_empty() and rig._head_mat != null, "Beast fallback")
	await _save_shot("29b_beast_original.png")

func _exercise(bs: BattleScene) -> void:
	for id in DataDB.recipe_order:
		_check(BeastRig.spirit_art(id)!=null,"Missing spirit "+str(id))
		bs.beast.set_lineup(["tiger","horse","fish"],id)
		bs.director.attack_fx.cast(id,SynthChoreographer.SPIRIT_ELEMENT[id],Vector2(610,222),Vector2(1430,267),1.,false)
		_step(.12)
		await _wait_frames(2)
	for id in DataDB.enemy_order:
		bs.enemy.set_enemy(id,20)
		_check(bs.enemy.has_valid_visual(), "Missing enemy visual "+str(id))
		await _wait_frames(1)
	for id in DataDB.cards:
		_check(DataDB.card_texture(id)!=null,"Missing card "+str(id))
	for id in DataDB.parts:
		_check(DataDB.part_texture(id)!=null,"Missing part "+str(id))
	for scene in ["roots","trials"]:
		await _mount("res://scenes/ui/"+scene+"_scene.tscn")
	var title := await _mount("res://scenes/title/title_screen.tscn") as TitleScene
	title.settings_panel.open()
	await _wait_frames(3)

	# Exercise the live director without dispatching actions to the save manager.
	var run := _lineup(["qiongqiHead","beast","thunderTail"],1)
	run.battle.enemyMaxHp = 9999
	run.battle.enemyHp = 9999
	run.battle.hand[2] = "gather"
	bs = await _battle(run)
	bs.director.playback_finished.disconnect(bs._on_playback_finished)
	_check_lever(bs)
	get_tree().paused = false
	SaveManager.prefs.merge({"simple":true,"speed":2.},true)
	for action in [{"type":"lock","reel":0},{"type":"card","index":0},{"type":"card","index":0},{"type":"card","index":0,"choice":"shield"},{"type":"attack"},{"type":"spin"}]:
		var result := ShanhaiCombatReducer.reduce(bs.state,action)
		_check(result.changed,"Playback rejected "+str(action))
		if not result.changed: continue
		if action.type=="attack":
			_check(bs.beast._buff_triple and bs.beast._buff_graft and bs.beast._buff_gather=="shield","Incorrect buff display")
		await bs.director.play_events(result.state,result.events)
		_check(not bs.director.busy and bs.state==result.state,"Director state mismatch")
		if action.type=="attack":
			_check(bs.beast.dash.ghosts==4 and bs.beast.dash.offset.is_zero_approx() and bs.enemy.dash.offset.is_zero_approx(),"Attack did not settle")
	_check(not bs.beast._buff_triple and not bs.beast._buff_graft and bs.beast._buff_gather.is_empty(),"Buffs persisted into next turn")
	get_tree().paused = true
	var ending := _make_fuzhu_battle()
	ending.battle.enemyHp = 1
	bs = await _battle(ending)
	bs.director.playback_finished.disconnect(bs._on_playback_finished)
	SaveManager.prefs.simple = false
	get_tree().paused = false
	var win := ShanhaiCombatReducer.reduce(bs.state,{"type":"attack"})
	_check(win.state.phase=="won","Victory fixture")
	await bs.director.play_events(win.state,win.events)
	_check(bs.enemy._captured and not bs.director.busy,"Victory capture did not finish")
	print("PLAYBACK CHECKED: lever, lock, triple, graft, gather, strike, spin, victory")

func _check_lever(bs: BattleScene) -> void:
	var machine := bs.slot_machine
	machine.spin_requested.disconnect(bs._on_spin)
	var clicks := [0]
	machine.spin_requested.connect(func(): clicks[0] += 1)
	for dy in [63.,0.,130.]:
		var button := InputEventMouseButton.new()
		button.button_index = MOUSE_BUTTON_LEFT
		button.pressed = true
		machine._lever_input(button)
		var drag := InputEventMouseMotion.new()
		drag.position = Vector2(0,dy)
		machine._lever_input(drag)
		button.pressed = false
		machine._lever_input(button)
		if dy==63.: _check(clicks[0]==0,"Partial pull triggered a spin")
		_step(.55)
		_check(machine._pull < .01,"Lever did not spring back")
	_check(clicks[0]==2,"Click and full lever pull must each spin once")

static func _make_taotie_battle() -> Dictionary:
	var j := _make_fuzhu_battle()
	var state: Dictionary = j.battle
	state.enemyId = "taotie"
	state.enemyHp = DataDB.enemies.taotie.hp
	state.enemyMaxHp = state.enemyHp
	state.campaign = true
	state.relics = []
	# Keep the fixed-seed actor alive through the entire UID release / kill sequence.
	state.hp = 2000
	state.maxHp = 2000
	ShanhaiSetup.set_intent(state)
	return j

func _pilot_shots(level: int) -> void:
	SaveManager.test_depth_quality = level
	var layered := level>=InkDepth.Quality.MEDIUM
	var j := _make_taotie_battle()
	var bs := await _battle(j)
	var b := bs.beast
	_check((not b._spirit_rig.is_empty())==layered and b._spirit_holder.get_child_count()==1,"Spirit routing")
	_check(InkRigLayers.valid(b._spirit_rig) if layered else b._spirit_holder.get_child(0).texture==BeastRig.spirit_art("fuzhu"),"Fuzhu paint")
	bs.cam_rig.set_test_view(7,-2)
	await _save_shot("30_fuzhu_layers.png")
	bs.director.synth_fx.summon("夫诸","water",1.03,true)
	_step(.77)
	_check(not layered or b._spirit_rig.layers.horn_far.mesh.modulate.a>b._spirit_rig.layers.ornament.mesh.modulate.a,"Late ornaments")
	await _save_shot("31_fuzhu_summon.png")
	_step(.58)
	b.start_spirit_strike(1.)
	b.trigger_windup(1.23)
	_step(.135)
	var start := bs.vfx.to_local(b.get_socket_world("hoof") if layered else b.get_muzzle_world())
	bs.director.attack_fx.cast("fuzhu","water",start,bs.vfx.to_local(bs.enemy.get_hit_center_world()),1.,false)
	_step(.11)
	await _save_shot("32_fuzhu_strike.png")
	bs = await _battle(j)
	var e := bs.enemy
	_check(e._layered==layered and e.has_valid_visual(),"Boss routing")
	bs.cam_rig.set_test_view(-8,3)
	await _save_shot("33_taotie_idle.png")
	var lock := ShanhaiCombatReducer.reduce(j.battle,{"type":"lock","reel":0})
	var strike := ShanhaiCombatReducer.reduce(lock.state,{"type":"attack"})
	var axis := EventDirector._captive_axis(lock.state.captive,strike.state,strike.events,"吞槽")
	_check(axis==0 and strike.state.captive.has("fz-h"),"Real swallow fixture")
	bs._refresh_all(lock.state)
	bs.director.play_seal("吞槽",axis,1.)
	_step(.122)
	_check(not layered or e._jaw_open>.9,"Swallow pose")
	await _save_shot("34_taotie_swallow.png")
	_step(.38)
	e.play_capture_dissolve(.54)
	_step(.27)
	for mat in e._materials:
		var amount: float = mat.get_shader_parameter("dissolve_amount")
		_check(amount>0 and amount<1. and is_equal_approx(amount,e._materials[0].get_shader_parameter("dissolve_amount")),"Dissolve mismatch")
	await _save_shot("35_taotie_capture.png")
	bs = await _battle(j)
	for act in range(1,5):
		bs.stage.set_act(act)
		_check(bs.stage._depth_layers.size()==[0,0,3,6][level] and bs.stage._art.visible!=layered,"Act "+str(act))
	bs.stage.set_act(1)
	for side in [-1,1]:
		bs.cam_rig.set_test_view(side*10.,side*3.)
		_check(bs.cam_rig.depth_pan.is_zero_approx()!=layered,"Stage pan")
		await _save_shot("36_stage_pan_left.png" if side<0 else "37_stage_pan_right.png")

func _effect_shots(level: int) -> void:
	var bs := await _battle(_make_bronze_five())
	var fx := bs.vfx
	var b := bs.beast
	_check(fx.quality==level and b.dash.quality==level and bs.depth_features==63,"Effect settings")
	bs.cam_rig.set_test_view(8.,-3.)
	b.set_card_buffs(true,true,false,"shield")
	b.perform_dash_strike(1166.,35.)
	_step(InkDash.CONTACT)
	_check(b.dash.ghosts==4 and b._smear_layer.get_child_count()==4,"Four imprints")
	for ghost in b._smear_layer.get_children():
		_check(ghost.get_child_count()==[7,1,2,4][level],"Smear budget")
		_check(ghost.material.get_shader_parameter("quality")==level,"Smear shader tier")
	await _save_shot("39_fx_dash_contact.png")
	_step(.65)
	_check(b.dash.turn_amount==0 and b.dash.depth_push==0,"Dash return")
	var card := bs.director.card_fx
	bs._card_origin = bs.hand_fan._card_center_viewport(1)
	var socket := func(): return fx.ui_point(b.get_socket_world("chest"))
	fx.fly_to(card.get_card_origin.call(),socket,"metal",.218,139.)
	var ribbon: Polygon2D = fx._ui.get_child(-2)
	b.trigger_hit()
	_step(.15)
	_check_arc(ribbon,card.get_card_origin.call(),socket.call())
	await _save_shot("40_fx_card_to_beast.png")
	_step(.35)
	var reel := card.get_reel_pos.bind(3)
	bs._card_origin = bs.hand_fan._card_center_viewport(4)
	fx.fly_to(card.get_card_origin.call(),reel,"jade",.218,139.)
	_step(.16)
	_check_arc(fx._ui.get_child(-2),card.get_card_origin.call(),reel.call())
	await _save_shot("41_fx_card_to_reel.png")
	_step(.35)
	for badge in [bs.atk_badge,bs.shd_badge,bs.mult_badge]:
		fx.fly_to(socket.call(),fx.ui_center.bind(badge),"fire",.17,78.)
	_step(.125)
	await _save_shot("42_fx_score.png")
	bs = await _battle(_make_taotie_battle())
	fx = bs.vfx
	b = bs.beast
	var enemy := bs.enemy
	bs.cam_rig.set_test_view(-6.,2.)
	bs.director.synth_fx.summon("夫诸","water",1.03,true)
	_step(.49)
	if level:
		_check(fx._rear.get_child_count()>0 and fx._front.get_child_count()>0 and fx._main.get_child_count()>0,"Summon planes")
		_check(fx._rear.get_children().any(func(c): return c is InkArray and c.half==-1),"Missing rear half")
		_check(fx._front.get_children().any(func(c): return c is InkArray and c.half==1),"Missing near half")
	await _save_shot("43_fx_summon_planes.png")
	_step(.92)
	enemy.perform_dash_strike(b.position.x+(115 if enemy._layered else 268),25.,1.,b)
	_step(InkDash.CONTACT+.001)
	var hit := fx.to_local(b.get_socket_world("chest"))
	fx.spawn_shield_shatter(hit,b.position.y)
	bs.director.attack_fx._slash(hit,"blood",1.,77.,-.47)
	_step(.041)
	_check(enemy.dash.ghosts==4 and enemy._smear_layer.get_child(0).get_child_count()==1,"Counter proxy")
	await _save_shot("44_fx_counter.png")
	fx.trigger_impact_frame(hit)
	fx.trigger_shockwave(hit)
	_check(fx._impact.material.get_shader_parameter("center")==fx._shock.material.get_shader_parameter("center"),"Screen center")
	await _save_shot("45_fx_impact_frame.png")
	_step(.9)
	bs = await _battle(_make_taotie_battle())
	bs.cam_rig.set_test_view(6.,2.)
	bs.enemy.play_capture_dissolve(.54)
	_step(.28)
	var source := bs.vfx.ui_point(bs.enemy.get_hit_center_world())
	var target := bs.director.attack_fx.get_codex_pos
	bs.vfx.fly_to(source,target,"metal",.39,120.)
	_step(.21)
	_check_arc(bs.vfx._ui.get_child(-2),source,target.call())
	await _save_shot("46_fx_capture_to_codex.png")

func _check_arc(ribbon: Polygon2D, start: Vector2, end: Vector2) -> void:
	var points := ribbon.polygon
	var shift: Vector2 = ribbon.material.get_shader_parameter("end_shift")
	_check(((points[0]+points[1])*.5).distance_to(start)<.01,"Orb origin")
	_check(((points[-1]+points[-2])*.5+shift).distance_to(end)<.01,"Moving orb target")

static func _journey_fixture(scene: String) -> Dictionary:
	var j := ShanhaiJourney.create_journey({"mode":"campaign","seed":2026})
	j.scene = scene
	j.step = {"reward":0,"event":1,"forge":2,"map":3,"altar":4,"market":5,"rest":7}[scene]
	for i in j.step: j.map[i].cleared = true
	j.battle.hp = 36
	j.battle.maxHp = 95
	j.rewards = {"cards":["nudge","triple","gather"],"parts":["fuzhuHead","dragon","thunderTail"],"relic":"taiji","gold":42}
	return j

func _journey_shots() -> void:
	var page := await _mount(JOURNEY,{"journey":_journey_fixture("reward")}) as JourneyScene
	var controls := page.ui_root.find_children("*","Control",true,false)
	_check(controls.filter(func(c): return c is InkCardWidget and c.face.art!=null).size()==3,"Reward cards")
	_check(controls.filter(func(c): return c is InkPartTile and c.art!=null).size()==3,"Reward tiles")
	await _save_shot("47_v22_reward_3d.png")
	page = await _mount(JOURNEY,{"journey":_journey_fixture("map")}) as JourneyScene
	_check(page.ui_root.find_children("Standee","TextureRect",true,false).size()==10,"Complete scroll")
	await _save_shot("48_v22_journey_map.png")
	page = await _mount(JOURNEY,{"journey":_journey_fixture("rest")}) as JourneyScene
	var bar := page.ui_root.find_child("Recovery",true,false) as ColorRect
	_check(bar!=null and is_equal_approx(bar.size.x,1124.*38/95),"Rest preview")
	await _save_shot("49_v22_rest_pine.png")

static func _near_fuzhu() -> Dictionary:
	var run := _make_fuzhu_battle()
	var b: Dictionary = run.battle
	b.enemyId = "xingxing"
	ShanhaiSetup.set_intent(b)
	b.hand[3] = "nudge+"
	b.reels[2] = ShanhaiSetup.start_reel("tail",["claw","fish","feather","brush","bone"])
	b.reels[2].slots[1].permAttackBonus = 3
	b.reels[2].slots[1].enchant = "crimson_gold"
	return run

func _decision_shots() -> void:
	var bs := await _battle(_near_fuzhu())
	bs.intent_panel.mouse_entered.emit()
	_step(.22)
	_check(bs.clash_tooltip.visible and bs.recipe_hint.visible,"Missing clash or recipe hint")
	await _save_shot("50_v22_clash_tooltip.png")
	bs.intent_panel.mouse_exited.emit()
	var fan := bs.hand_fan
	fan._trigger_card_click(3)
	fan.resolve_armed_on_reel(2)
	_step(.25)
	_check(fan._popup.visible and fan._popup.get_child(0).get_child(1).get_child_count()==4,"Four nudge directions")
	await _save_shot("51_v22_nudge_cards.png")
	fan.cancel_arm()
	bs = await _battle(_make_bronze_five())
	bs.hand_fan.highlight_card_for_shot(5)
	_step(.36)
	_check_hand(bs)
	await _save_shot("52_v22_card_3d_tilt.png")
	bs.hand_fan.highlight_card_for_shot(-1)
	bs.cam_rig.set_test_view(5,-3)
	_step(.29)
	await _save_shot("53_v22_reel_embedded_stats.png")
	var run := _near_fuzhu()
	run.battle.phase = "initial"
	bs = await _battle(run)
	var result := ShanhaiCombatReducer.reduce(bs.state,{"type":"spin"})
	bs.director.play_events(result.state,result.events)
	_step(.89 if bs.vfx.quality >= 2 else .76)
	_check(bs.beast._part_hide_mask != 0 and not bs.director._flights.is_empty(),"Flight never left the reel")
	await _save_shot("54_v22_part_flight_synth.png")
	get_tree().paused = false
	if bs.director.busy: await bs.director.playback_finished
	_check(bs.beast._part_hide_mask == 0 and bs.state == result.state,"Assembly did not settle")
	get_tree().paused = true

func _mechanism_shots() -> void:
	var run := _make_bronze_five()
	run.battle = ShanhaiSetup.create_battle({"enemyId":"dijiang","reels":run.battle.reels,"seed":701})
	ShanhaiSetup.begin_turn(run.battle)
	run.battle = ShanhaiCombatReducer.reduce(run.battle,{"type":"spin"}).state
	var bs := await _battle(run)
	bs.cam_rig.set_test_view(5,-2)
	_step(.24)
	var m := bs.slot_machine
	_check(m._drums.size()==5 and m._drums.all(func(d): return d.seal=="蔽" and d.blind==1.),"Dijiang five-window veil")
	_check(m._rule_strip.visible and m._rule_strip.text==SlotMachine.BLIND_RULE and not m._rule_strip.get_rect().intersects(m._marquee.get_rect()),"Dijiang rule strip")
	await _save_shot("55_v22_dijiang_blind_ink.png")
	bs = await _battle({"battle":ShanhaiSetup.create_battle({"enemyId":"xingtian","seed":702})})
	bs.boss_fx.play_intro("xingtian",bs.state)
	_step(bs.boss_fx._duration*.58)
	_check(bs.slot_machine._drums[0].damaged and not bs.boss_fx._impact.visible,"Axe has not reached first drum")
	_check(bs.boss_fx._quick or bs.enemy._flight.scale.x>1.1,"Xingtian depth leap")
	await _save_shot("56_v22_xingtian_sever_intro.png")
	bs.boss_fx.skip()
	_check(bs.enemy._flight.transform==Transform2D.IDENTITY and not bs.boss_fx.visible,"Leap not reset")

static func _old_xiangliu() -> Dictionary:
	var run := ShanhaiJourney.create_journey({"mode":"campaign","seed":704})
	run.scene = "battle"
	run.act = 3
	run.map = ShanhaiJourney.generate_act_map(704,3)
	run.battle = ShanhaiSetup.create_battle({"enemyId":"xiangliu","campaign":true})
	run.battle.phase = "modify"
	run.battle.undo = run.battle.duplicate(true)
	return JSON.parse_string(JSON.stringify(run))

static func press_key(view: Viewport, code: Key) -> void:
	var event := InputEventKey.new()
	event.keycode = code
	event.pressed = true
	var disabled := view.gui_disable_input
	view.gui_disable_input = false
	view.push_input(event,true)
	view.gui_disable_input = disabled

func _v23_shots() -> void:
	var near := _near_fuzhu()
	near.battle.reels[2].slots[0].partId = "phoenix"
	near.battle.reels[0].slots[1].partId = "fox"
	var bs := await _battle(near)
	bs.recipe_hint.pressed.emit()
	await _wait_frames(3)
	var grid := bs._modal_root.find_children("*","GridContainer",true,false)[0] as GridContainer
	_check(grid.get_child_count()==10 and grid.get_child(0).name=="fuzhu","Focused ten-spirit guide")
	await _save_shot("57_v23_recipe_guide_visual.png")
	bs._close_modal()
	_check(bs.recipe_hint.visible and bs._hint_part.texture==DataDB.part_texture("fish") and "回6气运" in InkPartTile.short_effect(DataDB.parts.phoenix),"Phoenix tag and tenpai")
	await _save_shot("58_v23_reel_effects_and_tenpai.png")
	var reward := _journey_fixture("reward")
	reward.battle.reels[0].slots[0].enchant = "crimson_gold"
	var page := await _mount(JOURNEY,{"journey":reward}) as JourneyScene
	page._parts_button.pressed.emit()
	await _wait_frames(3)
	var tiles := page._inventory.find_children("*","Control",true,false).filter(func(c): return c is InkPartTile and c.art)
	_check(tiles.size()==18 and page._parts_button.text=="兽骨 · 18" and page._deck_button.icon==DataDB.item_texture("scroll"),"Reward inventory overlay")
	await _save_shot("59_v23_journey_deck_parts_modal.png")
	bs = await _battle(_old_xiangliu())
	_check(bs.slot_machine._drums.size()==5 and bs.state.undo.reels.size()==5 and bs.ui_layer.has_node("ExpandNotice"),"Direct Xiangliu resume")
	await _save_shot("60_v23_act3_five_reels_altar.png")
	var undo := ShanhaiCombatReducer.reduce(bs.state,{"type":"undo"})
	_check(undo.changed and undo.state.reels.map(func(r): return r.axis)==JourneyScene.AXES,"Undo lost recovered axes")
	var st := ShanhaiSetup.create_battle({"enemyId":"xingtian","seed":705,"reels":bs.state.reels})
	st.reels[0].locked = true
	bs = await _battle({"battle":st})
	var fx := bs.boss_fx
	fx.play_intro("xingtian",st)
	_step(fx._duration*.53)
	if not fx._quick:
		_check(fx._proxy!=null and not bs.enemy.visible and fx._pin_burst and bs.slot_machine.body_doubled(),"Foreground sever and lock sparks")
	await _save_shot("61_v23_xingtian_fg_leap.png")
	fx.skip()
	_check(bs.enemy.visible and not fx._proxy and bs.slot_machine._impact_drop==0.,"Foreground cleanup")
	var panel := SceneRouter.debug_panel
	_check(not panel.visible and not panel.is_processing_input(),"F12 active before opt-in")
	get_tree().current_scene = bs
	panel.set_process_input(true)
	press_key(get_viewport(),KEY_F12)
	_check(panel.visible and "刑天" in panel._status.text,"F12 overlay did not read live battle")
	await _save_shot("62_v23_debug_panel_f12.png")
	press_key(get_viewport(),KEY_F12)
	panel.set_process_input(false)
	get_tree().current_scene = self
	_check(not panel.visible,"F12 overlay did not close")
