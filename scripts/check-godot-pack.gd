extends SceneTree

# Executed outside res://, with the exported executable as the only resource pack.
func _init() -> void:
	_check.call_deferred()

func _check() -> void:
	var saves = root.get_node("SaveManager")
	saves.test_depth_quality = 3
	var title = load(ProjectSettings.get_setting("application/run/main_scene")).instantiate()
	root.add_child(title)
	await process_frame
	var opened: bool = title.find_children("*","Button",true,false).any(func(b):return b.text=="大荒游历 · 开放世界")
	print("EMBEDDED TITLE: ",opened)
	title.queue_free()
	await process_frame
	var bs = load("res://scenes/battle/battle_scene.tscn").instantiate()
	root.add_child(bs)
	var ok: bool = opened and saves.test_no_save and bs.depth_features == 63 and bs.vfx.quality == 3
	ok = ok and bs.slot_machine._atlas.get_size() == Vector2(1392,1376) and bs.slot_machine._depth_active
	var beast = bs.beast
	beast.set_lineup(["fuzhuHead","horse","fish"],"fuzhu")
	bs.enemy.set_enemy("taotie")
	for level in [3,2,1,0,3]:
		saves.test_depth_quality = level
		bs.apply_depth_settings()
		ok = ok and bs.vfx.quality == level and bs.slot_machine._depth_active == (level > 0)
		if level >= 2:
			ok = ok and beast._mats.size() == (13 if level == 3 else 11)
			ok = ok and bs.enemy._materials.size() == (21 if level == 3 else 12)
		else:
			ok = ok and not beast._spirit_rig and not bs.enemy._layered
		for act in range(1,5):
			bs.stage.set_act(act)
			ok = ok and bs.stage._depth_layers.size() == [0,0,3,6][level]
	beast.set_lineup(["qiongqiHead","dragon","thunderTail","plume","thunder"])
	beast.perform_dash_strike(1166.,29.)
	beast._process(.421)
	ok = ok and beast._depth_meshes.size() == 5 and beast._smear_layer.get_child_count() == 4
	for ghost in beast._smear_layer.get_children():
		ok = ok and ghost.get_child_count() == 4 and ghost.material.shader != null
	var effects = bs.vfx._ui
	ok = ok and bs.boss_fx.get_parent()==bs.ui_layer and bs.boss_fx.z_index>bs.slot_machine.z_index
	ok = ok and effects.get_child_count()==0
	bs.vfx.spawn_orb_arc(Vector2.ZERO,Vector2(192,130),"water")
	ok = ok and effects.get_child_count()==2 and effects.get_child(0) is Polygon2D
	ok = ok and effects.get_child(0).material.shader!=null and effects.get_child(1).radius==17
	await create_timer(.55).timeout
	ok = ok and effects.get_child_count()==0
	var debug = root.get_node("SceneRouter/DebugPanel")
	ok = ok and not debug.visible and debug.layer==120
	current_scene = bs
	debug.toggle()
	ok = ok and debug.visible and debug._enemy.item_count==23 and debug._recipe.item_count==10
	debug.toggle()
	current_scene = null
	ok = ok and not FileAccess.file_exists("res://tests/golden_replays.json") and not ResourceLoader.exists("res://tests/depth_checks.tscn")
	bs.queue_free()
	await process_frame
	var page = load("res://scenes/journey/journey_scene.tscn").instantiate()
	root.add_child(page)
	var loaded := 0
	for kind in ["rest","event","forge","altar","market"]:
		for layer in ["icon","bg","fg"]:
			var tex = page._landmark(kind,layer)
			if tex != null and tex.get_size()==(Vector2(512,512) if layer=="icon" else Vector2(1280,460)):
				loaded += 1
	ok = ok and loaded==15 and page.ui_root.find_children("Standee","TextureRect",true,false).size()==10
	page._deck_button.pressed.emit()
	ok = ok and page._inventory.find_children("*","SubViewport",true,false).size()==page.journey.battle.deck.size()
	page._parts_button.pressed.emit()
	ok = ok and page._inventory.find_children("*","GridContainer",true,false).size()==3
	page._open_parts_modal(true)
	ok = ok and page._inventory.find_children("Spirit","TextureRect",true,false).size()==10
	print("EMBEDDED CLASSIC: ",debug._enemy.item_count," enemies, ",debug._recipe.item_count," recipes, deck and parts")
	var version = ProjectSettings.get_setting("application/config/version","")
	print("EMBEDDED JOURNEY: ",version,", ",loaded,"/15 textures")
	page.queue_free()
	await process_frame
	var world_ok: bool = await _check_world(saves)
	ok = ok and version=="3.0.0" and world_ok
	print("EMBEDDED PACK RESULT: ",ok)
	if not ok:
		quit(1)
		return
	# Exercise the same driver shutdown as closing the game window while music is live.
	root.close_requested.emit()
	await create_timer(1.,true,false,true).timeout
	push_error("Window did not close after audio drain")
	quit(2)

func _check_world(saves: Node) -> bool:
	if not saves.test_no_save: return false
	var db = root.get_node("DataDB")
	var bad := []
	for id in ["world_economy","world_events","world_npcs","world_quests","world_regions","world_towns","stack_atlases","boss_ascensions","enemies","parts","recipes"]:
		var path := "res://data/%s.json"%id
		if not FileAccess.file_exists(path) or not JSON.parse_string(FileAccess.get_file_as_string(path)) is Dictionary:
			bad.append(path)
	if db.world_regions.size()!=7 or db.world_towns.size()!=14 or db.world_npcs.size()!=24 or db.world_events.size()!=22 or not db.world_economy or not db.world_quests:
		bad.append("world tables")
	if db.world_recipe_order!=["zhuyin_true"] or not db.recipes.has("zhuyin_true") or db.world_enemy_order.size()!=7 or db.world_boss_part_ids.size()!=7 or db.boss_ascensions.size()!=7:
		bad.append("boss catalog")
	var scripts := {
		"core":"battle_bridge regional_quest world_bosses world_economy world_event world_generator world_npc world_quest world_regions world_sim world_state",
		"scenes/overworld":"auction_modal boss_ascension_modal ending_scroll_modal event_modal ink_fog_map map_entity_layer npc_interact_modal overworld_hud overworld_quality_governor overworld_scene player_overworld_beast quest_log_panel region_weather stack_camera_rig stack_world_renderer town_panel world_atlas_overlay world_ground world_ledger world_mail_panel"
	}
	for folder in scripts:
		for name in scripts[folder].split(" "):
			var path := "res://%s/%s.gd"%[folder,name]
			if not ResourceLoader.exists(path) or not load(path) is Script: bad.append(path)
	for name in ["sprite_stack","water_ink","fog_mask"]:
		var shader := load("res://shaders/overworld_%s.gdshader"%name) as Shader
		if not shader or not shader.get_shader_uniform_list(): bad.append(name)
	for id in db.world_boss_part_ids:
		if not db.base_part_texture(id): bad.append(id)
	for id in db.world_enemy_order:
		if not db.enemy_texture(id): bad.append(id)
	for name in ["ink_dot","bronze_halo"]:
		if not load("res://assets/overworld/%s.png"%name) is Texture2D: bad.append(name)
	if AudioServer.get_bus_index("Ambient")<0: bad.append("Ambient")
	for region in db.world_regions.values():
		var tex = db.stack_texture(region.id)
		if not tex or tex.get_size()!=Vector2(2048,2048) or db.stack_atlas(region.id).texture!=region.stackAtlas:
			bad.append(region.stackAtlas)
		db.release_stack(region.id)
		var wav := load("res://assets/audio/ambient/%s.wav"%region.id) as AudioStreamWAV
		if not wav or wav.mix_rate!=48000 or wav.loop_mode!=AudioStreamWAV.LOOP_FORWARD or wav.get_length()<9.: bad.append(region.id)
	for cue in ["geomancy","teleport","ascension","gavel"]:
		var wav := load("res://assets/audio/sfx/%s.wav"%cue) as AudioStreamWAV
		if not wav or wav.mix_rate!=48000 or wav.get_length()<=0.: bad.append(cue)
	if ResourceLoader.exists("res://tests/world_sim_test.tscn") or ResourceLoader.exists("res://tests/stack_bench.tscn"): bad.append("test assets")
	if bad:
		push_error("Missing or invalid embedded resources "+str(bad))
		return false
	var w: Dictionary = load("res://core/world_state.gd").create_new(3,73001)
	w.realmTier = 7
	for r in w.reels: r.unlocked = true
	if not saves.save_world_slot(3,w): return false
	var router = root.get_node("SceneRouter")
	router.current_payload = {"world_slot":3}
	var scene = load("res://scenes/overworld/overworld_scene.tscn").instantiate()
	root.add_child(scene)
	await process_frame
	var ready: bool = scene.world.reels[4].unlocked and scene.region.id=="taishan" and scene.renderer._atlas!=null and not scene.renderer.active.is_empty() and scene._weather.is_inside_tree()
	scene.queue_free()
	await process_frame
	var encounter := {"kind":"boss","enemy_id":"zhulong_boss","region_id":"zhangwei"}
	router.current_payload = load("res://core/battle_bridge.gd").pack_battle_payload(w,encounter)
	router.current_payload.skip_intro = true
	var boss = load("res://scenes/battle/battle_scene.tscn").instantiate()
	root.add_child(boss)
	await process_frame
	var drums: int = boss.slot_machine._drums.size()
	ready = ready and drums==5 and boss.state.enemyId=="zhulong_boss" and boss.state.enemyMaxHp==db.enemies.zhulong_boss.hp
	print("EMBEDDED WORLD: ",db.world_regions.size()," atlases, 11 WAV, 3 shaders, 31 scripts, map and combat ",ready,", visible drums ",drums)
	boss.queue_free()
	await process_frame
	router.current_payload = {}
	return ready and db._stack_path==""
