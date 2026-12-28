class_name ShanhaiWorldQuest
extends RefCounted

const SPRINGS := "taishan_purify_spring"
const CAMP := "taishan_camp"
const MARK := "journal"
const RADIUS := 4

static func purified_count(w: Dictionary) -> int:
	return mini(3,w.regions.get("taishan",{}).get("purifiedSprings",{}).size())

static func springs(map_data: Dictionary) -> Array:
	return map_data.sites.filter(func(s): return s.kind == "spring") if map_data.regionId == "taishan" else []

static func needs_guardian(w: Dictionary, site: Dictionary) -> bool:
	return w.regionId == "taishan" and site.kind == "spring" and SPRINGS in w.quests \
		and not w.quests[SPRINGS].get("completed",false) and site.id not in w.regions.get("taishan",{}).get("purifiedSprings",{})

static func accept(w: Dictionary, map_data: Dictionary) -> void:
	w.quests[SPRINGS] = {"regionId":"taishan","progress":purified_count(w),"count":3,"completed":false}
	w.regions.get_or_add("taishan",{}).get_or_add("purifiedSprings",{})
	w.affinity.fuzhu = mini(100,int(w.affinity.get("fuzhu",0))+1)
	track_next_spring(w,map_data)

static func track_next_spring(w: Dictionary, map_data: Dictionary) -> void:
	for site in springs(map_data):
		if needs_guardian(w,site):
			ShanhaiWorldEconomy._mark(w,site,MARK,"枯泉 · 近前按 K 堪舆")
			return
	w.get("markers",{}).erase(MARK)

static func guardian(site: Dictionary) -> Dictionary:
	return {"kind":"quest","quest_id":SPRINGS,"spring_id":site.id,"region_id":"taishan",
		"enemy_id":DataDB.world_quest(SPRINGS).guardianId,"entity_id":"guardian_"+site.id}

static func valid_guardian(w: Dictionary, ctx: Dictionary, battle: Dictionary) -> bool:
	if w.regionId != "taishan" or ctx.spring_id not in w.regions.get("taishan",{}).get("revealedHidden",{}): return false
	for site in springs(ShanhaiWorldEconomy._map(w)):
		if site.id != ctx.spring_id or not needs_guardian(w,site): continue
		var expected := guardian(site)
		for key in expected:
			if ctx.get(key) != expected[key]: return false
		return battle.enemyId == ctx.enemy_id and site.tile.distance_squared_to(ShanhaiWorldEconomy._pos(w)) <= 2
	return false

static func purify(w: Dictionary, id: String, result: Dictionary) -> void:
	w.regions.taishan.get_or_add("purifiedSprings",{})[id] = true
	var task: Dictionary = w.quests[SPRINGS]
	task.progress = purified_count(w)
	task.completed = task.progress == task.count
	ShanhaiWorldEconomy.clear_markers(w,id)
	track_next_spring(w,ShanhaiWorldEconomy._map(w))
	result.purified = id
	if task.completed:
		var quest := DataDB.world_quest(SPRINGS)
		for flag in quest.flags: w.features[flag] = true
		w.regions.taishan.get_or_add("residents",{})["fuzhu"] = CAMP
		ShanhaiWorldSim.ensure(w)
		w.affinity.fuzhu = mini(100,int(w.affinity.get("fuzhu",0))+10)
		for item in quest.rewards:
			ShanhaiWorldEconomy._give(w,item)
			result.drops.append(item)

# Build the dry layer once, before patrols move. Only plain tiles change cost here,
# so neither map generation nor the ground scatter pass consumes an extra RNG roll.
static func _blight(map_data: Dictionary) -> void:
	map_data.springZones = {}
	map_data.springGroves = {}
	var reserved := {}
	for site in map_data.sites: reserved[site.tile] = true
	for site in springs(map_data):
		for dy in range(-RADIUS,RADIUS+1):
			for dx in range(-RADIUS,RADIUS+1):
				var p: Vector2i = site.tile + Vector2i(dx,dy)
				var d := dx*dx+dy*dy
				if d > RADIUS*RADIUS or not Rect2i(0,0,48,48).has_point(p): continue
				var kind: String = map_data.terrain[p.y][p.x]
				if kind not in ["hazard","plain","forest","hill"]: continue
				map_data.springZones[p] = false
				if p in reserved or d not in [4,8,10]: continue
				if kind == "plain": map_data.terrain[p.y][p.x] = "hazard"
				if kind != "hill" and (dx*2+dy)%4 in [0,1]: map_data.springGroves[p] = "tree_b"

# Union of radii, independent of the order of quest steps, overlapping springs and patrols.
static func apply_region_mutations(map_data: Dictionary, runtime: Dictionary) -> Array:
	if map_data.regionId == "liubo": return ShanhaiWorldRegions.apply_bridge(map_data,runtime)
	if map_data.regionId == "jiushan": return _seal_marsh(map_data,runtime)
	if map_data.regionId != "taishan": return []
	if not map_data.has("springZones"): _blight(map_data)
	var changed := []
	for site in springs(map_data):
		if site.id not in runtime.get("purifiedSprings",{}): continue
		for p in map_data.springZones:
			if map_data.springZones[p] or site.tile.distance_squared_to(p)>RADIUS*RADIUS: continue
			map_data.springZones[p] = true
			if map_data.terrain[p.y][p.x] == "hazard": map_data.terrain[p.y][p.x] = "plain"
			if p in map_data.springGroves: map_data.springGroves[p] = "tree_a"
			changed.append(p)
	return changed

# Build the same dry marsh for every visit. No additional rolls in the scatter pass.
static func _seal_marsh(map: Dictionary, rt: Dictionary) -> Array:
	var changed := []
	var radius := int(DataDB.world_regions.jiushan.sealRadius)
	var init: bool = not map.has("purifiedTiles")
	if init:
		map.purifiedTiles = {}
		map.springZones = {}
	for site in map.sites:
		if site.kind!="head_seal": continue
		var sealed: bool = site.id in rt.get("sealedHeads",[])
		if not init and not sealed: continue
		for dy in range(-radius,radius+1):
			for dx in range(-radius,radius+1):
				var p: Vector2i = site.tile+Vector2i(dx,dy)
				if dx*dx+dy*dy>radius*radius or not ShanhaiWorldRegions.GRID.has_point(p) or p in map.purifiedTiles: continue
				var terrain: String = map.terrain[p.y][p.x]
				if terrain in ShanhaiWorldGenerator.SOLID: continue
				if init:
					map.springZones[p] = false
					if terrain=="plain": map.terrain[p.y][p.x] = "hazard"
				if sealed:
					map.purifiedTiles[p] = true
					map.springZones[p] = true
					if map.terrain[p.y][p.x]=="hazard": map.terrain[p.y][p.x] = "plain"
					changed.append(p)
	return changed
