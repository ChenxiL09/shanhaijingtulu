class_name ShanhaiEvaluator
extends RefCounted

const CYCLE: Array = ["wood", "fire", "earth", "metal", "water"]
const GENERA: Array = ["beast", "scale", "bird", "deity", "eldritch"]
const CORE_AXES: Array = ["head", "body", "tail"]

const PURE_TRAITS: Dictionary = {
	"metal": {"name": "纯金", "description": "无视半盾，基础攻 15% 穿盾"},
	"wood": {"name": "纯木", "description": "下回多抽 1 张，随机 1 张减 1 费"},
	"water": {"name": "纯水", "description": "总盾 ×1.35，全挡回 3 气运"},
	"fire": {"name": "纯火", "description": "基础攻 80% 穿盾灼烧"},
	"earth": {"name": "纯土", "description": "盾倍率上限 +1，漏伤减 25%"},
	"beast": {"name": "纯走兽", "description": "基础攻 ×1.15"},
	"scale": {"name": "纯鳞虫", "description": "基础盾 ×1.25，每 20 盾倍率 +0.1"},
	"bird": {"name": "纯羽禽", "description": "下回多转 1 次"},
	"deity": {"name": "纯神魔", "description": "下回灵气 +1"},
	"eldritch": {"name": "纯诡异", "description": "独立 ×1.25，自损 4 气运"},
}

static func current_part(reel: Dictionary) -> Dictionary:
	var slots: Array = reel.get("slots", [])
	var idx: int = int(reel.get("currentIndex", 0))
	if slots.is_empty():
		return {}
	idx = clampi(idx, 0, slots.size() - 1)
	var part_id := str(slots[idx].get("partId", ""))
	return DataDB.parts.get(part_id, {})

static func is_available(r: Dictionary) -> bool:
	if not bool(r.get("unlocked", false)) or int(r.get("brokenTurns", 0)) != 0:
		return false
	var slots: Array = r.get("slots", [])
	var idx: int = int(r.get("currentIndex", 0))
	if idx < 0 or idx >= slots.size():
		return false
	return int(slots[idx].get("tempDisabledTurns", 0)) == 0

static func is_valid(r: Dictionary) -> bool:
	if not is_available(r):
		return false
	return str(current_part(r).get("tier", "")) != "junk" or bool(r.get("tempWildThisTurn", false))

static func has_element(reel: Dictionary, element: String) -> bool:
	var p := current_part(reel)
	var slot: Dictionary = reel["slots"][int(reel["currentIndex"])]
	return (
		bool(reel.get("tempWildThisTurn", false))
		or DataDB.has_enchant(slot, "omni_pattern")
		or str(p.get("element", "")) == "wild"
		or str(p.get("element", "")) == element
	)

static func has_genus(reel: Dictionary, genus: String) -> bool:
	var p := current_part(reel)
	return (
		bool(reel.get("tempWildThisTurn", false))
		or str(p.get("genus", "")) == "wild"
		or str(p.get("genus", "")) == genus
		or str(p.get("extraGenus", "")) == genus
	)

static func signature(reels: Array) -> String:
	if reels.size() < 3:
		return ""
	var ids: Array = []
	for i in range(3):
		var r: Dictionary = reels[i]
		if not is_valid(r) or str(current_part(r).get("tier", "")) == "junk":
			return ""
		ids.append(str(current_part(r).get("id", "")))
	return "|".join(ids)

static func matches_recipe(trio: Array, recipe_id: String) -> bool:
	var recipe: Dictionary = DataDB.recipes.get(recipe_id, {})
	if recipe.is_empty():
		return false
	var req: Dictionary = recipe.get("requiredPartIds", {})
	var missing: int = 0
	for index in range(3):
		if index >= trio.size():
			return false
		var reel: Dictionary = trio[index]
		if not is_valid(reel):
			return false
		var accepted: Array = req.get(CORE_AXES[index], [])
		var p := current_part(reel)
		var pid := str(p.get("id", ""))
		var parent_id := str(p.get("parentId", ""))
		if accepted.has(pid) or (parent_id != "" and accepted.has(parent_id)):
			continue
		if bool(reel.get("tempWildThisTurn", false)):
			missing += 1
			if missing == 1:
				continue
		return false
	return true

static func spirit_multiplier(recipe: Dictionary, level: int) -> float:
	var full_growth: int = int(DataDB.tactics.get("fullGrowth", 3))
	var late_growth: float = float(DataDB.tactics.get("lateGrowth", 0.5))
	var early: int = mini(level, full_growth)
	return (
		float(recipe.get("baseMult", 5.0))
		+ float(early - 1) * float(recipe.get("multPerLevel", 1.5))
		+ float(maxi(0, level - full_growth)) * late_growth
	)

static func is_attuned(reels: Array) -> bool:
	if reels.size() <= 4:
		return false
	var aura: Dictionary = reels[4]
	if str(aura.get("axis", "")) != "aura" or not is_valid(aura):
		return false
	var core_elems: Array = []
	for i in range(3):
		if is_valid(reels[i]):
			core_elems.append(str(current_part(reels[i]).get("element", "")))
	var found_idx: int = -1
	for i in range(CYCLE.size()):
		var cnt: int = 0
		for e in core_elems:
			if e == CYCLE[i]:
				cnt += 1
		if cnt >= 2:
			found_idx = i
			break
	if found_idx < 0:
		return false
	var elem := str(CYCLE[found_idx])
	var sky := str(current_part(aura).get("element", ""))
	return (
		has_element(aura, elem)
		or str(CYCLE[(found_idx + 1) % CYCLE.size()]) == sky
		or str(CYCLE[(found_idx + CYCLE.size() - 1) % CYCLE.size()]) == sky
	)

static func evaluate_formation(state: Dictionary) -> Dictionary:
	var raw_reels: Array = state.get("reels", [])
	var trio: Array = []
	for i in range(mini(3, raw_reels.size())):
		var r: Dictionary = raw_reels[i]
		if ShanhaiMechanics.relay(state, r, "omni_pattern", true):
			var rc: Dictionary = r.duplicate(false)
			var slots_copy: Array = r["slots"].duplicate(false)
			var s_idx: int = int(r["currentIndex"])
			var slot_copy: Dictionary = slots_copy[s_idx].duplicate(false)
			slot_copy["extraEnchant"] = "omni_pattern"
			slots_copy[s_idx] = slot_copy
			rc["slots"] = slots_copy
			trio.append(rc)
		else:
			trio.append(r)

	var key := signature(trio)
	var matched: Array = [0, 1, 2]
	var relics_arr: Array = state.get("relics", [])
	var has_lotus: bool = relics_arr.has("lotus")
	var kin: Array = []
	for r in trio:
		if has_lotus and is_available(r) and str(current_part(r).get("tier", "")) == "junk":
			var rc: Dictionary = r.duplicate(false)
			rc["tempWildThisTurn"] = true
			kin.append(rc)
		else:
			kin.append(r)

	var trio_all_valid := trio.size() == 3 and is_valid(trio[0]) and is_valid(trio[1]) and is_valid(trio[2])
	if trio_all_valid:
		var chaos: bool = str(state.get("enemyId", "")) == "chaos"
		var best_recipe: Dictionary = {}
		var best_mult: float = -1.0
		for rid in DataDB.recipe_order:
			if matches_recipe(trio, rid):
				var rec: Dictionary = DataDB.recipes[rid]
				var bm: float = float(rec.get("baseMult", 0.0))
				if bm > best_mult:
					best_mult = bm
					best_recipe = rec
		if not best_recipe.is_empty():
			var rid := str(best_recipe["id"])
			var sp: Dictionary = state.get("spirits", {}).get(rid, {})
			var level: int = int(sp.get("level", 1))
			var seal: bool = chaos and int(state.get("stage", 1)) == 1
			var base_mult: float = spirit_multiplier(best_recipe, level) * (0.5 if seal else 1.0)
			return {
				"kind": "spirit",
				"name": str(best_recipe["name"]),
				"recipeId": rid,
				"baseMult": base_mult,
				"matched": matched,
				"description": ("闭窍 · 古方基础倍率减半。" if seal else "") + str(best_recipe["description"]),
			}
		var custom_map: Dictionary = state.get("customSpecies", {})
		if key != "" and custom_map.has(key):
			var species: Dictionary = custom_map[key]
			if bool(species.get("isPromoted", false)):
				var tid := str(species.get("bonusTalentId", ""))
				var gift: Dictionary = DataDB.talents.get(tid, {})
				return {
					"kind": "custom",
					"name": str(species.get("name", "")),
					"signature": key,
					"baseMult": float(DataDB.talent_bonus.get("mult", 4.5)) + float(species.get("growth", 0.0)),
					"matched": matched,
					"description": ("自创破沌 ×1.3" if chaos else "自创真灵") + " · " + str(gift.get("name", "冠名天赋")),
				}

	var kin_all_valid := kin.size() == 3 and is_valid(kin[0]) and is_valid(kin[1]) and is_valid(kin[2])
	if kin_all_valid:
		var pure: Array = []
		for e in CYCLE:
			if has_element(kin[0], e) and has_element(kin[1], e) and has_element(kin[2], e):
				pure.append(e)
				break
		for g in GENERA:
			if has_genus(kin[0], g) and has_genus(kin[1], g) and has_genus(kin[2], g):
				pure.append(g)
				break
		if not pure.is_empty():
			var desc_parts: Array = []
			for pid in pure:
				var tr: Dictionary = PURE_TRAITS[pid]
				desc_parts.append(str(tr["name"]) + " · " + str(tr["description"]))
			return {
				"kind": "pure",
				"name": "纯血大妖",
				"pure": pure,
				"baseMult": 3.0,
				"matched": matched,
				"description": "。".join(desc_parts),
			}
		if trio_all_valid:
			var is_cycle := false
			for start in range(CYCLE.size()):
				if (
					has_element(trio[0], str(CYCLE[start % 5]))
					and has_element(trio[1], str(CYCLE[(start + 1) % 5]))
					and has_element(trio[2], str(CYCLE[(start + 2) % 5]))
				):
					is_cycle = true
					break
			if is_cycle:
				return {
					"kind": "cycle",
					"name": "五行相生",
					"baseMult": 5.0 if bool(state.get("doubleCycle", false)) else 2.5,
					"matched": matched,
					"description": "五行递生，下回合多抽两张牌",
				}

	for pair in [[0, 1], [0, 2], [1, 2]]:
		var i: int = pair[0]
		var j: int = pair[1]
		if i >= kin.size() or j >= kin.size():
			continue
		var a: Dictionary = kin[i]
		var b: Dictionary = kin[j]
		if not is_valid(a) or not is_valid(b):
			continue
		var matched_pair := false
		for e in CYCLE:
			if has_element(a, e) and has_element(b, e):
				matched_pair = true
				break
		if not matched_pair:
			for g in GENERA:
				if has_genus(a, g) and has_genus(b, g):
					matched_pair = true
					break
		if matched_pair:
			return {
				"kind": "pair",
				"name": "同源异种",
				"baseMult": 1.5,
				"matched": [i, j],
				"description": "相合两轴基础攻防提升 25%",
			}

	return {
		"kind": "mixed",
		"name": "杂交凡种",
		"baseMult": 1.0,
		"matched": [],
		"description": "同五行或同科属可提升倍率",
	}

static func suspense_info(state: Dictionary) -> Dictionary:
	if str(state.get("phase", "")) != "modify":
		return {}
	var reels: Array = state.get("reels", [])
	for r in reels:
		if bool(r.get("blinded", false)):
			return {}
	var trio: Array = reels.slice(0, mini(3, reels.size()))
	var candidates: Array = []
	for i in range(trio.size()):
		var r: Dictionary = trio[i]
		var has_live := false
		for slot in r.get("slots", []):
			if int(slot.get("tempDisabledTurns", 0)) == 0:
				has_live = true
				break
		if bool(r.get("unlocked", false)) and not bool(r.get("locked", false)) and int(r.get("brokenTurns", 0)) == 0 and has_live:
			candidates.append(i)
	if candidates.is_empty():
		return {}

	var locked_count: int = 0
	for r in trio:
		if bool(r.get("locked", false)):
			locked_count += 1
	if locked_count == 2:
		var idx: int = int(candidates[0])
		var reel: Dictionary = trio[idx]
		var slots: Array = reel.get("slots", [])
		for ci in range(slots.size()):
			if int(slots[ci].get("tempDisabledTurns", 0)) != 0:
				continue
			var sim: Array = trio.duplicate(false)
			var rc: Dictionary = reel.duplicate(false)
			rc["currentIndex"] = ci
			sim[idx] = rc
			for rid in DataDB.recipe_order:
				if matches_recipe(sim, rid):
					return {"index": idx, "kind": "recipe"}
			var k := signature(sim)
			var custom_map: Dictionary = state.get("customSpecies", {})
			if k != "" and custom_map.has(k) and bool(custom_map[k].get("isPromoted", false)):
				return {"index": idx, "kind": "custom"}

	var now := ShanhaiResolution.preview(state)
	var clash: Dictionary = now.get("clash", {})
	var hp_low: bool = int(state.get("hp", 0)) * 10 < int(state.get("maxHp", 1)) * 3
	if (not bool(clash.get("lethal", false)) and not hp_low) or int(clash.get("incoming", 0)) == 0 or clash.get("advantage", []).size() != 1:
		return {}
	for idx in candidates:
		var reel: Dictionary = trio[idx]
		var slots: Array = reel.get("slots", [])
		for ci in range(slots.size()):
			if int(slots[ci].get("tempDisabledTurns", 0)) != 0 or ci == int(reel.get("currentIndex", 0)):
				continue
			var sim_reels: Array = reels.duplicate(false)
			var rc: Dictionary = reel.duplicate(false)
			rc["currentIndex"] = ci
			sim_reels[idx] = rc
			if str(state.get("enemyId", "")) != "fox" and not has_element(rc, str(clash.get("weakTo", ""))):
				continue
			var sim_state: Dictionary = state.duplicate(false)
			sim_state["reels"] = sim_reels
			var res := ShanhaiResolution.preview(sim_state)
			var rclash: Dictionary = res.get("clash", {})
			if bool(rclash.get("interrupted", false)) and not bool(rclash.get("lethal", false)):
				return {"index": idx, "kind": "counter"}
	return {}

static func suspense_axis(state: Dictionary):
	var info := suspense_info(state)
	return null if info.is_empty() else int(info["index"])

static func suspense_kind(state: Dictionary) -> String:
	var info := suspense_info(state)
	return "" if info.is_empty() else str(info["kind"])
