class_name ShanhaiRegionalQuest
extends RefCounted

const E := preload("res://core/world_economy.gd")
const S := preload("res://core/world_sim.gd")
const IDS := {"guishan":"guishan_restore_stele","gouwu":"gouwu_recover_gear","liubo":"liubo_collect_stone",
	"jiushan":"jiushan_seal_altar","xiongli":"xiongli_recover_spear","zhangwei":"zhangwei_read_tablet"}
const KINDS := ["fragment","verdict","vein","stone","head_seal","denglin","spear","shrine","tablet","peak_lock"]
const NIGHT := ["shrine","tablet","peak_lock"]

static func visited(w: Dictionary) -> Array:
	if w.regionId=="jiushan": return w.regions.get("jiushan",{}).get("sealedHeads",[])
	return w.quests.get(IDS.get(w.regionId,""),{}).get("visited",[])

static func active(w: Dictionary, kind: String) -> bool:
	if kind in NIGHT: return not ShanhaiWorldRegions.daylight(w)
	if kind=="spring" and w.regionId=="xiongli": return ShanhaiWorldRegions.season(w)=="甘霖"
	if kind=="chaos_altar": return w.get("ending",{}).get("chaosUnlocked",false) and not w.ending.chaosDefeated
	return true

static func marker_visible(w: Dictionary, mark: Dictionary) -> bool:
	var id: String = mark.site
	if mark.regionId=="zhangwei" and ShanhaiWorldRegions.daylight(w):
		for kind in NIGHT:
			if id.begins_with(kind+"_"): return false
	if mark.regionId=="xiongli" and id.begins_with("spring_"):
		return ShanhaiWorldRegions.climate_at(ShanhaiWorldRegions.absolute_day(w))=="rain"
	return true

static func near(w: Dictionary, kind: String) -> bool:
	for site in E._map(w).sites:
		if site.kind==kind: return site.tile.distance_squared_to(E._pos(w))<=2
	return false

static func definition(w: Dictionary) -> Dictionary:
	return DataDB.world_quest(IDS.get(w.regionId,""))

static func targets(map: Dictionary) -> Array:
	return map.sites.filter(func(s): return s.kind in KINDS and (s.kind!="vein" or s.id=="vein_0"))

static func _track(w: Dictionary, map: Dictionary, task: Dictionary) -> void:
	for site in targets(map):
		if site.id not in visited(w):
			E._mark(w,site,ShanhaiWorldQuest.MARK,site.label)
			return

static func accept(w: Dictionary, town: String) -> Dictionary:
	var q := definition(w)
	if not q or q.startTown!=town or E._pos(w)!=S.tile(DataDB.world_town(town).springPos): return E._no("请前往本域主城听闻阁")
	if q.id in w.quests: return E._no("此卷已接")
	var task := {"regionId":w.regionId,"visited":[],"count":q.objectives[0].count,"progress":0,"completed":false}
	w.quests[q.id] = task
	_track(w,E._map(w),task)
	return E._ok("接下《%s》 · 按 J 查阅朱砂印记"%q.name)

static func interact(w: Dictionary, args: Dictionary) -> Dictionary:
	var q := definition(w)
	if not q: return E._no("此域无此事")
	var map := E._map(w)
	var task: Dictionary = w.quests.get(q.id,{})
	for site in map.sites:
		if site.id!=args.get("id") or site.kind not in KINDS or site.tile.distance_squared_to(E._pos(w))>2: continue
		if site.kind=="vein" and (site.id!="vein_0" or task): return _mine(w,site.id)
		if not active(w,site.kind): return E._no("冰消印隐，请候永夜")
		if not task: return E._no("请先到%s听闻阁接下此卷"%DataDB.world_town(q.startTown).name)
		if task.completed or site.id in visited(w): return E._no("此处已了结")
		var rt: Dictionary = w.regions.get_or_add(w.regionId,{})
		var text: String = site.label
		match site.kind:
			"fragment":
				text = "碑阳 · 盗者开仓，活饥民百户" if site.id=="fragment_0" else "碑阴 · 盗者私藏官粟，反诬守吏"
			"verdict":
				if task.progress<task.count: return E._no("两块残碑尚未集齐")
				var verdict := str(args.get("verdict",""))
				if verdict not in ["mercy","greed"]: return E._no("请择判词")
				rt.verdict = verdict
				rt.karma = 1 if verdict=="mercy" else -1
				w.factionDiscount = 0.20 if rt.karma>0 else 0.05
				text = "护民正名 · 商价八折，穷奇盾 +40" if rt.karma>0 else "纵盗取利 · 商价九五折，开局盾 +40"
			"stone": text = "精卫衔回"+site.label
			"head_seal":
				rt.get_or_add("sealedHeads",[]).append(site.id)
				text = "九台镇毒 · 此峰瘴散，相柳初毒 −1"
			"denglin": text = "邓林生自夸父杖 · 循木纹寻断戟"
			"spear":
				if not task.progress: return E._no("先往夸父杖林寻戟柄")
				text = "蚩尤遗戟重铸 · 可向战魂刑天请战"
			"shrine": text = "衔烛照水 · 神龛指向东岸"
			"tablet":
				if not task.progress: return E._no("请先拜谒西岸神龛")
				text = "不周山缺 · 碑文刻有主峰解印之法"
			"peak_lock":
				if task.progress<2: return E._no("还须依次拜神龛、读残碑")
				rt.peakOpen = true
				text = "主峰冰锁已解 · 昼夜皆可挑战烛龙"
		if site.kind!="head_seal": task.visited.append(site.id)
		task.progress = mini(task.count,visited(w).size())
		E.clear_markers(w,site.id)
		if site.kind=="stone" and task.progress==task.count:
			rt.bridgeTiles = []
			for p in map.bridgeSpan: rt.bridgeTiles.append([p.x,p.y])
			w.get_or_add("markers",{})[ShanhaiWorldQuest.MARK] = {"regionId":"liubo","site":"jingwei_bridge",
				"pos":rt.bridgeTiles[0].duplicate(),"label":"精卫石桥 · 西岸"}
			text = "五色石齐 · 精卫石桥已成，按 J 定位"
		if site.kind=="verdict" or (site.kind!="fragment" and task.progress==task.count):
			_complete(w,q,task)
			return E._ok(text+"　悟点 +%d"%q.rewards[0].insight)
		_track(w,map,task)
		return E._ok(text+"　%d / %d"%[task.progress,task.count])
	return E._no("请靠近目标")

static func _complete(w: Dictionary, q: Dictionary, task: Dictionary) -> void:
	task.completed = true
	w.insight += int(q.rewards[0].insight)

static func _encounter(id: String, vein: Dictionary) -> Dictionary:
	return {"kind":"quest","region_id":"gouwu","enemy_id":vein.enemy,"vein_id":id,"vein_seed":vein.seed,"vein_month":vein.monthKey}

static func _mine(w: Dictionary, id: String) -> Dictionary:
	var veins: Dictionary = w.regions.get_or_add("gouwu",{}).get_or_add("veins",{})
	var key := S.month_key(w)
	if veins.get(id,{}).get("monthKey",0)!=key:
		var seed_val: int = S.stream(w,id).seed
		var rng := {"seed":seed_val}
		var guarded: bool = id=="vein_0" or ShanhaiRng.rand_int(rng,2)==0
		veins[id] = {"monthKey":key,"remaining":DataDB.world_regions.gouwu.veinYield,"seed":seed_val,
			"enemy":ShanhaiRng.pick(rng,["zhuyan","zhujian"]),"status":"ambush" if guarded else "open"}
	var vein: Dictionary = veins[id]
	if vein.remaining<=0: return E._no("本月余矿已尽")
	if vein.status=="ambush":
		var result := E._ok("饥妖伏于矿中 · 击败后收取苍玉")
		result.encounter = _encounter(id,vein)
		return result
	var loot := {"drops":[]}
	harvest(w,id,loot)
	return E._ok(loot.mine)

static func valid_ambush(w: Dictionary, ctx: Dictionary, battle: Dictionary) -> bool:
	if w.regionId!="gouwu" or ctx.get("entity_id",""): return false
	var vein: Dictionary = w.regions.get("gouwu",{}).get("veins",{}).get(ctx.vein_id,{})
	if vein.get("status")!="ambush" or vein.monthKey!=S.month_key(w) or vein.remaining<=0 or battle.enemyId!=vein.enemy: return false
	var expected := _encounter(ctx.vein_id,vein)
	for key in expected:
		if ctx.get(key)!=expected[key]: return false
	for site in E._map(w).sites:
		if site.id==ctx.vein_id and site.kind=="vein": return site.tile.distance_squared_to(E._pos(w))<=2
	return false

# Called only on an economy draft, after validation, in the same commit as battle loot.
static func harvest(w: Dictionary, id: String, result: Dictionary) -> void:
	var vein: Dictionary = w.regions.gouwu.veins[id]
	result.mine = "苍玉 ×%d"%vein.remaining
	for i in int(vein.remaining): E._give(w,{"kind":"materials","id":"green_jade"})
	vein.status = "depleted"
	vein.remaining = 0
	if id!="vein_0": return
	var q := definition(w)
	var task: Dictionary = w.quests[q.id]
	if task.completed: return
	task.visited.append(id)
	task.progress = 1
	_complete(w,q,task)
	w.regions.gouwu.copperGear = true
	E.clear_markers(w,id)
	result.insight += q.rewards[0].insight
	result.mine += "　铜齿归还古匠"
