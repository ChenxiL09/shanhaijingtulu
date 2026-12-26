class_name ShanhaiProgression
extends RefCounted

const LEGACY_TALENTS: Array = ["soul", "blood", "armor"]

static func evolution_goal(state: Dictionary, branch: Dictionary) -> int:
	var disc := int(DataDB.machines.get(str(state.get("machineId", "bronze")), {}).get("evolutionDiscount", 0))
	var has_molt := 1 if state.get("arts", []).has("molt") else 0
	var t10 := 1 if int(state.get("trial", 0)) >= 10 else 0
	return maxi(1, int(branch.get("requiredCount", 1)) - has_molt - disc + t10)

static func nearest_branch(state: Dictionary, slot: Dictionary) -> Dictionary:
	var p: Dictionary = DataDB.parts.get(str(slot.get("partId", "")), {})
	var evos: Array = p.get("evolutions", [])
	if evos.is_empty():
		return {}
	var best: Dictionary = {}
	var best_ratio := -1.0
	var prog: Dictionary = slot.get("evolutionProgress", {})
	for branch in evos:
		var goal := evolution_goal(state, branch)
		var count := int(prog.get(str(branch["targetPartId"]), 0))
		var ratio := float(count) / float(goal)
		if ratio > best_ratio:
			best_ratio = ratio
			best = {"branch": branch, "count": count, "goal": goal}
	return best

static func advance_evolution(state: Dictionary, slot: Dictionary, steps: int) -> String:
	var target := nearest_branch(state, slot)
	if target.is_empty() or steps <= 0:
		return ""
	var id := str(target["branch"]["targetPartId"])
	if not slot.has("evolutionProgress") or not (slot["evolutionProgress"] is Dictionary):
		slot["evolutionProgress"] = {}
	slot["evolutionProgress"][id] = int(target["count"]) + steps
	if int(slot["evolutionProgress"][id]) >= int(target["goal"]):
		slot["partId"] = id
		return id
	return ""

static func species_name(ids: Array) -> String:
	var out := ""
	for id in ids:
		var sid := str(id)
		if DataDB.epithets.has(sid):
			out += str(DataDB.epithets[sid])
		else:
			var n := str(DataDB.parts.get(sid, {}).get("name", sid))
			if n.ends_with("首") or n.ends_with("身") or n.ends_with("躯") or n.ends_with("尾"):
				n = n.substr(0, n.length() - 1)
			out += n
	return out

static func _draw_talents(seed_val: int, key: String) -> Array:
	var h := seed_val & ShanhaiRng.MASK32
	for i in range(key.length()):
		h = ShanhaiRng.imul32((h ^ key.unicode_at(i)) & ShanhaiRng.MASK32, 16777619)
	return ShanhaiRng.shuffle({"seed": h}, DataDB.talents.keys()).slice(0, 3)

static func offered_talents(state: Dictionary) -> Array:
	if state.get("pendingSpecies", null) == null:
		return []
	if state.has("pendingTalents") and state["pendingTalents"] is Array:
		return state["pendingTalents"]
	return LEGACY_TALENTS

static func species_lore(record: Dictionary) -> String:
	var sig := str(record.get("signatureHash", ""))
	var h := 0
	for i in range(sig.length()):
		h = (ShanhaiRng.imul32(h, 31) + sig.unicode_at(i)) & ShanhaiRng.MASK32
	var gz := DataDB.gazetteer
	var dirs: Array = gz.get("directions", ["东"])
	var dists: Array = gz.get("distances", ["七十"])
	var mts: Array = gz.get("mountains", ["南山"])
	var origin := "又" + str(dirs[h % dirs.size()]) + str(dists[h % dists.size()]) + "里，曰" + str(mts[h % mts.size()]) + "，有兽焉，"
	var feats: Array = []
	for pid in record.get("partIds", []):
		feats.append(str(DataDB.parts.get(str(pid), {}).get("loreFragment", "")))
	var kill := ""
	if str(record.get("bossName", "")) != "":
		kill = "，曾以" + str(int(record.get("maxKillDamage", record.get("maxDamageDealt", 0)))) + "之威败" + str(record["bossName"])
	return origin + "，".join(feats) + "，名曰【" + str(record.get("name", "")) + "】" + kill + "。"

static func _record_species(state: Dictionary, result: Dictionary) -> void:
	var rid := str(result["formation"].get("recipeId", ""))
	var victory := int(state["enemyHp"]) <= 0
	if rid != "":
		if not state.has("spirits") or not (state["spirits"] is Dictionary):
			state["spirits"] = {}
		if not state["spirits"].has(rid):
			state["spirits"][rid] = {"level": 1, "uses": 0}
		var sp: Dictionary = state["spirits"][rid]
		sp["uses"] = int(sp["uses"]) + 1
		if victory or int(sp["uses"]) >= DataDB.spirit_goal:
			sp["level"] = int(sp["level"]) + 1
			sp["uses"] = 0
		return
	var reels: Array = state["reels"]
	var key := ShanhaiEvaluator.signature(reels)
	if key == "":
		return
	for rec_id in DataDB.recipe_order:
		if ShanhaiEvaluator.matches_recipe(reels, rec_id):
			return
	var part_ids := key.split("|")
	if not state["customSpecies"].has(key):
		state["customSpecies"][key] = {
			"signatureHash": key,
			"name": species_name(Array(part_ids)),
			"partIds": Array(part_ids),
			"strikeCount": 0,
			"isPromoted": false,
			"maxDamageDealt": 0,
		}
	var rec: Dictionary = state["customSpecies"][key]
	if int(result["damage"]) >= int(rec["maxDamageDealt"]):
		rec["marks"] = [
			str(reels[0]["slots"][int(reels[0]["currentIndex"])]["enchant"]),
			str(reels[1]["slots"][int(reels[1]["currentIndex"])]["enchant"]),
			str(reels[2]["slots"][int(reels[2]["currentIndex"])]["enchant"]),
		]
		rec["leadElement"] = str(result["flow"].get("element", ""))
		rec["casingId"] = str(state["machineId"])
		rec["originTrial"] = int(state["trial"])
		rec["originRelics"] = state["relics"].duplicate()
	rec["strikeCount"] = int(rec["strikeCount"]) + 1
	if victory and str(DataDB.enemies[state["enemyId"]]["rank"]) == "boss":
		var b_arr: Array = rec.get("bosses", [])
		if not b_arr.has(str(state["enemyId"])):
			b_arr.append(str(state["enemyId"]))
		rec["bosses"] = b_arr
	if victory and int(result["damage"]) >= int(rec.get("maxKillDamage", 0)):
		rec["bossName"] = str(DataDB.enemies[state["enemyId"]]["name"])
		rec["maxKillDamage"] = int(result["damage"])
	rec["maxDamageDealt"] = maxi(int(rec["maxDamageDealt"]), int(result["damage"]))
	if str(rec.get("bonusTalentId", "")) == "blood":
		rec["growth"] = float(rec.get("growth", 0.0)) + float(DataDB.talent_bonus.get("growth", 0.5))
	if str(rec.get("bonusTalentId", "")) == "ash" and int(state["spell"].get("discards", 0)) > 0:
		var gain := int(state["spell"]["discards"]) * int(DataDB.talent_bonus.get("ash", 2))
		rec["ashAttack"] = int(rec.get("ashAttack", 0)) + gain
		state["log"].push_front(str(rec["name"]) + " · 焚简饲灵，永久攻 +" + str(gain))
	var promo_goal := maxi(2, int(DataDB.machines[state["machineId"]]["promotionCount"]) - (1 if state.get("arts", []).has("kin") else 0))
	if not bool(rec["isPromoted"]) and int(rec["strikeCount"]) >= promo_goal:
		state["pendingSpecies"] = key
		state["pendingTalents"] = _draw_talents(int(state["seed"]), key)

static func record_strike(state: Dictionary, result: Dictionary, events: Array) -> void:
	_record_species(state, result)
	var reels: Array = state["reels"]
	var changes: Array = []
	for index in range(reels.size()):
		var r: Dictionary = reels[index]
		if not ShanhaiEvaluator.is_valid(r):
			continue
		var p := ShanhaiEvaluator.current_part(r)
		var slot: Dictionary = r["slots"][int(r["currentIndex"])]
		if ShanhaiMechanics.relay(state, r, "taichu_ink"):
			slot["permAttackBonus"] = int(slot.get("permAttackBonus", 0)) + 1
			slot["permShieldBonus"] = float(slot.get("permShieldBonus", 0)) + 0.5
		if DataDB.has_enchant(slot, "taichu_ink"):
			slot["permAttackBonus"] = int(slot.get("permAttackBonus", 0)) + 2
			slot["permShieldBonus"] = int(slot.get("permShieldBonus", 0)) + 1
		if str(result["formation"].get("recipeId", "")) == "qilin":
			slot["permAttackBonus"] = int(slot.get("permAttackBonus", 0)) + 3
			slot["permShieldBonus"] = int(slot.get("permShieldBonus", 0)) + 2
		var others: Array = []
		for other in reels:
			if other != r and ShanhaiEvaluator.is_valid(other):
				others.append(other)
		for branch in p.get("evolutions", []):
			var bid := str(branch["targetPartId"])
			var ctype := str(branch["conditionType"])
			var cparam = branch.get("conditionParam", null)
			var values: Array = cparam if cparam is Array else []
			var n := 0
			match ctype:
				"pure_beast":
					if str(result["formation"]["kind"]) == "pure" and reels.size() >= 3 and ShanhaiEvaluator.has_genus(reels[0], "beast") and ShanhaiEvaluator.has_genus(reels[1], "beast") and ShanhaiEvaluator.has_genus(reels[2], "beast"):
						n = 1
				"kill":
					n = 1 if int(state["enemyHp"]) <= 0 else 0
				"combo_pure_or_cycle":
					n = 1 if ["pure", "cycle"].has(str(result["formation"]["kind"])) else 0
				"single_hit_over":
					n = 1 if int(result["damage"]) > int(cparam) else 0
				"single_shield_over":
					n = 1 if int(result["shield"]) >= int(cparam) else 0
				"synergy_with_elements":
					for s2 in others:
						var hit := false
						for e in values:
							if ShanhaiEvaluator.has_element(s2, str(e)):
								hit = true
								break
						if hit:
							n = 1
							break
				"synergy_with_genus":
					for s2 in others:
						var hit := false
						for g in values:
							if ShanhaiEvaluator.has_genus(s2, str(g)):
								hit = true
								break
						if hit:
							n = 1
							break
				"discard_or_exhaust_count":
					n = int(state["spell"].get("discards", 0))
			if n == 0:
				continue
			if not slot.has("evolutionProgress") or not (slot["evolutionProgress"] is Dictionary):
				slot["evolutionProgress"] = {}
			var mult_p := 2 if (str(state.get("path", "")) == str(p.get("element", "")) or (str(state.get("climate", "")) == "water" and (str(p.get("element", "")) == "water" or str(p.get("genus", "")) == "scale" or str(p.get("extraGenus", "")) == "scale"))) else 1
			var cocoon := 1 if (int(state["turn"]) == 1 and state["relics"].has("cocoon")) else 0
			slot["evolutionProgress"][bid] = int(slot["evolutionProgress"].get(bid, 0)) + n * mult_p + cocoon
			if int(slot["evolutionProgress"][bid]) >= evolution_goal(state, branch):
				changes.append({"index": index, "id": bid})
				break
	for ch in changes:
		var reel: Dictionary = reels[int(ch["index"])]
		var pid := str(ch["id"])
		reel["slots"][int(reel["currentIndex"])]["partId"] = pid
		events.append({"type": "evolve", "reel": int(ch["index"]), "partId": pid})
		events.append({"type": "seal", "text": str(DataDB.parts[pid]["name"])})
