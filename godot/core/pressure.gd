class_name ShanhaiPressure
extends RefCounted

static func tide_index(turn: int) -> int:
	return (4 - (turn % 3)) % 3

static func mirrored(s: Dictionary, i: int) -> bool:
	var shadow: Array = s.get("shadow", [])
	var reels: Array = s.get("reels", [])
	if i < 0 or i >= shadow.size() or i >= reels.size():
		return false
	var m: Dictionary = shadow[i]
	var r: Dictionary = reels[i]
	return ShanhaiEvaluator.is_valid(r) and str(ShanhaiEvaluator.current_part(r).get("id", "")) == str(ShanhaiEvaluator.current_part(m).get("id", ""))

static func anchored(s: Dictionary) -> bool:
	var reels: Array = s.get("reels", [])
	for i in range(mini(3, reels.size())):
		if bool(reels[i].get("locked", false)) and mirrored(s, i):
			return true
	return false

static func off_beat(s: Dictionary, kind: String = "") -> bool:
	if not bool(s.get("campaign", false)) or str(s.get("enemyId", "")) != "chaos" or int(s.get("stage", 1)) <= 1 or kind == "custom":
		return false
	return int(s.get("energy", 0)) < 1 if int(s.get("turn", 1)) % 2 == 1 else int(s.get("spinsLeft", 0)) > 0

static func pressure_factor(s: Dictionary, law_met: bool, interrupted: bool, kind: String = "") -> float:
	if not bool(s.get("campaign", false)):
		return 1.0
	var eid := str(s.get("enemyId", ""))
	if eid == "chaos" and int(s.get("stage", 1)) > 1 and not interrupted and not anchored(s):
		return 0.2
	if eid == "yulu" and int(s.get("turn", 1)) == 1 and int(s.get("spinsLeft", 0)) == 0 and not bool(s.get("spell", {}).get("freeSpin", false)) and kind != "cycle":
		return 0.5
	if eid == "luwu" and not law_met and int(s.get("energy", 0)) < 2:
		return float(DataDB.campaign_rules.get("bossGuard", 0.5))
	if eid == "gonggong":
		var ti := tide_index(int(s.get("turn", 1)))
		if ti < s["reels"].size() and not bool(s["reels"][ti].get("locked", false)) and not interrupted:
			return float(DataDB.campaign_rules.get("bossGuard", 0.5))
	return 1.0

static func pressure_turn(s: Dictionary) -> void:
	var eid := str(s.get("enemyId", ""))
	if not bool(s.get("campaign", false)) or ["xingxing", "lushu", "gudiao", "yulu"].has(eid):
		return
	var mid := str(s.get("machineId", "bronze"))
	if int(DataDB.machines.get(mid, {}).get("spins", 3)) > 2:
		s["spinsLeft"] = maxi(1, int(s.get("spinsLeft", 1)) - 1)
	var rank := str(DataDB.enemies.get(eid, {}).get("rank", "normal"))
	var mist := rank == "elite" and int(s.get("turn", 1)) == 1
	if not mist and (DataDB.highland_enemies.has(eid) or eid == "chaos"):
		s["energy"] = maxi(0, int(s.get("energy", 0)) - 1)

static func taxed(s: Dictionary) -> bool:
	var eid := str(s.get("enemyId", ""))
	return bool(s.get("campaign", false)) and str(DataDB.enemies.get(eid, {}).get("rank", "normal")) != "normal"

static func card_surcharge(s: Dictionary) -> int:
	return 1 if taxed(s) and str(s.get("machineId", "")) != "fox" and int(s.get("spell", {}).get("casts", 0)) >= 3 else 0

static func law_guard(s: Dictionary) -> int:
	if bool(s.get("campaign", false)) and str(s.get("enemyId", "")) == "luwu" and int(s.get("spell", {}).get("casts", 0)) >= 2:
		return int(DataDB.boss_rules.get("lawGuard", 18))
	return 0

static func seal_cost(s: Dictionary, counters: int) -> int:
	if bool(s.get("sigil", false)) and int(s.get("turn", 1)) == 1 and int(s.get("spinsLeft", 0)) == 0 and not bool(s.get("spell", {}).get("freeSpin", false)) and counters < 2:
		return 8
	return 0

static func _field(s: Dictionary, counters: int, hint: String, recoil: int = 0, volleys: int = 0, volley_damage: int = -1) -> Dictionary:
	if volley_damage < 0:
		volley_damage = int(DataDB.campaign_rules.get("followUp", 12))
	return {
		"hint": hint,
		"recoil": recoil + seal_cost(s, counters),
		"volleys": volleys,
		"volleyDamage": volley_damage,
	}

static func pressure(s: Dictionary, strike: Dictionary = {}) -> Dictionary:
	var counters: int = int(strike.get("counters", 0))
	var has_strike := not strike.is_empty()
	var kind := str(strike.get("kind", ""))
	var damage: int = int(strike.get("damage", 0))
	var evil: bool = bool(strike.get("evil", false))
	var law_met: bool = bool(strike.get("lawMet", false))
	var follow_up: int = int(DataDB.campaign_rules.get("followUp", 12))
	var max_follow: int = int(DataDB.campaign_rules.get("maxFollowUps", 3))
	var refl_rate: float = float(DataDB.campaign_rules.get("reflection", 0.05))
	var max_refl: int = int(DataDB.campaign_rules.get("maxReflection", 22))

	if s.has("rival") and s["rival"] is Dictionary and not s["rival"].is_empty():
		return _field(s, counters, str(s.get("intent", {}).get("description", "")))

	var eid := str(s.get("enemyId", ""))
	var turn: int = int(s.get("turn", 1))
	if eid == "qitu":
		var v := 3 if turn % 3 == 0 else 2
		return _field(s, counters, "三鸣 · 追击%d次各%d，锁翼少一击，双克全断" % [v, follow_up], 0, v)
	if eid == "zhujian":
		return _field(s, counters, "震钉 · 锁两轴及以上，下回少一钉，双克可阻" if turn % 2 == 1 else "衔尾 · 本回可以多锁")
	if eid == "fei":
		return _field(s, counters, "疫气 · 用%s克制，免躯轴混入腐骨" % ("水" if turn % 2 == 1 else "木"))
	if not bool(s.get("campaign", false)):
		return _field(s, counters, "")

	var reels: Array = s.get("reels", [])
	var energy: int = int(s.get("energy", 0))
	var stage: int = int(s.get("stage", 1))
	var spell: Dictionary = s.get("spell", {})
	var rolls: int = int(spell.get("respins", 0))
	var interrupted := counters >= 2
	var locks: int = 0
	for r in reels:
		if bool(r.get("locked", false)):
			locks += 1
	var pin := func(i: int) -> bool:
		return i < reels.size() and bool(reels[i].get("locked", false)) and ShanhaiEvaluator.is_valid(reels[i])

	match eid:
		"yulu":
			return _field(s, counters, "雨幕 · 首回留1转或相生，否则伤害减半" if turn == 1 else "雨过 · 雨幕已散")
		"cangfeng":
			if turn % 2 == 1:
				var ok := int(s.get("spinsLeft", 0)) > 0 or bool(spell.get("freeSpin", false)) or kind == "spirit" or kind == "custom"
				return _field(s, counters, "收翼 · 留1转或成真灵，否则反震12", 0 if ok else 12)
			return _field(s, counters, "展翼 · 至少重转一次，否则追击两次", 0, 0 if rolls > 0 else 2)
		"gudiao":
			return _field(s, counters, "毒泽 · 每回合第二次起，每次重转失4气运", maxi(0, rolls - 1) * 4)
		"gudiaoElite":
			return _field(s, counters, "骨沼 · 锁躯或双克避毒，否则失8气运", 0 if pin.call(1) or interrupted else 8)
		"fox":
			var tgt := (turn + 1) % 3
			return _field(s, counters, "狐火 · 锁魅惑目标或双克，否则失8气运", 0 if pin.call(tgt) or interrupted else 8)
		"xingtian":
			if stage == 1:
				return _field(s, counters, "干戚 · 半血换式，未锁躯出击失7气运", 0 if pin.call(1) else 7)
			return _field(s, counters, "裂地 · 留2灵气或双克，否则失15气运", 0 if energy >= 2 or interrupted else 15)
		"qiongqi":
			var reflected := 0
			if has_strike and not evil and kind != "mixed":
				reflected = mini(max_refl, int(ceil(float(damage) * refl_rate)))
			return _field(s, counters, "惩善 · 反伤%d%%至多%d，杂交或真诡异可免" % [int(refl_rate * 100), max_refl], reflected)
		"baihu":
			var v := 0 if pin.call(0) else mini(rolls + 1, max_follow)
			return _field(s, counters, "伏击 · 追击%d，每重转多一击至多%d击，锁首免" % [follow_up, max_follow], 0, v)
		"zheng":
			return _field(s, counters, "五尾 · 用尽灵气追击一次，伤害9，锁翼可截", 0, 0 if energy > 0 else 1, 9)
		"dijiang":
			return _field(s, counters, "迷舞 · 每锁一轴失7气运", locks * 7)
		"taotie":
			if turn % 2 == 1:
				return _field(s, counters, "饥宴 · 立即吞下已锁槽，双克可免")
			return _field(s, counters, "裂地 · 至少锁一轴，否则失12气运", 0 if locks > 0 else 12)
		"luwu":
			return _field(s, counters, "违令失14伤减半，留2气免罚 · 第三张起敌盾+18", 0 if law_met or energy >= 2 else 14)
		"xuanwu":
			return _field(s, counters, "玄甲 · 抵六成普通伤害，锁首或克敌可破")
		"zhuyan":
			var rec := 0 if pin.call(2) else (rolls + (1 if energy == 0 else 0)) * 6
			return _field(s, counters, "山火 · 每重转或耗尽灵气失6气运，锁尾可免", rec)
		"xiangliu":
			var waves := maxi(0, max_follow - counters)
			return _field(s, counters, "九首 · 追击%d次各%d，每有一克少一击" % [max_follow, follow_up], 0, waves)
		"gonggong":
			var ax := str(DataDB.axis_names.get(str(reels[tide_index(turn)]["axis"]), ""))
			return _field(s, counters, "逆流 · 封%s并减伤五成，锁%s或双克可破" % [ax, ax])
		"zhuyin":
			var is_day := (not bool(s.get("daylight", false))) if str(s.get("phase", "")) == "initial" else bool(s.get("daylight", false))
			if is_day:
				var ok := int(s.get("spinsLeft", 0)) > 0 and energy > 0
				return _field(s, counters, "灼昼 · 需余1转与1灵气，否则失18气运", 0 if ok else 18)
			return _field(s, counters, "霜夜 · 每锁一轴失9气运", locks * 9)
		"chaos":
			if stage == 1:
				return _field(s, counters, "闭窍 · 克敌且留1灵气，否则失16气运", 0 if energy > 0 and counters > 0 else 16)
			var copies := 0
			var repeated := false
			var prev_locks: Array = s.get("previousLocks", [])
			for i in range(mini(3, reels.size())):
				if mirrored(s, i):
					copies += 1
					if bool(reels[i].get("locked", false)) and i < prev_locks.size() and str(prev_locks[i]) != "":
						repeated = true
			var echo := 18 if repeated and not interrupted else 0
			var msg := ("阳镜 · 留1气" if turn % 2 == 1 else "阴镜 · 用尽转数") + "，失拍伤×0.2 · 锁同形或双克破镜"
			return _field(s, counters, msg, copies * 10 + echo)
	return _field(s, counters, "")

static func pressure_hint(s: Dictionary) -> String:
	return str(pressure(s).get("hint", ""))
