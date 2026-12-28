extends Node

## Dynamic《雾山五行》AudioDirector:
## - Synchronized intensity switching across 5 music suites (south/west/north/wilds/mirror)
## - Suspense low-pass filter ducking (20 kHz -> 900 Hz -> slam back open!)
## - Ascending pentatonic chime pitch for Balatro-style scoring beats
## - Slight pitch/volume randomization to eliminate robotic repetition

const PENTATONIC: Array = [1.0, 1.12246, 1.25992, 1.49831, 1.68179, 2.0]

var _sfx_cache: Dictionary = {}
var _music_players: Dictionary = {}
var _ambient: Array[AudioStreamPlayer] = []
var _closing := false
var _fade: Tween
var _music_fade: Tween
var _current_suite: String = ""
var _current_scene: String = ""
var _sfx_pool: Array = []
var _pool_idx: int = 0
var _rng := RandomNumberGenerator.new()
var _lp_tween: Tween = null
var _music_bus_idx: int = -1
var _sfx_bus_idx: int = -1

func _ready() -> void:
	get_tree().auto_accept_quit = false
	get_tree().root.close_requested.connect(_on_close_requested)
	_rng.randomize()
	_music_bus_idx = AudioServer.get_bus_index("Music")
	_sfx_bus_idx = AudioServer.get_bus_index("SFX")
	for i in range(12):
		var p := AudioStreamPlayer.new()
		p.bus = "SFX"
		add_child(p)
		_sfx_pool.append(p)
	for i in 2:
		var bed := AudioStreamPlayer.new()
		bed.bus = "Ambient"
		add_child(bed)
		_ambient.append(bed)
	apply_prefs()

# Let the driver drain the last mixed block before the window destroys the audio server.
func _on_close_requested() -> void:
	if _closing: return
	_closing = true
	if _music_fade: _music_fade.kill()
	if _fade: _fade.kill()
	for player in get_children():
		if player is AudioStreamPlayer:
			player.stop()
			player.stream = null
	await get_tree().create_timer(.2,true,false,true).timeout
	get_tree().quit()

func apply_prefs() -> void:
	var mute := bool(SaveManager.prefs.get("mute", false))
	var master := float(SaveManager.prefs.get("master", 100.0)) / 100.0
	var effects := float(SaveManager.prefs.get("effects", 100.0)) / 100.0
	var music_on := bool(SaveManager.prefs.get("music", true))
	var master_idx := AudioServer.get_bus_index("Master")
	if master_idx >= 0:
		AudioServer.set_bus_mute(master_idx, mute or master<=0.)
		AudioServer.set_bus_volume_db(master_idx, linear_to_db(maxf(0.001, master * 0.9)))
	if _sfx_bus_idx >= 0:
		AudioServer.set_bus_mute(_sfx_bus_idx,effects<=0.)
		AudioServer.set_bus_volume_db(_sfx_bus_idx, linear_to_db(maxf(0.001, effects)))
	var ambient := AudioServer.get_bus_index("Ambient")
	if ambient>=0:
		AudioServer.set_bus_mute(ambient,effects<=0.)
		AudioServer.set_bus_volume_db(ambient,linear_to_db(maxf(.001,effects))-9.)
	if _music_bus_idx >= 0:
		AudioServer.set_bus_mute(_music_bus_idx, not music_on)

# Two voices are enough even for rapid travel. A superseded fade cannot stop the new bed.
func set_ambient(region := "") -> void:
	if _closing: return
	if _fade: _fade.kill()
	var target: AudioStreamPlayer
	if region:
		var stream := load("res://assets/audio/ambient/"+region+".wav") as AudioStreamWAV
		if not stream: return
		stream.loop_mode = AudioStreamWAV.LOOP_FORWARD
		stream.loop_end = roundi(stream.get_length()*stream.mix_rate)
		for p in _ambient:
			if p.stream==stream: target = p
		if not target:
			target = _ambient[0] if not _ambient[0].playing or (_ambient[1].playing and _ambient[0].volume_db<_ambient[1].volume_db) else _ambient[1]
			target.stream = stream
			target.volume_linear = 0.
		if not target.playing: target.play()
	_fade = create_tween().set_parallel().set_trans(Tween.TRANS_SINE)
	for p in _ambient:
		_fade.tween_property(p,"volume_linear",1. if p==target else 0.,.8)
	_fade.chain().tween_callback(func():
		for p in _ambient:
			if p!=target:
				p.stop()
				p.stream = null
	)

func _load_wav(path: String) -> AudioStream:
	if _sfx_cache.has(path):
		return _sfx_cache[path]
	if ResourceLoader.exists(path):
		var s = load(path)
		if s is AudioStream:
			_sfx_cache[path] = s
			return s
	return null

func play_sfx(cue: String, pitch_scale: float = 1.0, jitter: float = 0.04, volume_db: float = 0.0) -> void:
	if _closing: return
	if bool(SaveManager.prefs.get("mute", false)):
		return
	var path := "res://assets/audio/sfx/" + cue + ".wav"
	var stream := _load_wav(path)
	if stream == null:
		return
	var p: AudioStreamPlayer = _sfx_pool[_pool_idx]
	_pool_idx = (_pool_idx + 1) % _sfx_pool.size()
	p.stream = stream
	p.pitch_scale = maxf(0.4, pitch_scale + _rng.randf_range(-jitter, jitter))
	p.volume_db = volume_db + _rng.randf_range(-1.2, 0.8)
	p.play()

func play_beat(kind: String, index: int) -> void:
	var cue := "beat_part"
	match kind:
		"relic": cue = "beat_relic"
		"seal": cue = "beat_seal"
		"counter": cue = "beat_counter"
		"sky": cue = "beat_sky"
	var pitch := float(PENTATONIC[index % PENTATONIC.size()]) * (1.0 + 0.12 * floorf(float(index) / 6.0))
	play_sfx(cue, pitch, 0.015, 0.5)

func play_synth_tier(tier: int) -> void:
	var t := clampi(tier, 1, 5)
	play_sfx("synth_" + str(t), 1.0, 0.01, 2.0)

func set_suspense_duck(active: bool) -> void:
	if _music_bus_idx < 0:
		return
	var eff := AudioServer.get_bus_effect(_music_bus_idx, 0) as AudioEffectLowPassFilter
	if eff == null:
		return
	if _lp_tween != null and _lp_tween.is_running():
		_lp_tween.kill()
	_lp_tween = create_tween()
	var target := 880.0 if active else 20000.0
	_lp_tween.tween_property(eff, "cutoff_hz", target, 0.28 if active else 0.16).set_trans(Tween.TRANS_CUBIC)

func set_music(scene_name: String, act: int = 1, enemy_id: String = "") -> void:
	if _closing: return
	var suite := "south"
	if enemy_id == "chaos": suite = "mirror"
	elif act == 4: suite = "wilds"
	elif act == 3: suite = "north"
	elif act == 2: suite = "west"
	var mapped := scene_name
	if mapped == "boss": mapped = "climax"
	if suite == _current_suite and mapped == _current_scene:
		return
	_current_suite = suite
	_current_scene = mapped
	var key := suite + "_" + mapped
	var path := "res://assets/audio/music/" + key + ".wav"
	var stream := _load_wav(path)
	if stream == null:
		return
	if stream is AudioStreamWAV:
		stream.loop_mode = AudioStreamWAV.LOOP_FORWARD
		stream.loop_end = int(stream.get_length() * stream.mix_rate)
	if _music_fade: _music_fade.kill()
	_music_fade = create_tween().set_parallel()
	for k in _music_players.keys():
		var old_p: AudioStreamPlayer = _music_players[k]
		if k != key and old_p.playing:
			_music_fade.tween_property(old_p,"volume_db",-42.,.6)
			_music_fade.tween_callback(old_p.stop).set_delay(.6)
	var player: AudioStreamPlayer
	if _music_players.has(key):
		player = _music_players[key]
	else:
		player = AudioStreamPlayer.new()
		player.bus = "Music"
		add_child(player)
		_music_players[key] = player
	if not player.playing:
		player.stream = stream
		player.volume_db = -30.0
		player.play()
	_music_fade.tween_property(player,"volume_db",0.,.65)
