class_name ShanhaiDuels
extends RefCounted

static func rival_element(r: Dictionary, turn: int) -> String:
	var pid := str(r["partIds"][(turn - 1) % 3])
	var el := str(DataDB.parts.get(pid, {}).get("element", "earth"))
	if str(r.get("kind", "")) == "drought":
		return "fire"
	return "earth" if el == "wild" else el

static func rival_intent(r: Dictionary, turn: int) -> Dictionary:
	var i: int = (turn - 1) % 3
	var face: Dictionary = DataDB.parts.get(str(r["partIds"][i]), {})
	var mark := str(r["enchants"][i])
	var t := str(r.get("talentId", ""))
	var title := str(DataDB.talents.get(t, {}).get("name", "三相轮转"))
	var atk: int = 14 + int(ceil(float(face.get("baseAttack", 0)) * 0.85)) + int(round(float(face.get("addMult", 0.0)) * 5.0))
	if t == "blood": atk += 5 * (turn - 1)
	elif t == "tail" and i == 2: atk += 16
	elif t == "pierce": atk += 7
	elif t == "ash": atk += 3 * turn
	elif t == "gale" and turn % 2 == 0: atk += 12
	if mark == "thunder_seal": atk += 10
	elif mark == "crimson_gold": atk += 6
	elif mark == "taichu_ink": atk += 2 * turn

	var shd: int = int(face.get("baseShield", 0)) * 2
	if t == "armor": shd += 35
	elif t == "anchor": shd += 23
	elif t == "spring": shd += 18
	elif t == "soul" and i == 1: shd += 50
	if mark == "soul_jade": shd += 20
	elif mark == "omni_pattern": shd += 12
	elif mark == "azure_plume": shd += 8

	var names: Array = ["焚风", "焦土", "赤地千里"] if str(r.get("kind", "")) == "drought" else ["叩首", "震躯", "扫尾"]
	if r.has("npcName") and r.has("deck"):
		var period := int(r.period)
		title = "%s · 每 %d 回合出符"%[r.npcName,period]
		if turn%period==0:
			var card: String = r.deck[(turn/period-1)%r.deck.size()]
			names = names.duplicate()
			names[i] = DataDB.cards[card].name
			match card:
				"lock","bind","repair": shd += 16
				"gather","nudge","pick","graft": shd += 8; atk += 4
				_: atk += 10
	return {
		"attack": atk,
		"shield": shd,
		"name": str(names[i]),
		"description": title + " · " + str(face.get("name", "")) + " · 每三回合循环",
	}
