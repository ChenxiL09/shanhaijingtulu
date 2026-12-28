class_name ShanhaiBosses
extends RefCounted

const REGIONAL := ["qiongqi_boss","taotie_boss","kuiniu_boss"] + ShanhaiWorldBosses.IDS

static func project_strike(s: Dictionary, p: Dictionary) -> void:
	if s.enemyId == "qiongqi_boss":
		# Reuse the exact pre-block, pierce and armour order of the original judgement.
		var judge := s.merged({"enemyId":"qiongqi","_judging":true},true)
		p.assign(ShanhaiResolution.resolve_attack(judge).result)
	var enhanced := ShanhaiWorldBosses.project_parts(s,p)
	var bonus := 0
	if not p.flow.hold:
		if ShanhaiEvaluator.is_valid(s.reels[0]) and ShanhaiEvaluator.current_part(s.reels[0]).id == "feiHead":
			for r in s.reels:
				if ShanhaiEvaluator.is_available(r) and ShanhaiEvaluator.current_part(r).tier == "junk":
					bonus += int(DataDB.parts.feiHead.effects[0].value)
			if bonus: _pierce(p,0,"白首行瘟 · 穿盾",bonus)
		if ShanhaiEvaluator.is_valid(s.reels[2]) and ShanhaiEvaluator.current_part(s.reels[2]).id == "kuiniuDrum":
			var thunder := floori(p.shield*float(DataDB.parts.kuiniuDrum.effects[0].value))
			if thunder: _pierce(p,2,"流波雷足 · 穿盾",thunder)
			bonus += thunder
	var late: bool = s.enemyId in ShanhaiWorldBosses.IDS
	var terrain := {}
	if late: ShanhaiWorldBosses.project(s,p,terrain)
	var floor_hp := ShanhaiResolution.phase_floor(s)
	if floor_hp>0: p.hpDamage = mini(p.hpDamage,maxi(0,s.enemyHp-floor_hp))
	var first: bool = not late and s.stage == 1 and (s.enemyId == "fei_boss" or s.enemyId in REGIONAL)
	if first:
		p.hpDamage = mini(p.hpDamage,maxi(0,s.enemyHp - int(s.enemyMaxHp)/2))
		if s.enemyId == "fei_boss" and p.clash.advantage.is_empty():
			p.shield = floori(p.shield*0.7)
			p.steps.append({"kind":"seal","label":"行水则竭 · 盾减三成","value":0.7})
	elif s.enemyId == "fei_boss" and p.clash.next:
		p.clash.next = p.clash.next.replace("行水则竭","天下大疫")
	if not first and s.enemyId not in REGIONAL and not enhanced and (not bonus or p.hpDamage < s.enemyHp): return
	if enhanced and not late and p.clash.volleys:
		terrain = ShanhaiPressure.pressure(s,{"damage":p.damage,"kind":p.formation.kind,"counters":p.clash.advantage.size()})
	var extra := 0
	if s.enemyId == "taotie_boss" and s.stage == 2 and not p.stunned and p.hpDamage < s.enemyHp:
		p.consumedShield = p.shield
		extra = floori(p.shield*0.5)
		p.shield = 0
		p.regionalCue = "五内皆空 · 吞盾 %d　重击 +%d" % [p.consumedShield,extra]
	elif s.enemyId == "kuiniu_boss":
		if first and s.turn%2 == 0 and not p.stunned:
			terrain = {"volleys":1,"volleyDamage":36}
			p.regionalCue = "锁翼御雷 · 追击尽消" if p.clash.wingGuard else "出入风雨 · 霆击三十六"
		elif not first:
			extra = _drum(s,p)
	if p.has("regionalCue"): p.steps.append({"kind":"seal","label":p.regionalCue,"value":extra})
	# Forecast only. Commit stacks and displacement once, in finish_locks.
	var projected := s
	if extra: projected = s.merged({"intent":s.intent.merged({"attack":s.intent.attack+extra},true)},true)
	var prior: Dictionary = p.clash
	p.healing -= p.waterHealing
	p.waterHealing = 0
	p.clash = ShanhaiClash.project(projected,prior,p,false,floor_hp,terrain)
	if p.has("regionalCue"): p.clash.warning = p.regionalCue
	if p.hpDamage < s.enemyHp and prior.next: p.clash.next = prior.next
	if late and p.get("transition",false): p.clash.next = ShanhaiWorldBosses.stage_name(s,s.stage+1)
	elif not late and s.enemyHp > p.hpDamage and s.enemyHp-p.hpDamage <= int(s.enemyMaxHp)/2:
		if s.enemyId == "fei_boss":
			p.clash.next = "天下大疫 · 每 %d 回合施疫" % s.plagueInterval
		elif s.enemyId in REGIONAL:
			var boss: Dictionary = DataDB.enemies[s.enemyId]
			for move in boss.intents: p.clash.next = p.clash.next.replace(move.name,boss.shiftTitle)
	if ("water" in p.formation.get("pure",[]) or s.get("climate")=="water") and p.clash.incoming>0 and not p.clash.loss and p.clash.hpAfter>0:
		p.waterHealing = 3
		p.healing += 3
		p.clash.hpAfter = mini(s.maxHp,p.clash.hpAfter+3)

static func _pierce(p: Dictionary, axis: int, label: String, amount: int) -> void:
	p.damage += amount
	p.trueDamage += amount
	p.hpDamage += amount
	p.steps.append({"kind":"part","reel":axis,"label":label,"attack":amount,"value":amount})

static func _drum(s: Dictionary, p: Dictionary) -> int:
	p.drumAfter = s.drumStacks
	if p.formation.kind in ["spirit","custom"]:
		p.drumAfter = 0
		p.stunned = true
		p.regionalCue = "真灵破鼓 · 震慑一回合"
	elif p.formation.kind == "cycle":
		p.drumAfter = maxi(0,p.drumAfter-1)
		p.regionalCue = "五行相生 · 鼓势消减"
	elif not p.stunned:
		p.drumAfter += 1
		if p.drumAfter >= 3:
			p.drumAfter = 0
			p.regionalCue = "三鼓雷霆 · 重击七十二"
			return 72
		p.regionalCue = "苍皮战鼓 · 鼓势 %d / 3" % p.drumAfter
	return 0

static func _regional_turn(s: Dictionary, events: Array) -> void:
	s.regionalCue = ""
	if s.stage == 1 and s.enemyHp*2 <= s.enemyMaxHp:
		s.stage = 2
		s.shiftTurn = s.turn
		events.append({"type":"stage"})
		s.log.push_front(DataDB.enemies[s.enemyId].shiftTitle)
		return
	for ev in events:
		if ev.type != "strike": continue
		s.regionalCue = ev.result.get("regionalCue","")
		if ev.result.has("drumAfter"): s.drumStacks = ev.result.drumAfter
	if s.enemyId == "qiongqi_boss" and s.stage == 2 and (s.turn-s.get("shiftTurn",0))%2 == 0:
		for r in s.reels:
			if r.unlocked and not r.locked:
				r.currentIndex = (int(r.currentIndex)+1)%r.slots.size()
		s.regionalCue = "逆风折翼 · 未锁轴顺移一格"
	if s.regionalCue: s.log.push_front(s.regionalCue)

static func _fei_turn(s: Dictionary, events: Array) -> void:
	var axis := 1
	if s.stage == 1:
		if s.enemyHp*2 <= s.enemyMaxHp:
			s.stage = 2
			s.plagueStart = s.turn
			events.append({"type":"stage"})
			s.log.push_front("天下大疫 · 每 %d 回合腐骨染轮" % s.plagueInterval)
		for ev in events:
			if ev.type == "strike" and not ev.result.clash.advantage.is_empty(): return
	else:
		if (s.turn-s.plagueStart)%s.plagueInterval: return
		var targets := []
		for i in s.reels.size():
			var r: Dictionary = s.reels[i]
			if r.unlocked and not r.locked and r.brokenTurns == 0: targets.append(i)
		if not targets: return
		axis = ShanhaiRng.pick(s,targets)
	var reel: Dictionary = s.reels[axis]
	reel.slots.append(ShanhaiSetup.make_slot("rot-fei-boss-"+str(s.turn),"rot"))
	s.log.push_front("蜚 · 腐骨染入%s轴" % DataDB.axis_names[reel.axis])

static func finish_locks(s: Dictionary, damage: int, events: Array, interrupted: bool = false) -> void:
	if s.enemyId == "fei_boss" and s.hp > 0: _fei_turn(s,events)
	if s.enemyId in ShanhaiWorldBosses.IDS and s.hp>0: ShanhaiWorldBosses.finish(s,events)
	elif s.enemyId in REGIONAL and s.hp > 0: _regional_turn(s,events)
	var taotie := str(s["enemyId"]) in ["taotie","taotie_boss"]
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
		var was_captive: bool = s.enemyId == "taotie_boss" and captive.has(slot.uid)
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
		if was_captive or (s.enemyId=="taotie_boss" and not r.unlocked) or not taotie or not bool(r.get("locked", false)):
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
		captive[uid] = 250 if s.enemyId == "taotie_boss" else int(DataDB.boss_rules.get("releaseDamage", 220))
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
