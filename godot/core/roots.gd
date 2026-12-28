class_name ShanhaiRoots
extends RefCounted

const LINES: Array = ["司轮", "兽祖", "窃天", "游历"]
const NODES: Array = [
	["needle", "定星", "开战时多一枚锁魂钉。", 1],
	["reserve", "留白", "不重转且至少留一转出击，下回多抽两张牌。", 2],
	["carry", "藏锋", "每回合最左侧未打出的牌保留到下回合，费用减一。", 2],
	["spring", "回机", "每次双克破招，下一回合获得一次转动与一枚锁魂钉。", 3],
	["pivot", "星移斗转", "每场第二回合起，若当前没有免费重转，本回合第一次重转免费。", 5],
	["molt", "蜕鳞", "所有部位进化所需次数减少一，最低一次。", 1],
	["kin", "同源", "自创异种晋升所需出击次数减一，最低两次。", 2],
	["pulse", "归脉", "每场首次带蜕变部位出击时，回复两点气运。", 2],
	["inherit", "遗骨", "锁住的蜕变部位每有一件，此击获得独立乘区 ×1.15。", 3],
	["echo", "万兽重鸣", "锁轴或重转后以真灵出击，伤害 ×1.6。每战一次，仍受换相限制。", 5],
	["draft", "燃简", "开战多抽一张牌。", 1],
	["barter", "散财", "每次在造物坛或炼化时凿去一格，得 30 妖丹。", 2],
	["debt", "空城", "灵气耗尽时出击，下回合多一点灵气。", 2],
	["incise", "刻骨", "每凿去、炼化或售出一槽，独立增幅 ×1.25，最多三次。", 3],
	["abyss", "背水绝命", "出击时灵气与可用转数均耗尽，伤害 ×1.85。若未斩杀，下一回合多抽两张。", 5],
	["keen_eye", "明眸", "探索视野扩大，满级可多看两格。", 1],
	["wind_step", "缩地", "降低跋涉步耗与灵枢传送费用。", 2],
	["geomancy", "堪舆通灵", "扩大堪舆范围，提高宝物掉落率。", 2],
	["fortune_coin", "八方来财", "斩妖所得妖丹至多增加 25%，坊市交易享折扣。", 3],
	["kin_charm", "万灵亲和", "结交异兽时额外获得好感与吉运。", 5],
]
const CHARMS: Array = [
	["ember", "燧人火种", "首回合的第一张手牌免灵气。"],
	["shell", "洛书龟甲", "每场第二回合，若气运低于一半，多抽两张牌并得一点灵气。"],
	["jaw", "饕餮牙", "对仍有护盾的敌人，伤害 ×1.3。"],
	["bell", "东皇钟", "每场首次重转免费。"],
	["scale", "应龙逆鳞", "相生与杂交异种出击，下一回合多两枚锁魂钉。"],
	["eye", "烛龙瞳", "重转后仍未锁轴，伤害 ×1.45。"],
]

static func enabled(s: Dictionary) -> bool:
	return bool(s.get("campaign", false)) or bool(s.get("tower", false)) or bool(s.get("overworld", false))

static func level(s: Dictionary, id: String) -> int:
	return clampi(int(s.get("roots", {}).get(id, 1 if id in s.get("arts", []) else 0)), 0, 3)

static func step_discount(s: Dictionary) -> int:
	return [0, 1, 1, 2][level(s, "wind_step")]

static func travel_bonuses(s: Dictionary) -> Dictionary:
	var geo := level(s, "geomancy")
	var coin := level(s, "fortune_coin")
	var kin := level(s, "kin_charm")
	return {
		"vision": [0, 1, 1, 2][level(s, "keen_eye")],
		"stepDiscount": step_discount(s), "teleportDiscount": level(s, "wind_step") * 0.1,
		"scanRadius": 8 + geo, "dropBonus": geo * 0.05,
		"goldBonus": [0.0, 0.10, 0.18, 0.25][coin], "bargainDiscount": coin * 0.05,
		"affinityBonus": kin, "luckBonus": kin * 0.05,
	}

static func awaken_turn(s: Dictionary, draw_fn: Callable) -> void:
	var first := int(s["turn"]) == 1
	var arts: Array = s.get("arts", [])
	var charm := str(s.get("charm", ""))
	if first and arts.has("needle"):
		s["freeLocks"] = int(s["freeLocks"]) + level(s,"needle")
	if first and arts.has("draft"):
		draw_fn.call(s, level(s,"draft"))
	if first and charm == "ember" and not s["hand"].is_empty():
		s["costs"][0] = 0
	if first and charm == "bell":
		s["openRecast"] = true
	if not first and arts.has("pivot"):
		s["openRecast"] = true
		s.spinsLeft += level(s,"pivot") - 1
	if charm == "shell" and int(s["turn"]) == 2 and int(s["hp"]) * 2 < int(s["maxHp"]):
		draw_fn.call(s, 2)
		s["energy"] = int(s["energy"]) + 1

static func save_hand(s: Dictionary) -> void:
	var arts: Array = s.get("arts", [])
	var keep := mini(level(s,"carry"),s.hand.size()) if arts.has("carry") else 0
	for i in range(keep, s["hand"].size()):
		s["discardPile"].append(s["hand"][i])
	s["hand"] = s["hand"].slice(0, keep)
	var new_costs: Array = []
	for i in range(mini(keep, s["costs"].size())):
		new_costs.append(maxi(0, int(s["costs"][i]) - 1))
	s["costs"] = new_costs

static func _evolved_count(s: Dictionary, locked_only: bool = false) -> int:
	var cnt := 0
	for r in s.get("reels", []):
		if s.get("overworld", false) and not r.unlocked: continue
		if locked_only and not bool(r.get("locked", false)):
			continue
		if int(r.get("brokenTurns", 0)) != 0:
			continue
		var slot: Dictionary = r["slots"][int(r["currentIndex"])]
		if int(slot.get("tempDisabledTurns", 0)) != 0:
			continue
		if str(DataDB.parts.get(str(slot["partId"]), {}).get("tier", "")) == "evolved":
			cnt += 1
	return cnt

static func _empty(s: Dictionary) -> bool:
	return int(s.get("energy", 0)) == 0 and int(s.get("spinsLeft", 0)) == 0 and not bool(s.get("spell", {}).get("freeSpin", false))

static func _can_echo(s: Dictionary) -> bool:
	if bool(s.get("echoed", false)):
		return false
	if int(s.get("spell", {}).get("respins", 0)) > 0:
		return true
	for r in s.get("reels", []):
		if bool(r.get("locked", false)) and int(r.get("brokenTurns", 0)) == 0:
			return true
	return false

static func _reserved(s: Dictionary) -> bool:
	return int(s.get("spell", {}).get("respins", 0)) == 0 and (int(s.get("spinsLeft", 0)) > 0 or bool(s.get("spell", {}).get("freeSpin", false)))

static func root_factor(s: Dictionary, f: Dictionary) -> float:
	if not enabled(s):
		return 1.0
	var x := 1.0
	var arts: Array = s.get("arts", [])
	var charm := str(s.get("charm", ""))
	if charm == "jaw" and int(s.get("enemyShield", 0)) > 0:
		x *= 1.3
	if charm == "eye" and int(s.get("spell", {}).get("respins", 0)) > 0:
		var any_lock := false
		for r in s["reels"]:
			if bool(r.get("locked", false)):
				any_lock = true
				break
		if not any_lock:
			x *= 1.45
	if arts.has("incise"):
		x *= pow(1.25 + 0.05*(level(s,"incise")-1), float(mini(3, int(s.get("severed", 0)))))
	if arts.has("inherit"):
		x *= pow(1.15 + 0.05*(level(s,"inherit")-1), float(_evolved_count(s, true)))
	var is_sp := str(f.get("kind", "")) == "spirit" or str(f.get("kind", "")) == "custom"
	if arts.has("echo") and is_sp and _can_echo(s):
		x *= 1.6 + 0.1*(level(s,"echo")-1)
	if arts.has("abyss") and _empty(s):
		x *= 1.85 + 0.1*(level(s,"abyss")-1)
	return x

static func root_healing(s: Dictionary) -> int:
	return 1 + level(s,"pulse") if (s.get("arts", []).has("pulse") and not bool(s.get("pulsed", false)) and _evolved_count(s) > 0) else 0

static func reap_strike(s: Dictionary, r: Dictionary) -> void:
	if not enabled(s):
		return
	var arts: Array = s.get("arts", [])
	var charm := str(s.get("charm", ""))
	if root_healing(s) > 0:
		s["pulsed"] = true
	var is_sp := str(r["formation"].get("kind", "")) == "spirit" or str(r["formation"].get("kind", "")) == "custom"
	if arts.has("echo") and is_sp and _can_echo(s):
		s["echoed"] = true
	if arts.has("debt") and int(s.get("energy", 0)) == 0:
		s["next"]["energy"] = int(s["next"]["energy"]) + level(s,"debt")
	if arts.has("abyss") and _empty(s):
		s["next"]["draws"] = int(s["next"]["draws"]) + 1 + level(s,"abyss")
	if arts.has("reserve") and _reserved(s):
		s["next"]["draws"] = int(s["next"]["draws"]) + 1 + level(s,"reserve")
	if arts.has("spring") and bool(r["clash"].get("interrupted", false)):
		s["next"]["spins"] = int(s["next"]["spins"]) + level(s,"spring")
		s["next"]["locks"] = int(s["next"]["locks"]) + level(s,"spring")
	if charm == "scale" and ["cycle", "mixed"].has(str(r["formation"].get("kind", ""))):
		s["next"]["locks"] = int(s["next"]["locks"]) + 2
