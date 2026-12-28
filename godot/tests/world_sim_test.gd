extends Node

# Common random numbers. Only the policy varies within a seed.
const W := preload("res://core/world_state.gd")
const B := preload("res://core/battle_bridge.gd")
const E := preload("res://core/world_economy.gd")
const R := preload("res://core/world_regions.gd")
const S := preload("res://core/world_sim.gd")
const STYLES := ["保守刷怪","主线速通","奇遇探索"]
const FIRST_SEED := 73001
var rows := []
var samples := []
var failures := 0
var checks := 0
var w: Dictionary
var map: Dictionary
var town: String
var style: int
var inn := 0
var earned := 0
var wild_turns := []
var pressure := []
var grid := PlayerOverworldBeast.TravelGrid.new()
var reason := ""

func check(ok: bool, msg: String) -> void:
	checks += 1
	if not ok:
		failures += 1
		if failures<15: push_error("%s %s %s %s"%[w.seed,style,w.regionId,msg])

func _ready() -> void:
	SaveManager.begin_test()
	_run.call_deferred()

func _run() -> void:
	var count := 100
	var start := 0
	var out := ""
	for a in OS.get_cmdline_user_args():
		if a=="--baseline":
			# Original M6 tuning, applied only to this no-save process.
			DataDB.enemies.fei_boss.intents[0].damage = 24
			DataDB.enemies.fei_boss.intents[1].damage = 33
			DataDB.enemies.zhulong_boss.hp = 6800
			var scale := {"gouwu":1.45,"liubo":2.1,"jiushan":2.8,"xiongli":3.6}
			for id in scale: DataDB.world_regions[id].enemyHpScale = scale[id]
		if a.begins_with("--count="): count = int(a.get_slice("=",1))
		if a.begins_with("--start="): start = int(a.get_slice("=",1))
		if a.begins_with("--out="): out = a.trim_prefix("--out=")
	if count<=0 or start<0 or start+count>100:
		get_tree().quit(2)
		return
	grid.region = R.GRID
	grid.diagonal_mode = AStarGrid2D.DIAGONAL_MODE_NEVER
	grid.default_estimate_heuristic = AStarGrid2D.HEURISTIC_MANHATTAN
	grid.update()
	for i in range(start,start+count):
		for mode in STYLES.size():
			style = mode
			SaveManager.active_world = {}
			w = W.create_new(mode+1,FIRST_SEED+i)
			reason = ""
			for region in DataDB.world_regions.values():
				if not _domain(region): break
			check(w.seals.size()==7 and w.ending.pendingEnding,"route stopped "+reason)
			if w.ending.pendingEnding and i%10==0: _trials()
		if i%5==0: print("SIM seed ",i," · ",rows.size()," rows · ",Time.get_ticks_msec()," ms")
		await get_tree().process_frame
	for mode in STYLES.size():
		for region in DataDB.world_regions:
			var group := rows.filter(func(r):return r.style==mode and r.region==region)
			if not group: continue
			var wins := group.filter(func(r):return r.won)
			var stalls := group.filter(func(r):return not r.won).map(func(r):return r.reason)
			print("SIM %s %s n=%d clear=%d net=%.1f inn=%.1f perm=%.2f/%.2f cap=%.1f%% first=%.1f%% turns=%.2f days=%.1f retries=%.2f stalls=%s"%[
				STYLES[mode],region,group.size(),wins.size(),avg(group,"gold"),avg(group,"inn"),avg(group,"atk"),avg(group,"shield"),
				100*avg(group,"cap"),100*avg(group,"first"),avg(wins,"turns"),avg(group,"days"),avg(group,"losses"),str(stalls)])
	for level in [1,6,12]:
		var runs := samples.filter(func(r):return r.level==level)
		print("TRIAL ",level," n=",runs.size()," win=",avg(runs,"won")," turns=",avg(runs.filter(func(r):return r.won),"turns"))
	if out:
		var f := FileAccess.open(out,FileAccess.WRITE)
		check(f!=null,"open report")
		if f: f.store_string(JSON.stringify({"runs":rows,"trials":samples}))
	check(rows.size()==count*21,"incomplete matrix")
	var selected := range(start,start+count).filter(func(i):return i%10==0)
	check(samples.size()==selected.size()*9,"incomplete tribulation sample")
	print("WORLD SIM RESULT: %d checks, %d failures"%[checks,failures])
	get_tree().quit(1 if failures else 0)

func avg(group: Array, key: String) -> float:
	var total := 0.
	for r in group: total += float(r[key])
	return total/maxi(1,group.size())

func _travel(to: Vector2i) -> void:
	var start := S.tile(w.pos)
	if start==to: return
	var path := grid.get_id_path(start,to)
	if path.is_empty():
		reason = "地形不通"
		check(false,"unreachable "+str(to))
		return
	for i in range(1,path.size()):
		var p := path[i]
		var cost := W.edge_cost(path[i-1],p,w,grid.context)
		w.pos = [p.x,p.y]
		W.advance_days(w,cost,false)
	if to==map.spawn and town not in w.litTowns:
		w.litTowns.append(town)
		w.litWaypoints.append(town)

func _route_grid() -> void:
	var costs := {}
	grid.state = w
	grid.context = {"terrain":map.terrain,"access":costs}
	for y in 48:
		for x in 48:
			var k: String = map.terrain[y][x]
			if k not in costs: costs[k] = W.can_traverse_tile(w,k,w.regions[w.regionId])
			var at := Vector2i(x,y)
			grid.set_point_solid(at,not costs[k].ok or (k in ["sandbar","ice_bridge"] and not w.features.get("free_flight",false)))
			grid.set_point_weight_scale(at,1. if w.regionId=="guishan" else maxf(1,costs[k].days))

func _buy(action: String, args := {}) -> bool:
	args.town = town
	var tx := E.transact(w,action,args)
	if tx.ok and action=="heal": inn += tx.cost
	if tx.ok and tx.cost<0: earned -= int(tx.cost)
	return tx.ok

func _build() -> void:
	_travel(map.spawn)
	if w.hp<w.maxHp or w.injuryDaysLeft: _buy("heal")
	for id in w.bag.relics.duplicate(): _buy("equip",{"id":id})
	for id in w.bag.parts.duplicate():
		if DataDB.parts[id].tier!="divine": _buy("dismantle",{"id":id,"kind":"parts"})
	for id in ["needle","incise","barter","pivot","echo","inherit","fortune_coin"]:
		if not w.roots.has(id) and w.insight>0 and w.gold>=60: _buy("root",{"id":id})
	if w.regionId=="taishan" and w.gold>=120 and "pick" not in w.deck: _buy("card",{"kind":"cards","id":"pick"})
	# Keep reserves for an inn visit after a failed attempt.
	var reserve := 30+5*int(w.realmTier)
	for axis in [0,2,1]:
		var slots: Array = w.reels[axis].slots
		if slots.size()>3 and w.gold>=reserve+70 and w.get("severed",0)<3:
			_buy("carve",{"axis":axis,"index":1})
		if w.features.get("town_enchant",false) and slots[0].enchant=="none" and w.gold>=reserve+80:
			_buy("enchant",{"axis":axis,"index":0,"id":"crimson_gold"})
	for i in 6:
		var axis := i%3
		var slot: Dictionary = w.reels[axis].slots[0]
		if w.gold>=reserve+40+15*int(slot.get("forged",0)): _buy("forge",{"axis":axis,"index":0})

func _explore() -> void:
	var positions := ShanhaiWorldEvent.positions(w)
	for id in positions:
		if not ShanhaiWorldEvent.available(w,DataDB.world_events[id]): continue
		_travel(positions[id])
		if not _buy("event",{"id":id,"choice":0}): _buy("event",{"id":id,"choice":1})
	for site in map.sites:
		if site.kind not in ["chest_plain","stele"]: continue
		_travel(site.tile)
		_buy("collect",{"id":site.id})
		break

func _farm(n: int) -> void:
	var pool: Array = map.sites.filter(func(s):return s.kind=="wild")
	pool.sort_custom(func(a,b):return map.spawn.distance_squared_to(a.tile)<map.spawn.distance_squared_to(b.tile))
	var rt: Dictionary = w.regions[w.regionId]
	for foe in pool:
		if n<=0: break
		if foe.id in rt.get("clearedEntities",{}): continue
		if w.injuryDaysLeft or w.hp<w.maxHp*.55: _build()
		var pos: Array = rt.get("patrol",{}).get(foe.id,[])
		_travel(S.tile(pos) if pos else foe.tile)
		_battle({"kind":"wild","entity_id":foe.id,"enemy_id":foe.enemy_id})
		n -= 1

func _domain(region: Dictionary) -> bool:
	var start := int(w.gold)
	inn = 0
	earned = 0
	wild_turns = []
	pressure = []
	town = region.towns[0].id
	w.regions.get_or_add(region.id,{})
	map = E._map(w)
	if w.regionId=="taishan": ShanhaiWorldQuest.apply_region_mutations(map,{})
	_route_grid()
	_travel(map.spawn)
	if style==2: _explore()
	_farm([5,1,2][style])
	var losses := 0
	var turns := 0
	var altar: Dictionary = map.sites.filter(func(s):return s.kind=="boss_altar")[0]
	while losses<20:
		_build()
		_travel(map.boss)
		if region.id=="zhangwei": _wait_for_ice()
		turns = _battle({"kind":"boss","entity_id":altar.id,"enemy_id":region.bossId})
		if turns>0: break
		losses += 1
		_farm(2)
	if turns==0: reason = "妖丹不足" if w.gold<20+(w.realmTier-1)*5 else "构筑未过关"
	var cap := W.perm_cap_for_realm(w.realmTier)
	var capped := 0
	var at_limit := 0
	var slots := 0
	var attack := 0.
	var shield := 0.
	for r in w.reels:
		if not r.unlocked: continue
		for slot in r.slots:
			slots += 1
			attack += slot.permAttackBonus
			shield += slot.permShieldBonus
			if slot.permAttackBonus>=cap.x or slot.permShieldBonus>=cap.y: at_limit += 1
			if slot.permAttackBonus>=cap.x and slot.permShieldBonus>=cap.y: capped += 1
			if slot.permAttackBonus>cap.x or slot.permShieldBonus>cap.y: check(false,"permanent growth overflow")
	rows.append({"seed":w.seed,"style":style,"region":region.id,"gold":w.gold-start,"income":earned,"spent":earned+start-w.gold,"inn":inn,
		"wild":wild_turns,"pressure":pressure,
		"cap":float(capped)/slots,"eitherCap":float(at_limit)/slots,"atk":attack/slots,"shield":shield/slots,"won":int(turns>0),
		"first":int(losses==0),"turns":turns,"losses":losses,"days":R.absolute_day(w)-1,"reason":reason})
	if not turns: return false
	var reward: Dictionary = DataDB.boss_ascension(region.bossId)
	var axis := W.AXES.find(reward.moltAxis) if reward.moltAxis!="any" else (0 if region.order==5 else 4)
	var args := {"boss":region.bossId,"branch":reward.divineBranches[style%2].id,"axis":axis,"index":0,"equip":0,"overwrite":true}
	if not _buy("ascend",args):
		reason = "受印失败"
		return false
	check(W.valid_save(w,w.slot),"valid at gate")
	if region.nextRegions:
		_travel(map.gate)
		if not _buy("gate",{"id":region.nextRegions[0]}):
			reason = "界门未开"
			return false
	return true

# The bot only inspects the visible roll, legal neighbouring slots and the same forecast as the UI.
func _slot_value(slot: Dictionary) -> float:
	var p: Dictionary = DataDB.parts[slot.partId]
	var x: float = float(p.baseAttack+slot.permAttackBonus)+.7*(p.baseShield+slot.permShieldBonus)+10*p.addMult
	if slot.enchant=="crimson_gold": x *= 2
	return x+slot.get("divineAttackBonus",0)+slot.get("divineShieldBonus",0)*.6

func _turn(s: Dictionary) -> Dictionary:
	s = B.commit_action(s,{"type":"spin"}).state
	if s.phase!="modify": return s
	if s.enemyId=="zhulong_boss" and s.daylight: s = B.commit_action(s,{"type":"spin"}).state
	var priority := [s.get("frozenAxis",-1),4 if s.enemyId=="yinglong_boss" else -1,1,0,3]
	for j in priority:
		if j<0 or not s.reels[j].unlocked or s.reels[j].locked: continue
		if s.freeLocks==0 and not ShanhaiControls.free_first_lock(s): break
		s = B.commit_action(s,{"type":"lock","reel":j}).state
	for k in 2:
		var card: int = s.hand.find("pick") if "pick" in s.hand else s.hand.find("nudge")
		if card<0 or ShanhaiControls.card_cost(s,card)>s.energy: break
		var best := 3.
		var move := {}
		for j in s.reels.size():
			var r: Dictionary = s.reels[j]
			if not ShanhaiEvaluator.is_available(r): continue
			var here := _slot_value(r.slots[r.currentIndex])
			for d in (range(r.slots.size()) if s.hand[card]=="pick" else [-1,1]):
				var n := posmod(r.currentIndex+d,r.slots.size())
				if r.slots[n].get("tempDisabledTurns",0)>0: continue
				var gain := _slot_value(r.slots[n])-here
				if gain>best:
					best = gain
					move = {"type":"card","index":card,"reel":j,"slot":n,"direction":d}
		if not move: break
		s = B.commit_action(s,move).state
	var p := ShanhaiResolution.preview(s)
	var gather: int = s.hand.find("gather")
	if gather>=0 and s.energy>=ShanhaiControls.card_cost(s,gather) and p.hpDamage<s.enemyHp:
		s = B.commit_action(s,{"type":"card","index":gather,"choice":"shield" if p.clash.loss>0 else "attack"}).state
		p = ShanhaiResolution.preview(s)
	if p.clash.lethal and ShanhaiControls.can_spin(s) and s.enemyId!="zhulong_boss":
		s = B.commit_action(s,{"type":"spin"}).state
	var res := B.commit_action(s,{"type":"attack"})
	if s.enemyId=="zhulong_boss":
		for ev in res.events:
			if ev.type=="strike": pressure.append(ev.result.damage)
	return res.state

func _battle(ctx: Dictionary) -> int:
	var payload := B.pack_battle_payload(w,ctx)
	if not payload:
		check(false,"empty battle "+str(ctx))
		return 0
	var s: Dictionary = payload.battle
	for i in 45:
		if s.get("pendingSpecies")!=null:
			s = B.commit_action(s,{"type":"promote","talent":ShanhaiProgression.offered_talents(s)[0]}).state
		if s.phase in ["won","lost"]: break
		s = _turn(s)
		W.clamp_slot_growth(s)
	if s.phase not in ["won","lost"]:
		check(false,"turn limit "+s.enemyId)
		return 0
	var result := E.settle_battle(w,s,payload.encounter,s.phase=="won")
	check(not result.is_empty(),"battle settlement "+s.enemyId)
	if s.phase=="won":
		earned += int(result.get("gold",0))
		if ctx.kind=="wild": wild_turns.append(s.turn)
	return s.turn if s.phase=="won" else 0

func _wait_for_ice() -> void:
	while R.daylight(w):
		_travel(map.boss+Vector2i.LEFT)
		_travel(map.boss)

func _trials() -> void:
	_travel(map.spawn)
	_buy("heal")
	_travel(map.boss)
	_wait_for_ice()
	var base := w.duplicate(true)
	for level in [1,6,12]:
		w = base.duplicate(true)
		SaveManager.active_world = {}
		check(_buy("ending",{"level":level}),"difficulty")
		var turns := _battle({"kind":"boss","enemy_id":"zhulong_boss"})
		samples.append({"seed":w.seed,"style":style,"level":level,"won":int(turns>0),"turns":turns})
