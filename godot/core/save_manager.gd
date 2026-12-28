extends Node

## Native Godot persistence (user://shanhai_save.json) + HTML localStorage JSON import.

const SAVE_PATH := "user://shanhai_save.json"
const WORLD_PATH := "user://shanhai_world_slot_%d.json"
const WORLD_SLOTS := [1, 2, 3]

const DEFAULT_PREFS := {
	"mute": false,
	"music": true,
	"master": 100.0,
	"effects": 100.0,
	"speed": 1.0,
	"shake": 1.0,
	"quality": "auto",
	"depth_enabled": true,
	"full_cinematic": false,
	"simple": false,
	"veteran": true,
}

const DEFAULT_ARCHIVE := {
	"stars": {},
	"tower": 0,
	"best": 0,
	"slain": [],
	"seals": [],
	"guardian": "",
	"species": {},
	"clears": 0,
	"daily": 0,
	"runsCompleted": 0,
}

var test_no_save := false
var test_depth_quality := -1
var prefs := DEFAULT_PREFS.duplicate(true)
var archive := DEFAULT_ARCHIVE.duplicate(true)
var seen_fx: Dictionary = {}
var current_run: Dictionary = {}
var active_world: Dictionary = {}
var _test_world_slots: Dictionary = {}

func _ready() -> void:
	if "--no-save" in OS.get_cmdline_user_args():
		begin_test()
	else:
		load_all()

func begin_test() -> void:
	ShanhaiWorldSim._base_areas.clear()
	test_no_save = true
	test_depth_quality = -1
	prefs = DEFAULT_PREFS.duplicate(true)
	archive = DEFAULT_ARCHIVE.duplicate(true)
	seen_fx = {}
	current_run = {}
	active_world = {}
	_test_world_slots = {}
	for arg in OS.get_cmdline_user_args():
		if arg.begins_with("--depth-quality="):
			test_depth_quality = InkDepth.LEVELS.find(arg.get_slice("=", 1))

func load_all() -> void:
	if test_no_save or not FileAccess.file_exists(SAVE_PATH):
		return
	var txt := FileAccess.get_file_as_string(SAVE_PATH)
	var parsed = JSON.parse_string(txt)
	if typeof(parsed) != TYPE_DICTIONARY:
		return
	if parsed.has("prefs") and parsed["prefs"] is Dictionary:
		for k in parsed["prefs"].keys():
			prefs[k] = parsed["prefs"][k]
		if prefs.quality != "auto" and not prefs.quality in InkDepth.LEVELS:
			prefs.quality = "auto"
		if not prefs.depth_enabled is bool:
			prefs.depth_enabled = true
	if parsed.has("archive") and parsed["archive"] is Dictionary:
		archive = parsed["archive"]
	if parsed.has("seen_fx") and parsed["seen_fx"] is Dictionary:
		seen_fx = parsed["seen_fx"]
	if parsed.has("current_run") and parsed["current_run"] is Dictionary:
		current_run = parsed["current_run"]

func save_all() -> void:
	if test_no_save: return
	var payload := {
		"version": "2.0.0-godot",
		"prefs": prefs,
		"archive": archive,
		"seen_fx": seen_fx,
		"current_run": current_run,
	}
	var f := FileAccess.open(SAVE_PATH, FileAccess.WRITE)
	if f != null:
		f.store_string(JSON.stringify(payload, "\t"))
		f.close()

func mark_fx_seen(key: String) -> bool:
	var first := not bool(seen_fx.get(key, false))
	seen_fx[key] = true
	save_all()
	return first

func _read_world(path: String, slot: int) -> Dictionary:
	if test_no_save or not FileAccess.file_exists(path): return {}
	var file := FileAccess.open(path, FileAccess.READ)
	if not file: return {}
	var json := JSON.new()
	if json.parse(file.get_as_text()) != OK or not json.data is Dictionary: return {}
	return json.data if ShanhaiWorldState.valid_save(json.data, slot) else {}

func _world_entry(slot: int) -> Dictionary:
	if test_no_save:
		return {"status": "ok" if _test_world_slots.has(slot) else "empty", "data": _test_world_slots.get(slot, {}).duplicate(true)}
	var path := WORLD_PATH % slot
	var data := _read_world(path, slot)
	if data: return {"status": "ok", "data": data}
	data = _read_world(path + ".bak", slot)
	if data: return {"status": "backup", "data": data}
	var damaged := FileAccess.file_exists(path) or FileAccess.file_exists(path + ".bak")
	return {"status": "corrupt" if damaged else "empty", "data": {}}

func load_world_slot(slot: int) -> Dictionary:
	if slot not in WORLD_SLOTS: return {}
	active_world = _world_entry(slot).data
	if active_world: active_world.get_or_add("ending",ShanhaiWorldState.ENDING.duplicate())
	return active_world

func list_world_slots() -> Array:
	var result := []
	for slot in WORLD_SLOTS:
		var entry := _world_entry(slot)
		var info := {"slot": slot, "status": entry.status}
		for key in ["seed", "machineId", "regionId", "realmTier", "year", "month", "day", "gold", "injuryDaysLeft"]:
			if entry.data.has(key): info[key] = entry.data[key]
		result.append(info)
	return result

func save_world_slot(slot: int, data: Dictionary) -> bool:
	if slot not in WORLD_SLOTS or not ShanhaiWorldState.valid_save(data, slot): return false
	if test_no_save:
		_test_world_slots[slot] = data.duplicate(true)
	elif not _write_world(slot, data):
		return false
	active_world = data
	return true

func _write_world(slot: int, data: Dictionary) -> bool:
	var path := WORLD_PATH % slot
	var status: String = _world_entry(slot).status
	if status == "corrupt": return false
	var tmp := path + ".tmp"
	var file := FileAccess.open(tmp, FileAccess.WRITE)
	if not file: return false
	file.store_string(JSON.stringify(data, "", true, true))
	file.flush()
	var error := file.get_error()
	file.close()
	if error != OK or _read_world(tmp, slot).is_empty(): return false
	# Keep the last verified generation, even if we just recovered a damaged primary.
	if status != "backup":
		var backup := path + ".bak"
		if DirAccess.copy_absolute(path if status == "ok" else tmp, backup + ".tmp") != OK: return false
		if DirAccess.rename_absolute(backup + ".tmp", backup) != OK: return false
	return DirAccess.rename_absolute(tmp, path) == OK

func delete_world_slot(slot: int) -> bool:
	if slot not in WORLD_SLOTS: return false
	if test_no_save:
		_test_world_slots.erase(slot)
	else:
		for suffix in [".tmp", ".bak.tmp", ".bak", ""]:
			var path := WORLD_PATH % slot + str(suffix)
			if FileAccess.file_exists(path) and DirAccess.remove_absolute(path) != OK: return false
	if active_world.get("slot") == slot: active_world = {}
	return true

func record_strike(damage: int, recipe_id: String = "", enemy_id: String = "", won: bool = false) -> void:
	archive["best"] = maxi(int(archive.get("best", 0)), damage)
	if recipe_id != "" and not archive["seals"].has(recipe_id):
		archive["seals"].append(recipe_id)
	if won and enemy_id != "" and not archive["slain"].has(enemy_id):
		archive["slain"].append(enemy_id)
	save_all()

func import_html_json(raw_json: String) -> bool:
	var parsed = JSON.parse_string(raw_json)
	if typeof(parsed) != TYPE_DICTIONARY:
		return false
	if parsed.has("battle") and parsed["battle"] is Dictionary:
		current_run = parsed
	elif parsed.has("shanhai.v1.run"):
		var r = JSON.parse_string(str(parsed["shanhai.v1.run"]))
		if r is Dictionary:
			current_run = r
	if parsed.has("shanhai.v2.journal"):
		var j = JSON.parse_string(str(parsed["shanhai.v2.journal"]))
		if j is Dictionary:
			archive = j
	save_all()
	return true
