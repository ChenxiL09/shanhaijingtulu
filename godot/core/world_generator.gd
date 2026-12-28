class_name ShanhaiWorldGenerator
extends RefCounted

const W := StackCameraRig.GRID
const SOLID := ["water", "mountain", "red_water", "shallow_cliff", "sandbar", "ice_bridge"]

static func generate(seed_val: int, region_def: Dictionary) -> Dictionary:
	var rng := {"seed": (seed_val ^ (int(region_def.order) * 0x9E3779B9)) & ShanhaiRng.MASK32}
	var noise := FastNoiseLite.new()
	noise.seed = ShanhaiRng.rand_int(rng, 0x7fffffff)
	noise.frequency = 0.079
	noise.fractal_octaves = 3
	var terrain := []
	var elevation := []
	var water_level := -0.16 if region_def.id == "liubo" else -0.35
	for y in W:
		var row := []
		var height := PackedFloat32Array()
		for x in W:
			var h := noise.get_noise_2d(x, y)
			var trees := noise.get_noise_2d(x + 173.0, y + 89.0)
			height.append(h)
			var kind := "plain"
			if h < water_level: kind = "red_water" if region_def.id == "zhangwei" else "water"
			elif h > 0.38: kind = "mountain"
			elif h > 0.23: kind = "hill"
			elif trees > 0.22: kind = "forest"
			elif trees < -0.42: kind = "hazard"
			row.append(kind)
		terrain.append(row)
		elevation.append(height)
	var sites := []
	var occupied := {}
	for entry in region_def.towns:
		var town := DataDB.world_town(entry.id)
		var p := Vector2i(town.springPos[0], town.springPos[1])
		_site(sites, occupied, p, "town_" + town.tier, {"id":town.id, "label":town.name})
	var spawn: Vector2i = sites[0].tile
	var post: Vector2i = sites[1].tile
	var side := Vector2i(18 + ShanhaiRng.rand_int(rng, 9), 25 + ShanhaiRng.rand_int(rng, 11))
	var boss := Vector2i(40 + ShanhaiRng.rand_int(rng, 5), 5 + ShanhaiRng.rand_int(rng, 6))
	var gate := Vector2i(2, 24)
	_site(sites, occupied, gate, "gate", {"label":"界门"})
	_site(sites, occupied, side, "special_prop", {"label":"山海遗迹"})
	_site(sites, occupied, boss, "boss_altar", {"label":"镇域祭坛", "enemy_id":region_def.bossId})
	_site(sites, occupied, spawn+Vector2i(4,-2), "waypoint", {"label":"传送灵枢"})
	_site(sites, occupied, post+Vector2i(-2,1), "waypoint", {"label":"传送灵枢"})
	_site(sites, occupied, spawn+Vector2i(3,2), "sign", {"label":"驿路"})
	_site(sites, occupied, spawn+Vector2i(5,3), "chest_hidden", {"hidden":true})
	_site(sites, occupied, spawn+Vector2i(1,5), "spring", {"hidden":true})
	_site(sites, occupied, spawn+Vector2i(-3,-4), "cave", {"hidden":true})
	_site(sites, occupied, spawn+Vector2i(1,-4), "chest_plain")
	_site(sites, occupied, spawn+Vector2i(5,0), "wild", {"realm": region_def.requiredRealm, "enemy_id": region_def.normalEnemies[0]})
	for i in 10:
		var kind: String = ["stele", "chest_plain", "spring", "chest_hidden"][i%4]
		_site(sites, occupied, _vacant(rng, occupied), kind, {"hidden":kind in ["spring","chest_hidden"]})
	for i in 16:
		var elite := i % 5 == 0
		var enemies: Array = region_def.eliteEnemies if elite else region_def.normalEnemies
		_site(sites, occupied, _vacant(rng, occupied), "elite" if elite else "wild",
				{"enemy_id":ShanhaiRng.pick(rng, enemies), "realm":region_def.requiredRealm})
	for d in [Vector2i.DOWN, Vector2i.LEFT, Vector2i.RIGHT, Vector2i.UP, Vector2i(-1,1)]:
		if not occupied.has(boss + d):
			_site(sites, occupied, boss + d, "waypoint", {"label":"祭坛前碑"})
			break
	var stops := [gate, spawn, spawn+Vector2i(6,2), side, post, boss]
	for i in range(1, stops.size()): _road(terrain, stops[i-1], stops[i], rng)
	for site in sites:
		var pt: Vector2i = site.tile
		if terrain[pt.y][pt.x] != "road": terrain[pt.y][pt.x] = "plain"
		if site.kind.begins_with("town"): terrain[pt.y][pt.x] = "town"
		if site.kind == "boss_altar": terrain[pt.y][pt.x] = "boss_zone"
	var seen := reachable(terrain, spawn)
	for site in sites:
		var pt: Vector2i = site.tile
		if not seen[pt.y*W+pt.x]:
			_road(terrain, pt, spawn, rng, true)
	var map := {"terrain":terrain, "elevation":elevation, "sites":sites, "spawn":spawn,
		"gate":gate, "side":side, "boss":boss, "seed":seed_val, "regionId":region_def.id}
	ShanhaiWorldRegions.decorate(map,occupied)
	return map

static func _vacant(rng: Dictionary, occupied: Dictionary) -> Vector2i:
	var p := Vector2i(2+ShanhaiRng.rand_int(rng, W-4), 2+ShanhaiRng.rand_int(rng, W-4))
	while occupied.has(p):
		p.x = (p.x+1)%W
		if p.x == 0: p.y = (p.y+1)%W
	return p

static func _site(sites: Array, occupied: Dictionary, tile: Vector2i, kind: String, extra := {}) -> void:
	occupied[tile] = true
	extra.merge({"id": "%s_%d_%d" % [kind, tile.x, tile.y], "kind":kind, "tile":tile, "hidden":false})
	sites.append(extra)

static func _road(grid: Array, p: Vector2i, dest: Vector2i, rng: Dictionary, tunnel := false) -> void:
	while p != dest:
		var v := dest-p
		if v.y == 0 or (v.x != 0 and ShanhaiRng.rand_int(rng, abs(v.x)+abs(v.y)) < abs(v.x)):
			p.x += signi(v.x)
		else:
			p.y += signi(v.y)
		if not tunnel or grid[p.y][p.x] in SOLID: grid[p.y][p.x] = "road"

static func reachable(grid: Array, origin: Vector2i) -> PackedByteArray:
	var seen := PackedByteArray()
	seen.resize(W*W)
	var queue := PackedInt32Array([origin.y*W+origin.x])
	seen[queue[0]] = 1
	var index := 0
	while index < queue.size():
		var at := queue[index]
		index += 1
		for step in [-W, W, -1, 1]:
			var n: int = at+step
			if n < 0 or n >= W*W or seen[n]: continue
			if (step == 1 and n%W == 0) or (step == -1 and at%W == 0): continue
			if grid[n/W][n%W] in SOLID: continue
			seen[n] = 1
			queue.append(n)
	return seen
