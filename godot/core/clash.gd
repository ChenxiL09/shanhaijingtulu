class_name ShanhaiClash
extends RefCounted

static func intent_index(id: String, turn: int, stage: int) -> int:
	if id == "xingtian":
		if stage == 2:
			return 3
		return [0, 1, 0, 2][(turn - 1) % 4]
	var intents: Array = DataDB.enemies.get(id, {}).get("intents", [])
	if intents.is_empty():
		return 0
	return (turn - 1) % intents.size()

static func element_at(s: Dictionary, turn: int = -1, stage: int = -1) -> String:
	if turn < 0:
		turn = int(s.get("turn", 1))
	if stage < 0:
		stage = int(s.get("stage", 1))
	if s.has("rival") and s["rival"] is Dictionary and not s["rival"].is_empty():
		return ShanhaiDuels.rival_element(s["rival"], turn)
	var eid := str(s.get("enemyId", ""))
	var elems: Array = DataDB.patterns.get(eid, {}).get("elements", ["metal"])
	var idx := intent_index(eid, turn, stage)
	return str(elems[clampi(idx, 0, elems.size() - 1)])

static func fox_move(s: Dictionary) -> Dictionary:
	var reel_idx: int = (int(s.get("turn", 1)) + 1) % 3
	var r: Dictionary = s["reels"][reel_idx]
	var direction: int = 1 if int(s.get("turn", 1)) % 2 == 1 else -1
	var slen: int = r["slots"].size()
	var slot_idx: int = (int(r["currentIndex"]) + direction + slen) % slen
	var prevented := bool(r.get("locked", false)) or not bool(r.get("unlocked", false)) or int(r.get("brokenTurns", 0)) > 0
	return {"reel": reel_idx, "slot": slot_idx, "direction": direction, "prevented": prevented}

static func matchup(s: Dictionary, kind: String = "") -> Dictionary:
	if kind == "":
		kind = str(ShanhaiEvaluator.evaluate_formation(s).get("kind", "mixed"))
	var element := element_at(s)
	var weak_to := str(DataDB.weakness.get(element, "water"))
	var strong_against := str(DataDB.conquers.get(element, "wood"))
	var advantage: Array = []
	var disadvantage: Array = []
	var reels: Array = s.get("reels", [])
	for i in range(mini(3, reels.size())):
		var r: Dictionary = reels[i]
		if not ShanhaiEvaluator.is_valid(r):
			continue
		if ShanhaiEvaluator.has_element(r, weak_to):
			advantage.append(i)
		elif ShanhaiEvaluator.has_element(r, strong_against):
			disadvantage.append(i)

	var borrowed: Array = []
	for idx in advantage:
		if str(ShanhaiEvaluator.current_part(reels[int(idx)]).get("element", "")) != weak_to:
			borrowed.append(idx)
	var masked := bool(s.get("campaign", false)) and borrowed.size() > 1
	if masked:
		for k in range(1, borrowed.size()):
			advantage.erase(borrowed[k])

	var eid := str(s.get("enemyId", ""))
	var heavy := false
	if s.has("rival") and s["rival"] is Dictionary and not s["rival"].is_empty():
		heavy = int(s.get("turn", 1)) % 3 == 0
	else:
		var strong_arr: Array = DataDB.patterns.get(eid, {}).get("strong", [])
		var i_idx := intent_index(eid, int(s.get("turn", 1)), int(s.get("stage", 1)))
		for sv in strong_arr:
			if int(sv) == i_idx:
				heavy = true
				break

	var head_guard := reels.size() > 0 and bool(reels[0].get("locked", false)) and ShanhaiEvaluator.is_valid(reels[0])
	var body_guard := reels.size() > 1 and bool(reels[1].get("locked", false)) and ShanhaiEvaluator.is_valid(reels[1])
	var tail_guard := reels.size() > 2 and bool(reels[2].get("locked", false)) and ShanhaiEvaluator.is_valid(reels[2])
	var wing_guard := false
	var aura_guard := false
	for r in reels:
		if str(r.get("axis", "")) == "wing" and bool(r.get("locked", false)) and ShanhaiEvaluator.is_valid(r):
			wing_guard = true
		if str(r.get("axis", "")) == "aura" and bool(r.get("locked", false)) and ShanhaiEvaluator.is_valid(r):
			aura_guard = true

	var shield_cap = null if (eid == "xingxing" or body_guard) else float(DataDB.tactics.get("shieldCap", 1.5))
	var carapace := bool(s.get("campaign", false)) and eid == "xuanwu"
	var rank := str(DataDB.enemies.get(eid, {}).get("rank", "normal"))
	var guarded := (
		str(s.get("climate", "")) != "metal"
		and not head_guard
		and advantage.is_empty()
		and (carapace or (not heavy and rank != "normal" and kind != "spirit" and kind != "custom"))
	)
	var factor: float = float(DataDB.tactics.get("counter", 1.4)) if not advantage.is_empty() else (float(DataDB.tactics.get("guard", 0.4)) if guarded else 1.0)
	var interrupted := advantage.size() >= int(DataDB.tactics.get("interrupt", 2))
	var ward := 0
	if bool(s.get("campaign", false)) and int(s.get("turn", 1)) == 1 and int(s.get("stage", 1)) == 1 and DataDB.warded_enemies.has(eid):
		ward = int(floor(float(s.get("enemyMaxHp", 0)) * float(DataDB.tactics.get("firstWard", 0.5))))
	return {
		"element": element,
		"weakTo": weak_to,
		"strongAgainst": strong_against,
		"advantage": advantage,
		"masked": masked,
		"disadvantage": disadvantage,
		"heavy": heavy,
		"factor": factor,
		"guarded": guarded,
		"interrupted": interrupted,
		"ward": ward,
		"shieldCap": shield_cap,
		"headGuard": head_guard,
		"bodyGuard": body_guard,
		"tailGuard": tail_guard,
		"wingGuard": wing_guard,
		"auraGuard": aura_guard,
	}

static func revive_hp(s: Dictionary) -> int:
	return int(round(float(s.get("maxHp", 75)) * 0.3))

static func intent_scale(s: Dictionary, weak: bool) -> float:
	var trial: int = int(s.get("trial", 0))
	var eid := str(s.get("enemyId", ""))
	var rank := str(DataDB.enemies.get(eid, {}).get("rank", "normal"))
	return (1.1 if trial >= 1 else 1.0) * (1.2 if trial >= 9 and rank != "normal" else 1.0) * (0.5 if weak else 1.0)

static func _piercing(s: Dictionary, m: Dictionary) -> float:
	if bool(m.get("tailGuard", false)) or not m.get("advantage", []).is_empty():
		return 0.0
	var eid := str(s.get("enemyId", ""))
	var heavy := bool(m.get("heavy", false))
	var has_dis: bool = not m.get("disadvantage", []).is_empty()
	if bool(s.get("campaign", false)) and heavy and DataDB.highland_enemies.has(eid):
		return float(DataDB.campaign_rules.get("exposedHeavyPierce" if has_dis else "neutralHeavyPierce", 0.45))
	if has_dis:
		return float(DataDB.tactics.get("exposedHeavy" if heavy else "exposed", 0.35))
	return float(DataDB.tactics.get("heavyPierce", 0.25)) if heavy else 0.0

static func _hint_for(m: Dictionary, pierce: float) -> String:
	var wname := str(DataDB.element_names.get(str(m["weakTo"]), ""))
	var rel := wname + "克" + str(DataDB.element_names.get(str(m["element"]), ""))
	if bool(m["guarded"]):
		return "护体 ×" + str(m["factor"]) + " · 首躯尾用" + wname + "破"
	if bool(m["masked"]) and not bool(m["interrupted"]):
		return "百搭合计一克 · 再配" + wname + "破招"
	if bool(m["interrupted"]):
		return "双克 · 打断反击"
	if not m["advantage"].is_empty():
		return rel + " · 伤害 ×" + str(m["factor"])
	if pierce == 0.0:
		return "首躯尾用" + rel + " · 双克打断"
	if not m["disadvantage"].is_empty():
		return str(DataDB.element_names.get(str(m["element"]), "")) + "克" + str(DataDB.element_names.get(str(m["strongAgainst"]), "")) + " · 穿盾 " + str(pierce)
	return "重击穿盾 " + str(pierce) + " · 首躯尾用" + wname + "破"

static func _warning(s: Dictionary, m: Dictionary, transition: bool) -> String:
	var eid := str(s.get("enemyId", ""))
	if bool(s.get("campaign", false)) and eid == "luwu":
		return ("律令 · 五行相生" if str(s.get("law", "")) == "cycle" else "律令 · 护盾达到 60") + " · 第三张起叠盾"
	if int(m.get("ward", 0)) > 0:
		if eid == "gonggong":
			return "首击止于半血 · 次回逆序"
		if eid == "chaos":
			return "半血开镜 · 记录古方"
	if str(ShanhaiEvaluator.evaluate_formation(s).get("recipeId", "")) == "baize":
		return "白泽 · 免扰破招"
	if eid == "fox":
		var fm := fox_move(s)
		var ax := str(DataDB.axis_names.get(str(s["reels"][int(fm["reel"])]["axis"]), ""))
		if bool(fm["prevented"]):
			return ax + "轴已锁 · 免魅惑"
		return "魅惑拨" + ax + ("＋1" if int(fm["direction"]) > 0 else "−1") + " · 锁轴免扰"
	if eid == "xingtian" and transition:
		return "半血披甲 · 下招重击"
	if eid == "xingtian" and int(s["reels"][0].get("brokenTurns", 0)) > 0:
		return "断首 · 躯干攻防翻倍"
	if eid == "xingtian" and int(s.get("stage", 1)) == 1 and int(s.get("turn", 1)) % 4 == 0:
		return "断首将至 · 双克可阻"
	if eid == "taotie" and not (bool(s.get("campaign", false)) and int(s.get("turn", 1)) % 2 == 1):
		var pl: Array = s.get("previousLocks", [])
		for i in range(s["reels"].size()):
			var r: Dictionary = s["reels"][i]
			if bool(r.get("locked", false)) and i < pl.size() and str(r["slots"][int(r["currentIndex"])].get("uid", "")) == str(pl[i]):
				return "再锁同槽将被吞噬"
	if eid.begins_with("gudiao") and int(s.get("turn", 1)) % 2 == 0:
		return "腐骨入躯 · 双克可阻"
	if eid == "gonggong" and int(s.get("turn", 1)) == 1:
		return "下一回合逆序结算"
	if eid == "dijiang" and not bool(s["reels"][0].get("blinded", false)):
		return "下一回合盲转"
	if eid == "zhuyin":
		return "白昼无盾 · 重转入夜" if bool(s.get("daylight", false)) else "黑夜双盾 · 重转入昼"
	if eid == "chaos" and int(s.get("stage", 1)) > 1:
		return str(s.get("intent", {}).get("description", ""))
	if eid == "luwu":
		return "律令 · 五行相生" if str(s.get("law", "")) == "cycle" else "律令 · 护盾达到 60"
	return "重招 · 双克可阻" if bool(m.get("heavy", false)) else ""

static func project(s: Dictionary, m: Dictionary, p: Dictionary, weak: bool, floor_val: int, terrain: Dictionary) -> Dictionary:
	var hp_damage: int = int(p["hpDamage"])
	var enemy_hp: int = int(s["enemyHp"])
	var enemy_dead := hp_damage >= enemy_hp
	var hp: int = mini(int(s["maxHp"]), int(s["hp"]) + int(p["healing"]) - int(p["selfDamage"]))
	var revival: bool = not bool(s.get("revived", false)) and s.get("relics", []).has("stone")
	var revived := revive_hp(s)
	var skip: bool = enemy_dead or bool(p["stunned"]) or (hp <= 0 and not revival)
	var volleys := 0 if skip else maxi(0, int(terrain.get("volleys", 0)) - (1 if bool(m["wingGuard"]) else 0))
	var pure: Array = p["formation"].get("pure", [])
	var earth := pure.has("earth")
	var hits: Array = []
	var loss := 0
	var incoming := 0
	var blocked := 0
	var pierce := 0
	var rate := _piercing(s, m)
	var base_follow := int(terrain.get("volleyDamage", DataDB.campaign_rules.get("followUp", 12)))
	var p_shield := int(p["shield"])
	var weaken := int(p["flow"].get("weaken", 0))
	var i := 0
	while i <= volleys:
		var power: int = base_follow if i > 0 else (0 if skip else maxi(0, int(s["intent"]["attack"]) - weaken))
		incoming += power
		var through := int(ceil(float(incoming) * rate)) - pierce
		var absorbed := mini(p_shield - blocked, power - through)
		pierce += through
		blocked += absorbed
		var total := int(round(float(incoming - blocked) * 0.75)) if earth else (incoming - blocked)
		hits.append({"name": "追击" if i > 0 else str(s["intent"]["name"]), "damage": total - loss, "blocked": absorbed})
		loss = total
		i += 1
	var reduced := incoming - blocked - loss
	if earth:
		pierce = int(round(float(pierce) * 0.75))
	var remaining := (revived if (hp <= 0 and revival) else hp) - loss
	var hp_after := revived if (remaining <= 0 and revival and hp > 0) else maxi(0, remaining)
	var eid := str(s["enemyId"])
	var transition := eid == "xingtian" and int(s["stage"]) == 1 and float(enemy_hp - hp_damage) <= float(s["enemyMaxHp"]) / 2.0
	var next_stage := 2 if transition else int(s["stage"])
	var next_intents: Array = DataDB.enemies[eid]["intents"]
	var ni: Dictionary = next_intents[intent_index(eid, int(s["turn"]) + 1, next_stage)]
	var next_attack := int(round(float(ni["damage"]) * intent_scale(s, weak)))
	var uncertain := eid == "chaos" and (int(s["stage"]) > 1 or enemy_hp - hp_damage <= floor_val)
	var next_txt := ""
	if not enemy_dead:
		if s.has("rival") and s["rival"] is Dictionary and not s["rival"].is_empty():
			var rv := ShanhaiDuels.rival_intent(s["rival"], int(s["turn"]) + 1)
			next_txt = str(DataDB.element_names[element_at(s, int(s["turn"]) + 1)]) + " · " + str(rv["name"]) + " " + str(int(floor(float(rv["attack"]) / 2.0)) if weak else int(rv["attack"]))
		elif uncertain:
			next_txt = "暗影造化轮"
		else:
			next_txt = str(DataDB.element_names[element_at(s, int(s["turn"]) + 1, next_stage)]) + " · " + str(ni["name"]) + " " + str(next_attack)

	var out := m.duplicate(true)
	out["recoil"] = int(terrain.get("recoil", 0))
	out["reduced"] = reduced
	out["volleys"] = volleys
	out["hits"] = hits
	out["incoming"] = incoming
	out["pierce"] = pierce
	out["blocked"] = blocked
	out["loss"] = loss
	out["hpAfter"] = hp_after
	out["lethal"] = hp_after == 0
	out["hint"] = _hint_for(m, pierce)
	out["next"] = next_txt
	out["warning"] = "" if ((s.has("rival") and s["rival"] is Dictionary and not s["rival"].is_empty()) or (enemy_dead and str(s.get("phase", "")) == "modify")) else _warning(s, m, transition and str(s.get("phase", "")) == "modify")
	return out
