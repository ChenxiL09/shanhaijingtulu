class_name ShanhaiBosses
extends RefCounted

static func finish_locks(s: Dictionary, damage: int, events: Array, interrupted: bool = false) -> void:
	var taotie := str(s["enemyId"]) == "taotie"
	var feast := bool(s.get("campaign", false)) and int(s["turn"]) % 2 == 1
	var previous: Array = s.get("previousLocks", []).duplicate()
	s["previousLocks"] = []
	if not s.has("captive") or not (s["captive"] is Dictionary):
		s["captive"] = {}
	var captive: Dictionary = s["captive"]
	var reels: Array = s["reels"]
	for i in range(reels.size()):
		var r: Dictionary = reels[i]
		var slot: Dictionary = r["slots"][int(r["currentIndex"])]
		if taotie:
			for captured in r["slots"]:
				var cuid := str(captured["uid"])
				if not captive.has(cuid):
					continue
				captive[cuid] = int(captive[cuid]) - damage
				if int(captive[cuid]) <= 0:
					captured.erase("tempDisabledTurns")
					captive.erase(cuid)
					events.append({"type": "seal", "text": "归还"})
					s["log"].push_front("饕餮吐回" + str(DataDB.parts[captured["partId"]]["name"]))
		var prev_uid := str(previous[i]) if i < previous.size() else ""
		var uid := str(slot["uid"])
		if not bool(r.get("locked", false)):
			r["consecutiveLockTurns"] = 0
		elif prev_uid == uid:
			r["consecutiveLockTurns"] = int(r.get("consecutiveLockTurns", 0)) + 1
		else:
			r["consecutiveLockTurns"] = 1
		s["previousLocks"].append(uid if bool(r.get("locked", false)) else "")
		if not taotie or not bool(r.get("locked", false)):
			continue
		if (interrupted if feast else int(r["consecutiveLockTurns"]) < int(DataDB.boss_rules.get("consecutiveLocks", 2))):
			continue
		var has_other := false
		for other in r["slots"]:
			if other != slot and int(other.get("tempDisabledTurns", 0)) == 0:
				has_other = true
				break
		if not has_other:
			continue
		captive[uid] = int(DataDB.boss_rules.get("releaseDamage", 220))
		slot["tempDisabledTurns"] = 99
		events.append({"type": "seal", "text": "吞槽"})
		s["log"].push_front("饕餮吞下" + str(DataDB.parts[slot["partId"]]["name"]))
	if captive.is_empty():
		s["swallowed"] = 0
	else:
		var m := 99999999
		for v in captive.values():
			m = mini(m, int(v))
		s["swallowed"] = m

static func shadow_intent(s: Dictionary, first: bool, weak: bool) -> void:
	var roll := func() -> Dictionary:
		var shadow_reels: Array = []
		for r in s["shadow"]:
			var rc: Dictionary = r.duplicate(true)
			rc["locked"] = false
			rc["tempWildThisTurn"] = false
			rc.erase("copiedEffectsFrom")
			if not first:
				var opts: Array = []
				for idx in range(rc["slots"].size()):
					if int(rc["slots"][idx].get("tempDisabledTurns", 0)) == 0:
						opts.append(idx)
				rc["currentIndex"] = int(ShanhaiRng.pick(s, opts))
			shadow_reels.append(rc)
		var sim := s.duplicate(false)
		sim["reels"] = shadow_reels
		sim["path"] = null
		sim["bonusMult"] = 0.0
		sim["enemyShield"] = 0
		sim["relics"] = []
		sim["customSpecies"] = {}
		sim["spirits"] = {}
		sim["curse"] = 0
		var res := ShanhaiResolution.resolve_attack(sim, true)
		return {"reels": shadow_reels, "value": res["result"]}

	var outcome: Dictionary = roll.call()
	if int(s["stage"]) == 3:
		var alt: Dictionary = roll.call()
		if int(alt["value"]["damage"]) > int(outcome["value"]["damage"]):
			outcome = alt
	s["shadow"] = outcome["reels"]
	var factor := ShanhaiClash.intent_scale(s, weak)
	var rem: Array = []
	for mid in s.get("memorized", []):
		if DataDB.recipes.has(mid):
			rem.append(str(DataDB.recipes[mid]["name"]))
	var val: Dictionary = outcome["value"]
	s["intent"] = {
		"name": "双镜" if int(s["stage"]) == 3 else "暗影",
		"attack": int(round(float(val["damage"]) * factor)),
		"shield": int(val["shield"]),
		"description": str(val["formation"]["name"]) + " · " + ("双镜取强" if int(s["stage"]) == 3 else "镜映造化") + ((" · 记 " + "、".join(rem)) if not rem.is_empty() else ""),
	}
