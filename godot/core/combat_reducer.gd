class_name ShanhaiCombatReducer
extends RefCounted

static func _survive(s: Dictionary, events: Array) -> bool:
	if int(s["hp"]) > 0:
		return true
	if s["relics"].has("stone") and not bool(s.get("revived", false)):
		s["revived"] = true
		if bool(s.get("campaign", false)):
			s["relics"].erase("stone")
			s["log"].push_front("女娲补天石碎裂，护住一命")
		s["freeLocks"] = int(s["freeLocks"]) + s["pins"].size()
		s["pins"] = []
		for r in s["reels"]:
			r["locked"] = false
		events.append({"type": "revive"})
		ShanhaiControls.spin(s, events, true)
		s["hp"] = ShanhaiClash.revive_hp(s)
		if int(s["hp"]) > 0:
			return true
	s["hp"] = 0
	s["phase"] = "lost"
	s["pendingSpecies"] = null
	s.erase("pendingTalents")
	events.append({"type": "lost"})
	return false

static func _attack(s: Dictionary, events: Array) -> void:
	if str(s["enemyId"]) == "fox":
		ShanhaiControls.charm(s, events)
		if not _survive(s, events):
			return
	var bundle := ShanhaiResolution.resolve_attack(s)
	var result: Dictionary = bundle["result"]
	var next: Dictionary = bundle["next"]
	var curse: int = int(bundle["curse"])
	var formation: Dictionary = result["formation"]
	var hp_damage := int(result["hpDamage"])
	var shield := int(result["shield"])
	var enemy_shield_after := int(result["enemyShieldAfter"])
	var healing := int(result["healing"])
	var self_damage := int(result["selfDamage"])
	var devoured := int(result["devoured"])

	s["next"] = next
	ShanhaiRoots.reap_strike(s, result)
	s["curse"] = curse
	var rid := str(formation.get("recipeId", ""))
	if str(s["enemyId"]) == "chaos" and int(s["stage"]) == 1 and rid != "":
		var mem: Array = s.get("memorized", [])
		if not mem.has(rid):
			mem.append(rid)
			s["memorized"] = mem
			s["log"].push_front("混沌记下古方 · " + str(formation["name"]) + "，二阶再用将遭镜反")
	if bool(result["reflected"]):
		events.append({"type": "seal", "text": "镜反"})
	if rid != "":
		events.append({"type": "seal", "text": str(DataDB.recipes[rid]["sealText"])})
	elif str(formation["kind"]) == "custom":
		events.append({"type": "seal", "text": str(formation["name"])})
	if bool(result["clash"]["interrupted"]) and hp_damage < int(s["enemyHp"]):
		events.append({"type": "seal", "text": "破招"})
	if devoured > 0:
		events.append({"type": "devour", "amount": devoured})

	var floor_val := ShanhaiResolution.phase_floor(s)
	s["enemyHp"] = maxi(0, int(s["enemyHp"]) - hp_damage)
	var mirror := floor_val > 0 and int(s["enemyHp"]) == floor_val
	if mirror:
		s["stage"] = int(s["stage"]) + 1
		if int(s["stage"]) == 2:
			s["shadow"] = s["reels"].duplicate(true)
	s["enemyShield"] = enemy_shield_after
	s["shield"] = shield
	s["hp"] = mini(int(s["maxHp"]), int(s["hp"]) + healing - int(result["waterHealing"]) - self_damage)
	var lineup_ids: Array = []
	for rr in s["reels"]:
		lineup_ids.append(str(rr["slots"][int(rr["currentIndex"])]["partId"]))
	events.append({
		"type": "strike",
		"result": result,
		"lineup": {
			"marks": [
				str(s["reels"][0]["slots"][int(s["reels"][0]["currentIndex"])]["enchant"]),
				str(s["reels"][1]["slots"][int(s["reels"][1]["currentIndex"])]["enchant"]),
				str(s["reels"][2]["slots"][int(s["reels"][2]["currentIndex"])]["enchant"]),
			],
			"ids": lineup_ids,
			"broken": int(s["reels"][0]["brokenTurns"]) > 0,
			"relics": s["relics"].duplicate(),
		},
	})
	s["log"].push_front("第%d回合 · %s · 伤害 %d · 护盾 %d" % [int(s["turn"]), str(formation["name"]), hp_damage, shield])

	if str(s["machineId"]) == "kunlun" and not bool(s.get("forged", false)) and (bool(s.get("campaign", false)) or bool(s.get("tower", false)) or bool(s.get("machineArts", false))) and (str(formation["kind"]) == "spirit" or str(formation["kind"]) == "pure"):
		var chosen: Dictionary = {}
		for pr in s["reels"]:
			if ShanhaiEvaluator.is_valid(pr):
				if chosen.is_empty():
					chosen = pr
				if bool(pr.get("locked", false)):
					chosen = pr
					break
		if not chosen.is_empty():
			var csl: Dictionary = chosen["slots"][int(chosen["currentIndex"])]
			csl["permAttackBonus"] = int(csl["permAttackBonus"]) + 3
			csl["permShieldBonus"] = int(csl["permShieldBonus"]) + 2
			s["forged"] = true
			var txt := "昆仑精铸 · " + str(DataDB.axis_names[str(chosen["axis"])]) + "轴"
			s["log"].push_front(txt + "永久攻 +3、盾 +2")
			events.append({"type": "seal", "text": txt})

	ShanhaiProgression.record_strike(s, result, events)
	ShanhaiMechanics.commit_flow(s, result["flow"], events)
	if not _survive(s, events):
		return
	if int(s["enemyHp"]) == 0:
		s["captive"] = {}
		s["swallowed"] = 0
		ShanhaiSetup.clear_reels(s["reels"])
		s["phase"] = "won"
		events.append({"type": "won"})
		return

	var eid := str(s["enemyId"])
	if eid == "xingtian" and int(s["stage"]) == 1 and float(s["enemyHp"]) <= float(s["enemyMaxHp"]) / 2.0:
		s["stage"] = 2
		s["enemyShield"] = int(s["enemyShield"]) + 80
		events.append({"type": "stage"})
	for h in result["clash"]["hits"]:
		s["hp"] = int(s["hp"]) - int(h["damage"])
		s["shield"] = int(s["shield"]) - int(h["blocked"])
		events.append({"type": "enemy", "name": str(h["name"]), "damage": int(h["damage"]), "blocked": int(h["blocked"])})
	if int(result["waterHealing"]) > 0:
		s["hp"] = mini(int(s["maxHp"]), int(s["hp"]) + int(result["waterHealing"]))
	if not bool(result["stunned"]):
		s["enemyShield"] = int(s["enemyShield"]) + int(s["intent"]["shield"])
	if eid == "xingxing" and int(result["clash"]["loss"]) > 0:
		next["spins"] = int(next["spins"]) - 1

	var locked_total := 0
	for r in s["reels"]:
		if bool(r.get("locked", false)):
			locked_total += 1
	var crack := eid == "zhujian" and not bool(result["stunned"]) and int(s["turn"]) % 2 == 1 and locked_total >= 2
	if eid == "fei" and not bool(result["stunned"]) and result["clash"]["advantage"].is_empty():
		s["reels"][1]["slots"].append(ShanhaiSetup.make_slot("rot-fei-" + str(s["turn"]), "rot"))
		events.append({"type": "seal", "text": "染疫"})
		s["log"].push_front("蜚 · 疫气入躯，混入腐骨")
	if not bool(result["stunned"]) and (eid == "gudiao" or eid == "gudiaoElite") and int(s["turn"]) % 2 == 0:
		s["reels"][1]["slots"].append(ShanhaiSetup.make_slot("rot-" + str(s["turn"]), "rot"))
	ShanhaiRoots.save_hand(s)
	for r in s["reels"]:
		if int(r["brokenTurns"]) > 0:
			r["brokenTurns"] = int(r["brokenTurns"]) - 1
	ShanhaiBosses.finish_locks(s, hp_damage, events, bool(result["stunned"]))
	if bool(s.get("campaign", false)) and eid == "gonggong" and not bool(result["stunned"]):
		var ax: Dictionary = s["reels"][ShanhaiPressure.tide_index(int(s["turn"]))]
		if not bool(ax["locked"]):
			ax["brokenTurns"] = 1
			events.append({"type": "seal", "text": "封" + str(DataDB.axis_names[str(ax["axis"])])})
	if not bool(result["stunned"]) and eid == "xingtian" and int(s["stage"]) == 1 and int(s["turn"]) % 4 == 0:
		s["reels"][0]["brokenTurns"] = 1
	if int(s["hp"]) <= 0 and (bool(s.get("revived", false)) or not s["relics"].has("stone")):
		_survive(s, events)
		return

	var remaining := int(s["spinsLeft"])
	ShanhaiSetup.begin_turn(s)
	if crack and int(s["freeLocks"]) > 0:
		s["freeLocks"] = int(s["freeLocks"]) - 1
		events.append({"type": "seal", "text": "震钉"})
		s["log"].push_front("诸犍裂吼 · 本回锁魂钉 −1")
	if int(result["clash"]["loss"]) > 0 and s["relics"].has("bellTree") and not s["costs"].is_empty():
		var max_c := -1
		var max_i := 0
		for ci in range(s["costs"].size()):
			if int(s["costs"][ci]) > max_c:
				max_c = int(s["costs"][ci])
				max_i = ci
		s["costs"][max_i] = maxi(0, int(s["costs"][max_i]) - 2)
	if mirror:
		events.append({"type": "stage"})
		events.append({"type": "seal", "text": "七窍开" if int(s["stage"]) == 2 else "重镜"})
	if mirror and int(s["stage"]) == 2 and bool(s.get("lamp", false)):
		s["lamp"] = false
		s["hand"].append("pick")
		s["costs"].append(0)
		s["freeLocks"] = int(s["freeLocks"]) + 1
		s["log"].push_front("照影灯 · 获得零费偷天换日、锁魂钉 +1")
		events.append({"type": "seal", "text": "照影"})
	if not s["shadow"].is_empty():
		ShanhaiBosses.shadow_intent(s, mirror and int(s["stage"]) == 2, bool(next["weak"]))
	ShanhaiHazards.disrupt(s, remaining, events)
	if bool(s.get("reversed", false)) and int(s["turn"]) == 2:
		events.append({"type": "seal", "text": "天倾"})
	events.append({"type": "turn"})
	_survive(s, events)

static func reduce(state: Dictionary, action: Dictionary) -> Dictionary:
	var atype := str(action.get("type", ""))
	if state.get("pendingSpecies", null) != null:
		var tid := str(action.get("talent", ""))
		if atype != "promote" or not DataDB.talents.has(tid) or not ShanhaiProgression.offered_talents(state).has(tid):
			return {"state": state, "events": [], "changed": false}
		var s: Dictionary = state.duplicate(true)
		var rec: Dictionary = s["customSpecies"][str(state["pendingSpecies"])]
		rec["bonusTalentId"] = tid
		rec["isPromoted"] = true
		var nm := str(action.get("name", "")).strip_edges().substr(0, DataDB.species_name_limit)
		if nm != "": rec["name"] = nm
		s["pendingSpecies"] = null
		s.erase("pendingTalents")
		return {"state": s, "events": [{"type": "seal", "text": str(rec["name"])}], "changed": true}

	if atype == "undo":
		var prior = state.get("undo", null)
		if (
			prior == null or not (prior is Dictionary)
			or bool(state.get("undoUsed", false))
			or int(prior["turn"]) != int(state["turn"])
			or int(prior["seed"]) != int(state["seed"])
			or int(prior.get("drawsMade", 0)) != int(state.get("drawsMade", 0))
			or str(prior["phase"]) != str(state["phase"])
			or not ["initial", "modify"].has(str(state["phase"]))
		):
			return {"state": state, "events": [], "changed": false}
		var restored: Dictionary = prior.duplicate(true)
		restored["undoUsed"] = true
		return {"state": restored, "events": [{"type": "undo"}], "changed": true}

	var idx := int(action.get("index", -1))
	var stitching: bool = (
		atype == "card"
		and str(state["phase"]) == "initial"
		and str(state["enemyId"]) == "xingtian"
		and idx >= 0 and idx < state["hand"].size()
		and str(state["hand"][idx]) == "repair"
		and int(state["reels"][0]["brokenTurns"]) > 0
	)
	if atype == "promote" or (not stitching and atype != "spin" and str(state["phase"]) != "modify"):
		return {"state": state, "events": [], "changed": false}

	var before: Dictionary = state.duplicate(true)
	before.erase("undo")
	var s: Dictionary = before.duplicate(true)
	if not s.has("crossTurn"): s["crossTurn"] = ShanhaiMechanics.empty_bank()
	if not s.has("rerollsThisTurn"): s["rerollsThisTurn"] = int(s["spell"]["respins"])
	if not s.has("overloadMult"): s["overloadMult"] = 0.0
	if not s.has("millMult"): s["millMult"] = 0.0
	var events: Array = []

	match atype:
		"spin":
			if not ShanhaiControls.can_spin(s):
				return {"state": state, "events": [], "changed": false}
			ShanhaiControls.spin(s, events)
		"lock":
			if not ShanhaiControls.toggle_lock(s, int(action.get("reel", -1)), events):
				return {"state": state, "events": [], "changed": false}
		"card":
			if not ShanhaiControls.play_card(s, action, events):
				return {"state": state, "events": [], "changed": false}
		"attack":
			_attack(s, events)
			return {"state": s, "events": events, "changed": true}
		_:
			return {"state": state, "events": [], "changed": false}

	for i in range(s["reels"].size()):
		var r: Dictionary = s["reels"][i]
		if not bool(r.get("locked", false)) and ShanhaiMechanics.relay(s, r, "soul_jade", true):
			r["locked"] = true
			events.append({"type": "lock", "reel": i, "locked": true})
	if s.has("chain"):
		for e in events.duplicate():
			if str(e.get("type", "")) == "lock":
				ShanhaiHazards.sync_chain(s, int(e["reel"]), events)
	_survive(s, events)
	if (
		atype == "card"
		and not bool(s.get("undoUsed", false))
		and int(s["seed"]) == int(state["seed"])
		and str(s["phase"]) == str(state["phase"])
		and int(s.get("drawsMade", 0)) == int(state.get("drawsMade", 0))
	):
		var blocked := false
		for ev in events:
			if ["spin", "revive", "evolve"].has(str(ev.get("type", ""))):
				blocked = true
				break
		if not blocked:
			s["undo"] = before

	var lands: Array = []
	for ev in events:
		if str(ev.get("type", "")) == "land":
			lands.append(int(ev["reel"]))
	var wild_or_brk := false
	for i in range(s["reels"].size()):
		if bool(s["reels"][i]["tempWildThisTurn"]) != bool(state["reels"][i]["tempWildThisTurn"]) or int(s["reels"][i]["brokenTurns"]) != int(state["reels"][i]["brokenTurns"]):
			wild_or_brk = true
			break
	if str(s["phase"]) == "modify" and (not lands.is_empty() or wild_or_brk):
		var items := ShanhaiHighlights.spin_highlights(s, ShanhaiResolution.preview(s), lands)
		if not items.is_empty():
			events.append({"type": "highlight", "items": items})
	return {"state": s, "events": events, "changed": true}

static func project_card(state: Dictionary, action: Dictionary) -> Dictionary:
	var res := reduce(state, action)
	return {"after": res["state"], "result": ShanhaiResolution.preview(res["state"]), "changed": res["changed"]}
