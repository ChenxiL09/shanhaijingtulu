class_name ShanhaiControls
extends RefCounted

static func card_cost(s: Dictionary, index: int) -> int:
	var costs: Array = s.get("costs", [])
	var hand: Array = s.get("hand", [])
	var base := 999
	if index >= 0 and index < costs.size():
		base = int(costs[index])
	elif index >= 0 and index < hand.size() and DataDB.cards.has(str(hand[index])):
		base = int(DataDB.cards[str(hand[index])]["cost"])
	return base + ShanhaiPressure.card_surcharge(s)

static func movable(s: Dictionary) -> Array:
	var out: Array = []
	var reels: Array = s.get("reels", [])
	for i in range(reels.size()):
		var r: Dictionary = reels[i]
		if bool(r.get("unlocked", false)) and int(r.get("brokenTurns", 0)) == 0 and not bool(r.get("locked", false)):
			for sl in r.get("slots", []):
				if int(sl.get("tempDisabledTurns", 0)) == 0:
					out.append(i)
					break
	return out

static func can_spin(s: Dictionary) -> bool:
	return (
		s.get("pendingSpecies", null) == null
		and (str(s.get("phase", "")) == "initial" or str(s.get("phase", "")) == "modify")
		and (int(s.get("spinsLeft", 0)) > 0 or bool(s.get("spell", {}).get("freeSpin", false)))
		and not movable(s).is_empty()
	)

static func land(s: Dictionary, reel: int, slot_idx: int, events: Array, slip: int = 0, coupled: bool = false) -> void:
	var r: Dictionary = s["reels"][reel]
	var prev_slot: Dictionary = r["slots"][int(r["currentIndex"])]
	if prev_slot.has("wildTurn"):
		r["tempWildThisTurn"] = false
	r["currentIndex"] = slot_idx
	var cur_slot: Dictionary = r["slots"][slot_idx]
	if int(cur_slot.get("wildTurn", -1)) == int(s["turn"]):
		r["tempWildThisTurn"] = true
	var p := ShanhaiEvaluator.current_part(r)
	if str(p.get("tier", "")) == "junk" and s["relics"].has("mill"):
		s["millMult"] = snappedf(float(s.get("millMult", 0.0)) + 0.35, 0.01)
	var ev := {"type": "land", "reel": reel, "partId": str(p.get("id", ""))}
	if slip != 0: ev["slip"] = slip
	if coupled: ev["coupled"] = true
	events.append(ev)
	if DataDB.has_enchant(cur_slot, "soul_jade") and not bool(r.get("locked", false)):
		r["locked"] = true
		events.append({"type": "lock", "reel": reel, "locked": true})
	for eff in p.get("effects", []):
		if str(eff.get("trigger", "")) != "on_spin_land":
			continue
		if str(eff.get("action", "")) == "self_damage":
			s["hp"] = int(s["hp"]) - int(eff.get("value", 0))
		elif str(eff.get("action", "")) == "free_respin" and int(s["spell"].get("respins", 0)) == 0:
			s["spell"]["freeSpin"] = true

static func spin(s: Dictionary, events: Array, free: bool = false) -> void:
	var reels := movable(s)
	if reels.is_empty():
		return
	events.append({"type": "spin", "reels": reels, "suspense": ShanhaiEvaluator.suspense_axis(s)})
	var first_roll := str(s["phase"]) == "initial"
	if str(s["enemyId"]) == "zhuyin":
		s["daylight"] = not bool(s.get("daylight", false))
	var spell: Dictionary = s["spell"]
	if not free and not bool(spell.get("freeSpin", false)):
		s["spinsLeft"] = int(s["spinsLeft"]) - 1
	var fortune := str(s["phase"]) == "modify" and not bool(s.get("fortuneUsed", false)) and DataDB.resonates(s["relics"], "fortune")
	if str(s["phase"]) == "modify":
		spell["respins"] = int(spell.get("respins", 0)) + 1
		s["rerollsThisTurn"] = int(s.get("rerollsThisTurn", 0)) + 1
		if int(s["rerollsThisTurn"]) >= 3:
			s["overloadMult"] = snappedf(float(s.get("overloadMult", 0.0)) + 0.8, 0.1)
		if fortune:
			s["fortuneUsed"] = true
			spell["fortune"] = true
			s["energy"] = int(s["energy"]) + 1
			s["log"].push_front("阴阳转运 · 灵气 +1")
		if int(spell["respins"]) == 2 and s["relics"].has("sundial"):
			s["energy"] = int(s["energy"]) + 1
			var any_l := false
			for rr in s["reels"]:
				if bool(rr.get("locked", false)):
					any_l = true
					break
			if not any_l:
				s["freeLocks"] = int(s["freeLocks"]) + 1
	spell["freeSpin"] = (free and bool(spell.get("freeSpin", false))) or (first_roll and bool(s.get("openRecast", false)))
	if first_roll and bool(s.get("openRecast", false)):
		s["openRecast"] = false
	s["phase"] = "modify"
	for reel in reels:
		var slots: Array = s["reels"][reel]["slots"]
		var options: Array = []
		for i in range(slots.size()):
			if int(slots[i].get("tempDisabledTurns", 0)) == 0:
				options.append(i)
		var slot_idx := int(ShanhaiRng.pick(s, options))
		var slip := 0
		if int(s["rerollsThisTurn"]) >= 3 and not s["relics"].has("oil") and options.size() > 1 and ShanhaiRng.next_float(s) < 0.25:
			slip = int(ShanhaiRng.pick(s, [-1, 1]))
		var dest := int(options[(options.find(slot_idx) + slip + options.size()) % options.size()]) if slip != 0 else slot_idx
		land(s, reel, dest, events, slip)
	if s.has("chain"):
		for i in reels:
			if bool(s["reels"][i].get("locked", false)):
				ShanhaiHazards.sync_chain(s, i, events)
	if fortune:
		events.append({"type": "seal", "text": "阴阳转运 +1 气"})
	if bool(spell.get("crownSpin", false)) and not bool(spell.get("freeSpin", false)):
		spell["freeSpin"] = true
		spell.erase("crownSpin")
	if not bool(spell.get("plumeDrawn", false)):
		var hit_plume := false
		for i in reels:
			var r: Dictionary = s["reels"][i]
			if ShanhaiEvaluator.is_valid(r) and (DataDB.has_enchant(r["slots"][int(r["currentIndex"])], "azure_plume") or ShanhaiMechanics.relay(s, r, "azure_plume", true)):
				hit_plume = true
				break
		if hit_plume:
			spell["plumeDrawn"] = true
			ShanhaiSetup.draw(s, 1)
			s["log"].push_front("青冥羽 · 落槽抽牌")

static func charm(s: Dictionary, events: Array) -> void:
	var fm := ShanhaiClash.fox_move(s)
	if bool(fm["prevented"]) or str(ShanhaiEvaluator.evaluate_formation(s).get("recipeId", "")) == "baize":
		return
	events.append({"type": "charm", "reel": int(fm["reel"])})
	land(s, int(fm["reel"]), int(fm["slot"]), events)

static func free_first_lock(s: Dictionary) -> bool:
	return (bool(s.get("campaign", false)) or bool(s.get("tower", false)) or bool(s.get("machineArts", false))) and str(s.get("machineId", "")) == "bronze" and int(s.get("turn", 1)) == 1 and not bool(s.get("spell", {}).get("giftedPin", false))

static func toggle_lock(s: Dictionary, reel: int, events: Array) -> bool:
	var reels: Array = s.get("reels", [])
	if reel < 0 or reel >= reels.size():
		return false
	var r: Dictionary = reels[reel]
	if not ShanhaiEvaluator.is_available(r):
		return false
	if bool(r.get("locked", false)):
		if s["pins"].has(reel):
			s["pins"].erase(reel)
			s["freeLocks"] = int(s["freeLocks"]) + 1
	elif free_first_lock(s):
		s["spell"]["giftedPin"] = true
		s["log"].push_front("青铜古轮 · 首锁免钉")
	else:
		if int(s["freeLocks"]) <= 0:
			return false
		s["freeLocks"] = int(s["freeLocks"]) - 1
		s["pins"].append(reel)
	r["locked"] = not bool(r.get("locked", false))
	events.append({"type": "lock", "reel": reel, "locked": bool(r["locked"])})
	return true

static func _discard(s: Dictionary, count: int) -> void:
	if count > 0 and int(s["spell"].get("discards", 0)) == 0 and s["relics"].has("ash"):
		s["energy"] = int(s["energy"]) + 1
	s["spell"]["discards"] = int(s["spell"].get("discards", 0)) + count
	for r in s["reels"]:
		for slot in r["slots"]:
			for eff in DataDB.parts.get(str(slot["partId"]), {}).get("effects", []):
				if str(eff.get("action", "")) == "add_perm_attack_on_discard":
					slot["permAttackBonus"] = int(slot.get("permAttackBonus", 0)) + int(eff["value"]) * count

static func _bank(s: Dictionary, key: String, amount: int) -> void:
	if not s["spell"].has("bank"):
		s["spell"]["bank"] = {}
	s["spell"]["bank"][key] = int(s["spell"]["bank"].get(key, 0)) + amount

static func find_offering(s: Dictionary) -> Dictionary:
	for id in ["rot", "rock"]:
		for reel in s["reels"]:
			if reel["slots"].size() <= 3:
				continue
			for slot in reel["slots"]:
				if str(slot["partId"]) == id and int(slot.get("tempDisabledTurns", 0)) == 0:
					for other in reel["slots"]:
						if other != slot and int(other.get("tempDisabledTurns", 0)) == 0:
							return {"reel": reel, "slot": slot}
	return {}

static func play_card(s: Dictionary, a: Dictionary, events: Array) -> bool:
	var index := int(a.get("index", -1))
	var hand: Array = s["hand"]
	if index < 0 or index >= hand.size():
		return false
	var id := str(hand[index])
	if not DataDB.cards.has(id):
		return false
	var card: Dictionary = DataDB.cards[id]
	var cost := card_cost(s, index)
	var reel_idx := int(a.get("reel", -1))
	var r: Dictionary = s["reels"][reel_idx] if reel_idx >= 0 and reel_idx < s["reels"].size() else {}
	if int(s["energy"]) < cost:
		return false
	if str(card["targetType"]) == "single_reel" and (r.is_empty() or not ShanhaiEvaluator.is_available(r)):
		return false

	s["energy"] = int(s["energy"]) - cost
	hand.remove_at(index)
	ShanhaiHazards.obscure(s, index)
	s["costs"].remove_at(index)
	var ev := {"type": "card", "cardId": id}
	if a.has("reel"): ev["reel"] = int(a["reel"])
	if a.has("direction"): ev["direction"] = int(a["direction"])
	if a.has("slot"): ev["slot"] = int(a["slot"])
	if a.has("choice"): ev["choice"] = str(a["choice"])
	events.append(ev)

	var guard := ShanhaiPressure.law_guard(s)
	if guard > 0:
		s["enemyShield"] = int(s["enemyShield"]) + guard
		s["log"].push_front("陆吾 · 天律护身，护盾 +" + str(guard))
		events.append({"type": "seal", "text": "天律 +" + str(guard) + "盾"})

	var params: Dictionary = card.get("params", {})
	var val := func(k: String) -> float: return float(params.get(k, 0))
	var sk := str(card.get("scriptKey", ""))
	var spell: Dictionary = s["spell"]
	match sk:
		"hibernate":
			if float(spell.get("hold", 0.0)) > 0.0: return false
			spell["hold"] = val.call("ratio")
			spell["reserveShield"] = int(val.call("guard"))
		"unseal":
			if float(s["crossTurn"].get("storedMult", 0.0)) == 0.0: return false
			s["crossTurn"]["storedMult"] = snappedf(float(s["crossTurn"]["storedMult"]) * val.call("boost"), 0.000001)
			ShanhaiSetup.draw(s, 1)
		"alchemy":
			var junks: Array = []
			for rr in s["reels"]:
				if ShanhaiMechanics.is_junk(rr):
					junks.append(rr)
			if junks.is_empty(): return false
			for rr in junks:
				rr["tempWildThisTurn"] = true
				rr["slots"][int(rr["currentIndex"])]["wildTurn"] = int(s["turn"])
			ShanhaiSetup.draw(s, int(val.call("draw")))
		"pebble":
			var body: Dictionary = s["reels"][1]
			var st := ShanhaiSetup.make_slot("pebble-" + str(s["turn"]) + "-" + str(body["slots"].size()), "rock")
			st["temporary"] = true
			body["slots"].append(st)
			s["energy"] = int(s["energy"]) + int(val.call("energy"))
			s["spinsLeft"] = int(s["spinsLeft"]) + 1
		"nudge":
			var d := int(a.get("direction", 0))
			if d != -1 and d != 1 and not (bool(card.get("upgraded", false)) and (d == 2 or d == -2)):
				return false
			var slen: int = r["slots"].size()
			var dest := (int(r["currentIndex"]) + (d % slen) + slen) % slen
			if int(r["slots"][dest].get("tempDisabledTurns", 0)) != 0: return false
			land(s, reel_idx, dest, events)
			if (reel_idx == 0 or reel_idx == 2) and s["relics"].has("gears"):
				var other_idx := 2 - reel_idx
				var other: Dictionary = s["reels"][other_idx]
				if ShanhaiEvaluator.is_available(other):
					var oslen: int = other["slots"].size()
					var nxt := (int(other["currentIndex"]) - d + oslen * 2) % oslen
					if int(other["slots"][nxt].get("tempDisabledTurns", 0)) == 0:
						land(s, other_idx, nxt, events, 0, true)
		"pick":
			if not a.has("slot"): return false
			var slot_i := int(a["slot"])
			if slot_i < 0 or slot_i >= r["slots"].size() or int(r["slots"][slot_i].get("tempDisabledTurns", 0)) != 0:
				return false
			land(s, reel_idx, slot_i, events)
		"lock":
			if bool(r.get("locked", false)): return false
			r["locked"] = true
			events.append({"type": "lock", "reel": reel_idx, "locked": true})
			if bool(card.get("upgraded", false)):
				ShanhaiSetup.draw(s, int(val.call("draw")))
		"gather":
			var ch := str(a.get("choice", ""))
			if ch != "attack" and ch != "shield": return false
			spell[ch] = int(spell[ch]) + int(val.call("bonus"))
		"wild":
			if bool(r.get("tempWildThisTurn", false)): return false
			r["tempWildThisTurn"] = true
		"bind":
			s["freeLocks"] = int(s["freeLocks"]) + int(val.call("locks"))
			spell["bind"] = true
		"triple":
			if bool(spell.get("triple", false)): return false
			spell["triple"] = true
		"graft":
			if not ShanhaiEvaluator.is_available(s["reels"][0]) or not ShanhaiEvaluator.is_available(s["reels"][2]) or str(s["reels"][2].get("copiedEffectsFrom", "")) != "":
				return false
			s["reels"][2]["copiedEffectsFrom"] = "head"
		"remake":
			_discard(s, hand.size())
			spell["mult"] = float(spell["mult"]) + val.call("perCard") * float(hand.size())
			s["discardPile"].append_array(hand)
			s.erase("blot")
			s["hand"] = []
			s["costs"] = []
			spin(s, events, true)
		"blood":
			s["hp"] = int(s["hp"]) - int(val.call("damage"))
			s["energy"] = int(s["energy"]) + int(val.call("energy"))
			ShanhaiSetup.draw(s, int(val.call("draw")))
		"respin":
			s["spinsLeft"] = int(s["spinsLeft"]) + int(val.call("spins"))
			ShanhaiSetup.draw(s, int(val.call("draw")))
		"marrow":
			if not ShanhaiEvaluator.is_valid(r) or bool(r.get("locked", false)): return false
			var face: Dictionary = r["slots"][int(r["currentIndex"])]
			face["permAttackBonus"] = int(face["permAttackBonus"]) + int(val.call("attack"))
			face["permShieldBonus"] = int(face["permShieldBonus"]) + int(val.call("shield"))
			s["hp"] = int(s["hp"]) - int(val.call("blood"))
			r["locked"] = true
			events.append({"type": "lock", "reel": reel_idx, "locked": true})
		"ransom":
			var take := mini(int(s["enemyShield"]), int(val.call("cap")))
			var promised := mini(int(val.call("cap")) - take, int(s["intent"]["shield"]))
			if take == 0 and promised == 0: return false
			s["enemyShield"] = int(s["enemyShield"]) - take
			s["intent"]["shield"] = int(s["intent"]["shield"]) - promised
			spell["attack"] = int(spell["attack"]) + int(ceil(float(take + promised) / 2.0))
		"furnace":
			ShanhaiHazards.obscure(s, hand.size() - 1)
			if hand.is_empty(): return false
			var burned := str(hand.pop_back())
			s["costs"].pop_back()
			s["exhaustPile"].append(burned)
			_discard(s, 1)
			s["energy"] = int(s["energy"]) + int(DataDB.cards[burned]["cost"]) + int(val.call("bonus"))
		"escrow":
			var n := mini(int(val.call("limit")), int(s["spinsLeft"]))
			if n < 1: return false
			s["spinsLeft"] = int(s["spinsLeft"]) - n
			_bank(s, "energy", n)
			_bank(s, "draws", n)
		"tempest":
			if movable(s).is_empty(): return false
			var cnt := int(val.call("count"))
			var i := 0
			while i < cnt and int(s["hp"]) > 0 and not movable(s).is_empty():
				spin(s, events, true)
				s["hp"] = int(s["hp"]) - int(val.call("blood"))
				spell["mult"] = float(spell["mult"]) + val.call("mult")
				i += 1
			_bank(s, "spins", -int(val.call("debt")))
		"abdicate":
			var shifted := int(ceil(float(int(s["intent"]["attack"]) * int(val.call("part"))) / float(int(val.call("total")))))
			if shifted <= 0: return false
			s["intent"]["attack"] = int(s["intent"]["attack"]) - shifted
			s["enemyShield"] = int(s["enemyShield"]) + shifted
		"spoil":
			var avail_cnt := 0
			for ar in s["reels"]:
				if ShanhaiEvaluator.is_available(ar): avail_cnt += 1
			if not ShanhaiEvaluator.is_valid(r) or avail_cnt <= 1: return false
			var p := ShanhaiEvaluator.current_part(r)
			var face: Dictionary = r["slots"][int(r["currentIndex"])]
			var atk_sum := int(p["baseAttack"]) + int(p["baseShield"]) + int(face["permAttackBonus"]) + int(face["permShieldBonus"])
			if atk_sum == 0: return false
			spell["attack"] = int(spell["attack"]) + atk_sum * int(val.call("factor"))
			if bool(r.get("locked", false)):
				r["locked"] = false
				s["pins"].erase(reel_idx)
				events.append({"type": "lock", "reel": reel_idx, "locked": false})
			r["brokenTurns"] = 1
		"almanac":
			if bool(r.get("locked", false)): return false
			r["locked"] = true
			ShanhaiHazards.sync_chain(s, reel_idx, events)
			if movable(s).is_empty(): return false
			events.append({"type": "lock", "reel": reel_idx, "locked": true})
			spin(s, events, true)
		"ransomStone":
			if not ShanhaiEvaluator.is_valid(r): return false
			var recipient: Dictionary = r["slots"][int(r["currentIndex"])]
			var src := find_offering(s)
			if not src.is_empty():
				var donor: Dictionary = src["reel"]
				var meal: Dictionary = src["slot"]
				var cur: Dictionary = donor["slots"][int(donor["currentIndex"])]
				donor["slots"].erase(meal)
				var ni: int = donor["slots"].find(cur)
				if ni < 0:
					for si in range(donor["slots"].size()):
						if int(donor["slots"][si].get("tempDisabledTurns", 0)) == 0:
							ni = si
							break
				donor["currentIndex"] = maxi(0, ni)
			else:
				if s["discardPile"].is_empty(): return false
				var meal_c := str(s["discardPile"].pop_back())
				s["exhaustPile"].append(meal_c)
				_discard(s, 1)
			var bonus := int(val.call("full" if not src.is_empty() else "small"))
			recipient["permAttackBonus"] = int(recipient["permAttackBonus"]) + bonus
			recipient["permShieldBonus"] = int(recipient["permShieldBonus"]) + bonus
			events.append({"type": "seal", "text": "嚼石" if not src.is_empty() else "焚祭"})
		"pledge":
			if int(spell.get("bank", {}).get("energy", 0)) < 0: return false
			s["energy"] = int(s["energy"]) + int(val.call("energy"))
			ShanhaiSetup.draw(s, int(val.call("draw")))
			_bank(s, "energy", -int(val.call("debt")))
		"eclipse":
			if int(s["intent"]["attack"]) == int(s["intent"]["shield"]): return false
			var tmp := int(s["intent"]["attack"])
			s["intent"]["attack"] = int(s["intent"]["shield"])
			s["intent"]["shield"] = tmp
		"gamble":
			if int(s["spinsLeft"]) > 0 or bool(spell.get("freeSpin", false)) or movable(s).is_empty(): return false
			spin(s, events, true)
			var win := ["pure", "spirit", "custom"].has(str(ShanhaiEvaluator.evaluate_formation(s)["kind"]))
			if win: spell["mult"] = float(spell["mult"]) + val.call("mult")
			else: s["hp"] = int(s["hp"]) - int(val.call("blood"))
			events.append({"type": "seal", "text": "天命在我" if win else "天命难违"})
		"mirage":
			if s["discardPile"].is_empty(): return false
			var reclaimed := str(s["discardPile"].pop_back())
			s["hand"].append(reclaimed)
			s["costs"].append(0)
		"tide":
			var locked_arr: Array = []
			for i in range(s["reels"].size()):
				if bool(s["reels"][i].get("locked", false)):
					locked_arr.append(i)
			if locked_arr.is_empty(): return false
			for i in locked_arr:
				s["reels"][i]["locked"] = false
				events.append({"type": "lock", "reel": i, "locked": false})
			s["pins"] = []
			ShanhaiSetup.draw(s, locked_arr.size())
			spell["shield"] = int(spell["shield"]) + locked_arr.size() * int(val.call("shield"))
		"bellCast":
			if not bool(r.get("locked", false)) or not ShanhaiEvaluator.is_valid(r) or str(spell.get("bellAxis", "")) != "": return false
			spell["bellAxis"] = str(r["axis"])
		"foxGuide":
			if not ShanhaiEvaluator.is_valid(r): return false
			var pid := ShanhaiProgression.advance_evolution(s, r["slots"][int(r["currentIndex"])], int(val.call("steps")))
			if pid != "":
				events.append({"type": "evolve", "reel": reel_idx, "partId": pid})
			ShanhaiSetup.draw(s, int(val.call("draw")))
		"etch":
			if not ShanhaiEvaluator.is_valid(r) or str(spell.get("etchedUid", "")) != "": return false
			if not bool(r.get("locked", false)):
				events.append({"type": "lock", "reel": reel_idx, "locked": true})
			r["locked"] = true
			spell["etchedUid"] = str(r["slots"][int(r["currentIndex"])]["uid"])
		"kinVow":
			var kin: Array = []
			for i in range(mini(3, s["reels"].size())):
				if ShanhaiEvaluator.is_valid(s["reels"][i]): kin.append(s["reels"][i])
			if kin.is_empty(): return false
			s["hp"] = int(s["hp"]) - int(val.call("blood"))
			for kr in kin:
				var sl: Dictionary = kr["slots"][int(kr["currentIndex"])]
				sl["permAttackBonus"] = int(sl["permAttackBonus"]) + int(val.call("attack"))
		"starMap":
			if bool(spell.get("invert", false)): return false
			spell["invert"] = true
			s["freeLocks"] = int(s["freeLocks"]) + int(val.call("locks"))
		"repair":
			if int(s["reels"][0].get("brokenTurns", 0)) == 0: return false
			s["reels"][0]["brokenTurns"] = 0
		_:
			return false

	if ShanhaiPressure.taxed(s) or s["relics"].has("inkPot"):
		spell["casts"] = int(spell.get("casts", 0)) + 1
	if bool(card.get("exhaust", false)) or (bool(s.get("campaign", false)) and sk == "wild"):
		s["exhaustPile"].append(id)
		_discard(s, 1)
	else:
		s["discardPile"].append(id)
	return true
