class_name ShanhaiSetup
extends RefCounted

static func make_slot(uid: String, part_id: String) -> Dictionary:
	return {
		"uid": uid,
		"partId": part_id,
		"enchant": "none",
		"permAttackBonus": 0,
		"permShieldBonus": 0,
		"permMultBonus": 0.0,
		"evolutionProgress": {},
	}

static func start_reel(axis: String, ids: Array) -> Dictionary:
	var slots: Array = []
	for i in range(ids.size()):
		slots.append(make_slot(axis + "-" + str(i), str(ids[i])))
	return {
		"axis": axis,
		"unlocked": true,
		"slots": slots,
		"currentIndex": 0,
		"locked": false,
		"consecutiveLockTurns": 0,
		"brokenTurns": 0,
		"blinded": false,
		"tempWildThisTurn": false,
	}

static func initial_reels(machine_id: String) -> Array:
	var axes := ["head", "body", "tail"]
	var kunlun_map := {
		"head": ["tiger", "fox", "deer", "face"],
		"body": ["sheep", "serpent", "turtle", "horse"],
		"tail": ["claw", "fish", "brush", "feather"],
	}
	var out: Array = []
	for ax in axes:
		var ids: Array = kunlun_map[ax].duplicate() if machine_id == "kunlun" else DataDB.initial_slots[ax].duplicate()
		if machine_id == "abyss" and ax == "head":
			ids[0] = "ghost"
		out.append(start_reel(ax, ids))
	return out

static func no_bonus() -> Dictionary:
	return {"energy": 0, "draws": 0, "discount": 0, "spins": 0, "locks": 0, "weak": false, "singleDiscount": 0}

static func no_spells() -> Dictionary:
	return {"attack": 0, "shield": 0, "mult": 0.0, "triple": false, "bind": false, "respins": 0, "discards": 0, "freeSpin": false, "discount": 0}

static func clear_reels(reels: Array) -> void:
	for reel in reels:
		var old_slots: Array = reel["slots"]
		var cur_slot: Dictionary = old_slots[clampi(int(reel["currentIndex"]), 0, maxi(0, old_slots.size() - 1))] if not old_slots.is_empty() else {}
		var kept: Array = []
		for s in old_slots:
			if str(s.get("partId", "")) != "rot" and not bool(s.get("temporary", false)):
				s.erase("tempDisabledTurns")
				s.erase("wildTurn")
				kept.append(s)
		reel["slots"] = kept
		var new_idx := kept.find(cur_slot)
		reel["currentIndex"] = maxi(0, new_idx)
		reel["locked"] = false
		reel["tempWildThisTurn"] = false
		reel["blinded"] = false
		reel["brokenTurns"] = 0
		reel["consecutiveLockTurns"] = 0
		reel.erase("copiedEffectsFrom")

static func create_battle(config: Dictionary, opening: bool = true) -> Dictionary:
	var seed_val := int(config.get("seed", 2026))
	var enemy_id := str(config.get("enemyId", "xingxing"))
	var machine_id := str(config.get("machineId", "bronze"))
	var trial := int(config.get("trial", 0))
	var m_def: Dictionary = DataDB.machines.get(machine_id, DataDB.machines["bronze"])
	var max_hp := int(config.get("maxHp", m_def["hp"]))
	var enemy_max_hp := int(round(float(DataDB.enemies[enemy_id]["hp"]) * (1.2 if trial >= 5 else 1.0)))
	var deck: Array = config["deck"].duplicate() if config.has("deck") and config["deck"] is Array else DataDB.initial_deck.duplicate()
	var campaign := bool(config.get("campaign", false))
	var tower := bool(config.get("tower", false))
	var machine_arts: bool = bool(config.get("machineArts", tower or (campaign and not config.has("deck"))))
	var sig := DataDB.machine_card(machine_id)
	if opening and machine_arts and sig != "":
		var has_sig := false
		for cid in deck:
			if DataDB.base_card_id(str(cid)) == sig:
				has_sig = true
				break
		if not has_sig:
			deck.append(sig)
	var reels: Array = config["reels"].duplicate(true) if config.has("reels") and config["reels"] is Array else initial_reels(machine_id)
	clear_reels(reels)
	if trial >= 4:
		for reel in reels:
			var has_rock := false
			for s in reel["slots"]:
				if str(s["partId"]) == "rock":
					has_rock = true
					break
			if not has_rock:
				reel["slots"].append(make_slot(str(reel["axis"]) + "-rock", "rock"))

	var state: Dictionary = {
		"seed": seed_val,
		"crossTurn": ShanhaiMechanics.empty_bank(),
		"rerollsThisTurn": 0,
		"overloadMult": 0.0,
		"millMult": 0.0,
		"enemyId": enemy_id,
		"machineId": machine_id,
		"trial": trial,
		"hp": maxi(1, int(config.get("hp", max_hp)) - int(config.get("bloodPrice", 0))),
		"maxHp": max_hp,
		"deck": deck,
		"reels": reels,
		"path": config.get("path", null),
		"bonusMult": float(config.get("bonusMult", 1.0 if machine_id == "sky" else 0.0)),
		"relics": config.get("relics", []).duplicate(),
		"customSpecies": config.get("customSpecies", {}).duplicate(true),
		"spirits": config.get("spirits", {}).duplicate(true),
		"phase": "initial",
		"turn": 0,
		"shield": 0,
		"energy": 0,
		"spinsLeft": 0,
		"freeLocks": 0,
		"hand": [],
		"drawPile": [],
		"discardPile": [],
		"exhaustPile": [],
		"costs": [],
		"enemyHp": enemy_max_hp,
		"enemyMaxHp": enemy_max_hp,
		"enemyShield": (20 if trial >= 2 else 0) + (int(DataDB.opening_armor.get(enemy_id, 0)) if campaign else 0),
		"intent": {"name": "", "attack": 0, "shield": 0, "description": ""},
		"pendingSpecies": null,
		"daylight": false,
		"reversed": false,
		"stage": 1,
		"shadow": [],
		"log": [],
		"next": no_bonus(),
		"spell": no_spells(),
		"pins": [],
		"revived": false,
		"curse": 0,
		"previousLocks": [],
		"captive": {},
		"swallowed": 0,
		"law": null,
	}
	if config.has("env_mods"): state.env_mods = config.env_mods.duplicate(true)
	if enemy_id == "fei_boss":
		var purified := clampi(int(state.get("env_mods",{}).get("purified_springs",0)),0,3)
		state.enemyShield += (3-purified)*int(DataDB.enemies.fei_boss.armorPerSpring)
		state.plagueInterval = 1+purified
	if enemy_id == "qiongqi_boss":
		match state.get("env_mods",{}).get("verdict",""):
			"mercy":
				state.enemyShield += 40
				state.log.push_front("护民留名 · 穷奇憎善，敌盾 +40")
			"greed":
				state.crossTurn.storedShieldBonus += 40
				state.log.push_front("纵盗取利 · 穷奇扬恶，开局盾 +40")
	if enemy_id == "kuiniu_boss": state.drumStacks = 0
	if enemy_id in ShanhaiWorldBosses.IDS: ShanhaiWorldBosses.initialize(state)
	if config.has("sharedParts"): state["sharedParts"] = config["sharedParts"].duplicate()
	if config.has("pinDebt"): state["pinDebt"] = int(config["pinDebt"])
	if config.has("bloodPrice"): state["bloodPrice"] = int(config["bloodPrice"])
	if config.has("melted"): state["melted"] = int(config["melted"])
	if machine_arts: state["machineArts"] = true
	if ShanhaiRoots.enabled(config):
		if campaign: state["campaign"] = true
		elif tower: state["tower"] = true
		else:
			state["overworld"] = true
			state["roots"] = config.get("roots", {}).duplicate()
		if bool(config.get("doubleCycle", false)): state["doubleCycle"] = true
		if bool(config.get("lamp", false)): state["lamp"] = true
		state["arts"] = config.get("arts", []).duplicate()
		state["charm"] = str(config.get("charm", ""))
		state["severed"] = int(config.get("severed", 0))
	if config.has("climate"): state["climate"] = str(config["climate"])
	if config.has("sigil"): state["sigil"] = bool(config["sigil"])

	var battle_deck: Array = deck.duplicate()
	if enemy_id == "xingtian":
		reels[0]["brokenTurns"] = 2
		battle_deck.append("repair")
	state["drawPile"] = ShanhaiRng.shuffle(state, battle_deck)
	begin_turn(state)
	ShanhaiHazards.assign_hazard(state)
	return state

static func next_battle(previous: Dictionary, enemy_id: String) -> Dictionary:
	var cfg := previous.duplicate(true)
	cfg["enemyId"] = enemy_id
	var fresh := create_battle(cfg, false)
	if bool(previous.get("campaign", false)) and str(previous.get("phase", "")) == "won":
		var due := maxi(0, -int(previous.get("spell", {}).get("bank", {}).get("energy", 0)))
		if due > 0:
			fresh["energy"] = maxi(0, int(fresh["energy"]) - due)
			fresh["log"].push_front("偿还透支 · 灵气 −" + str(due))
	return fresh

static func draw(state: Dictionary, count: int, discount: int = -999) -> void:
	if discount == -999:
		discount = int(state["spell"].get("discount", 0))
	for i in range(count):
		if state["drawPile"].is_empty():
			state["drawPile"] = ShanhaiRng.shuffle(state, state["discardPile"])
			state["discardPile"] = []
		if state["drawPile"].is_empty():
			break
		var id := str(state["drawPile"].pop_back())
		state["drawsMade"] = int(state.get("drawsMade", 0)) + 1
		state["hand"].append(id)
		state["costs"].append(maxi(0, int(DataDB.cards[id]["cost"]) - discount))

static func set_intent(state: Dictionary) -> void:
	if state.has("rival") and state["rival"] is Dictionary and not state["rival"].is_empty():
		var rv := ShanhaiDuels.rival_intent(state["rival"], int(state["turn"]))
		if bool(state["next"].get("weak", false)):
			rv["attack"] = int(floor(float(rv["attack"]) / 2.0))
		state["intent"] = rv
		return
	var eid := str(state["enemyId"])
	var enemy: Dictionary = DataDB.enemies[eid]
	var intents: Array = enemy["intents"]
	var intent: Dictionary = intents[ShanhaiClash.intent_index(eid, int(state["turn"]), int(state["stage"]))]
	state["intent"] = {
		"name": str(intent["name"]),
		"attack": int(round(float(intent["damage"]) * ShanhaiClash.intent_scale(state, bool(state["next"].get("weak", false))))),
		"shield": int(intent["shield"]),
		"description": str(enemy["description"]),
	}
	if state.has("tribulationLevel"):
		state.intent.attack = roundi(state.intent.attack*(1.+0.07*state.tribulationLevel))
	if eid in ShanhaiWorldBosses.IDS:
		ShanhaiWorldBosses.intent(state)
	elif eid in ShanhaiBosses.REGIONAL and state.stage == 2:
		state.intent.name = enemy.shiftTitle
		state.intent.description = enemy.shiftDescription
		if eid == "kuiniu_boss":
			state.intent.shield = 0
			state.intent.name += " %d/3" % state.drumStacks
	if eid == "fei_boss" and state.stage == 2:
		state.intent.name = "天下大疫"
		state.intent.description = "每 %d 回合污染一条未锁轴，尚余 %d 回合。" % [state.plagueInterval, state.plagueInterval - (state.turn-state.plagueStart-1)%state.plagueInterval]

static func begin_turn(state: Dictionary) -> void:
	var mid := str(state["machineId"])
	var trial := int(state["trial"])
	var next: Dictionary = state["next"]
	var reels: Array = state["reels"]
	var m_def: Dictionary = DataDB.machines[mid]
	var etched := str(state.get("spell", {}).get("etchedUid", ""))
	state["turn"] = int(state["turn"]) + 1
	var first := int(state["turn"]) == 1
	state["phase"] = "initial"
	state["pins"] = []
	state["spell"] = no_spells()
	if bool(next.get("crownSpin", false)):
		state["spell"]["crownSpin"] = true
	state["rerollsThisTurn"] = 0
	state["overloadMult"] = 0.0
	state["shield"] = int(state["crossTurn"].get("storedShieldBonus", 0))
	state["energy"] = int(DataDB.rules.get("energy", 3)) + int(next["energy"]) - (1 if (first and trial >= 6) else 0)
	var extra := 2 if state["relics"].has("staff") else 0
	state["spinsLeft"] = maxi(1, int(m_def["spins"]) + int(next["spins"]) + extra - (1 if trial >= 11 else 0))
	state["freeLocks"] = maxi(0, (0 if trial >= 7 else int(m_def["locks"])) - int(state.get("pinDebt", 0))) + int(next["locks"])
	if trial >= 8 and str(state.get("climate", "")) != "metal":
		state["enemyShield"] = int(state["enemyShield"]) + 10
	for r in reels:
		r["locked"] = false
		r["tempWildThisTurn"] = false
		r["blinded"] = (str(state["enemyId"]) == "dijiang" and int(state["turn"]) % 2 == 0)
		r.erase("copiedEffectsFrom")
	if etched != "":
		var found_r: Dictionary = {}
		var found_idx := -1
		for r in reels:
			if int(r["brokenTurns"]) == 0 and bool(r["unlocked"]):
				for si in range(r["slots"].size()):
					if str(r["slots"][si]["uid"]) == etched and int(r["slots"][si].get("tempDisabledTurns", 0)) == 0:
						found_r = r
						found_idx = si
						break
			if not found_r.is_empty():
				break
		if not found_r.is_empty():
			var has_other := false
			for r in reels:
				if r != found_r and bool(r["unlocked"]) and int(r["brokenTurns"]) == 0:
					for s in r["slots"]:
						if int(s.get("tempDisabledTurns", 0)) == 0:
							has_other = true
							break
			if has_other:
				found_r["currentIndex"] = found_idx
				found_r["locked"] = true
	if str(state["enemyId"]) == "luwu":
		state["law"] = str(ShanhaiRng.pick(state, ["cycle", "shield"]))
	if str(state["enemyId"]) == "gonggong" and int(state["turn"]) >= 2:
		state["reversed"] = true
	set_intent(state)
	state["spell"]["discount"] = int(next["discount"])
	draw(state, int(m_def["draw"]) + int(next["draws"]) - (1 if (first and trial >= 3) else 0))
	for _n in range(int(next.get("singleDiscount", 0))):
		if not state["costs"].is_empty():
			var i := ShanhaiRng.rand_int(state, state["costs"].size())
			state["costs"][i] = maxi(0, int(state["costs"][i]) - 1)
	if bool(state.get("campaign", false)):
		ShanhaiPressure.pressure_turn(state)
	if ShanhaiRoots.enabled(state):
		ShanhaiRoots.awaken_turn(state, draw)
	state["next"] = no_bonus()
