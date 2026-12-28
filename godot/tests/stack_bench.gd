extends Node

const CASES := ["wide_45", "dense_center", "spin_cross_chunks", "mountain_fog"]
const CENTER := Vector2(2304,2304)
const MAP := preload("res://scenes/overworld/overworld_scene.tscn")
const BATTLE := preload("res://scenes/battle/battle_scene.tscn")
const E := preload("res://core/world_economy.gd")
var scene: OverworldScene
var gpu := DisplayServer.get_name()!="headless"
var failed := false
var args := OS.get_cmdline_user_args()
var rows := []
var snapshots := []
var changes := []
var frames := 150
var out := ""
var runs := 1

func _ready() -> void:
	SaveManager.begin_test()
	SaveManager.prefs.mute = true
	AudioDirector.apply_prefs()
	Engine.max_fps = 0
	if gpu: DisplayServer.window_set_vsync_mode(DisplayServer.VSYNC_DISABLED)
	for arg in args:
		if arg.begins_with("--runs="): runs = maxi(1,int(arg.get_slice("=",1)))
		if arg.begins_with("--out="): out = arg.trim_prefix("--out=")
	if "--quick" in args or not gpu: frames = 32
	get_tree().create_timer(900*runs,true,false,true).timeout.connect(func():get_tree().quit(2))
	_run.call_deferred()

func _world() -> Dictionary:
	var w := ShanhaiWorldState.create_new(1,401)
	w.realmTier = 7
	w.gold = 100000
	w.features.free_flight = true
	for r in w.reels: r.unlocked = true
	for region in DataDB.world_regions.values():
		var town: String = region.towns[0].id
		if town not in w.litTowns:
			w.litTowns.append(town)
			w.litWaypoints.append(town)
	return w

func _enter(w: Dictionary) -> void:
	if not SaveManager.save_world_slot(1,w):
		push_error("fixture save failed")
		failed = true
	SceneRouter.current_payload = {"world_slot":1}
	scene = MAP.instantiate()
	add_child(scene)
	scene.set_process(false)
	scene.set_quality(3)
	scene._sync_view()
	await get_tree().process_frame

func _run() -> void:
	print("STACK BENCH ",RenderingServer.get_video_adapter_name() if gpu else "headless CPU only", " ",get_viewport().get_visible_rect().size," frames=",frames)
	var terrain_only := "--mutations-only" in args
	for run in runs:
		for region in DataDB.world_regions.values():
			if terrain_only and region.id not in ["jiushan","zhangwei"]: continue
			var w := _world()
			w.regionId = region.id
			w.pos = DataDB.world_town(region.towns[0].id).springPos.duplicate()
			if w.regionId in ["zhangwei","xiongli"]: w.day = 11
			await _enter(w)
			if gpu and "--shots" in args and run==0: await _screenshots()
			if "--shots-only" not in args:
				if not terrain_only: await _matrix()
				await _mutations()
			scene.queue_free()
			await get_tree().process_frame
	if terrain_only:
		if changes.size()!=11*runs: failed = true
	elif "--shots-only" not in args:
		if rows.size()!=112*runs or changes.size()!=11*runs: failed = true
		await _cycle()
		if snapshots.size()!=(2 if "--quick" in args else 10): failed = true
	if out:
		var file := FileAccess.open(out,FileAccess.WRITE)
		if file: file.store_string(JSON.stringify({"gpu":gpu,"adapter":RenderingServer.get_video_adapter_name(),
			"viewport":str(get_viewport().get_visible_rect().size),"frames":frames,"rows":rows,"changes":changes,"recovery":snapshots}))
		else: failed = true
	await preload("res://tests/capture_shots.gd").stop_audio()
	print("STACK BENCH RESULT: ", "FAIL" if failed else "PASS", " groups=",rows.size()," cycles=",snapshots.size())
	get_tree().quit(1 if failed else 0)

func _matrix() -> void:
	var normal := scene.ground.props
	var dense := []
	for y in 48:
		for x in 48:
			dense.append({"id":"%d-%d"%[x,y],"point":scene.camera.tile_to_world(Vector2i(x,y)),
				"type":["peak_a","tree_a","peak_b","tree_b","town_major"][(x*7+y)%5]})
	var peak := normal.duplicate()
	for i in 12:
		peak.append({"id":"ridge"+str(i),"point":CENTER+Vector2.from_angle(i*TAU/12)*154,"type":"peak_a","scale":1.6})
	for q in [3,2,1,0]:
		scene.set_quality(q)
		for scenario in CASES:
			scene.ground.props = dense if scenario=="dense_center" else (peak if scenario=="mountain_fog" else normal)
			scene._build_props()
			await _measure(scenario)
	scene.ground.props = normal
	scene.set_quality(3)
	scene._build_props()

func _screenshots() -> void:
	var id: String = scene.region.id
	if id not in ["xiongli","guishan"] and (id!="taishan" or "--legacy-shots" not in args): return
	var dir := "/tmp/godot_home"
	DirAccess.make_dir_recursive_absolute(dir)
	scene._action("scan")
	scene.fog._ring = 0.0
	scene.hud.message("点击寻路  ·  WASD 移动  ·  Q / E 或右键旋转  ·  滚轮缩放  ·  中键平移")
	if id=="guishan":
		scene.player.point = CENTER
		scene.fog.reveal(Vector2i(24,24),13)
	for angle in ([0,37,135] if id=="taishan" else [37 if id=="xiongli" else 145]):
		scene.camera.cam_yaw = deg_to_rad(angle)
		scene.camera.cam_zoom = 1.21 if angle==0 else 1.08
		scene.camera.cam_pos = scene.player.point+Vector2(136,0)
		if angle==37: scene.player.plan(scene.player.tile+Vector2i(4,-2))
		for i in 15:
			scene._time += .016
			scene._sync_view()
			await get_tree().process_frame
		RenderingServer.force_draw(false)
		var path := dir+("/m1-%03d.png"%angle if id=="taishan" else "/m7-"+id+".png")
		var img := get_viewport().get_texture().get_image()
		if img.get_format() in [Image.FORMAT_RGBAH,Image.FORMAT_RGBH,Image.FORMAT_RGBAF,Image.FORMAT_RGBF]:
			img.convert(Image.FORMAT_RGBA8)
			img.linear_to_srgb()
		if img.save_png(path)!=OK: failed = true
		print("Captured ",path)
		scene.player.preview.clear()

func _measure(scenario: String) -> void:
	var times := PackedFloat64Array()
	var calls := 0
	var meshes := 0
	var chunks := 0
	var peak := 0
	var heap := 0
	var cam := scene.camera
	cam.cam_zoom = .65 if scenario=="wide_45" else 1.
	cam.cam_yaw = PI/4 if scenario=="wide_45" else 0.
	var before := Time.get_ticks_usec()
	var last_tile := Vector2i(-1,-1)
	for i in range(-30,frames):
		var t := float(i)/float(frames-1)
		var pos := CENTER
		if scenario=="spin_cross_chunks":
			pos += Vector2(1100,680)*cos(t*TAU)
			cam.cam_yaw = t*TAU
		if scenario=="mountain_fog":
			cam.cam_yaw = t*TAU
			pos += Vector2.from_angle(t*TAU)*130
		scene.player.point = pos
		cam.cam_pos = pos
		var tile := cam.screen_to_tile(cam.viewport*.5)
		if tile!=last_tile:
			scene.fog.reveal(tile,8)
			last_tile = tile
		scene._time += 1./60.
		scene._sync_view()
		await get_tree().process_frame
		var now := Time.get_ticks_usec()
		if i>=0:
			times.append((now-before)/1000.)
			meshes = maxi(meshes,scene.renderer.active.size())
			chunks = maxi(chunks,scene.renderer._visible.size())
			heap = maxi(heap,OS.get_static_memory_usage())
			if gpu:
				calls = maxi(calls,RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TOTAL_DRAW_CALLS_IN_FRAME))
				peak = maxi(peak,RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_VIDEO_MEM_USED))
		before = now
	times.sort()
	var ms := times[ceili(frames*.95)-1]
	var bad := meshes==0 or meshes>60 or (scenario=="wide_45" and chunks!=36)
	if gpu and (calls<=0 or calls>120 or (scene.quality>=2 and ms>16.7)): bad = true
	failed = failed or bad
	var row := {"region":scene.region.id,"quality":InkDepth.LEVELS[scene.quality],"scenario":scenario,"chunks":chunks,
		"meshes":meshes,"calls":calls,"p50":times[frames/2],"p95":ms,"vram":peak,"heap":heap}
	rows.append(row)
	print("%s %s %s chunks=%d meshes=%d draws=%d p95=%.3f ms vram=%d %s"%[row.region,row.quality,scenario,chunks,meshes,calls,ms,peak,"FAIL" if bad else "OK" if gpu else "CPU"])

func _mutations() -> void:
	var id: String = scene.region.id
	if id not in ["jiushan","zhangwei"]: return
	for i in 9 if id=="jiushan" else 2:
		var p: Vector2i
		if id=="jiushan":
			var site: Dictionary = ShanhaiRegionalQuest.targets(scene.map)[i]
			scene.runtime.get_or_add("sealedHeads",[]).append(site.id)
			p = site.tile
		else:
			scene.world.day = 1 if i==0 else 11
			p = scene.map.bridgeSpan[4]
		scene.camera.cam_pos = scene.camera.tile_to_world(p)
		scene.fog.reveal(p,10)
		scene._sync_view()
		await get_tree().process_frame
		var then := Time.get_ticks_usec()
		scene.after_transaction()
		scene._sync_view()
		var cpu := (Time.get_ticks_usec()-then)/1000.
		await get_tree().process_frame
		var ms := (Time.get_ticks_usec()-then)/1000.
		changes.append({"region":id,"cpu":cpu,"frame":ms})
		print("MUTATION ",id," cpu=",cpu," frame=",ms)

# Keep the temporary strong-reference list out of the suspended coroutine.
func _watch(refs: Array) -> void:
	# Fill bands, then push off-screen bands into the pool before unloading the world.
	scene.camera.cam_pos = CENTER
	for zoom in [.65,1.6]:
		scene.camera.cam_zoom = zoom
		scene._sync_view()
	if not scene.renderer.pool: failed = true
	for band in scene.renderer.active.values()+scene.renderer.pool:
		refs.append(weakref(band.get_child(0).multimesh))
	for obj in [scene,scene.renderer,scene._weather,scene.fog._texture,scene.renderer._atlas,scene.ground.noise,
			scene.ground.material.get_shader_parameter("terrain_map"),scene.ground.material.get_shader_parameter("brush_map")]+scene._foe_textures.values():
		refs.append(weakref(obj))

func _cycle() -> void:
	var w := _world()
	var refs := []
	var loop_count := 2 if "--quick" in args else 10
	for lap in range(-1,loop_count):
		for region in DataDB.world_regions.values():
			if region.id!=w.regionId and not E.transact(w,"teleport",{"id":region.towns[0].id}).ok:
				push_error("teleport "+region.id)
				failed = true
				return
			await _enter(w)
			w = scene.world
			_watch(refs)
			scene.queue_free()
			await get_tree().process_frame
			SceneRouter.current_payload = ShanhaiBattleBridge.pack_battle_payload(w,{"kind":"wild","enemy_id":region.normalEnemies[0]})
			SceneRouter.current_payload.skip_intro = true
			var battle := BATTLE.instantiate() as BattleScene
			refs.append(weakref(battle))
			add_child(battle)
			await get_tree().process_frame
			battle.queue_free()
			await get_tree().process_frame
			SceneRouter.current_payload = {}
		await get_tree().create_timer(1.,true,false,true).timeout
		for i in 5: await get_tree().process_frame
		var live := refs.filter(func(r): return r.get_ref()!=null)
		if live or DataDB._stack_path or DataDB._tex_cache.keys().any(func(k):return k.contains("/overworld/stacks/")):
			print("retained: ",live.map(func(r):return r.get_ref().get_class()))
			failed = true
		refs.clear()
		var point := {"lap":lap+1,"objects":int(Performance.get_monitor(Performance.OBJECT_COUNT)),
			"nodes":int(Performance.get_monitor(Performance.OBJECT_NODE_COUNT)),"orphans":int(Performance.get_monitor(Performance.OBJECT_ORPHAN_NODE_COUNT)),
			"vram":RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_VIDEO_MEM_USED),
			"texture":RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TEXTURE_MEM_USED),"live":live.size()}
		print("RECOVERY ",point)
		if lap>=0: snapshots.append(point)
	for key in ["objects","nodes","orphans","vram","texture"]:
		var growth := true
		for i in range(1,snapshots.size()):
			if snapshots[i][key]<=snapshots[i-1][key]: growth = false
		if growth or snapshots[-1][key]>snapshots[0][key]+(1048576 if key in ["vram","texture"] else 3):
			failed = true
			print("UNSTABLE ",key)
