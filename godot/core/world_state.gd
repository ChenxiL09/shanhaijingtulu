class_name ShanhaiWorldState
extends RefCounted

const VERSION := 1
const ENDING := {"pendingEnding":false,"endingSeen":false,"chaosUnlocked":false,"chaosDefeated":false,"tribulationLevel":0}
const AXES := ["head", "body", "tail", "wing", "aura"]
const START_TOWN := "taishan_camp"
const CAPS := [Vector2i(6, 4), Vector2i(12, 8), Vector2i(20, 14), Vector2i(30, 22),
	Vector2i(42, 32), Vector2i(56, 44), Vector2i(72, 60)]
const TERMS := ["小寒", "大寒", "立春", "雨水", "惊蛰", "春分", "清明", "谷雨",
	"立夏", "小满", "芒种", "夏至", "小暑", "大暑", "立秋", "处暑",
	"白露", "秋分", "寒露", "霜降", "立冬", "小雪", "大雪", "冬至"]

static func create_new(slot_idx: int, seed_val: int, starter_bloodline: String = "bronze") -> Dictionary:
	if slot_idx not in [1, 2, 3] or not DataDB.machines.has(starter_bloodline): return {}
	var reels := ShanhaiSetup.initial_reels(starter_bloodline)
	for axis in ["wing", "aura"]:
		var reel := ShanhaiSetup.start_reel(axis, DataDB.initial_slots[axis])
		reel.unlocked = false
		reels.append(reel)
	var hp := int(DataDB.machines[starter_bloodline].hp)
	var deck := DataDB.initial_deck.duplicate()
	var signature := DataDB.machine_card(starter_bloodline)
	if signature and signature not in deck: deck.append(signature)
	var world := {
		"version": VERSION, "slot": slot_idx, "seed": seed_val, "battles": 0, "wins": 0,
		"regionId": "taishan", "pos": DataDB.world_town(START_TOWN).springPos.duplicate(),
		"litTowns": [START_TOWN], "litWaypoints": [START_TOWN], "auctions": {}, "receipts": [],
		"relicStars": {}, "markers": {}, "revision": 0, "regions": {}, "year": 1, "month": 1, "day": 1,
		"machineId": starter_bloodline, "realmTier": 1, "hp": hp, "maxHp": hp, "injuryDaysLeft": 0,
		"gold": int(DataDB.rules.get("coins", 50)), "insight": 0, "reels": reels, "deck": deck,
		"relics": [], "roots": {}, "spirits": {}, "customSpecies": {}, "features": {},
		"bag": {"parts": [], "cards": [], "relics": [], "materials": []},
		"quests": {}, "bounties": {}, "affinity": {}, "defeatedBosses": [], "seals": [],
		"pending_boss_ascension": "", "ending":ENDING.duplicate(),
	}
	ShanhaiWorldSim.ensure(world)
	return world

static func perm_cap_for_realm(realm: int) -> Vector2i:
	return CAPS[clampi(realm, 1, CAPS.size()) - 1]

static func clamp_slot_growth(world: Dictionary) -> void:
	var cap := perm_cap_for_realm(int(world.realmTier))
	for reel in world.reels:
		for slot in reel.slots:
			var attack := int(slot.get("divineAttackBonus",0)) if world.get("divineFolded",false) else 0
			var shield := int(slot.get("divineShieldBonus",0)) if world.get("divineFolded",false) else 0
			slot.permAttackBonus = clampi(int(slot.permAttackBonus), attack, cap.x+attack)
			# Relay enchantments can earn half a shield point per strike.
			slot.permShieldBonus = clamp(slot.permShieldBonus, shield, cap.y+shield)

static func bind_divine(slot: Dictionary, boss: String, branch_id: String, overwrite := false) -> bool:
	var reward := DataDB.boss_ascension(boss)
	if not reward: return false
	var tier := str(int(reward.moltTier))
	var bindings: Dictionary = slot.get("divineBranches",{})
	if bindings.has(tier) and not overwrite: return false
	for branch in reward.divineBranches:
		if branch.id != branch_id: continue
		bindings[tier] = {"id":branch_id,"boss":boss,"attack":branch.bonusAttack,"shield":branch.bonusShield,"mult":branch.addMult}
		slot.divineBranches = bindings
		slot.divineTier = int(tier)
		slot.divineBranchId = branch_id
		slot.divineSourceBoss = boss
		slot.divineAttackBonus = 0
		slot.divineShieldBonus = 0
		slot.divineMultBonus = 0.0
		for b in bindings.values():
			slot.divineAttackBonus += int(b.attack)
			slot.divineShieldBonus += int(b.shield)
			slot.divineMultBonus += b.mult
		return true
	return false

static func transfer_slot_essence(world: Dictionary, axis_idx: int, slot_idx: int, new_part_id: String, cost: int) -> bool:
	if cost < 0 or world.gold < cost or axis_idx < 0 or axis_idx >= world.reels.size(): return false
	var reel: Dictionary = world.reels[axis_idx]
	if not reel.unlocked or slot_idx < 0 or slot_idx >= reel.slots.size(): return false
	var part: Dictionary = DataDB.parts.get(new_part_id, {})
	var slot: Dictionary = reel.slots[slot_idx]
	if part.get("axis") != reel.axis or part.get("tier") == "junk" or slot.partId == new_part_id: return false
	# A forge can supply the replacement directly. A carried part is exchanged in place.
	var carried: Array = world.bag.parts
	var index := carried.find(new_part_id)
	if index >= 0: carried[index] = slot.partId
	slot.partId = new_part_id
	slot.evolutionProgress = {}
	world.gold -= cost
	clamp_slot_growth(world)
	return true

static func relic_slot_limit(realm: int) -> int:
	return 3 + clampi(realm - 1, 0, 5)

static func equip_relic(world: Dictionary, id: String) -> bool:
	if id not in DataDB.relics or id not in world.bag.relics or id in world.relics: return false
	if world.relics.size() >= relic_slot_limit(int(world.realmTier)): return false
	world.bag.relics.erase(id)
	world.relics.append(id)
	return true

static func effective_max_hp(world: Dictionary) -> int:
	var cap := int(world.maxHp)
	return maxi(1, floori(cap * 0.8)) if world.injuryDaysLeft > 0 else cap

static func rest_at_inn(world: Dictionary) -> void:
	world.injuryDaysLeft = 0
	world.hp = int(world.maxHp)

static func _nearest_spring(world: Dictionary) -> Dictionary:
	var nearest := DataDB.world_town(START_TOWN)
	var best := INF
	var here := Vector2(world.pos[0], world.pos[1])
	for id in world.litTowns:
		var town := DataDB.world_town(id)
		if town.is_empty(): continue
		var runtime: Dictionary = world.regions.get(town.regionId, {})
		var pos: Array = runtime.get("towns", {}).get(id, {}).get("springPos", town.springPos)
		# Positions in two different regions are not on a shared grid.
		var distance := here.distance_squared_to(Vector2(pos[0], pos[1])) if town.regionId == world.regionId else INF
		if distance < best or best == INF:
			nearest = {"id": id, "regionId": town.regionId, "springPos": pos}
			best = distance
	return nearest

static func apply_defeat_penalty_a(world: Dictionary) -> Dictionary:
	var town := _nearest_spring(world)
	var lost := ceili(int(world.gold) * 0.15)
	world.gold -= lost
	world.regionId = town.regionId
	world.pos = town.springPos.duplicate()
	world.injuryDaysLeft = 5
	world.hp = effective_max_hp(world)
	return {"town_id": town.id, "pos": world.pos.duplicate(), "lost_gold": lost, "injury_days": 5}

static func can_traverse_tile(world: Dictionary, terrain: String, region_runtime: Dictionary) -> Dictionary:
	var days := 1
	var reason := ""
	var flying := bool(world.features.get("free_flight", false))
	match terrain:
		"plain", "road", "town", "boss_zone", "bridge", "ice_bridge": pass
		"forest", "hill": days = 2
		"hazard": days = 1 if world.get("ward", 0) > 0 else 3
		"shallow_cliff":
			if not flying and not world.reels[3].unlocked: reason = "需解封翼轴"
		"mountain":
			if not flying: reason = "山势险峻，需御空"
		"water", "red_water":
			if not flying:
				reason = "水深难渡"
		"sandbar":
			var high: bool = ShanhaiWorldRegions.high_tide(world) if world.regionId=="liubo" else region_runtime.get("highTide",false)
			if not flying and high: reason = "涨潮封路"
		_: reason = "不可通行"
	if reason: return {"ok": false, "days": 0, "reason": reason}
	var discount := ShanhaiRoots.step_discount(world) if days > 1 else 0
	return {"ok": true, "days": 1 if flying else maxi(1, days - discount), "reason": ""}

# Runtime may carry the live terrain and access cache for a path search. Never store them in a save.
static func edge_cost(from: Vector2i, to: Vector2i, world: Dictionary, runtime: Dictionary) -> int:
	if not ShanhaiWorldRegions.GRID.has_point(to) or from.distance_squared_to(to)!=1: return 0
	var terrain: Array = runtime.get("terrain",[])
	if not terrain:
		var map := ShanhaiWorldEconomy._map(world)
		ShanhaiWorldQuest.apply_region_mutations(map,runtime)
		terrain = map.terrain
	var kind: String = terrain[to.y][to.x]
	var days: int = runtime.access[kind].days if runtime.has("access") else can_traverse_tile(world,kind,runtime).days
	if days==0 or world.regionId!="guishan" or world.features.get("free_flight",false): return days
	var wind: Dictionary = DataDB.world_regions.guishan.wind
	var box: Array = wind.corridor
	if not Rect2i(box[0],box[1],box[2],box[3]).has_point(to): return days
	var alignment := Vector2(to-from).dot(Vector2(wind.dir[0],wind.dir[1]).normalized())
	return days + (2 if alignment < -0.5 else 1 if alignment < 0.5 else 0)

static func can_intimidate_enemy(world: Dictionary, entity: Dictionary) -> bool:
	return entity.get("kind", "wild") in ["wild", "normal"] and entity.has("realm") and int(world.realmTier) >= int(entity.realm) + 2

static func advance_days(world: Dictionary, days: int, autosave := true) -> Array:
	if autosave and days>30-int(world.day):
		return ShanhaiWorldEconomy.advance_calendar(world,days)
	var events := []
	for i in maxi(0, days):
		world.injuryDaysLeft = maxi(0, int(world.injuryDaysLeft) - 1)
		world.day = int(world.day) + 1
		if world.day > 30:
			ShanhaiWorldSim.next_month(world,events)
		if world.day in [1, 16]:
			var index := (int(world.month) - 1) * 2 + int(world.day == 16)
			events.append({"type": "term", "name": TERMS[index]})
		if (int(world.day) - 1) % 5 == 0:
			ShanhaiWorldRegions.tide_turn(world,events)
			var weather := str(DataDB.world_region(world.regionId).get("weather", ""))
			events.append({"type": "weather", "weather": weather, "day": world.day})
	return events

# Reject partial saves before they reach the battle factory or replace a healthy backup.
static func valid_save(world: Dictionary, slot: int) -> bool:
	if world.get("version") != VERSION or world.get("slot") != slot: return false
	if not DataDB.machines.has(world.get("machineId")) or not DataDB.world_regions.has(world.get("regionId")): return false
	for key in ["seed", "battles", "wins", "year", "month", "day", "realmTier", "hp", "maxHp", "injuryDaysLeft", "gold", "insight"]:
		var n = world.get(key)
		if not (n is float or n is int) or not is_finite(n) or n != int(n): return false
	if world.realmTier < 1 or world.realmTier > 7 or world.hp < 1 or world.hp > world.maxHp or world.gold < 0 or world.insight < 0: return false
	if world.year < 1 or world.injuryDaysLeft < 0 or world.injuryDaysLeft > 5 or world.hp > effective_max_hp(world): return false
	if world.day < 1 or world.day > 30 or world.month < 1 or world.month > 12 or not InkDepth.numeric_array(world.get("pos"), 2): return false
	for key in ["regions", "spirits", "customSpecies", "roots", "features", "bag", "quests", "bounties", "affinity"]:
		if not world.get(key) is Dictionary: return false
	for key in ["reels", "deck", "relics", "litTowns", "defeatedBosses", "seals"]:
		if not world.get(key) is Array: return false
	var end = world.get("ending",ENDING)
	if not end is Dictionary: return false
	for flag in ["pendingEnding","endingSeen","chaosUnlocked","chaosDefeated"]:
		if not end.get(flag) is bool: return false
	var level = end.get("tribulationLevel")
	if not (level is int or level is float) or level!=int(level) or level<0 or level>12: return false
	if end.chaosDefeated and not end.chaosUnlocked: return false
	var pending = world.get("pending_boss_ascension", "")
	if not pending is String: return false
	if pending:
		var region := DataDB.world_region(world.regionId)
		if pending != region.bossId or pending not in world.defeatedBosses or region.sealId in world.seals: return false
	for key in ["parts", "cards", "relics", "materials"]:
		if not world.bag.get(key) is Array: return false
	for key in ["quests", "bounties", "regions", "spirits", "customSpecies"]:
		for value in world[key].values():
			if not value is Dictionary: return false
	for id in ShanhaiRegionalQuest.IDS.values():
		if id not in world.quests: continue
		var task: Dictionary = world.quests[id]
		if not task.get("visited") is Array or not task.get("completed") is bool: return false
		if not InkDepth.numeric_array([task.get("count"),task.get("progress")],2): return false
		var found = world.regions.get("jiushan",{}).get("sealedHeads",[]) if id==ShanhaiRegionalQuest.IDS.jiushan else task.visited
		if not found is Array or task.count!=DataDB.world_quest(id).objectives[0].count or task.progress!=mini(found.size(),task.count): return false
	for key in ["roots", "affinity"]:
		for value in world[key].values():
			if not (value is int or value is float): return false
	for key in ["auctions","relicStars","markers"]:
		if not world.get(key, {}) is Dictionary: return false
	for key in ["receipts","litWaypoints"]:
		if not world.get(key, []) is Array: return false
	if not ShanhaiWorldEconomy.valid_ledger(world) or not ShanhaiWorldSim.valid(world): return false
	for runtime in world.regions.values():
		for key in ["revealed","revealedHidden","patrol","spawnPoints","clearedEntities","purifiedSprings","residents"]:
			if not runtime.get(key,{}) is Dictionary: return false
		if not runtime.get("bridgeTiles",[]) is Array or not runtime.get("veins",{}) is Dictionary: return false
		var heads = runtime.get("sealedHeads",[])
		if not heads is Array or heads.size()>9: return false
		for i in heads.size():
			var id = heads[i]
			if not id is String or heads.find(id)!=i or id.length()!=11 or not id.begins_with("head_seal_") or id.right(1) not in ["0","1","2","3","4","5","6","7","8"]: return false
		for p in runtime.get("bridgeTiles",[]):
			if not InkDepth.numeric_array(p,2) or not ShanhaiWorldRegions.GRID.has_point(Vector2i(p[0],p[1])): return false
		for vein in runtime.get("veins",{}).values():
			if not vein is Dictionary or vein.get("status") not in ["open","ambush","depleted"] or not DataDB.enemies.has(vein.get("enemy")): return false
			if not InkDepth.numeric_array([vein.get("monthKey"),vein.get("remaining"),vein.get("seed")],3): return false
			if vein.remaining<0 or vein.remaining>DataDB.world_regions.gouwu.veinYield: return false
		for pos in runtime.get("patrol",{}).values()+runtime.get("spawnPoints",{}).values():
			if not InkDepth.numeric_array(pos,2) or not Rect2i(0,0,48,48).has_point(Vector2i(pos[0],pos[1])): return false
	for id in world.litTowns:
		if not DataDB.world_towns.has(id): return false
		var runtime: Dictionary = world.regions.get(DataDB.world_town(id).regionId, {})
		var towns = runtime.get("towns", {})
		if not towns is Dictionary or not towns.get(id, {}) is Dictionary: return false
		if towns.has(id) and not InkDepth.numeric_array(towns[id].get("springPos"), 2): return false
	if world.deck.is_empty() or not world.deck.all(func(id): return DataDB.cards.has(id)): return false
	if not world.relics.all(func(id): return DataDB.relics.has(id)): return false
	if world.reels.size() != AXES.size(): return false
	for i in AXES.size():
		if not _valid_reel(world.reels[i], i): return false
	return true

static func _valid_reel(reel: Variant, index: int) -> bool:
	if not reel is Dictionary or reel.get("axis") != AXES[index] or not reel.get("unlocked") is bool: return false
	if index < 3 and not reel.unlocked: return false
	if not reel.get("slots") is Array or reel.slots.size() < 3: return false
	var current = reel.get("currentIndex")
	if not (current is int or current is float) or current != int(current) or current < 0 or current >= reel.slots.size(): return false
	for item in reel.slots:
		if not item is Dictionary or not item.get("uid") is String or not item.get("enchant") is String: return false
		if not DataDB.parts.has(item.get("partId")) or item.partId == "rot" or item.get("temporary", false): return false
		if not item.get("evolutionProgress") is Dictionary: return false
		if item.has("divineBranchId") or item.has("divineBranches"):
			if not _valid_divinity(item): return false
		for key in ["permAttackBonus", "permShieldBonus", "permMultBonus"]:
			if not (item.get(key) is int or item.get(key) is float) or not is_finite(item[key]): return false
	return true

static func _valid_divinity(item: Dictionary) -> bool:
	var bindings = item.get("divineBranches")
	var tier = item.get("divineTier")
	if not bindings is Dictionary or not (tier is int or tier is float) or (tier != 1 and tier != 2): return false
	var latest = bindings.get(str(int(tier)))
	if not latest is Dictionary or latest.get("id") != item.get("divineBranchId") or latest.get("boss") != item.get("divineSourceBoss"): return false
	for key in bindings:
		var b = bindings[key]
		if key not in ["1","2"] or not b is Dictionary or b.get("boss") not in DataDB.boss_ascensions or not b.get("id") is String: return false
		for stat in ["attack","shield","mult"]:
			if not (b.get(stat) is int or b.get(stat) is float) or not is_finite(b[stat]): return false
	for stat in ["divineAttackBonus","divineShieldBonus","divineMultBonus"]:
		if not (item.get(stat) is int or item.get(stat) is float) or not is_finite(item[stat]): return false
	return true
