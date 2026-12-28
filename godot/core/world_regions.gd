class_name ShanhaiWorldRegions
extends RefCounted

const W := StackCameraRig.GRID
const GRID := Rect2i(0,0,W,W)

# Post-generation overlays never consume the seed stream used by existing landmarks.
static func decorate(map: Dictionary, occupied: Dictionary) -> void:
	var anchors := []
	match map.regionId:
		"guishan":
			anchors = [["fragment","东风残碑",14,14],["fragment","西风残碑",31,32],["verdict","善恶祭坛",24,22]]
		"gouwu":
			anchors = [["vein","铜齿矿脉",34,16],["vein","苍玉矿脉",14,18],["vein","苍玉矿脉",27,33]]
			for y in range(1,W-1):
				for x in range(1,W-1):
					if map.terrain[y][x]=="mountain" and map.elevation[y][x]<0.49: map.terrain[y][x] = "shallow_cliff"
		"liubo":
			_bay(map,occupied)
			anchors = [["stone","青石",13,15],["stone","赤石",34,12],["stone","黄石",39,26],["stone","白石",28,36],["stone","玄石",12,33]]
		"jiushan":
			for i in 9:
				var pt := Vector2i((Vector2(23,23)+Vector2.RIGHT.rotated(i*TAU/9.0)*18.0).round())
				anchors.append(["head_seal","禹台 · 第%d峰"%(i+1),pt.x,pt.y])
		"xiongli":
			anchors = [["denglin","夸父杖林",15,14],["spear","蚩尤遗戟",32,30],["soul","战魂刑天",27,18]]
		"zhangwei":
			_bay(map,occupied)
			var start: Vector2i = map.bridgeSpan.front()
			anchors = [["shrine","赤水神龛",start.x-1,start.y],["tablet","不周残碑",start.x+9,start.y],
				["peak_lock","主峰冰锁",map.boss.x-2,map.boss.y+1],["chaos_altar","大荒极境 · 浑沌",34,38]]
			map.iceBridgeTiles = []
		_: return
	var seen := ShanhaiWorldGenerator.reachable(map.terrain,map.spawn)
	for i in anchors.size():
		var a: Array = anchors[i]
		var pos := Vector2i(a[2],a[3])
		var best := 10000
		var dest := pos
		for y in W:
			for x in W:
				var p := Vector2i(x,y)
				var d := p.distance_squared_to(pos)
				if d<best and seen[y*W+x] and not occupied.has(p):
					best = d
					dest = p
		ShanhaiWorldGenerator._site(map.sites,occupied,dest,a[0],{"id":"%s_%d"%[a[0],i],"label":a[1]})

# A continuous rim preserves all existing land routes even at the highest tide.
static func _bay(map: Dictionary, occupied: Dictionary) -> void:
	var origin := Vector2i.ZERO
	var best := INF
	for y in range(3,W-9):
		for x in range(4,W-10):
			var p := Vector2i(x,y)
			var d := p.distance_squared_to(Vector2i(28,12) if map.regionId=="zhangwei" else Vector2i(20,20))
			if d>=best: continue
			var bay := Rect2i(p,Vector2i(9,7))
			if occupied.keys().any(bay.has_point): continue
			origin = p
			best = d
	map.bridgeSpan = []
	map.sandbars = []
	for y in range(-1,8):
		for x in range(-1,10):
			var p := origin+Vector2i(x,y)
			if occupied.has(p): continue
			var kind := "water"
			if y in [-1,7] or x in [-1,9]:
				kind = "road" if y in [1,3] else "forest" if (x+2*y)%3 else "plain"
			elif (y==6 and x not in [3,4,5]) or (y in [0,5] and x in [0,8]):
				kind = "forest"
			elif y == 3: map.bridgeSpan.append(p)
			elif y == 1 and map.regionId=="liubo":
				map.sandbars.append(p)
				kind = "sandbar"
			map.terrain[p.y][p.x] = "red_water" if kind=="water" and map.regionId=="zhangwei" else kind
	# Link the west bank to the mainland even when the bay spawned in open sea.
	var q := origin-Vector2i.ONE
	while q!=map.spawn:
		if not occupied.has(q) and map.terrain[q.y][q.x] in ShanhaiWorldGenerator.SOLID: map.terrain[q.y][q.x] = "plain"
		if q.x!=map.spawn.x: q.x += signi(map.spawn.x-q.x)
		else: q.y += signi(map.spawn.y-q.y)

static func apply_bridge(map: Dictionary, runtime: Dictionary) -> Array:
	var changed := []
	# JSON numbers load as floats. Canonicalise the tile before testing membership.
	for coords in runtime.get("bridgeTiles",[]):
		var p := ShanhaiWorldSim.tile(coords)
		if p in map.get("bridgeSpan",[]) and map.terrain[p.y][p.x]=="water":
			map.terrain[p.y][p.x] = "bridge"
			changed.append(p)
	return changed

static func absolute_day(w: Dictionary) -> int:
	return (ShanhaiWorldSim.month_key(w)-1)*30+int(w.day)

static func climate_at(day: int) -> String:
	return "drought" if (day-1)/int(DataDB.world_regions.xiongli.climateDays)%2==0 else "rain"

static func daylight(w: Dictionary) -> bool:
	return (absolute_day(w)-1)/int(DataDB.world_regions.zhangwei.polarDays)%2==0

static func season(w: Dictionary) -> String:
	match w.regionId:
		"liubo": return "涨潮" if high_tide(w) else "退潮"
		"guishan": return "风向西南"
		"xiongli": return "大旱" if climate_at(absolute_day(w))=="drought" else "甘霖"
		"zhangwei": return "炎夏" if daylight(w) else "永夜"
	return ""

static func sync_ice(map: Dictionary, w: Dictionary) -> bool:
	if map.regionId!="zhangwei": return false
	var day := daylight(w)
	if map.get("daylight")==day: return false
	map.daylight = day
	map.iceBridgeTiles = [] if day else map.bridgeSpan.duplicate()
	for p in map.bridgeSpan: map.terrain[p.y][p.x] = "red_water" if day else "ice_bridge"
	return true

static func high_tide(w: Dictionary) -> bool:
	var period := int(DataDB.world_regions.liubo.tideDays)
	return (absolute_day(w)-1)/period%2 == 1

static func tide_turn(w: Dictionary, events: Array) -> void:
	if w.features.get("free_flight",false): return
	var thaw: bool = w.regionId=="zhangwei" and daylight(w) and (absolute_day(w)-1)%int(DataDB.world_regions.zhangwei.polarDays)==0
	if not thaw and (w.regionId!="liubo" or not high_tide(w)): return
	var map := ShanhaiWorldEconomy._map(w)
	var pos := ShanhaiWorldSim.tile(w.pos)
	if thaw:
		if pos not in map.bridgeSpan: return
	elif map.terrain[pos.y][pos.x]!="sandbar": return
	var bank := landing(w,map,pos,true)
	if bank.x>=0:
		w.pos = [bank.x,bank.y]
		var loss := mini(5,int(w.hp)-1) if thaw else 0
		w.hp -= loss
		events.append({"type":"shore","pos":w.pos.duplicate(),"loss":loss})

static func landing(w: Dictionary, map: Dictionary, pos: Vector2i, shore := false) -> Vector2i:
	var rt: Dictionary = w.regions.get(map.regionId,{})
	if map.regionId=="liubo": rt = rt.merged({"highTide":high_tide(w)},true)
	var bounds := Rect2i(0,0,map.terrain[0].size(),map.terrain.size())
	if not bounds.has_point(pos): return Vector2i(-1,-1)
	var queue := [pos]
	var seen := {pos:true}
	var index := 0
	while index < queue.size():
		var p: Vector2i = queue[index]
		index += 1
		var terrain: String = map.terrain[p.y][p.x]
		if (not shore or terrain not in ["water","sandbar","red_water"]) and ShanhaiWorldState.can_traverse_tile(w,terrain,rt).ok: return p
		for dir in [Vector2i.LEFT,Vector2i.RIGHT,Vector2i.UP,Vector2i.DOWN]:
			var next: Vector2i = p+dir
			if bounds.has_point(next) and next not in seen:
				queue.append(next)
				seen[next] = true
	return Vector2i(-1,-1)
