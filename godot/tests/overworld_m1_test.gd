extends Node

var checks := 0
var failures := 0

func check(ok: bool, label: String) -> void:
	checks += 1
	if not ok:
		failures += 1
		if failures <= 12: push_error(label)

func _ready() -> void:
	SaveManager.begin_test()
	get_tree().create_timer(100).timeout.connect(func(): get_tree().quit(2))
	_run.call_deferred()

func _run() -> void:
	check(_projection_and_sort(), "projection and sorting completed")
	check(_assets(), "assets completed")
	check(_topology(), "topology completed")
	check(_play(),"play completed")
	check(_governor(),"governor completed")
	check(_regions_and_input(),"all region scenes completed")
	await get_tree().process_frame
	print("M1 RESULT: %d checks, %d failures" % [checks, failures])
	get_tree().quit(0 if failures == 0 else 1)

func _projection_and_sort() -> bool:
	var rig := StackCameraRig.new()
	var error := 0.0
	for deg in [0, 37, 45, 135, 270]:
		rig.cam_yaw = deg_to_rad(deg)
		for zoom in [0.65, 1.0, 1.6]:
			rig.cam_zoom = zoom
			for tile in [Vector2i.ZERO, Vector2i(47, 47), Vector2i(6, 24), Vector2i(24, 23), Vector2i(9, 37)]:
				var p := rig.tile_to_world(tile)
				var screen := rig.world_to_screen(p)
				error = maxf(error, rig.screen_to_world(screen).distance_to(p))
				check(rig.screen_to_tile(screen) == tile and error < 0.01, "inverse projection")
			if deg == 45 and zoom == 0.65: check(rig.visible_chunks().size() == 36, "36 visible chunks")
	var renderer := StackWorldRenderer.new()
	add_child(renderer)
	var player := Node2D.new()
	renderer.add_child(player)
	rig.cam_pos = Vector2(1536, 1200)
	var props := [{"id": "tower", "point": Vector2(1490, 1190), "type": "tower"},
		{"id": "tree", "point": Vector2(1580, 1210), "type": "tree", "highlight": true}]
	var specs := {}
	for id in ["tower", "tree"]:
		var cells := []
		for k in (20 if id == "tower" else 12): cells.append([k % 15, k / 15])
		specs[id] = {"windAmp": 1.0, "stepPx": 3.0, "sliceCount": cells.size(), "slices": cells, "baked": [15, 0]}
	renderer.configure(rig, props, specs, null, null)
	check(renderer.chunks.size() == 2, "adjacent chunks")
	var at := rig.cam_pos
	for degree in 361:
		rig.cam_yaw = deg_to_rad(degree)
		player.position = rig.project(at)
		renderer.sync(at, 3)
		for prop in props:
			var behind := rig.world_to_screen(prop.point).y <= rig.world_to_screen(at).y
			var band := "player_band_back" if behind else "player_band_front"
			var holder: Node2D = renderer.active[band] if prop.band == renderer._player_band else renderer.active[prop.band]
			var mm := (holder.get_child(0) as MultiMeshInstance2D).multimesh
			var row: Array = renderer.bands[prop.band]
			var i := row.find(prop)
			if not behind and prop.band == renderer._player_band: i -= renderer._split
			check((holder.global_position.y < player.global_position.y) == behind and holder.visible, "Y sort at %d" % degree)
			var offset := 0
			if i > 0: offset = specs[row[0].type].sliceCount
			check(i >= 0 and offset + specs[prop.type].sliceCount <= mm.visible_instance_count, "band contents at %d" % degree)
			# The headless dummy renderer always returns identity on GPU readback.
			if DisplayServer.get_name() != "headless":
				check(mm.get_instance_transform_2d(offset).origin.distance_to(rig.project(prop.point)) < 0.01, "GPU base")
				var flags := mm.get_instance_custom_data(offset).a
				check(absf(flags - (0.99 if prop.type=="tree" else 0.49)) < 0.001, "wind/highlight boundary")
	var before := renderer.uploads
	rig.cam_pos.x += 1.0
	renderer.sync(at, 3)
	check(before == renderer.uploads, "pure translation must not rebuild bands")
	renderer.sync(at+Vector2.RIGHT*10,3)
	check(before == renderer.uploads, "movement without a depth crossing")
	var same_band := renderer._player_band
	renderer.sync(at+Vector2.DOWN*11,3)
	check(renderer._player_band == same_band and renderer.uploads==before+2, "only rebuild split band")
	for q in range(4):
		renderer.sync(at,q)
		var total := 0
		for holder in renderer.active.values(): total += holder.get_child(0).multimesh.visible_instance_count
		check(total == [2,8,16,32][q],"LOD count "+str(q))
	var sorts := renderer.full_sorts
	for i in 5:
		rig.cam_yaw += 0.002
		renderer.sync(at, 3)
	check(renderer.full_sorts == sorts + 1, "cumulative yaw threshold")
	renderer.free()
	print("360 degrees, two chunks, max projection error %.6f px" % error)
	return true

func _assets() -> bool:
	preload("res://tests/overworld_shaders.gd").verify(check)
	check(DataDB.stack_atlases.size() == 7 and DataDB.stack_prototypes.size() == 13, "seven regions")
	for id in DataDB.world_regions:
		var atlas := DataDB.stack_atlas(id)
		var tex := DataDB.stack_texture(id)
		check(tex != null and tex.get_size() == Vector2(2048,2048), "texture " + id)
		var img := tex.get_image()
		var used := {}
		for key in DataDB.stack_prototypes:
			var f: Dictionary = atlas.frames[key]
			check(f.sliceCount == DataDB.stack_prototypes[key] and f.slices.size() == f.sliceCount and f.pivot == [64.0,64.0] and f.stepPx>0 and f.footprintRadius>0 and f.windAmp>=0 and f.windAmp<=1, "frame " + key)
			for cell in f.slices + [f.baked]:
				var pos := Vector2i(cell[0],cell[1])
				check(pos.x>=0 and pos.y>=0 and pos.y<16 and (pos.x==15 if cell==f.baked else pos.x<15) and not used.has(pos), "UV " + key)
				used[pos] = true
				var bounds := img.get_region(Rect2i(pos*128,Vector2i(128,128))).get_used_rect()
				check(bounds.has_area() and Rect2i(4,4,120,120).encloses(bounds), "padding " + key)
		check(used.size()==193, "180 slices + 13 baked")
	for boss in DataDB.boss_ascensions.values():
		check(ResourceLoader.exists("res://assets/art/parts/%s.webp" % boss.bossPartId), boss.bossPartId)
	for id in ["kuiniu", "yinglong"]:
		check(ResourceLoader.exists("res://assets/art/foes/%s_boss.webp" % id), id)
	return true

func _topology() -> bool:
	var times := []
	for id in DataDB.world_regions:
		var region := DataDB.world_region(id)
		for seed_val in 100:
			var start := Time.get_ticks_usec()
			var map := ShanhaiWorldGenerator.generate(seed_val,region)
			var cost := Time.get_ticks_usec()-start
			times.append(cost)
			check(cost < 80000, "%s seed %d generated in %d us" % [id,seed_val,cost])
			if seed_val == 0: check(map == ShanhaiWorldGenerator.generate(seed_val,region), "deterministic "+id)
			var sites := {}
			var items := 0
			for site in map.sites:
				sites[site.tile] = true
				if site.kind in ["chest_plain","chest_hidden","spring","stele"]: items += 1
			check(sites.size()==map.sites.size() and items>=10 and items<=15, "distinct sites and loot count")
			var seen := ShanhaiWorldGenerator.reachable(map.terrain, map.gate)
			check(map.terrain.size()==48 and map.elevation[0].size()==48 and map.sites.all(func(s):return seen[s.tile.y*48+s.tile.x]==1), "BFS %s/%d" % [id, seed_val])
	times.sort()
	check(times[664] < 15000, "700 maps generation p95 < 15 ms")
	print("700 maps, generation p95 %.3f ms, max %.3f ms" % [times[664]/1000.0, times.back()/1000.0])
	return true

func _play() -> bool:
	var w := ShanhaiWorldState.create_new(1,401)
	check(SaveManager.save_world_slot(1,w),"create world")
	SceneRouter.current_payload = {"world_slot":1}
	var scene := preload("res://scenes/overworld/overworld_scene.tscn").instantiate() as OverworldScene
	add_child(scene)
	scene.set_process(false)
	var beast := scene.player
	var rig := beast.rig
	check(rig._overworld and not rig._shadow.visible and rig._depth_meshes.is_empty() and rig._mats.is_empty(), "map rig")
	rig.set_overworld_lineup(["tiger","sheep","claw"],"fuzhu")
	rig._process(0.02)
	check(rig._whole_spirit and rig._spirit_holder.get_child(0) is Sprite2D, "map spirit")
	rig.set_overworld_mode(false)
	rig.set_depth_quality(2,2)
	rig.set_lineup(["tiger","sheep","claw"])
	check(rig._depth_active and rig._depth_meshes.size()>=3, "restore battle rig")
	beast.refresh_lineup()
	check(rig._overworld and not rig._depth_active and not rig._whole_spirit, "restore map lineup")
	var start := beast.tile
	var next := start+Vector2i.LEFT
	scene.map.terrain[next.y][next.x] = "shallow_cliff"
	beast.refresh_access()
	check(not beast.walk_to(next),"sealed wing")
	beast.world.reels[3].unlocked = true
	beast.refresh_access()
	check(beast.walk_to(next),"unsealed wing")
	beast.world.reels[3].unlocked = false
	beast.advance(1.0)
	check(beast.tile==start and beast.route.is_empty(),"recheck at step")
	scene.map.terrain[next.y][next.x] = "water"
	beast.refresh_access()
	check(not beast.walk_to(next),"water")
	beast.world.features.free_flight = true
	beast.refresh_access()
	check(beast.walk_to(next),"flight")
	beast.advance(1.0)
	beast.world.features.erase("free_flight")
	scene.map.terrain[next.y][next.x] = "road"
	beast.refresh_access()
	var fog := scene.fog
	check(fog.mask[next.y*48+next.x]==255 and fog.mask[(start.y)*48+start.x+8]==128,"reveal and dim")
	scene._action("scan")
	check(fog.revealed.size()>=3 and fog.scan(next,8,scene.map.sites).is_empty(),"discover once")
	check(scene._sites.has(start+Vector2i(5,3)) and scene._sites.has(start+Vector2i(-3,-4)) and scene._sites.has(start+Vector2i(1,5)),"chest, cave, spring")
	var copy := InkFogMap.new()
	var saved := SaveManager.load_world_slot(1)
	check(copy.restore(JSON.parse_string(JSON.stringify(saved.regions.taishan.fogRle))) and copy.mask==fog.mask,"RLE disk shape")
	check(not copy.restore([255,99999]) and not copy.restore([0,-4]) and copy.mask==fog.mask, "invalid RLE")
	copy.free()
	check(beast.plan(scene.map.boss)>0 and beast.days>=beast.preview.size(),"A* day preview")
	var days := beast.days
	var d0 := beast.world.day as int
	check(beast.walk_to(scene.map.boss),"start walking")
	for i in 128:
		if not beast.route: break
		beast.advance(0.4)
	check(beast.tile==scene.map.boss and beast.days==0 and beast.world.day==(d0+days-1)%30+1,"day cost and arrival")
	for q in range(4):
		scene.set_quality(q)
		scene._sync_view()
		check(scene.renderer.active.size()<=60 and scene.renderer._quality==q,"LOD "+str(q))
		check(scene._weather.visible==(q>0) and scene._weather.count==[0,9,25,48][q],"weather LOD")
	for page in ["map","build","journal","settings"]:
		scene._action(page)
		if page=="settings": scene.hud.settings._close()
		else:
			check(scene.hud.modal.visible,page)
			scene.hud.close()
	scene.free()
	return true

func _governor() -> bool:
	var gov := OverworldQualityGovernor.new()
	gov.configure({"quality":"high"})
	for level in [3,2,1]:
		var ms: float = gov.LIMIT_MS[level]+0.25
		for i in (ceili(2000/ms)*3): gov.sample(ms)
		check(gov.level==level-1,"downgrade "+str(level))
	for i in 5000: gov.sample(13.5)
	check(gov.level==3,"manual ceiling")
	gov.configure({"quality":"auto"})
	for i in 5000: gov.sample(13.5)
	check(gov.level==2,"auto ceiling")
	return true

func _regions_and_input() -> bool:
	for id in DataDB.world_regions:
		var w := ShanhaiWorldState.create_new(3,991)
		w.regionId = id
		check(SaveManager.save_world_slot(3,w),"region save "+id)
		SceneRouter.current_payload = {"world_slot":3}
		var view := preload("res://scenes/overworld/overworld_scene.tscn").instantiate() as OverworldScene
		add_child(view)
		view.set_process(false)
		check(view.map.regionId==id and view._actors.size()==17 and view.renderer._atlas!=null,"region scene "+id)
		check(view._weather.season==ShanhaiWorldRegions.season(view.world) and view._weather.region.id==id,"synchronised weather "+id)
		check(DataDB._stack_path==DataDB.world_regions[id].stackAtlas and DataDB._tex_cache.keys().filter(func(p):return "/overworld/stacks/" in p).size()==1,"one atlas "+id)
		var cam := view.camera
		var from := view.player.tile
		var town: Dictionary = view._landmarks[from]
		for angle in [0,37,45,135,270]:
			cam.cam_yaw = deg_to_rad(angle)
			view._sync_view()
			check(view._pick_tile(cam.world_to_screen(town.point,53))==from, "town hit "+id)
			check(view.player.global_position.distance_to(cam.world_to_screen(view.player.point))<0.01,"billboard "+id)
		cam.cam_yaw = PI*0.5
		view.player.advance(0.4,Vector2.DOWN)
		check(view.player.tile==from+Vector2i.LEFT,"camera relative WASD")
		view.player.advance(0.4,Vector2.DOWN)
		check(view.player.tile==from+2*Vector2i.LEFT,"continuous move")
		var mouse := InputEventMouseMotion.new()
		mouse.button_mask = MOUSE_BUTTON_MASK_RIGHT
		mouse.relative = Vector2(50,0)
		view._unhandled_input(mouse)
		check(is_equal_approx(cam.cam_yaw,PI*0.5+0.35),"drag rotation")
		var button := InputEventMouseButton.new()
		button.pressed = true
		button.button_index = MOUSE_BUTTON_WHEEL_UP
		view._unhandled_input(button)
		check(is_equal_approx(cam.cam_zoom,1.08),"wheel zoom")
		view._action("reset")
		button.button_index = MOUSE_BUTTON_LEFT
		button.position = cam.world_to_screen(cam.tile_to_world(from))
		view._unhandled_input(button)
		check(view.player.route.size()==2 and view.player.days==2,"click path")
		view.player.advance(0.1)
		var partial := view.player.point
		check(view.player.walk_to(from+Vector2i.LEFT) and view.player.route.size()==1 and view.player.point==partial,"retarget in motion")
		view.player.advance(0.3)
		check(view.player.tile==from+Vector2i.LEFT and view.player.days==0, "retarget day cost")
		view.free()
		check(not DataDB._stack_path,"atlas eviction "+id)
	return true
