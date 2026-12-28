extends SceneTree

# Disk test only. Always launch with a fresh HOME from mktemp -d /tmp/m7-save-XXXXXXXX.
func _init() -> void:
	_run.call_deferred()

var failures := 0
var checks := 0

func verify(ok: bool, message: String) -> void:
	checks += 1
	if not ok:
		failures += 1
		push_error(message)

func _run() -> void:
	var home := OS.get_environment("HOME").simplify_path()
	var path := OS.get_user_data_dir().simplify_path()
	var saves = root.get_node("SaveManager")
	if home.get_base_dir() not in ["/tmp","/private/tmp"] or not home.get_file().begins_with("m7-save-") or not path.begins_with(home+"/") or saves.test_no_save:
		push_error("Disk QA requires an isolated, empty m7-save-* temporary HOME")
		quit(2)
		return
	var folder := DirAccess.open(path)
	for name in folder.get_files():
		if name.begins_with("shanhai"):
			push_error("Refusing to reuse a save directory")
			quit(2)
			return
	var world = load("res://core/world_state.gd")
	var archive: Dictionary = saves.archive.duplicate(true)
	archive.best = 413
	var classic := {"mode":"campaign","battle":{"turn":4}}
	verify(saves.import_html_json(JSON.stringify({"shanhai.v1.run":JSON.stringify(classic),"shanhai.v2.journal":JSON.stringify(archive)})),"legacy import")
	for slot in [1,2,3]:
		var w: Dictionary = world.create_new(slot,slot*17)
		w.erase("ending")
		verify(saves.save_world_slot(slot,w),"pre-ending save")
		var migrated: Dictionary = saves.load_world_slot(slot)
		verify(migrated.ending==world.ENDING and migrated.seed==slot*17,"old slot migration")
		migrated.gold += 9
		verify(saves.save_world_slot(slot,migrated),"second generation")
	var main: String = saves.WORLD_PATH % 2
	var backup := main+".bak"
	var safe := FileAccess.get_file_as_string(backup)
	var bad := "{\"seed\":"
	var file := FileAccess.open(main,FileAccess.WRITE)
	file.store_string(bad)
	file.close()
	verify(saves.list_world_slots().map(func(s):return s.status)==["ok","backup","ok"],"invalid JSON isolated")
	var restored: Dictionary = saves.load_world_slot(2)
	verify(restored.seed==34 and restored.gold==JSON.parse_string(safe).gold,"verified previous generation")
	verify(saves.save_world_slot(2,restored) and FileAccess.get_file_as_string(backup)==safe,"recovery preserves healthy backup")
	file = FileAccess.open(main,FileAccess.WRITE)
	file.store_string(FileAccess.get_file_as_string(saves.WORLD_PATH%1))
	file.close()
	verify(saves.list_world_slots()[1].status=="backup","foreign slot rejected")
	file = FileAccess.open(backup,FileAccess.WRITE)
	file.store_string("{}")
	file.close()
	verify(saves.list_world_slots()[1].status=="corrupt" and not saves.load_world_slot(2) and not saves.save_world_slot(2,restored),"never overwrite two damaged generations")
	verify(saves.delete_world_slot(2) and saves.list_world_slots()[1].status=="empty","explicit deletion")
	var first: Dictionary = saves.load_world_slot(1)
	first.pending_boss_ascension = "fei_boss"
	first.defeatedBosses.append("fei_boss")
	verify(saves.save_world_slot(1,first) and saves.load_world_slot(1).pending_boss_ascension=="fei_boss","pending grant frozen on disk")
	var third: Dictionary = saves.load_world_slot(3)
	third.ending.merge({"pendingEnding":true,"chaosUnlocked":true},true)
	verify(saves.save_world_slot(3,third) and saves.load_world_slot(3).ending.pendingEnding,"pending ending on disk")
	saves.current_run = {}
	saves.archive = {}
	saves.load_all()
	verify(saves.current_run.mode==classic.mode and saves.current_run.battle.turn==classic.battle.turn and saves.archive.best==413,"isolated classic archive")
	verify(saves.list_world_slots()[0].seed==17 and saves.list_world_slots()[2].seed==51,"neighbours intact")
	for slot in [1,2,3]:
		for suffix in [".tmp",".bak.tmp"]:
			verify(not FileAccess.file_exists(saves.WORLD_PATH%slot+suffix),"no stale atomic writes")
	print("DISK QA RESULT: %d checks, %d failures"%[checks,failures])
	quit(1 if failures else 0)
