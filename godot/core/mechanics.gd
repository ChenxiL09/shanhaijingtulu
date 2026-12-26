class_name ShanhaiMechanics
extends RefCounted

static func empty_bank() -> Dictionary:
	return {"storedMult": 0.0, "storedShieldBonus": 0, "elementChain": []}

static func following(e: String) -> String:
	var idx: int = ShanhaiEvaluator.CYCLE.find(e)
	return str(ShanhaiEvaluator.CYCLE[(idx + 1) % 5])

static func dominant(s: Dictionary, f: Dictionary) -> String:
	var trio: Array = s.get("reels", []).slice(0, 3)
	var pure: Array = f.get("pure", [])
	for x in ShanhaiEvaluator.CYCLE:
		if pure.has(x):
			return str(x)
	if str(f.get("kind", "")) == "cycle":
		for n in range(5):
			if (
				trio.size() >= 3
				and ShanhaiEvaluator.has_element(trio[0], str(ShanhaiEvaluator.CYCLE[n % 5]))
				and ShanhaiEvaluator.has_element(trio[1], str(ShanhaiEvaluator.CYCLE[(n + 1) % 5]))
				and ShanhaiEvaluator.has_element(trio[2], str(ShanhaiEvaluator.CYCLE[(n + 2) % 5]))
			):
				return str(ShanhaiEvaluator.CYCLE[(n + 2) % 5])
	var best_r: Dictionary = {}
	var best_pw: int = -1
	for r in trio:
		if ShanhaiEvaluator.is_valid(r) and str(ShanhaiEvaluator.current_part(r).get("element", "")) != "wild":
			var p := ShanhaiEvaluator.current_part(r)
			var slot: Dictionary = r["slots"][int(r["currentIndex"])]
			var pw: int = int(p.get("baseAttack", 0)) + int(slot.get("permAttackBonus", 0))
			if pw > best_pw:
				best_pw = pw
				best_r = r
	if not best_r.is_empty():
		return str(ShanhaiEvaluator.current_part(best_r).get("element", ""))
	return ""

static func relay(s: Dictionary, r: Dictionary, enchant_id: String, whole: bool = false) -> bool:
	var reels: Array = s.get("reels", [])
	if reels.size() < 3 or not s.get("relics", []).has("hub"):
		return false
	var hub: Dictionary = reels[1]
	if not bool(hub.get("locked", false)) or not ShanhaiEvaluator.is_valid(hub) or not ShanhaiEvaluator.is_available(r):
		return false
	if r != reels[0] and r != reels[2]:
		return false
	var hub_slot: Dictionary = hub["slots"][int(hub["currentIndex"])]
	if not DataDB.has_enchant(hub_slot, enchant_id):
		return false
	if whole:
		var target_reel: Dictionary = reels[0] if int(s.get("turn", 1)) % 2 == 1 else reels[2]
		return r == target_reel
	return true

static func is_junk(r: Dictionary) -> bool:
	return ShanhaiEvaluator.is_available(r) and str(ShanhaiEvaluator.current_part(r).get("tier", "")) == "junk"

static func plan_flow(s: Dictionary, f: Dictionary, shadow: bool) -> Dictionary:
	var reels: Array = s.get("reels", [])
	var head: Dictionary = reels[0] if reels.size() > 0 else {}
	var body: Dictionary = reels[1] if reels.size() > 1 else {}
	var tail: Dictionary = reels[2] if reels.size() > 2 else {}
	var bank: Dictionary = s.get("crossTurn", empty_bank())
	var elem := "" if shadow else dominant(s, f)
	var prev: Array = bank.get("elementChain", [])
	var chain: Array = []
	if elem != "":
		if not prev.is_empty() and following(str(prev[prev.size() - 1])) == elem:
			chain = prev.duplicate()
		chain.append(elem)
	var storm: int = 0
	if chain.size() == 5:
		var q: int = int(floor(float(s.get("enemyMaxHp", 0)) / 4.0))
		storm = maxi(180, q)
		if str(s.get("enemyId", "")) == "chaos":
			storm = mini(1200, storm)

	var eat := false
	if not shadow and ShanhaiEvaluator.is_valid(head) and str(ShanhaiEvaluator.current_part(head).get("id", "")) == "carrion" and is_junk(body):
		var bslots: Array = body.get("slots", [])
		var bi: int = int(body.get("currentIndex", 0))
		for i in range(bslots.size()):
			if i != bi and int(bslots[i].get("tempDisabledTurns", 0)) == 0:
				eat = true
				break

	var weaken: int = 0
	if not shadow and ShanhaiEvaluator.is_valid(tail) and str(ShanhaiEvaluator.current_part(tail).get("id", "")) == "scorpion":
		var jcnt: int = 0
		for r in reels:
			if is_junk(r):
				jcnt += 1
		weaken = 10 * jcnt

	var fuel: int = 0
	for r in reels:
		for x in r.get("slots", []):
			var pid := str(x.get("partId", ""))
			if pid == "rock" or pid == "rot":
				fuel += 5

	var gears := false
	if not shadow and s.get("relics", []).has("gears") and ShanhaiEvaluator.is_valid(head) and ShanhaiEvaluator.is_valid(tail):
		for e in ShanhaiEvaluator.CYCLE:
			if ShanhaiEvaluator.has_element(head, e) and ShanhaiEvaluator.has_element(tail, e):
				gears = true
				break
		if not gears:
			for g in ShanhaiEvaluator.GENERA:
				if ShanhaiEvaluator.has_genus(head, g) and ShanhaiEvaluator.has_genus(tail, g):
					gears = true
					break

	var spell: Dictionary = s.get("spell", {})
	var hold: bool = not shadow and float(spell.get("hold", 0.0)) > 0.0
	var bonus: float = 0.0
	if not shadow:
		if not hold:
			bonus += float(bank.get("storedMult", 0.0))
		if eat:
			bonus += 1.2
		bonus += float(s.get("overloadMult", 0.0)) + float(s.get("millMult", 0.0))
	bonus = snappedf(bonus, 0.000001)
	return {
		"element": elem,
		"chain": chain,
		"storm": storm,
		"eat": eat,
		"weaken": weaken,
		"fuel": fuel,
		"gears": gears,
		"hold": hold,
		"bonus": bonus,
		"stored": 0.0,
	}

static func commit_flow(s: Dictionary, flow: Dictionary, events: Array) -> void:
	if str(flow.get("element", "")) != "":
		s["lastElement"] = flow["element"]
	var chain: Array = flow.get("chain", [])
	s["crossTurn"] = {
		"elementChain": [] if int(flow.get("storm", 0)) > 0 else chain.duplicate(),
		"storedMult": float(flow.get("stored", 0.0)),
		"storedShieldBonus": int(s.get("spell", {}).get("reserveShield", 0)),
	}
	if bool(flow.get("eat", false)):
		var head: Dictionary = s["reels"][0]
		var body: Dictionary = s["reels"][1]
		var hslot: Dictionary = head["slots"][int(head["currentIndex"])]
		hslot["permAttackBonus"] = int(hslot.get("permAttackBonus", 0)) + 6
		var bi: int = int(body["currentIndex"])
		body["slots"].remove_at(bi)
		var next_idx: int = 0
		for i in range(body["slots"].size()):
			if int(body["slots"][i].get("tempDisabledTurns", 0)) == 0:
				next_idx = i
				break
		body["currentIndex"] = next_idx
		events.append({"type": "seal", "text": "饕口吞污 +6"})
	if chain.size() == 3:
		events.append({"type": "seal", "text": "三德 · 气转各一"})
	if bool(flow.get("hold", false)):
		var st := float(flow.get("stored", 0.0))
		events.append({"type": "seal", "text": "封气 +" + str(int(st) if st == floor(st) else st)})
