extends SceneTree

# Executed outside res://, with the exported executable as the only resource pack.
func _init() -> void:
	_check.call_deferred()

func _check() -> void:
	var saves = root.get_node("SaveManager")
	saves.test_depth_quality = 3
	var bs = load("res://scenes/battle/battle_scene.tscn").instantiate()
	root.add_child(bs)
	var ok: bool = saves.test_no_save and bs.depth_features == 63 and bs.vfx.quality == 3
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
	ok = ok and effects.get_children() == [bs.boss_fx]
	bs.vfx.spawn_orb_arc(Vector2.ZERO,Vector2(192,130),"water")
	ok = ok and effects.get_child_count()==3 and effects.get_child(1) is Polygon2D
	ok = ok and effects.get_child(1).material.shader!=null and effects.get_child(2).radius==17
	await create_timer(.55).timeout
	ok = ok and effects.get_children() == [bs.boss_fx]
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
	var version = ProjectSettings.get_setting("application/config/version","")
	print("EMBEDDED JOURNEY: ",version,", ",loaded,"/15 textures")
	ok = ok and version=="2.2.0"
	print("EMBEDDED PACK RESULT: ",ok)
	page.queue_free()
	for player in root.get_node("AudioDirector").get_children():
		if player is AudioStreamPlayer:
			player.stop()
			player.stream = null
	await create_timer(.3,true,false,true).timeout
	quit(0 if ok else 1)
