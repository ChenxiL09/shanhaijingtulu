class_name ShanhaiResolution
extends RefCounted

static func phase_floor(state: Dictionary) -> int:
	if str(state.get("enemyId", "")) != "chaos":
		return 0
	var factor := 1.2 if int(state.get("trial", 0)) >= 5 else 1.0
	var st := int(state.get("stage", 1))
	if st == 1:
		return int(round(float(DataDB.boss_rules.get("mirrorHealth", 2200)) * factor))
	if st == 2 and int(state.get("trial", 0)) >= int(DataDB.boss_rules.get("thirdStageTrial", 12)):
		return int(round(float(DataDB.boss_rules.get("finalHealth", 900)) * factor))
	return 0

static func resolve_attack(state: Dictionary, shadow: bool = false, trace = null) -> Dictionary:
	var reels: Array = state.get("reels", [])
	var enemy_id := str(state.get("enemyId", ""))
	var spell: Dictionary = state.get("spell", {})
	var formation := ShanhaiEvaluator.evaluate_formation(state)
	var flow := ShanhaiMechanics.plan_flow(state, formation, shadow)
	var kind := str(formation["kind"])
	var recipe_id := str(formation.get("recipeId", ""))
	var pure: Array = formation.get("pure", [])
	var steps: Array = []
	var duel := ShanhaiClash.matchup(state, kind)
	var awake := recipe_id == "baize"
	var rebel := recipe_id == "qiongqi"
	if awake or rebel:
		duel["guarded"] = false
		duel["factor"] = maxf(1.0, float(duel["factor"]))
	var relics_arr: Array = state.get("relics", [])
	var has_relic := func(id: String) -> bool: return not shadow and relics_arr.has(id)

	var axes: Array = []
	for r in reels:
		if ShanhaiEvaluator.is_available(r):
			axes.append(r)

	var next := ShanhaiSetup.no_bonus()
	if flow["chain"].size() == 3:
		next["energy"] = int(next["energy"]) + 1
		next["spins"] = int(next["spins"]) + 1
	if not shadow and spell.has("bank") and spell["bank"] is Dictionary:
		for key in ["energy", "draws", "spins", "locks"]:
			next[key] = int(next[key]) + int(spell["bank"].get(key, 0))
	if bool(state.get("reversed", false)) != bool(spell.get("invert", false)):
		axes.reverse()

	var devoured := int(state.get("enemyShield", 0)) if recipe_id == "taotie" else 0
	var base_attack := int(spell.get("attack", 0)) + devoured
	var base_shield := int(spell.get("shield", 0))
	var mult := float(formation["baseMult"]) + float(state.get("bonusMult", 0.0)) + float(spell.get("mult", 0.0)) + float(flow["bonus"])
	var x_mult := 1.0
	var shield_x := 1.0
	var healing := 0
	var self_damage := 0
	var curse := 0
	var pierce := false

	var counts: Dictionary = {}
	var pinned: Array = []
	for r in axes:
		if bool(r.get("locked", false)) and ShanhaiEvaluator.is_valid(r):
			pinned.append(r)

	if awake:
		next["energy"] = int(next["energy"]) + 2
		next["draws"] = int(next["draws"]) + 3
	if has_relic.call("shackle") and pinned.size() == 1 and ["head", "tail"].has(str(pinned[0]["axis"])):
		counts[str(pinned[0]["axis"])] = 1
	if has_relic.call("jadeRing") and kind == "cycle":
		counts["tail"] = int(counts.get("tail", 0)) + 1
		next["spins"] = int(next["spins"]) + 1
	if has_relic.call("inkPot") and int(spell.get("casts", 0)) == 0:
		next["energy"] = int(next["energy"]) + 1
		next["draws"] = int(next["draws"]) + 2
	var bell_axis := str(spell.get("bellAxis", ""))
	if bell_axis != "":
		counts[bell_axis] = int(counts.get(bell_axis, 0)) + 1
	if not shadow and kind == "custom" and str(state.get("machineId", "")) == "abyss" and (bool(state.get("campaign", false)) or bool(state.get("tower", false)) or bool(state.get("machineArts", false))):
		var legacy_bonus := 0.0
		for r in axes:
			if ShanhaiEvaluator.is_valid(r):
				var sl: Dictionary = r["slots"][int(r["currentIndex"])]
				legacy_bonus += float(int(sl.get("permAttackBonus", 0)) + int(sl.get("permShieldBonus", 0))) * 0.04 + float(sl.get("permMultBonus", 0.0))
		mult += legacy_bonus
	if bool(spell.get("triple", false)):
		counts["head"] = int(counts.get("head", 0)) + int(DataDB.cards["triple"]["params"]["extra"])

	var repeats := func(r: Dictionary) -> int:
		return 2 if DataDB.has_enchant(r["slots"][int(r["currentIndex"])], "crimson_gold") else 1

	for r in axes:
		for eff in ShanhaiEvaluator.current_part(r).get("effects", []):
			if str(eff.get("action", "")) == "retrigger_axis" and str(eff.get("targetAxis", "")) != "":
				var t := str(eff["targetAxis"])
				counts[t] = int(counts.get(t, 0)) + int(eff["value"]) * int(repeats.call(r))

	if recipe_id == "fuzhu":
		next["weak"] = true
		healing += 4 if bool(state.get("campaign", false)) else 8
	if recipe_id == "fox":
		next["spins"] = int(next["spins"]) + 2
		next["discount"] = int(next["discount"]) + 1
	if kind == "cycle":
		next["draws"] = int(next["draws"]) + 2

	var sig := str(formation.get("signature", ""))
	var species: Dictionary = state.get("customSpecies", {}).get(sig, {}) if sig != "" else {}
	var talent := str(species.get("bonusTalentId", ""))
	var tb: Dictionary = DataDB.talent_bonus
	match talent:
		"soul":
			next["energy"] = int(next["energy"]) + int(tb.get("energy", 2))
			next["draws"] = int(next["draws"]) + int(tb.get("cards", 2))
		"tail":
			counts["tail"] = int(counts.get("tail", 0)) + 1
		"spring":
			if bool(duel["interrupted"]):
				healing += int(tb.get("spring", 6))
		"ash":
			base_attack += int(species.get("ashAttack", 0))
		"anchor":
			x_mult *= pow(float(tb.get("anchor", 1.15)), float(pinned.size()))
		"gale":
			next["crownSpin"] = true

	var matched: Array = formation.get("matched", [])
	for reel in axes:
		var r_idx := -1
		for ri in range(reels.size()):
			if reels[ri] == reel:
				r_idx = ri
				break
		var part := ShanhaiEvaluator.current_part(reel)
		var slot: Dictionary = reel["slots"][int(reel["currentIndex"])]
		var factor := 1.25 if (kind == "pair" and matched.has(r_idx)) else 1.0
		if bool(reel.get("locked", false)) and bool(spell.get("bind", false)):
			factor *= float(DataDB.cards["bind"]["params"]["factor"])
		if enemy_id == "xingtian" and int(reels[0].get("brokenTurns", 0)) > 0 and str(reel["axis"]) == "body":
			factor *= 2.0
		var el := str(part.get("element", ""))
		var path_bonus := 1.0
		if str(state.get("climate", "")) == "fire":
			path_bonus = 1.3 if el == "fire" else 1.0
		elif str(state.get("path", "")) == "fire":
			path_bonus = 1.2 if el == "fire" else (0.7 if el == "water" else 1.0)
		var taiji := 5 * int(spell.get("respins", 0)) if (relics_arr.has("taiji") and str(part.get("tier", "")) != "junk") else 0
		var effs: Array = part.get("effects", []).duplicate()
		var copied_from := str(reel.get("copiedEffectsFrom", ""))
		if copied_from != "":
			for cr in axes:
				if str(cr["axis"]) == copied_from:
					effs.append_array(ShanhaiEvaluator.current_part(cr).get("effects", []))
					break
		var fuel := int(flow["fuel"]) if str(part.get("id", "")) == "smelter" else 0
		if not shadow and ShanhaiMechanics.relay(state, reel, "crimson_gold", true) and not DataDB.has_enchant(slot, "crimson_gold"):
			counts[str(reel["axis"])] = int(counts.get(str(reel["axis"]), 0)) + 1
		var triggers := int(repeats.call(reel)) + int(counts.get(str(reel["axis"]), 0))
		for n in range(triggers):
			var before_beat := {"baseAttack": base_attack, "baseShield": base_shield, "mult": mult}
			var slot_active := (not bool(state.get("campaign", false))) or n == 0
			base_attack += int(floor(float(int(part.get("baseAttack", 0)) + fuel + ((int(slot.get("permAttackBonus", 0)) + taiji) if slot_active else 0)) * factor * path_bonus))
			base_shield += int(floor(float(int(part.get("baseShield", 0)) + fuel + (int(slot.get("permShieldBonus", 0)) if slot_active else 0)) * factor * (0.7 if (str(state.get("climate", "")) == "fire" and el == "water") else 1.0)))
			mult += float(part.get("addMult", 0.0)) + (float(slot.get("permMultBonus", 0.0)) if slot_active else 0.0)
			if slot_active:
				x_mult *= float(part.get("xMult", 1.0))
			for eff in effs:
				if str(eff.get("trigger", "")) != "on_resolve":
					continue
				var val := float(eff.get("value", 0))
				match str(eff.get("action", "")):
					"draw_card": next["draws"] = int(next["draws"]) + int(val)
					"gain_energy_next_turn": next["energy"] = int(next["energy"]) + int(val)
					"discount_card": next["singleDiscount"] = int(next["singleDiscount"]) + int(val)
					"extra_lock": next["locks"] = int(next["locks"]) + int(val)
					"self_damage": self_damage += int(val)
					"heal_hp": healing += int(val)
					"convert_shield_to_mult": mult += float(base_shield) * val
					"consume_all_shield_for_mult":
						if recipe_id != "bifang":
							mult += float(base_shield) * val
							base_shield = 0
					"weaken_enemy_and_curse":
						next["weak"] = true
						curse += int(val)
					"eldritch_mult":
						var ecnt := 0
						for er in axes:
							if ShanhaiEvaluator.is_valid(er) and ShanhaiEvaluator.has_genus(er, "eldritch"):
								ecnt += 1
						mult += val * float(ecnt)
					"pierce":
						pierce = true
			ShanhaiSteps.part_beat(steps, state, reel, n, before_beat, {"baseAttack": base_attack, "baseShield": base_shield, "mult": mult})

	if not shadow:
		x_mult *= ShanhaiRoots.root_factor(state, formation)
		healing += ShanhaiRoots.root_healing(state)

	var extra_damage := 0
	if pure.has("wood"):
		next["draws"] = int(next["draws"]) + 1
		next["singleDiscount"] = int(next["singleDiscount"]) + 1
	if pure.has("bird"):
		next["spins"] = int(next["spins"]) + 1
	if pure.has("deity"):
		next["energy"] = int(next["energy"]) + 1
	if pure.has("earth") and duel["shieldCap"] != null:
		duel["shieldCap"] = float(duel["shieldCap"]) + 1.0
	if pure.has("scale"):
		base_shield = int(floor(float(base_shield) * 1.25))
		mult += float(int(floor(float(base_shield) / 20.0))) / 10.0
	if has_relic.call("shellDrum") and bool(duel["bodyGuard"]) and (int(state["spinsLeft"]) > 0 or bool(spell.get("freeSpin", false))):
		base_attack += int(floor(float(base_shield) * 0.45))
	if has_relic.call("ash") and int(spell.get("discards", 0)) >= 2:
		extra_damage += 35
	var shatter: bool = has_relic.call("featherKnife") and bool(duel["interrupted"])
	if shatter:
		extra_damage += 28
	if has_relic.call("die") and pinned.is_empty() and int(state["spinsLeft"]) == 0 and not bool(spell.get("freeSpin", false)):
		pierce = true
		mult += 0.8
	if not shadow:
		if DataDB.resonates(relics_arr, "atlas"): x_mult *= 1.25
		if DataDB.resonates(relics_arr, "bastion") and bool(duel["bodyGuard"]): base_shield += 18
		if DataDB.resonates(relics_arr, "cinder") and int(spell.get("discards", 0)) > 0: extra_damage += 30
	var harmony := ShanhaiEvaluator.is_attuned(reels)
	if harmony: x_mult *= 1.15
	if enemy_id == "chaos" and kind == "custom" and not shadow: x_mult *= 1.3
	if pure.has("eldritch"):
		x_mult *= 1.25
		self_damage += 4
	if has_relic.call("mirror") and (kind == "mixed" or kind == "custom"):
		var gset: Dictionary = {}
		for gr in axes:
			if ShanhaiEvaluator.is_valid(gr):
				gset[str(ShanhaiEvaluator.current_part(gr).get("genus", ""))] = true
		x_mult *= pow(1.09, float(gset.size()))
	if bool(flow["gears"]): x_mult *= 1.2
	if has_relic.call("remnant"):
		var sparts: Array = state.get("sharedParts", [])
		for rr in axes:
			if sparts.has(str(ShanhaiEvaluator.current_part(rr).get("id", ""))):
				x_mult *= 1.35
				break
	if has_relic.call("reliquary"):
		x_mult *= pow(1.22, float(int(state.get("melted", 0))))
	if has_relic.call("thorn") and int(state["hp"]) * 2 < int(state["maxHp"]):
		x_mult *= 1.6 if self_damage > 0 else 1.36
	if recipe_id == "fenghuang":
		var fcnt := 0
		for fr in axes:
			if ShanhaiEvaluator.is_valid(fr) and ShanhaiEvaluator.has_element(fr, "fire"):
				fcnt += 1
		extra_damage += 45 + fcnt * 12
		healing += fcnt * 2
	if recipe_id == "bifang":
		mult += float(base_shield) * 0.12
		extra_damage += 2 * base_shield
		base_shield = 0
	if rebel:
		pierce = true
		var ec := 0
		for er in axes:
			if ShanhaiEvaluator.is_valid(er) and ShanhaiEvaluator.has_genus(er, "eldritch"):
				ec += 1
		x_mult *= pow(1.22, float(ec))
	if pure.has("beast"):
		base_attack = int(floor(float(base_attack * 115) / 100.0))
	var metal := pure.has("metal")
	if metal:
		extra_damage += int(floor(float(base_attack * 15) / 100.0))
	if pure.has("fire"):
		extra_damage += int(floor(float(base_attack) * 0.8))

	var t_seal_cnt := 0
	var t_relay_cnt := 0
	for tr in axes:
		if ShanhaiEvaluator.is_valid(tr) and DataDB.has_enchant(tr["slots"][int(tr["currentIndex"])], "thunder_seal"):
			t_seal_cnt += 1
		if not shadow and ShanhaiMechanics.relay(state, tr, "thunder_seal"):
			t_relay_cnt += 1
	extra_damage += 20 * t_seal_cnt + 10 * t_relay_cnt

	var is_spirit := kind == "spirit" or kind == "custom"
	for rid in relics_arr:
		if (rid == "xuanyuan" and (is_spirit or kind == "pure")) or (rid == "scroll" and is_spirit):
			x_mult *= float(DataDB.relics.get(rid, {}).get("xMult", 1.0))

	var evil := false
	for er in axes:
		if not ShanhaiEvaluator.is_valid(er):
			continue
		if not bool(state.get("campaign", false)) or enemy_id != "qiongqi":
			if ShanhaiEvaluator.has_genus(er, "eldritch"):
				evil = true
				break
		else:
			var ep := ShanhaiEvaluator.current_part(er)
			if str(ep.get("genus", "")) == "eldritch" or str(ep.get("extraGenus", "")) == "eldritch":
				evil = true
				break
	if enemy_id == "qiongqi" and (evil or kind == "mixed"):
		x_mult *= 1.8

	var time_factor := 1.0
	if enemy_id == "zhuyin" and not awake and not rebel:
		time_factor = float(DataDB.boss_rules.get("dayDamage", 1.5)) if bool(state.get("daylight", false)) else float(DataDB.boss_rules.get("nightDamage", 0.5))
	x_mult *= time_factor * (1.0 if shadow else float(duel["factor"]))
	if enemy_id == "zhuyin" and not awake:
		shield_x = 0.0 if bool(state.get("daylight", false)) else float(DataDB.boss_rules.get("nightShield", 2.0))
	mult = snappedf(mult, 0.000001)
	x_mult = snappedf(x_mult, 0.000001)
	if pure.has("water"):
		shield_x *= 1.35
	if recipe_id == "xuanwu":
		shield_x *= 2.0

	var true_damage := extra_damage + int(round(float(((int(round(float(base_attack) * 0.4)) * 2) if recipe_id == "yinglong" else 0) + int(state.get("curse", 0))) * time_factor))
	var shield_mult := mult if (shadow or duel["shieldCap"] == null) else minf(mult, float(duel["shieldCap"]))
	var calc_hit := func() -> int: return int(round(float(base_attack) * mult * x_mult + 1e-8)) + true_damage
	var calc_guard := func(h: int) -> int:
		var bonus_a := int(floor(float(h) * float(tb.get("armor", 0.2)))) if talent == "armor" else 0
		return int(floor((float(base_shield) * shield_mult + float(bonus_a)) * shield_x + 1e-8))
	if recipe_id == "xuanwu":
		true_damage += int(round(float(calc_guard.call(0)) * 0.6))

	var law_met: bool = (calc_guard.call(calc_hit.call()) >= int(DataDB.boss_rules.get("lawShield", 60))) if str(state.get("law", "")) == "shield" else (str(state.get("law", "")) == "cycle" and kind == "cycle")
	if law_met:
		x_mult *= 2.0
	var reflected: bool = not shadow and enemy_id == "chaos" and int(state.get("stage", 1)) > 1 and recipe_id != "" and state.get("memorized", []).has(recipe_id) and not bool(duel["interrupted"])
	if not shadow:
		var mistimed := ShanhaiPressure.off_beat(state, kind)
		var tf := 0.2 if (reflected or mistimed) else (1.0 if (awake or rebel) else ShanhaiPressure.pressure_factor(state, law_met, bool(duel["interrupted"]), kind))
		x_mult *= tf

	var grounded: bool = not shadow and not reflected and bool(state.get("campaign", false)) and enemy_id == "chaos" and int(state.get("stage", 1)) > 1 and ShanhaiPressure.anchored(state)
	var stunned: bool = awake or grounded or law_met or (not shadow and bool(duel["interrupted"]))
	var full := int(calc_hit.call())
	var storm := int(flow["storm"])
	var shield := int(calc_guard.call(full)) + (0 if shadow else int(state.get("crossTurn", {}).get("storedShieldBonus", 0))) + (60 if storm > 0 else 0)
	if bool(flow["hold"]):
		true_damage = 0
	true_damage += storm
	var damage := (0 if bool(flow["hold"]) else full) + storm
	var added := int(floor(float(damage) * 0.4)) if (enemy_id == "qiongqi" and not evil and (kind == "pure" or recipe_id == "fuzhu" or recipe_id == "yinglong")) else 0
	var enemy_shield := 0 if shatter else (int(state["enemyShield"]) - devoured + added)
	var cover := int(floor(float(enemy_shield) / 2.0)) if metal else enemy_shield
	if talent == "pierce" and not pierce:
		true_damage += int(floor(float(damage - true_damage) * float(tb.get("pierce", 0.35))))
	var blocked := 0 if pierce else mini(cover, damage - true_damage)
	if bool(flow["hold"]):
		flow["stored"] = float(state.get("crossTurn", {}).get("storedMult", 0.0)) + mult * float(spell.get("hold", 0.0))
	if has_relic.call("cauldron") and (bool(flow["hold"]) or (damage > 0 and blocked == damage)):
		flow["stored"] = float(flow["stored"]) + 1.2
	flow["stored"] = snappedf(float(flow["stored"]), 0.000001)
	var pivot := int(floor(float(state["enemyMaxHp"]) / 2.0)) if (bool(state.get("campaign", false)) and enemy_id == "xingtian" and int(state["stage"]) == 1) else 0
	var floor_val := 0 if shadow else maxi(phase_floor(state), maxi(int(duel["ward"]), pivot))
	var terrain := {"recoil": 0, "volleys": 0} if (shadow or awake) else ShanhaiPressure.pressure(state, {"damage": damage, "kind": kind, "evil": evil, "lawMet": law_met, "counters": duel["advantage"].size()})
	if reflected:
		terrain["recoil"] = int(terrain["recoil"]) + 12
	if bool(duel["auraGuard"]) and int(terrain["recoil"]) > 0:
		terrain["recoil"] = int(ceil(float(terrain["recoil"]) / 2.0))
	self_damage += int(terrain["recoil"])
	var hp_damage := mini(damage - blocked, maxi(0, int(state["enemyHp"]) - floor_val)) if floor_val > 0 else (damage - blocked)
	var receipt := {
		"steps": steps,
		"flow": flow,
		"attuned": harmony,
		"reflected": reflected,
		"formation": formation,
		"baseAttack": base_attack,
		"baseShield": base_shield,
		"mult": mult,
		"xMult": x_mult,
		"damage": damage,
		"shield": shield,
		"healing": healing,
		"waterHealing": 0,
		"selfDamage": self_damage,
		"devoured": devoured,
		"trueDamage": true_damage,
		"hpDamage": hp_damage,
		"enemyShieldAfter": enemy_shield - blocked,
		"stunned": stunned,
		"lawMet": law_met,
	}
	receipt["clash"] = ShanhaiClash.project(state, duel, receipt, bool(next["weak"]), floor_val, terrain)
	var cl: Dictionary = receipt["clash"]
	if (pure.has("water") or str(state.get("climate", "")) == "water") and int(cl["incoming"]) > 0 and int(cl["loss"]) == 0 and int(cl["hpAfter"]) > 0:
		receipt["waterHealing"] = 3
		receipt["healing"] = int(receipt["healing"]) + 3
		cl["hpAfter"] = mini(int(state["maxHp"]), int(cl["hpAfter"]) + 3)
	ShanhaiSteps.finish_steps(state, receipt)
	return {"result": receipt, "next": next, "curse": curse}

static func preview(state: Dictionary) -> Dictionary:
	if str(state.get("enemyId", "")) == "fox":
		var projected := state.duplicate(true)
		ShanhaiControls.charm(projected, [])
		return resolve_attack(projected, false)["result"]
	return resolve_attack(state, false)["result"]
