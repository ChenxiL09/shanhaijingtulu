class_name ShanhaiWorldSim
extends RefCounted

const E := preload("res://core/world_economy.gd")
const R := preload("res://core/rng.gd")
const EVENTS := {"horde":"兽潮","meteor":"天降灵石","night":"鬼市夜开","treasure":"异宝现世"}
const MIN_TOWN_DIST := 4
const REPORT_LIMIT := 12
const READ_LIMIT := 36

static func month_key(w: Dictionary) -> int:
	return (int(w.year)-1)*12+int(w.month)

static func stream(w: Dictionary, id: String) -> Dictionary:
	return {"seed":(int(w.seed)^month_key(w)*0x9E3779B9^id.hash()) & R.MASK32}

static func ensure(w: Dictionary) -> Dictionary:
	var sim: Dictionary = w.get_or_add("simulation",{"lastMonthKey":month_key(w),"activeEvents":{},
		"npcStates":{},"letters":[],"monthlyReports":[]})
	w.get_or_add("eventHistory",{})
	w.get_or_add("causality",{})
	for npc in DataDB.world_npcs.values():
		var town := DataDB.world_town(npc.townId)
		var state: Dictionary = sim.npcStates.get_or_add(npc.id,{"regionId":npc.originRegion,
			"currentPos":town.springPos.duplicate(),"settledTown":"","bonded":false,"month":{},"activity":"访友"})
		var home: String = w.regions.get(npc.originRegion,{}).get("residents",{}).get(npc.id,"")
		if home:
			state.settledTown = home
			state.activity = "定居"
			state.currentPos = DataDB.world_town(home).springPos.duplicate()
			for mark in w.get("markers",{}).values():
				if mark.site==npc.id: mark.pos = state.currentPos.duplicate()
	return sim

static func tile(pos: Array) -> Vector2i:
	return Vector2i(pos[0],pos[1])

# The original map and RNG remain untouched. Reserve even dormant story sites so
# a later cross-region follow-up can never appear under a patrol.
static func layout(w: Dictionary, map: Dictionary) -> Dictionary:
	var occupied := {}
	for site in map.sites: occupied[site.tile] = true
	var area := {"map":map,"occupied":occupied,"stories":{},"reachable":ShanhaiWorldGenerator.reachable(map.terrain,map.spawn)}
	for def in DataDB.world_events.values():
		if def.regionId!=map.regionId: continue
		var at := _place(area,{"seed":int(w.seed)^def.id.hash()},map.side,def.terrain)
		if at.x>=0: area.stories[def.id] = at
	var runtime: Dictionary = w.regions.get(map.regionId,{})
	for pos in runtime.get("patrol",{}).values(): occupied[tile(pos)] = true
	if w.regionId==map.regionId: occupied[tile(w.pos)] = true
	return area

# Bounded search from a seeded offset, with a complete reachable-land fallback.
static func _place(area: Dictionary, rng: Dictionary, origin: Vector2i, kinds := [], foe := false) -> Vector2i:
	var map: Dictionary = area.map
	var offset := R.rand_int(rng,2304)
	for i in 2304:
		var k := (offset+i*101)%2304
		var p := Vector2i(k%48,k/48)
		if not area.reachable[k] or p in area.occupied: continue
		if i<500 and p.distance_squared_to(origin)>100: continue
		if foe and p.distance_squared_to(map.spawn)<MIN_TOWN_DIST*MIN_TOWN_DIST: continue
		var terrain: String = map.terrain[p.y][p.x]
		if kinds:
			if terrain not in kinds: continue
			# A legacy patrol can be anywhere within two tiles of its generated home.
			# Keep story coordinates independent of which of those tiles was saved.
			if map.sites.any(func(s):return s.kind in ["wild","elite"] and s.tile.distance_squared_to(p)<=4): continue
		if terrain=="bridge" or terrain in ShanhaiWorldGenerator.SOLID: continue
		area.occupied[p] = true
		return p
	return Vector2i(-1,-1)

static func _respawn(w: Dictionary, area: Dictionary) -> int:
	var map: Dictionary = area.map
	var rt: Dictionary = w.regions.get(map.regionId,{})
	var cleared: Dictionary = rt.get("clearedEntities",{})
	var count := 0
	for site in map.sites:
		if site.kind not in ["wild","elite"] or site.id not in cleared: continue
		var at := _place(area,stream(w,map.regionId+site.id),site.tile,[],true)
		if at.x<0 or not ShanhaiWorldState.can_traverse_tile(w,map.terrain[at.y][at.x],rt).ok: continue
		rt.get_or_add("patrol",{})[site.id] = [at.x,at.y]
		rt.get_or_add("spawnPoints",{})[site.id] = [at.x,at.y]
		cleared.erase(site.id)
		count += 1
	return count

static func _seasonal(w: Dictionary, area: Dictionary) -> void:
	var rng := stream(w,"events")
	var map: Dictionary = area.map
	var region := DataDB.world_region(map.regionId)
	for kind in R.shuffle(rng,EVENTS.keys()).slice(0,2+R.rand_int(rng,2)):
		var id := "month_%d_%s"%[month_key(w),kind]
		var at := _place(area,stream(w,id),map.spawn,[],true)
		if at.x<0: continue
		w.simulation.activeEvents[id] = {"id":id,"type":kind,"regionId":map.regionId,"pos":[at.x,at.y],
			"label":EVENTS[kind],"expires":month_key(w)+1,"enemyId":region.eliteEnemies[0]}

static func move_npcs(w: Dictionary, area: Dictionary, initial := false) -> void:
	var map: Dictionary = area.map
	var states: Dictionary = w.simulation.npcStates
	for event in w.simulation.activeEvents.values():
		if event.regionId==map.regionId: area.occupied[tile(event.pos)] = true
	for npc in DataDB.world_npcs.values():
		if npc.originRegion!=map.regionId: continue
		var s: Dictionary = states[npc.id]
		if not initial:
			s.month = {}
			s.erase("met")
		if s.settledTown:
			s.activity = "定居"
			continue
		var home := tile(DataDB.world_town(npc.townId).springPos)
		if initial and s.get("placed",false):
			area.occupied[tile(s.currentPos)] = true
			continue
		var rng := stream(w,npc.id)
		var at := _place(area,rng,home)
		if at.x<0: continue
		s.currentPos = [at.x,at.y]
		s.placed = true
		s.activity = R.pick(rng,["采药","巡山","访友","寻石","听风"])
		for mark in w.get("markers",{}).values():
			if mark.site==npc.id: mark.pos = s.currentPos.duplicate()

static func _meeting(w: Dictionary, region_id: String) -> String:
	var ids := DataDB.world_npcs.keys().filter(func(id): return DataDB.world_npcs[id].originRegion==region_id)
	var pair := R.shuffle(stream(w,"meeting_"+region_id),ids)
	var host: Dictionary = DataDB.world_npcs[pair[0]]
	var guest: Dictionary = DataDB.world_npcs[pair[1]]
	var meeting: String = R.pick(stream(w,"exchange_"+region_id),["相约论道","结伴巡山","互赠灵草"])
	for id in pair.slice(0,2):
		var state: Dictionary = w.simulation.npcStates[id]
		state.met = pair[1] if id==pair[0] else pair[0]
		if not state.settledTown: state.activity = meeting
	return host.name+"与"+guest.name+meeting

static func _letters(w: Dictionary, map: Dictionary, report: Dictionary) -> void:
	var region := DataDB.world_region(map.regionId)
	var foes: Array = map.sites.filter(func(site):return site.kind=="wild")
	var rng := stream(w,"letters")
	var ids := DataDB.world_npcs.keys().filter(func(id):return DataDB.world_npcs[id].originRegion==region.id)
	for id in R.shuffle(rng,ids).slice(0,1+R.rand_int(rng,2)):
		var draw := stream(w,"letter_"+id)
		var kind: String = R.pick(draw,["gift","invite","help"])
		var letter := {"id":"letter_%d_%s"%[month_key(w),id],"monthKey":month_key(w),"npc":id,
			"type":kind,"read":false,"claimed":false,"regionId":region.id}
		if kind=="gift": letter.item = R.pick(draw,DataDB.world_npcs[id].gifts).duplicate()
		if kind=="help": letter.enemyId = R.pick(draw,foes).enemy_id
		w.simulation.letters.push_front(letter)
		report.mail += 1

static func trim_letters(sim: Dictionary, reading := "") -> void:
	var eligible: Array = sim.letters.filter(func(m):return m.read and (m.claimed or not m.has("item")))
	# Preserve a just-opened older invitation until the player can act on it.
	var index := eligible.find_custom(func(m):return m.id==reading)
	if index>=READ_LIMIT: eligible.push_front(eligible.pop_at(index))
	for old in eligible.slice(READ_LIMIT): sim.letters.erase(old)

# Keep a single seed's immutable geography, never its player, patrols or quest state.
static var _base_areas := {}
static var _area_seed := -1

static func _month_area(w: Dictionary, region: Dictionary) -> Dictionary:
	if _area_seed!=w.seed:
		_area_seed = int(w.seed)
		_base_areas.clear()
	if region.id not in _base_areas:
		var map := ShanhaiWorldGenerator.generate(w.seed,region)
		ShanhaiWorldQuest.apply_region_mutations(map,{})
		_base_areas[region.id] = layout({"seed":w.seed,"regions":{},"regionId":""},map)
	var area: Dictionary = _base_areas[region.id].duplicate()
	area.occupied = area.occupied.duplicate()
	var rt: Dictionary = w.regions.get(region.id,{})
	for pos in rt.get("patrol",{}).values(): area.occupied[tile(pos)] = true
	if region.id==w.regionId: area.occupied[tile(w.pos)] = true
	if rt.get("sealedHeads",[]) or rt.get("purifiedSprings",{}) or rt.get("bridgeTiles",[]):
		area.map = area.map.duplicate(true)
		ShanhaiWorldQuest.apply_region_mutations(area.map,rt)
	return area

static func next_month(w: Dictionary, events: Array) -> void:
	var sim := ensure(w)
	if int(w.month)%3==0:
		var closed := E.close_season(w)
		if closed: events.append({"type":"auction","closed":closed})
	for key in w.get("markers",{}).keys():
		if w.markers[key].site in sim.activeEvents: w.markers.erase(key)
	sim.activeEvents.clear()
	w.day = 1
	w.month = int(w.month)%12+1
	if w.month==1: w.year += 1
	sim.lastMonthKey = month_key(w)
	var report := {"monthKey":month_key(w),"year":w.year,"month":w.month,"revived":0,
		"auction":int(w.month)%3==0,"read":false,"mail":0,"regionId":w.regionId}
	var areas := {}
	for region in DataDB.world_regions.values():
		var area := _month_area(w,region)
		report.revived += _respawn(w,area)
		areas[region.id] = area
	_seasonal(w,areas[w.regionId])
	report.events = sim.activeEvents.values().duplicate(true)
	for area in areas.values():
		move_npcs(w,area)
		var meeting := _meeting(w,area.map.regionId)
		if area.map.regionId==w.regionId: report.meeting = meeting
	_letters(w,areas[w.regionId].map,report)
	sim.monthlyReports.push_front(report)
	if sim.monthlyReports.size()>REPORT_LIMIT: sim.monthlyReports.pop_back()
	trim_letters(sim)
	events.append({"type":"month","year":w.year,"month":w.month})

static func unread(w: Dictionary) -> bool:
	var sim: Dictionary = w.simulation
	return sim.monthlyReports.any(func(m):return not m.read) or sim.letters.any(func(m):return not m.read or (m.has("item") and not m.claimed))

static func mail(w: Dictionary, action: String, id: String) -> Dictionary:
	var sim := ensure(w)
	if action=="report":
		for row in sim.monthlyReports: row.read = true
		return E._ok("月报已阅")
	for m in sim.letters:
		if m.id!=id: continue
		m.read = true
		if action=="read":
			# Opening an older unread letter must leave its actions available.
			trim_letters(sim,m.id)
			return E._ok("传书已阅")
		if m.claimed: return E._no("已处理这封传书")
		if m.type=="gift":
			E._give(w,m.item)
			m.claimed = true
			trim_letters(sim)
			return E._ok("收下"+E.item_name(m.item.kind,m.item.id))
		if m.type=="help":
			if w.regionId!=m.regionId: return E._no("请先返回"+DataDB.world_region(m.regionId).name)
			var town := DataDB.world_town(DataDB.world_npc(m.npc).townId)
			var map := E._map(w)
			for s in map.sites:
				if s.kind!="wild" or s.get("enemy_id")!=m.enemyId or s.id in w.regions.get(w.regionId,{}).get("clearedEntities",{}): continue
				w.bounties[id] = {"id":id,"enemyId":m.enemyId,"town":town.id,"site":s.id,"progress":0,
					"count":1,"completed":false,"regionId":w.regionId,"reward":50}
				m.claimed = true
				var result := track(w,s.id,"求助 · "+DataDB.enemies[m.enemyId].name)
				w.markers[id] = w.markers[ShanhaiWorldQuest.MARK].duplicate(true)
				trim_letters(sim)
				return result
			return E._no("附近暂无此兽，待下月再寻")
		return E._no("请赴邀约切磋")
	return E._no("未找到传书")

static func track(w: Dictionary, id: String, label: String) -> Dictionary:
	var sim := ensure(w)
	var target: Dictionary = sim.activeEvents.get(id,sim.npcStates.get(id,{}))
	var pos: Array = target.get("pos",target.get("currentPos",[]))
	if target and target.regionId!=w.regionId: return E._no("请先前往"+DataDB.world_region(target.regionId).name)
	if id=="jingwei_bridge" and w.regionId=="liubo" and w.regions.get("liubo",{}).get("bridgeTiles",[]):
		pos = w.regions.liubo.bridgeTiles[0]
	elif id in DataDB.world_events and ShanhaiWorldEvent.available(w,DataDB.world_events[id]):
		var point: Vector2i = ShanhaiWorldEvent.positions(w).get(id,Vector2i(-1,-1))
		if point.x>=0: pos = [point.x,point.y]
	elif not target:
		for site in E._map(w).sites:
			if site.id!=id: continue
			if not ShanhaiRegionalQuest.active(w,site.kind): return E._no("天时未至，此刻无迹可寻")
			pos = w.regions.get(w.regionId,{}).get("patrol",{}).get(id,[site.tile.x,site.tile.y])
	if not pos: return E._no("此处已散去")
	w.get_or_add("markers",{})[ShanhaiWorldQuest.MARK] = {"regionId":w.regionId,"site":id,"pos":pos.duplicate(),"label":label}
	return E._ok("朱砂已记 · "+label)

static func valid(w: Dictionary) -> bool:
	for key in ["eventHistory","causality"]:
		if not w.get(key,{}) is Dictionary: return false
	for id in w.get("eventHistory",{}):
		var entry = w.eventHistory[id]
		if id not in DataDB.world_events or not entry is Dictionary or (entry.get("choice")!=0 and entry.get("choice")!=1): return false
	for id in w.get("causality",{}):
		var link = w.causality[id]
		if id not in DataDB.world_events or not link is Dictionary or link.get("status") not in ["pending","completed"]: return false
		if link.get("source")!=DataDB.world_events[id].get("requires") or link.get("targetRegion")!=DataDB.world_events[id].regionId: return false
	if not w.has("simulation"): return true
	var sim = w.simulation
	if not sim is Dictionary or not sim.get("activeEvents") is Dictionary or not sim.get("npcStates") is Dictionary: return false
	if not sim.get("letters") is Array or not sim.get("monthlyReports") is Array or sim.monthlyReports.size()>REPORT_LIMIT: return false
	if not _whole(sim.get("lastMonthKey")) or sim.activeEvents.size()>3: return false
	for key in sim.npcStates:
		var s = sim.npcStates[key]
		if key not in DataDB.world_npcs or not s is Dictionary or not s.get("month") is Dictionary: return false
		if s.get("regionId") not in DataDB.world_regions or not s.get("bonded") is bool or not s.get("settledTown") is String: return false
		if not _valid_pos(s.get("currentPos")) or not s.get("activity") is String: return false
		if s.settledTown and s.settledTown not in DataDB.world_towns: return false
		for counter in ["assists","gifts"]:
			var n = s.month.get(counter,0)
			if not _whole(n) or n>(2 if counter=="assists" else 3): return false
	for key in sim.activeEvents:
		var ev = sim.activeEvents[key]
		if not _valid_event(ev) or key!=ev.id or ev.expires!=sim.lastMonthKey+1: return false
	for m in sim.letters:
		if not m is Dictionary or m.get("npc") not in DataDB.world_npcs or not m.has_all(["type","id","read","claimed","monthKey","regionId"]): return false
		if m.type not in ["gift","invite","help"] or not m.read is bool or not m.claimed is bool or not _whole(m.monthKey): return false
		if not m.id is String or m.regionId!=DataDB.world_npcs[m.npc].originRegion: return false
		if m.type=="gift" and (not m.get("item") is Dictionary or m.item not in DataDB.world_npcs[m.npc].gifts): return false
		if m.type=="help" and m.get("enemyId") not in DataDB.enemies: return false
	for report in sim.monthlyReports:
		if not report is Dictionary or not report.has_all(["year","month","monthKey","read","meeting","events","mail","revived","auction"]): return false
		if report.get("regionId") not in DataDB.world_regions or not report.events is Array or not report.events.all(_valid_event): return false
	return true

static func _whole(value: Variant) -> bool:
	return (value is int or value is float) and value>=0 and value==int(value)

static func _valid_event(ev: Variant) -> bool:
	return ev is Dictionary and ev.get("type") in EVENTS and _valid_pos(ev.get("pos")) and ev.get("regionId") in DataDB.world_regions \
		and ev.get("id") is String and ev.get("label") is String and ev.get("enemyId") in DataDB.enemies and _whole(ev.get("expires"))

static func _valid_pos(pos: Variant) -> bool:
	return InkDepth.numeric_array(pos,2) and Rect2i(0,0,48,48).has_point(tile(pos))
