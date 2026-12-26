extends Node

## Dynamic《雾山五行》AudioDirector:
## - Synchronized intensity switching across 5 music suites (south/west/north/wilds/mirror)
## - Suspense low-pass filter ducking (20 kHz -> 900 Hz -> slam back open!)
## - Ascending pentatonic chime pitch for Balatro-style scoring beats
## - Slight pitch/volume randomization to eliminate robotic repetition

const PENTATONIC: Array = [1.0, 1.12246, 1.25992, 1.49831, 1.68179, 2.0]

var _sfx_cache: Dictionary = {}
var _music_players: Dictionary = {}
var _current_suite: String = ""
var _current_scene: String = ""
var _sfx_pool: Array = []
var _pool_idx: int = 0
var _rng := RandomNumberGenerator.new()
var _lp_tween: Tween = null
var _music_bus_idx: int = -1
var _sfx_bus_idx: int = -1

func _ready() -> void:
	_rng.randomize()
	_music_bus_idx = AudioServer.get_bus_index("Music")
	_sfx_bus_idx = AudioServer.get_bus_index("SFX")
	for i in range(12):
		var p := AudioStreamPlayer.new()
		p.bus = "SFX"
		add_child(p)
		_sfx_pool.append(p)
	apply_prefs()

func apply_prefs() -> void:
	var mute := bool(SaveManager.prefs.get("mute", false))
	var master := float(SaveManager.prefs.get("master", 100.0)) / 100.0
	var effects := float(SaveManager.prefs.get("effects", 100.0)) / 100.0
	var music_on := bool(SaveManager.prefs.get("music", true))
	var master_idx := AudioServer.get_bus_index("Master")
	if master_idx >= 0:
		AudioServer.set_bus_mute(master_idx, mute)
		AudioServer.set_bus_volume_db(master_idx, linear_to_db(maxf(0.001, master * 0.9)))
	if _sfx_bus_idx >= 0:
		AudioServer.set_bus_volume_db(_sfx_bus_idx, linear_to_db(maxf(0.001, effects)))
	if _music_bus_idx >= 0:
		AudioServer.set_bus_mute(_music_bus_idx, not music_on)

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
	for k in _music_players.keys():
		var old_p: AudioStreamPlayer = _music_players[k]
		if k != key and old_p.playing:
			var tw := create_tween()
			tw.tween_property(old_p, "volume_db", -42.0, 0.6)
			tw.tween_callback(old_p.stop)
	var player: AudioStreamPlayer
	if _music_players.has(key):
		player = _music_players[key]
	else:
		player = AudioStreamPlayer.new()
		player.bus = "Music"
		add_child(player)
		_music_players[key] = player
	player.stream = stream
	player.volume_db = -30.0
	player.play()
	var fin := create_tween()
	fin.tween_property(player, "volume_db", 0.0, 0.65)
