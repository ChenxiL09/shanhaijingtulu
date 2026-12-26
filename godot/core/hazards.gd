class_name ShanhaiHazards
extends RefCounted

const HAZARD_NAMES: Dictionary = {"blot": "泼墨糊牌", "chain": "铁索连轴", "theft": "借运对赌"}

static func assign_hazard(b: Dictionary, act: int = 0) -> void:
	if (not bool(b.get("campaign", false)) and not bool(b.get("tower", false))) or str(DataDB.enemies[b["enemyId"]]["rank"]) == "normal":
		return
	if b.has("rival") and b["rival"] is Dictionary and not b["rival"].is_empty():
		return
	var rng := {"seed": (int(b["seed"]) ^ 0x391D2) & ShanhaiRng.MASK32}
	var pool: Array = []
	var trial: int = int(b.get("trial", 0))
	if trial >= 5:
		pool.append("blot")
	if trial >= 8:
		pool.append("chain")
	if trial >= 11:
		pool.append("theft")
	if pool.is_empty() and (act == 2 or act == 3) and ShanhaiRng.rand_int(rng, 4) == 0:
		pool = ["blot", "chain", "theft"]
	if not pool.is_empty():
		var filtered: Array = pool.filter(func(x): return x != "chain") if str(b["enemyId"]) == "fox" else pool
		var hz := str(ShanhaiRng.pick(rng, filtered))
		b["hazard"] = hz
		b["log"].push_front("机匣劫 · " + str(HAZARD_NAMES[hz]))

static func partner(b: Dictionary, index: int):
	var c = b.get("chain", null)
	if c == null or not (c is Dictionary) or int(c.get("until", -1)) < int(b.get("turn", 0)):
		return null
	var pair: Array = c.get("pair", [])
	if not pair.has(index):
		return null
	for i in pair:
		if int(i) != index:
			return int(i)
	return null

static func sync_chain(b: Dictionary, i: int, events: Array) -> void:
	var other = partner(b, i)
	if other == null or not ShanhaiEvaluator.is_available(b["reels"][other]):
		return
	var locked := bool(b["reels"][i].get("locked", false))
	if bool(b["reels"][other].get("locked", false)) == locked:
		return
	if not locked and b["pins"].has(other):
		b["pins"].erase(other)
		b["freeLocks"] = int(b["freeLocks"]) + 1
	b["reels"][other]["locked"] = locked
	events.append({"type": "lock", "reel": other, "locked": locked})

static func obscure(b: Dictionary, i: int) -> void:
	if not b.has("blot") or not (b["blot"] is Array):
		return
	var out: Array = []
	for n in b["blot"]:
		var ni := int(n)
		if ni != i:
			out.append(ni - 1 if ni > i else ni)
	b["blot"] = out

static func disrupt(b: Dictionary, remaining: int, events: Array) -> void:
	b.erase("blot")
	if b.has("chain") and int(b["turn"]) > int(b["chain"]["until"]):
		b.erase("chain")
	if b.has("chain"):
		var pair: Array = b["chain"]["pair"]
		var fixed = null
		for idx in pair:
			if bool(b["reels"][int(idx)].get("locked", false)):
				fixed = int(idx)
				break
		if not ShanhaiEvaluator.is_available(b["reels"][int(pair[0])]) or not ShanhaiEvaluator.is_available(b["reels"][int(pair[1])]):
			b.erase("chain")
		elif fixed != null:
			var has_unlocked_other := false
			for i in range(b["reels"].size()):
				if not pair.has(i) and ShanhaiEvaluator.is_available(b["reels"][i]) and not bool(b["reels"][i].get("locked", false)):
					has_unlocked_other = true
					break
			if has_unlocked_other:
				sync_chain(b, int(fixed), events)
			else:
				b["reels"][int(fixed)]["locked"] = false

	var rng := {"seed": (int(b["seed"]) ^ ShanhaiRng.imul32(0xB1A124, int(b["turn"]))) & ShanhaiRng.MASK32}
	var hz := str(b.get("hazard", ""))
	if hz == "blot":
		var idxs: Array = []
		for i in range(b["hand"].size()):
			idxs.append(i)
		b["blot"] = ShanhaiRng.shuffle(rng, idxs).slice(0, 2)
		events.append({"type": "seal", "text": str(HAZARD_NAMES[hz])})
	elif hz == "chain":
		if b.has("chain") or int(b["turn"]) % 3 != 2:
			return
		var pairs: Array = []
		for i in range(1, b["reels"].size()):
			if (
				ShanhaiEvaluator.is_available(b["reels"][i - 1])
				and ShanhaiEvaluator.is_available(b["reels"][i])
				and not bool(b["reels"][i].get("locked", false))
				and not bool(b["reels"][i - 1].get("locked", false))
			):
				pairs.append(i)
		if pairs.is_empty():
			return
		var right := int(ShanhaiRng.pick(rng, pairs))
		b["chain"] = {"pair": [right - 1, right], "until": int(b["turn"]) + 1}
		events.append({"type": "seal", "text": str(HAZARD_NAMES[hz])})
	elif hz == "theft":
		if remaining <= 0:
			return
		var extra := ShanhaiRng.rand_int(rng, 2) == 0
		if extra:
			b["intent"]["attack"] = int(b["intent"]["attack"]) + remaining * 12
		else:
			b["enemyShield"] = int(b["enemyShield"]) + remaining * 20
		var txt := ("借运 · 攻 +" + str(remaining * 12)) if extra else ("借运 · 盾 +" + str(remaining * 20))
		b["log"].push_front(txt)
		events.append({"type": "seal", "text": txt})
