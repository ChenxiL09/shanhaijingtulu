extends Node

## Native Godot persistence (user://shanhai_save.json) + HTML localStorage JSON import.

const SAVE_PATH := "user://shanhai_save.json"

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

func _ready() -> void:
	if "--no-save" in OS.get_cmdline_user_args():
		begin_test()
	else:
		load_all()

func begin_test() -> void:
	test_no_save = true
	test_depth_quality = -1
	prefs = DEFAULT_PREFS.duplicate(true)
	archive = DEFAULT_ARCHIVE.duplicate(true)
	seen_fx = {}
	current_run = {}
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
