class_name ShanhaiSteps
extends RefCounted

static func part_beat(steps: Array, state: Dictionary, reel: Dictionary, pass_idx: int, before_sub: Dictionary, after_sub: Dictionary) -> void:
	var attack: int = int(after_sub["baseAttack"]) - int(before_sub["baseAttack"])
	var shield: int = int(after_sub["baseShield"]) - int(before_sub["baseShield"])
	var mult: float = snappedf(float(after_sub["mult"]) - float(before_sub["mult"]), 0.0001)
	var part := ShanhaiEvaluator.current_part(reel)
	var slot: Dictionary = reel["slots"][int(reel["currentIndex"])]
	var accent := "赤金漆" if (pass_idx == 1 and DataDB.has_enchant(slot, "crimson_gold")) else "重演"
	var r_idx := -1
	var reels: Array = state.get("reels", [])
	for i in range(reels.size()):
		if reels[i] == reel:
			r_idx = i
			break
	steps.append({
		"kind": "repeat" if pass_idx > 0 else "part",
		"label": ((accent + " · ") if pass_idx > 0 else "") + str(part.get("name", "")),
		"value": attack if attack != 0 else (shield if shield != 0 else mult),
		"attack": attack,
		"shield": shield,
		"mult": mult,
		"pass": pass_idx,
		"reel": r_idx,
	})

static func finish_steps(s: Dictionary, p: Dictionary) -> void:
	# Last shared receipt hook before preview, scoring and the reducer consume the strike.
	if s.get("_judging",false): return
	if s.get("overworld",false) or s.enemyId == "fei_boss" or s.enemyId in ShanhaiBosses.REGIONAL:
		ShanhaiBosses.project_strike(s,p)
	var f: Dictionary = p["formation"]
	var steps: Array = p["steps"]
	var c: Dictionary = p["clash"]
	var m: Dictionary = s.get("spell", {})
	var pins: Array = []
	for r in s.get("reels", []):
		if bool(r.get("locked", false)) and ShanhaiEvaluator.is_valid(r):
			pins.append(r)
	var is_spirit := str(f.get("kind", "")) == "spirit" or str(f.get("kind", "")) == "custom"
	var relics_arr: Array = s.get("relics", [])
	for relic_id in relics_arr:
		if _is_lit(str(relic_id), s, p, f, c, m, pins, is_spirit):
			var rd: Dictionary = DataDB.relics.get(relic_id, {})
			steps.append({"kind": "relic", "relic": str(relic_id), "label": str(rd.get("name", "")), "value": float(rd.get("xMult", 1.0))})
	if bool(p.get("attuned", false)):
		steps.append({"kind": "sky", "label": "天人感应", "value": 1.15})
	if is_spirit or str(f.get("kind", "")) == "pure" or str(f.get("kind", "")) == "cycle":
		steps.append({"kind": "seal", "label": str(f.get("name", "")), "value": float(f.get("baseMult", 1.0))})
	if not c.get("advantage", []).is_empty():
		steps.append({"kind": "counter", "label": "双克破招" if bool(c.get("interrupted", false)) else "五行相克", "value": float(c.get("factor", 1.4))})
	steps.append({"kind": "strike", "label": "降伏" if int(p["hpDamage"]) >= int(s["enemyHp"]) else "出击", "value": int(p["hpDamage"])})

static func _is_lit(id: String, s: Dictionary, p: Dictionary, f: Dictionary, c: Dictionary, m: Dictionary, pins: Array, is_spirit: bool) -> bool:
	var pair := DataDB.active_pair(s.get("relics", []), id)
	if not pair.is_empty():
		var pk := str(pair.get("key", ""))
		if (
			pk == "atlas"
			or (pk == "bastion" and bool(c.get("bodyGuard", false)))
			or (pk == "cinder" and int(m.get("discards", 0)) > 0)
			or (pk == "fortune" and int(m.get("respins", 0)) > 0 and bool(s.get("fortuneUsed", false)) and bool(m.get("fortune", false)))
		):
			return true
	var reels: Array = s.get("reels", [])
	match id:
		"remnant":
			var shared: Array = s.get("sharedParts", [])
			for r in reels:
				if ShanhaiEvaluator.is_valid(r) and shared.has(str(ShanhaiEvaluator.current_part(r).get("id", ""))):
					return true
			return false
		"gears": return bool(p["flow"].get("gears", false))
		"cauldron": return float(p["flow"].get("stored", 0.0)) > 0.0
		"hub": return reels.size() > 1 and bool(reels[1].get("locked", false)) and str(reels[1]["slots"][int(reels[1]["currentIndex"])].get("enchant", "none")) != "none"
		"oil": return float(s.get("overloadMult", 0.0)) > 0.0
		"mill": return float(s.get("millMult", 0.0)) > 0.0
		"lotus":
			for i in range(mini(3, reels.size())):
				if str(ShanhaiEvaluator.current_part(reels[i]).get("tier", "")) == "junk":
					return ["pure", "pair"].has(str(f.get("kind", "")))
			return false
		"reliquary": return int(s.get("melted", 0)) > 0
		"xuanyuan": return is_spirit or str(f.get("kind", "")) == "pure"
		"scroll": return is_spirit
		"taiji":
			if int(m.get("respins", 0)) <= 0:
				return false
			for r in reels:
				if ShanhaiEvaluator.is_valid(r):
					return true
			return false
		"staff": return true
		"stone": return not bool(s.get("revived", false)) and int(s["hp"]) + int(p["healing"]) - int(p["selfDamage"]) - int(c["loss"]) <= 0
		"sundial": return int(m.get("respins", 0)) >= 2
		"shackle": return pins.size() == 1 and ["head", "tail"].has(str(pins[0]["axis"]))
		"ash": return int(m.get("discards", 0)) >= 1
		"cocoon":
			if int(s["turn"]) != 1:
				return false
			for r in reels:
				if ShanhaiEvaluator.is_valid(r) and not ShanhaiEvaluator.current_part(r).get("evolutions", []).is_empty():
					return true
			return false
		"mirror": return ["mixed", "custom"].has(str(f.get("kind", "")))
		"thorn": return int(s["hp"]) * 2 < int(s["maxHp"])
		"jadeRing": return str(f.get("kind", "")) == "cycle"
		"shellDrum": return bool(c.get("bodyGuard", false)) and (int(s["spinsLeft"]) > 0 or bool(m.get("freeSpin", false)))
		"featherKnife": return bool(c.get("interrupted", false))
		"inkPot": return int(m.get("casts", 0)) == 0
		"die": return pins.is_empty() and int(s["spinsLeft"]) == 0 and not bool(m.get("freeSpin", false))
		"bellTree": return int(c["loss"]) > 0 and int(p["hpDamage"]) < int(s["enemyHp"]) and int(c["hpAfter"]) > 0
	return false
