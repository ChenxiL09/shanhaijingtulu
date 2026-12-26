extends Node

## Bit-exact golden replay test runner comparing GDScript port against TS engine output.
## Run: godot --headless --path godot res://tests/run_golden.tscn

func _ready() -> void:
	call_deferred("_run")

func _run() -> void:
	var db = get_tree().root.get_node("DataDB")
	db.ensure_loaded()

	var path := "res://tests/golden_replays.json"
	var text := FileAccess.get_file_as_string(path)
	var golden = JSON.parse_string(text)
	if typeof(golden) != TYPE_DICTIONARY:
		printerr("FAILED to load golden_replays.json")
		get_tree().quit(1)
		return

	var failures: int = 0
	var checks: int = 0

	# 1. Raw Mulberry32 vectors
	for vec in golden["rngVectors"]:
		var src := {"seed": int(vec["seed"])}
		for i in range(vec["floats"].size()):
			checks += 1
			var got := ShanhaiRng.next_float(src)
			var exp := float(vec["floats"][i])
			if absf(got - exp) > 1e-12:
				failures += 1
				printerr("RNG float mismatch seed=%s i=%d got=%.15f exp=%.15f" % [str(vec["seed"]), i, got, exp])
				break
		for i in range(vec["ints"].size()):
			checks += 1
			var got_i := ShanhaiRng.rand_int(src, 1 + (i % 7))
			var exp_i := int(vec["ints"][i])
			if got_i != exp_i:
				failures += 1
				printerr("RNG int mismatch seed=%s i=%d got=%d exp=%d" % [str(vec["seed"]), i, got_i, exp_i])
				break
		checks += 1
		var got_p := str(ShanhaiRng.pick(src, ["a", "b", "c", "d", "e"]))
		if got_p != str(vec["picked"]):
			failures += 1
			printerr("RNG pick mismatch seed=%s got=%s exp=%s" % [str(vec["seed"]), got_p, str(vec["picked"])])
		checks += 1
		var got_s := ShanhaiRng.shuffle(src, [1, 2, 3, 4, 5, 6])
		var exp_s: Array = vec["shuffled"]
		var same := true
		for k in range(exp_s.size()):
			if int(got_s[k]) != int(exp_s[k]):
				same = false
		if not same:
			failures += 1
			printerr("RNG shuffle mismatch seed=%s got=%s exp=%s" % [str(vec["seed"]), str(got_s), str(exp_s)])
		checks += 1
		if int(src["seed"]) != int(vec["finalSeed"]):
			failures += 1
			printerr("RNG finalSeed mismatch seed=%s got=%d exp=%d" % [str(vec["seed"]), int(src["seed"]), int(vec["finalSeed"])])

	# 2. Battle scenarios
	for sc in golden["scenarios"]:
		var name := str(sc["name"])
		var cfg: Dictionary = sc["config"]
		var state := ShanhaiSetup.create_battle(cfg)
		if name.begins_with("spirit_"):
			var init_reels: Array = sc["initial"]["reels"]
			state["phase"] = "modify"
			state["enemyShield"] = int(sc["initial"]["enemyShield"])
			for i in range(3):
				state["reels"][i]["slots"][0]["partId"] = str(init_reels[i]["part"])
				state["reels"][i]["currentIndex"] = 0

		checks += 1
		var init_err := _compare_snap(name + ":init", state, sc["initial"])
		if init_err != "":
			failures += 1
			printerr(init_err)

		for si in range(sc["steps"].size()):
			var step: Dictionary = sc["steps"][si]
			var act: Dictionary = step["action"]
			var res := ShanhaiCombatReducer.reduce(state, act)
			state = res["state"]
			checks += 1
			if bool(res["changed"]) != bool(step["changed"]):
				failures += 1
				printerr("%s step %d changed mismatch: got=%s exp=%s action=%s" % [name, si, str(res["changed"]), str(step["changed"]), str(act)])
				continue
			var err := _compare_snap("%s step %d (%s)" % [name, si, str(act["type"])], state, step["after"])
			if err != "":
				failures += 1
				printerr(err)
				break

	print("GOLDEN REPLAY RESULT: %d checks, %d failures" % [checks, failures])
	get_tree().quit(0 if failures == 0 else 1)

func _compare_snap(label: String, s: Dictionary, exp: Dictionary) -> String:
	for k in ["seed", "phase", "turn", "hp", "maxHp", "shield", "energy", "spinsLeft", "freeLocks", "enemyHp", "enemyMaxHp", "enemyShield", "daylight", "reversed", "stage"]:
		if str(s.get(k)) != str(exp.get(k)):
			# Handle float/int string diff
			if typeof(s.get(k)) in [TYPE_INT, TYPE_FLOAT] and typeof(exp.get(k)) in [TYPE_INT, TYPE_FLOAT]:
				if int(s.get(k)) == int(exp.get(k)):
					continue
			return "%s field '%s' got=%s exp=%s" % [label, k, str(s.get(k)), str(exp.get(k))]
	if s["hand"].size() != exp["hand"].size():
		return "%s hand size got=%s exp=%s" % [label, str(s["hand"]), str(exp["hand"])]
	for i in range(s["hand"].size()):
		if str(s["hand"][i]) != str(exp["hand"][i]):
			return "%s hand[%d] got=%s exp=%s" % [label, i, str(s["hand"][i]), str(exp["hand"][i])]
	var er: Array = exp["reels"]
	for i in range(er.size()):
		if int(s["reels"][i]["currentIndex"]) != int(er[i]["idx"]):
			return "%s reel[%d].idx got=%d exp=%d" % [label, i, int(s["reels"][i]["currentIndex"]), int(er[i]["idx"])]
		var gp := str(s["reels"][i]["slots"][int(s["reels"][i]["currentIndex"])]["partId"])
		if gp != str(er[i]["part"]):
			return "%s reel[%d].part got=%s exp=%s" % [label, i, gp, str(er[i]["part"])]
		if bool(s["reels"][i]["locked"]) != bool(er[i]["locked"]):
			return "%s reel[%d].locked got=%s exp=%s" % [label, i, str(s["reels"][i]["locked"]), str(er[i]["locked"])]
	var ep = exp.get("preview", null)
	if ep != null and str(s["phase"]) != "initial":
		var gp := ShanhaiResolution.preview(s)
		for pk in ["kind", "name", "baseAttack", "baseShield", "damage", "shield", "hpDamage", "healing", "selfDamage", "devoured", "enemyShieldAfter", "stunned"]:
			var gv = gp.get(pk) if pk != "kind" and pk != "name" else gp["formation"].get(pk)
			var ev = ep.get(pk)
			if typeof(gv) in [TYPE_INT, TYPE_FLOAT] and typeof(ev) in [TYPE_INT, TYPE_FLOAT]:
				if int(gv) != int(ev):
					return "%s preview.%s got=%s exp=%s" % [label, pk, str(gv), str(ev)]
			elif str(gv) != str(ev):
				return "%s preview.%s got=%s exp=%s" % [label, pk, str(gv), str(ev)]
		var gcl: Dictionary = gp["clash"]
		if int(gcl["loss"]) != int(ep["loss"]) or int(gcl["hpAfter"]) != int(ep["hpAfter"]) or bool(gcl["interrupted"]) != bool(ep["interrupted"]):
			return "%s clash got=(loss=%s,hpAfter=%s,int=%s) exp=(loss=%s,hpAfter=%s,int=%s)" % [label, str(gcl["loss"]), str(gcl["hpAfter"]), str(gcl["interrupted"]), str(ep["loss"]), str(ep["hpAfter"]), str(ep["interrupted"])]
	return ""
