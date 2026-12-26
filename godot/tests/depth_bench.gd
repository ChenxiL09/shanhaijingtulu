extends Node

# Normal SceneTree playback only. See --scenario, --runs, --seconds and --count below.
const Shots := preload("res://tests/capture_shots.gd")
const CASES := ["idle3", "idle5", "spin", "lock", "nudge", "pick", "respin", "summon", "attack", "swallow", "boss", "capture", "speed", "switch"]
var _battle: BattleScene
var _measuring := false
var _last_us := 0
var _frames: Array[float] = []
var _main: Array[float] = []
var _cpu: Array[float] = []
var _gpu: Array[float] = []
var _sub_gpu: Array[float] = []
var _draws: Array[int] = []
var _views: Array[SubViewport] = []
var _peak := {}
var _rendering := false
var _out := "user://depth-bench"
var _runs := 3
var _seconds := 0.0
var _count := 0
var _cases := PackedStringArray(CASES)
var _failed := false
var _assembly: Array[float] = []
var _first_tick: Array[float] = []
var _first_mount := {}
var _before_nodes := 0
var _before_bytes := 0

func _ready() -> void:
	SaveManager.begin_test()
	SaveManager.prefs.mute = true
	AudioDirector.apply_prefs()
	get_viewport().gui_disable_input = true
	process_priority = 1000
	_rendering = DisplayServer.get_name() != "headless"
	for arg in OS.get_cmdline_user_args():
		if arg.begins_with("--out="): _out = arg.trim_prefix("--out=")
		if arg.begins_with("--runs="): _runs = arg.get_slice("=", 1).to_int()
		if arg.begins_with("--seconds="): _seconds = arg.get_slice("=", 1).to_float()
		if arg.begins_with("--count="): _count = arg.get_slice("=", 1).to_int()
		if arg.begins_with("--scenario="): _cases = arg.get_slice("=", 1).split(",")
		if arg.begins_with("--depth-quality=") and SaveManager.test_depth_quality < 0: _failed = true
	if SaveManager.test_depth_quality < 0: SaveManager.test_depth_quality = InkDepth.Quality.OFF
	if _failed or _runs < 1 or _seconds < 0 or _count < 0:
		get_tree().quit(1)
		return
	for scenario in _cases:
		if scenario not in CASES and scenario != "idle_pilots":
			push_error("Unknown benchmark scenario " + scenario)
			get_tree().quit(1)
			return
	if _rendering:
		RenderingServer.viewport_set_measure_render_time(get_viewport().get_viewport_rid(), true)
		get_tree().node_added.connect(_watch_view)
	_run.call_deferred()

func _mount(five: bool, pilots := false) -> void:
	if is_instance_valid(_battle):
		_battle.queue_free()
		await get_tree().process_frame
	var start := Time.get_ticks_usec()
	var journey := Shots._make_taotie_battle() if pilots else (Shots._make_bronze_five() if five else Shots._make_fuzhu_battle())
	SceneRouter.current_payload = {"journey":journey, "skip_intro":true}
	_battle = preload("res://scenes/battle/battle_scene.tscn").instantiate()
	add_child(_battle)
	_battle.beast._rng.seed = 20261226
	_battle.enemy._rng.seed = 20261226
	_battle.cam_rig.set_test_view(0, 0)
	for d in _battle.slot_machine._drums: d.strip.draw.connect(_refreshed)
	var built := Time.get_ticks_usec()
	await get_tree().process_frame
	var build_ms := (built-start)*.001
	var tick_ms := (Time.get_ticks_usec()-built)*.001
	if _first_mount.is_empty():
		_first_mount = {"assembly_ms":build_ms,"to_next_frame_ms":tick_ms}
	if _measuring:
		_assembly.append(build_ms)
		_first_tick.append(tick_ms)

func _watch_view(vp: Node) -> void:
	if not vp is SubViewport: return
	_views.append(vp)
	vp.tree_exiting.connect(_views.erase.bind(vp))
	RenderingServer.viewport_set_measure_render_time(vp.get_viewport_rid(), true)

func _refreshed() -> void:
	if _measuring: _peak.strip_redraws += 1

func _begin() -> void:
	for a in [_frames, _main, _cpu, _gpu, _sub_gpu, _draws, _assembly, _first_tick]: a.clear()
	_before_nodes = get_tree().get_node_count()
	_before_bytes = OS.get_static_memory_usage()
	_peak = {"nodes":0, "ghosts":0, "strip_redraws":0, "texture_bytes":0, "video_bytes":0,"static_bytes":0}
	_last_us = Time.get_ticks_usec()
	_measuring = true

func _process(_dt: float) -> void:
	if not _measuring: return
	var now := Time.get_ticks_usec()
	_frames.append((now - _last_us) / 1000.0)
	_last_us = now
	_main.append(Performance.get_monitor(Performance.TIME_PROCESS) * 1000.0)
	_peak.static_bytes = maxi(_peak.static_bytes,OS.get_static_memory_usage())
	_peak.nodes = maxi(_peak.nodes, int(Performance.get_monitor(Performance.OBJECT_NODE_COUNT)))
	if is_instance_valid(_battle):
		_peak.ghosts = maxi(_peak.ghosts, _battle.beast._smear_layer.get_child_count() + _battle.enemy._smear_layer.get_child_count())
	if not _rendering: return
	_draws.append(int(Performance.get_monitor(Performance.RENDER_TOTAL_DRAW_CALLS_IN_FRAME)))
	_peak.texture_bytes = maxi(_peak.texture_bytes, int(Performance.get_monitor(Performance.RENDER_TEXTURE_MEM_USED)))
	_peak.video_bytes = maxi(_peak.video_bytes, int(Performance.get_monitor(Performance.RENDER_VIDEO_MEM_USED)))
	var rid := get_viewport().get_viewport_rid()
	_cpu.append(RenderingServer.viewport_get_measured_render_time_cpu(rid))
	_gpu.append(RenderingServer.viewport_get_measured_render_time_gpu(rid))
	# Per-viewport timers may lag a frame. Never accumulate stale times for idle UPDATE_ONCE views.
	var sub_ms := 0.0
	for vp in _views:
		if is_instance_valid(vp) and vp.render_target_update_mode == SubViewport.UPDATE_ONCE:
			sub_ms += RenderingServer.viewport_get_measured_render_time_gpu(vp.get_viewport_rid())
	if sub_ms > 0: _sub_gpu.append(sub_ms)

func _p95(samples: Array):
	if samples.is_empty(): return null
	samples.sort()
	var n: float = samples[ceili(samples.size() * .95) - 1]
	return snappedf(n, .001) if n > 0 else null

func _summary() -> Dictionary:
	_measuring = false
	_frames.sort()
	var total := 0.0
	var slow := 0
	var very_slow := 0
	for ms in _frames:
		total += ms
		if ms > 33.3: slow += 1
		if ms > 50: very_slow += 1
	var n := _frames.size()
	var calls := 0.0
	for d in _draws: calls += d
	if not _rendering:
		_peak.texture_bytes = null
		_peak.video_bytes = null
	return {"frames":n, "mean_ms":snappedf(total/n, .001), "p50_ms":_frames[ceili(.5*n)-1],
		"p95_ms":_frames[ceili(.95*n)-1], "p99_ms":_frames[ceili(.99*n)-1], "max_ms":_frames.back(),
		"over_33_3_ms":slow, "over_50_ms":very_slow, "main_process_p95_ms":_p95(_main),
		"draw_mean":snappedf(calls/n,.01) if _rendering else null, "draw_peak":_draws.max() if _rendering else null,
		"render_cpu_p95_ms":_p95(_cpu), "gpu_p95_ms":_p95(_gpu), "active_subviewport_gpu_p95_ms":_p95(_sub_gpu),
		"subviewport_samples":_sub_gpu.size(), "peak":_peak, "nodes_start":_before_nodes,"nodes_end":get_tree().get_node_count(),
		"static_bytes_start":_before_bytes,"static_bytes_end":OS.get_static_memory_usage(),
		"assembly_p95_ms":_p95(_assembly),"to_next_frame_p95_ms":_p95(_first_tick)}

func _exercise(scenario: String) -> void:
	var duration := _seconds if _seconds > 0 else (60.0 if scenario == "speed" else 30.0)
	if scenario.begins_with("idle"):
		await get_tree().create_timer(duration).timeout
		return
	var machine := _battle.slot_machine
	var state := _battle.state
	var axes := ShanhaiControls.movable(state)
	var spin := ShanhaiCombatReducer.reduce(state, {"type":"spin"})
	var stops := _battle.director._stops(spin.events, 0, spin.state.reels)
	var count := 20 if scenario in ["nudge","pick","respin","summon","swallow","capture"] else 30
	if scenario=="attack": count = 50
	if _count: count = _count
	var strike := {}
	if scenario=="attack":
		for event in ShanhaiCombatReducer.reduce(state,{"type":"attack"}).events:
			if event.type=="strike": strike = event
		if strike.is_empty():
			_failed = true
			return
	var start := Time.get_ticks_msec()
	var i := 0
	while (Time.get_ticks_msec()-start < duration * 1000 if scenario == "speed" else i < count):
		match scenario:
			"attack":
				await _battle.director.attack_fx.play_player_strike(state,strike.result,strike.lineup)
				if _battle.beast.dash.ghosts!=4 or not _battle.beast.dash.offset.is_zero_approx(): _failed = true
			"summon":
				_battle.director.synth_fx.summon("夫诸","water",1.03,true)
				await get_tree().create_timer(1.03).timeout
				_battle.stage.set_dim(0.)
			"swallow":
				await _battle.director.play_events(state,[{"type":"seal","text":"吞槽"}])
				await get_tree().create_timer(.36).timeout
			"boss":
				_battle.beast.set_shield(25)
				await _battle.director.attack_fx.play_enemy_hit("taotie",25,25,"扑击")
				_battle.beast.set_shield(0)
			"capture":
				await _battle.director.attack_fx.play_victory_capture()
				if _battle.enemy._pivot.visible: _failed = true
				if i+1<count:
					_battle.enemy.set_enemy("xingxing")
					_battle.enemy.set_enemy("taotie")
			"spin", "speed":
				if scenario == "speed":
					machine.play_spin_anim(axes, -1, 4., stops)
					machine.accelerate_spin()
					while machine._spinning: await get_tree().process_frame
				else:
					await machine.play_spin_anim(axes, -1, 1., stops)
			"lock":
				for locked in [true, false]:
					machine.pulse_lock(1, locked)
					await get_tree().create_timer(.15).timeout
			"switch":
				await _mount(i % 2 == 1)
			_:
				var action := {"type":"card", "index":state.hand.find("respin+" if scenario == "respin" else scenario), "reel":1, "direction":1, "slot":1}
				var result := ShanhaiCombatReducer.reduce(state, action)
				if not result.changed:
					push_error("Rejected action: " + scenario)
					_failed = true
					return
				await _battle.director.play_events(result.state, result.events)
				_battle._refresh_all(state)
				await get_tree().process_frame
		i += 1
	if scenario in ["attack","boss","capture","summon","swallow"]:
		await get_tree().create_timer(2.).timeout
		if _battle.beast._smear_layer.get_child_count() or _battle.enemy._smear_layer.get_child_count():
			push_error("Trail leak in "+scenario)
			_failed = true
		if scenario in ["attack","boss"] and get_tree().get_node_count() > _before_nodes:
			push_error("Extra nodes after "+scenario)
			_failed = true

func _run() -> void:
	var quality: String = InkDepth.LEVELS[SaveManager.test_depth_quality]
	var report := {"quality":quality, "engine":Engine.get_version_info().string,
		"os":OS.get_name()+" "+OS.get_version(), "cpu":OS.get_processor_name(), "display":DisplayServer.get_name(),
		"renderer":RenderingServer.get_current_rendering_method() if _rendering else null,
		"driver":RenderingServer.get_current_rendering_driver_name() if _rendering else null,
		"api":RenderingServer.get_video_adapter_api_version() if _rendering else null,
		"gpu":RenderingServer.get_video_adapter_name() if _rendering else null,
		"vsync":DisplayServer.window_get_vsync_mode() if _rendering else null,
		"framebuffer":str(get_viewport().get_texture().get_size()) if _rendering else null,
		"warmup_s":5, "seconds_override":_seconds, "count_override":_count, "cases":{}}
	for scenario in _cases:
		var results := []
		for i in _runs:
			await _mount(scenario != "idle3", scenario in ["idle_pilots","summon","swallow","boss","capture"])
			await get_tree().create_timer(5).timeout
			_begin()
			await _exercise(scenario)
			await get_tree().process_frame
			if _failed or _frames.is_empty():
				get_tree().quit(1)
				return
			var result := _summary()
			# The last card can still be fading. Check cleanup outside the timing window.
			if scenario in ["nudge","pick","respin"]:
				await get_tree().create_timer(2.).timeout
				result.nodes_after_2s = get_tree().get_node_count()
				if result.nodes_after_2s > _before_nodes:
					push_error("Extra nodes after "+scenario)
					get_tree().quit(1)
					return
			results.append(result)
			print("BENCH ", quality, " ", scenario, " #", i+1, " ", JSON.stringify(result))
		var p95s := results.map(func(r): return r.p95_ms)
		p95s.sort()
		var median: float = (p95s[(_runs-1)/2] + p95s[_runs/2]) * .5
		report.cases[scenario] = {"runs":results, "median_p95_ms":median, "worst_p95_ms":p95s.back()}
	DirAccess.make_dir_recursive_absolute(ProjectSettings.globalize_path(_out))
	report.first_mount = _first_mount
	var file := FileAccess.open(_out.path_join(quality+".json"), FileAccess.WRITE)
	if file:
		file.store_string(JSON.stringify(report, "\t"))
		file.close()
	else:
		push_error("Cannot write report to " + _out)
	_battle.queue_free()
	await Shots.stop_audio()
	get_tree().quit(0 if file else 1)
