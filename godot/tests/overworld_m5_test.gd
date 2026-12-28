extends Node

const W := preload("res://core/world_state.gd")
const B := preload("res://core/battle_bridge.gd")
const E := preload("res://core/world_economy.gd")
const A := preload("res://core/world_regions.gd")
const Q := preload("res://core/regional_quest.gd")
const Sim := preload("res://core/world_sim.gd")
const Shots := preload("res://tests/capture_shots.gd")
const MAP := preload("res://scenes/overworld/overworld_scene.tscn")
const BATTLE := preload("res://scenes/battle/battle_scene.tscn")
const BOSSES := {"guishan":"qiongqi_boss","gouwu":"taotie_boss","liubo":"kuiniu_boss"}
var checks := 0
var failures := 0
var capture := false

func _ready() -> void:
	SaveManager.begin_test()
	capture = "--shots" in OS.get_cmdline_user_args() and DisplayServer.get_name()!="headless"
	SaveManager.prefs.merge({"mute":true,"speed":2.0,"simple":false},true)
	AudioDirector.apply_prefs()
	get_tree().create_timer(150,true,false,true).timeout.connect(func(): get_tree().quit(2))
	_run.call_deferred()

func check(ok: bool, msg: String) -> void:
	checks += 1
	if not ok:
		failures += 1
		push_error(msg)

func _run() -> void:
	check(_data(),"catalog completed")
	check(_wind(),"wind completed")
	check(_valley(),"verdict completed")
	check(_mine(),"mine completed")
	check(_tide(),"tides completed")
	check(_bosses(),"boss rules completed")
	check(_route(),"three seals completed")
	check(await _live(),"scene checks completed")
	await Shots.stop_audio()
	print("M5 RESULT: %d checks, %d failures"%[checks,failures])
	get_tree().quit(1 if failures else 0)

func _world(region: String, seed_val := 3802) -> Dictionary:
	SaveManager.begin_test()
	var w := W.create_new(1,seed_val)
	var def := DataDB.world_region(region)
	w.regionId = region
	w.realmTier = def.order
	w.features.town_enchant = true
	w.reels[3].unlocked = def.order>=4
	w.regions[region] = {}
	w.gold = 1000
	w.litTowns.append(def.towns[0].id)
	w.pos = DataDB.world_town(def.towns[0].id).springPos.duplicate()
	return w

func _data() -> bool:
	check(DataDB.enemy_order.size()==23 and DataDB.enemies.qiongqi.hp==650 and DataDB.enemies.taotie.hp==1450,"classic bosses")
	for r in BOSSES:
		var id: String = BOSSES[r]
		var def := DataDB.world_region(r)
		check(id in DataDB.world_enemy_order and id not in DataDB.enemy_order and id==def.bossId,"separate boss "+r)
		check(DataDB.enemies[id].hp==[920,1650,2400][int(def.order)-2] and DataDB.enemy_texture(id)!=null,"art / HP")
		for cue in ["enter","shift","fall"]:
			check(BossDrama.verse(id,cue).length()>6 and BossDrama.verse(id,cue)==DataDB.boss_verses[id][cue],cue)
		var cells := {}
		for spec in DataDB.stack_atlas(r).frames.values():
			for p in spec.slices+[spec.baked]:
				check(p[0]>=0 and p[0]<16 and p[1]>=0 and p[1]<16 and not cells.has(str(p)),"independent UV "+r)
				cells[str(p)] = true
		check(cells.size()>193,"regional art added")
	return true

func _site(map: Dictionary, id: String) -> Dictionary:
	for s in map.sites:
		if s.id==id or s.kind==id: return s
	return {}

func _go(w: Dictionary, site: Dictionary) -> void:
	w.pos = [site.tile.x,site.tile.y]

func _accept(w: Dictionary) -> void:
	var q := Q.definition(w)
	check(E.transact(w,"regional_quest",{"town":q.startTown}).ok and w.markers.has("journal"),"accept "+q.name)
	check(not E.transact(w,"regional_quest",{"town":q.startTown}).ok,"duplicate acceptance blocked")

func _wind() -> bool:
	var w := _world("guishan")
	var map := E._map(w)
	var player := PlayerOverworldBeast.new()
	add_child(player)
	var cam := StackCameraRig.new()
	var p := Vector2i(17,10)
	for y in range(8,14):
		for x in range(13,22): map.terrain[y][x] = "plain"
	w.pos = [p.x,p.y]
	player.configure(w,map,cam)
	for angle in [0,90,135]:
		cam.cam_yaw = deg_to_rad(angle)
		for d in [Vector2i.RIGHT,Vector2i.DOWN,Vector2i.LEFT]:
			var days: int = 2+d.x
			var to: Vector2i = p+d
			check(W.edge_cost(p,to,w,{"terrain":map.terrain})==days,"absolute wind %s · %s"%[angle,d])
			check(player.plan(to)==days,"preview %s · %s"%[angle,d])
			check(player.grid._compute_cost(p,to)==days,"A* edge")
	# Four eastward steps cost 12. Detour above the wind corridor costs 1+4+2.
	check(player.walk_to(p+Vector2i(4,0)) and player.days==7 and player.route[0]==p+Vector2i.UP,"A* avoids headwind")
	var expected := player.days
	while player.route: player.advance(1.)
	check(w.day==1+expected and player.days==0 and player.tile==p+Vector2i(4,0),"actual matches path")
	player.free()
	return true

func _valley() -> bool:
	for choice in ["mercy","greed"]:
		var w := _world("guishan")
		var map := E._map(w)
		_accept(w)
		_go(w,_site(map,"verdict"))
		check(not E.transact(w,"regional",{"id":"verdict_2","verdict":choice}).ok,"two fragments required")
		for site in Q.targets(map):
			_go(w,site)
			var args := {"id":site.id,"verdict":choice}
			check(E.transact(w,"regional",args).ok and not E.transact(w,"regional",args).ok,"one choice "+site.id)
		var good: bool = choice=="mercy"
		var ctx := B.pack_battle_payload(w,{"kind":"boss","enemy_id":"qiongqi_boss"})
		check(w.quests[Q.IDS.guishan].completed and ctx.encounter.env_mods.verdict==choice and ctx.encounter.env_mods.karma==(1 if good else -1),"linked verdict")
		check(ctx.battle.enemyShield==(40 if good else 0) and ctx.battle.shield==(0 if good else 40),"opening alignment")
		check(E.price(100,w.factionDiscount,0,0)==(80 if good else 95) and E.price(100,w.factionDiscount,.6,.7)==50,"price floor")
		check(SaveManager.load_world_slot(1).regions.guishan.verdict==choice,"verdict persisted")
	return true

func _mine() -> bool:
	var w := _world("gouwu")
	var map := E._map(w)
	_accept(w)
	var mine := _site(map,"vein_0")
	_go(w,mine)
	var args := {"id":mine.id}
	var ctx: Dictionary = E.transact(w,"regional",args).encounter
	var virgin := w.duplicate(true)
	check(ctx==E.transact(w,"regional",args).encounter and not w.bag.materials and w.insight==0,"ambush before reward")
	w = SaveManager.load_world_slot(1)
	var payload := B.pack_battle_payload(w,ctx)
	var cards: Array = payload.battle.hand.duplicate()
	var rev: int = w.revision
	check(not E.settle_battle(w,payload.battle,ctx.merged({"vein_seed":-1},true),true) and rev==w.revision,"forged vein denied")
	check(E.settle_battle(w,payload.battle,payload.encounter,false).has("lost_gold") and not w.bag.materials and not w.quests[Q.IDS.gouwu].completed,"loss no reward")
	_go(w,mine)
	check(E.transact(w,"regional",args).encounter==ctx,"retry same seed")
	payload = B.pack_battle_payload(w,ctx)
	check(payload.battle.hand==cards,"same ambush cards after defeat")
	var result := E.settle_battle(w,payload.battle,payload.encounter,true)
	check(result.has("mine") and w.bag.materials.count("green_jade")==3 and w.insight==result.insight and result.insight>=3,"loot and quest commit")
	check(w.quests[Q.IDS.gouwu].completed and w.regions.gouwu.copperGear and w.regions.gouwu.veins.vein_0.remaining==0,"copper gear")
	check(not E.settle_battle(w,payload.battle,payload.encounter,true) and not E.transact(w,"regional",args).ok,"no duplicate")
	check(SaveManager.load_world_slot(1).regions.gouwu.veins==w.regions.gouwu.veins,"durable vein")
	for id in ["vein_1","vein_2"]:
		_go(w,_site(map,id))
		var out := E.transact(w,"regional",{"id":id})
		if out.has("encounter"):
			payload = B.pack_battle_payload(w,out.encounter)
			check(E.settle_battle(w,payload.battle,payload.encounter,true).has("mine"),"optional ambush")
		check(w.regions.gouwu.veins[id].status=="depleted","ordinary vein")
	check(w.bag.materials.count("green_jade")==9,"full yield")
	W.advance_days(w,30)
	_go(w,mine)
	check(E.transact(w,"regional",args).encounter.vein_seed!=ctx.vein_seed,"independent month")
	check(not Q.valid_ambush(w,ctx,payload.battle) and not virgin.regions.gouwu.has("copperGear"),"stale encounter denied")
	return true

func _build_bridge(w: Dictionary) -> void:
	var map := E._map(w)
	_accept(w)
	for site in Q.targets(map):
		_go(w,site)
		var act := {"id":site.id}
		check(E.transact(w,"regional",act).ok and not E.transact(w,"regional",act).ok,"one stone "+site.id)
		check(w.regions.liubo.has("bridgeTiles")==(site.id=="stone_4"),"exactly five")
	check(w.quests[Q.IDS.liubo].completed and not w.eventHistory.has("east_ridge"),"no prerequisite")

func _tide() -> bool:
	var w := _world("liubo")
	var map := E._map(w)
	var p: Vector2i = map.sandbars[4]
	var player := PlayerOverworldBeast.new()
	add_child(player)
	w.day = 5
	w.pos = [p.x-1,p.y]
	player.configure(w,map,StackCameraRig.new())
	check(player.walk_to(p+Vector2i.RIGHT) and not A.high_tide(w),"low tide crossing")
	player.advance(1.)
	check(w.day==6 and A.high_tide(w) and player.route.is_empty() and player.days==0 and player.grid.is_point_solid(p),"flood cancels path")
	check(player.tile==Sim.tile(w.pos) and player.tile==p+Vector2i.UP*2 and player.point==player.camera.tile_to_world(player.tile),"nearest dry land, no days")
	check(E.landing(w,map,p)==player.tile and not player.walk_to(p),"high tide landing")
	player.free()
	w.pos = [map.spawn.x,map.spawn.y]
	check(E.transact(w,"rest",{"town":"liubo_harbor","days":5}).ok and w.day==11 and not A.high_tide(w),"rest recedes")
	check(E.landing(w,map,p)==p,"low tide landing")
	w.day = 30
	W.advance_days(w,1)
	check(w.month==2 and w.day==1 and not A.high_tide(w),"month rollover")
	for site in map.sites:
		if site.kind in ["wild","elite"]: w.regions.liubo.get_or_add("clearedEntities",{})[site.id] = true
	W.advance_days(w,35)
	check(w.day==6 and A.high_tide(w) and w.regions.liubo.spawnPoints.size()==17,"month then five days")
	for pos in w.regions.liubo.spawnPoints.values():
		var t := Sim.tile(pos)
		check(t not in map.sandbars and t not in map.bridgeSpan and W.can_traverse_tile(w,map.terrain[t.y][t.x],{}).ok,"stable bank respawn")
	for seed_val in range(30):
		var test := _world("liubo",seed_val)
		var area := E._map(test)
		check(area.bridgeSpan.size()==9 and area.sandbars.size()==9,"bay width")
		for bar in area.sandbars:
			test.day = 5
			test.pos = [bar.x,bar.y]
			var events := W.advance_days(test,1,false)
			check(events.any(func(e): return e.type=="shore") and test.day==6 and test.pos!=[bar.x,bar.y],"shore escape")
		var long := _world("liubo",seed_val)
		long.pos = [area.sandbars[4].x,area.sandbars[4].y]
		var daily := long.duplicate(true)
		W.advance_days(long,36,false)
		for i in 36: W.advance_days(daily,1,false)
		check(long==daily,"daily and bulk tides")
	w = _world("liubo")
	_build_bridge(w)
	var saved: Dictionary = JSON.parse_string(JSON.stringify(SaveManager.load_world_slot(1)))
	check(W.valid_save(saved,1) and E.transact(saved,"track",{"id":"jingwei_bridge","label":"精卫石桥"}).ok,"bridge location after JSON")
	var damaged := saved.duplicate(true)
	damaged.quests[Q.IDS.liubo].visited = null
	check(not W.valid_save(damaged,1),"reject corrupt quest")
	damaged = saved.duplicate(true)
	damaged.regions.liubo.bridgeTiles[0] = [-1,48]
	check(not W.valid_save(damaged,1),"reject corrupt bridge")
	var rebuilt := E._map(saved)
	for t in rebuilt.bridgeSpan:
		check(rebuilt.terrain[t.y][t.x]=="bridge" and t in saved.regions.liubo.bridgeTiles.map(Sim.tile),"exact bridge restored")
		check(rebuilt.terrain[t.y+1][t.x]=="water" and not W.can_traverse_tile(saved,"water",{"bridge":true}).ok,"no blanket water bypass")
	var linked := _world("liubo")
	linked.causality.east_ridge = {"status":"pending","source":"jingwei_sea","targetRegion":"liubo"}
	linked.eventHistory.jingwei_sea = {"choice":0,"monthKey":1,"regionId":"taishan"}
	var at: Vector2i = ShanhaiWorldEvent.positions(linked).east_ridge
	linked.pos = [at.x,at.y]
	var choice := {"id":"east_ridge","choice":1}
	check(E.transact(linked,"event",choice).ok and not E.transact(linked,"event",choice).ok,"optional clue once")
	check(linked.bag.materials.count("sea_gem")==1 and not linked.regions.liubo.has("bridgeTiles"),"east ridge bonus is separate")
	return true
func _strike(state: Dictionary) -> Dictionary:
	state.phase = "modify"
	var before := state.duplicate(true)
	var projected := ShanhaiResolution.preview(state)
	check(before==state,"pure preview")
	var result := ShanhaiCombatReducer.reduce(state,{"type":"attack"})
	var strike: Dictionary = result.events.filter(func(e): return e.type=="strike")[0].result
	check(projected==strike,"preview equals receipt")
	check(result.state.enemyHp==maxi(0,before.enemyHp-strike.hpDamage),"actual enemy HP")
	check(result.state.hp==strike.clash.hpAfter,"actual player HP")
	return result

func _lineup(s: Dictionary, parts: Array) -> void:
	for i in parts.size():
		s.reels[i].currentIndex = 0
		s.reels[i].slots[0].partId = parts[i]

func _state(r: String) -> Dictionary:
	var s: Dictionary = B.pack_battle_payload(_world(r),{"kind":"boss","enemy_id":BOSSES[r]}).battle
	s.maxHp = 2000
	s.hp = s.maxHp
	return s

func _bosses() -> bool:
	var s := _state("guishan")
	for parts in [["tiger","sheep","claw"],["face","turtle","feather"],["ghost","horse","fish"]]:
		_lineup(s,parts)
		var classic := s.merged({"enemyId":"qiongqi"},true)
		var p := ShanhaiResolution.preview(s)
		var c := ShanhaiResolution.preview(classic)
		check(c.xMult==p.xMult and c.damage==p.damage and c.hpDamage==p.hpDamage,"classic judgment parity")
		if parts[0]=="tiger": check(p.formation.kind=="pure" and p.hpDamage==p.damage-floori(p.damage*.4),"pure adds enemy guard")
		else: check(is_equal_approx(p.xMult,1.8*p.clash.factor),"mixed or eldritch")
	s.stage = 2
	s.shiftTurn = 1
	s.enemyHp = 460
	s.enemyShield = 5000
	s.reels[1].locked = true
	for turn in range(2,8):
		s.turn = turn
		var after: Dictionary = _strike(s).state
		for i in 5:
			check(after.reels[i].currentIndex==int(turn%2==1 and i in [0,2]),"gale shifts eligible axes %d / %d"%[turn,i])
	s = _state("gouwu")
	s.reels[0].locked = true
	s.enemyShield = 5000
	var once: Dictionary = _strike(s).state
	check(once.captive.is_empty(),"first lock")
	once.reels[0].locked = true
	var twice: Dictionary = _strike(once).state
	var uid: String = twice.reels[0].slots[0].uid
	check(twice.captive[uid]==250 and twice.reels[0].slots[0].tempDisabledTurns>0,"second lock swallowed")
	ShanhaiBosses.finish_locks(twice,249,[])
	check(twice.captive[uid]==1,"249 not enough")
	ShanhaiBosses.finish_locks(twice,1,[])
	check(twice.captive.is_empty() and not twice.reels[0].slots[0].has("tempDisabledTurns"),"exact release")
	s.stage = 2
	s.enemyHp = 825
	s.spell.shield = 80
	s.reels[0].locked = false
	var devour := ShanhaiResolution.preview(s)
	check(devour.shield==0 and devour.consumedShield>=80 and devour.clash.incoming==s.intent.attack+int(devour.consumedShield)/2,"devour player guard")
	_strike(s)
	s = _state("liubo")
	s.enemyShield = 10000
	var first: Dictionary = _strike(s).state
	check(first.enemyShield==ShanhaiResolution.preview(s).enemyShieldAfter+96,"odd shield")
	var bolts := ShanhaiResolution.preview(first)
	first.reels[3].locked = true
	var safe := ShanhaiResolution.preview(first)
	check(bolts.clash.volleys==1 and safe.clash.volleys==0 and safe.clash.incoming+36==bolts.clash.incoming,"wing cancels entire volley")
	_strike(first)
	s.stage = 2
	s.enemyHp = 1200
	s.drumStacks = 0
	ShanhaiSetup.set_intent(s)
	for i in 3:
		s.crossTurn.elementChain = ["earth"] if i==1 else []
		var beat := ShanhaiResolution.preview(s)
		check(beat.drumAfter==(i+1)%3 and beat.clash.incoming==s.intent.attack+(72 if i==2 else 0),"drum %d"%i)
		s = _strike(s).state
		check(s.drumStacks==beat.drumAfter and s.intent.shield==0,"drum committed once")
	check(s.pendingSpecies!=null,"repeated lineup ready to promote")
	s = ShanhaiCombatReducer.reduce(s,{"type":"promote","talent":ShanhaiProgression.offered_talents(s)[0],"name":"云行"}).state
	s.drumStacks = 2
	_lineup(s,["fox","serpent","bone"])
	check(ShanhaiResolution.preview(s).formation.kind=="cycle" and _strike(s).state.drumStacks==1,"cycle weakens drum")
	_lineup(s,["face","sheep","claw"])
	s.enemyShield = 0
	var p := ShanhaiResolution.preview(s)
	check(p.formation.kind=="spirit" and p.stunned and p.clash.incoming==0 and p.drumAfter==0,"ancient spirit shatters")
	_lineup(s,["tiger","sheep","claw"])
	var sig := ShanhaiEvaluator.signature(s.reels.slice(0,3))
	check(s.customSpecies[sig].isPromoted,"earned custom spirit")
	p = ShanhaiResolution.preview(s)
	check(p.formation.kind=="custom" and p.stunned and p.drumAfter==0 and p.clash.incoming==0,"custom spirit shatters")
	var next: Dictionary = _strike(s).state
	next.customSpecies.clear()
	check(next.drumStacks==0 and ShanhaiResolution.preview(next).clash.incoming>0,"one turn only")
	s = _state("guishan")
	_lineup(s,["tiger","qiongqiHide","claw"])
	check(ShanhaiResolution.resolve_attack(s).next.locks==1,"hide grants pin")
	_lineup(s,["taotieMaw","sheep","claw"])
	var base := ShanhaiResolution.preview(s)
	s.spell.shield = 50
	p = ShanhaiResolution.preview(s)
	check(is_equal_approx(p.mult-base.mult,3.) and p.baseShield==base.baseShield,"maw converts shield")
	_lineup(s,["tiger","sheep","kuiniuDrum"])
	s.enemyShield = 99999
	p = ShanhaiResolution.preview(s)
	check(p.trueDamage==floori(p.shield*.6) and p.hpDamage==p.trueDamage and p.hpDamage>0,"thunder bypasses armour")
	_strike(s)
	return true

# A legal specialist build. All three fights use real spins, the ordinary damage
# formula and the same persistent reels without setting damage or enemy HP.
func _prepare(w: Dictionary) -> void:
	w.spirits.taotie = {"level":3,"uses":0}
	w.relics = ["scroll","xuanyuan"]
	for axis in 3:
		var r: Dictionary = w.reels[axis]
		r.slots.resize(3)
		for sl in r.slots:
			sl.partId = ["face","sheep","claw"][axis]
			sl.permAttackBonus = 12
			sl.permShieldBonus = 8
			sl.enchant = "thunder_seal"
	check(W.valid_save(w,1),"legal three-slot specialist")

func _route() -> bool:
	var w := _world("guishan",1101)
	w.seals.append("seal_taishan")
	_prepare(w)
	for region in BOSSES:
		var id: String = BOSSES[region]
		var map := E._map(w)
		var altar := _site(map,"boss_altar")
		check(w.regionId==region and altar.enemy_id==id and w.reels[3].unlocked==(region=="liubo"),"real regional altar")
		_go(w,altar)
		var payload := B.pack_battle_payload(w,{"kind":"boss","enemy_id":id,"entity_id":altar.id})
		check(payload.encounter.kind=="boss" and payload.battle.enemyId==id,"no proxy")
		var s: Dictionary = ShanhaiCombatReducer.reduce(payload.battle,{"type":"spin"}).state
		check(s.phase=="modify","first spin")
		var shift := _strike(s)
		s = shift.state
		check(s.enemyHp==int(s.enemyMaxHp)/2 and s.stage==2 and shift.events.any(func(e):return e.type=="stage"),"phase gate "+id)
		for i in 8:
			if s.phase in ["won","lost"]: break
			s = ShanhaiCombatReducer.reduce(s,{"type":"spin"}).state
			check(s.phase=="modify","follow-up spin")
			s = _strike(s).state
		print("M5 ",id," · ",s.phase," · turn ",s.turn," · HP ",s.hp)
		if s.phase!="won": return false
		check(s.phase=="won" and E.settle_battle(w,s,payload.encounter,true).pending_boss_ascension==id,"actual victory")
		w = SaveManager.load_world_slot(1)
		var reward := DataDB.boss_ascension(id)
		var axis := W.AXES.find(reward.moltAxis)
		var equip := W.AXES.find(DataDB.parts[reward.bossPartId].axis)
		var args := {"boss":id,"axis":axis,"index":0,"branch":reward.divineBranches[0].id,"equip":0}
		SceneRouter.current_payload = {"world_slot":1}
		var scene := MAP.instantiate() as OverworldScene
		add_child(scene)
		var panel := scene.hud.modal as BossAscensionModal
		check(panel and panel.axis==axis and axis!=equip and w.pending_boss_ascension==id,"split reward "+id)
		panel._choose("equip",0)
		check(not panel.confirm.disabled and panel.pending.args.branch==args.branch,"live reward preview")
		panel.confirm.pressed.emit()
		check(not scene.hud.modal and scene.world.reels[3].unlocked==(region!="guishan"),"live grant")
		if region=="gouwu":
			var passable := 0
			for y in 48:
				for x in 48:
					if scene.map.terrain[y][x]=="shallow_cliff" and not scene.player.grid.is_point_solid(Vector2i(x,y)): passable += 1
			check(passable>0,"wing refreshes actual cliffs immediately")
		scene.free()
		w = SaveManager.load_world_slot(1)
		check(not E.transact(w,"ascend",args).ok and w.reels[axis].slots[0].divineSourceBoss==id and w.reels[equip].slots[0].partId==reward.bossPartId,"one durable grant")
		check(w.realmTier==reward.nextRealm and DataDB.world_region(region).sealId in w.seals,"seal and realm")
		check(W.can_traverse_tile(w,"shallow_cliff",{}).ok==(w.realmTier>=4) and not w.reels[4].unlocked,"wing permission")
		if region=="guishan": check(w.features.town_auction and w.features.ghost_market,"auction and market unlock")
		if region=="liubo": _enchant(w)
		else:
			var part: String = ["face","sheep","claw"][equip]
			check(part in w.bag.parts and W.transfer_slot_essence(w,equip,0,part,45),"re-equip core trio")
		w.pos = [2,24]
		var next: String = DataDB.world_region(region).nextRegions[0]
		check(E.transact(w,"gate",{"id":next}).ok,"gate "+next)
		w = SaveManager.load_world_slot(1)
		check(w.regionId==next and w.reels[3].unlocked==(w.realmTier>=4),"gate persisted")
		var json: Dictionary = JSON.parse_string(JSON.stringify(w,"",true,true))
		check(W.valid_save(json,1) and json.reels[axis].slots[0].divineSourceBoss==id,"real JSON round trip")
		w = json
	check(w.regionId=="jiushan" and w.features.double_enchant and w.seals.size()==4,"into region 5")
	return true

func _enchant(w: Dictionary) -> void:
	var town := DataDB.world_town("liubo_harbor")
	w.pos = town.springPos.duplicate()
	w.litTowns.append(town.id)
	var a := {"town":town.id,"axis":1,"index":1,"id":"taichu_ink"}
	check(E.transact(w,"enchant",a).ok,"main seal")
	a.extra = true
	a.id = "crimson_gold"
	check(E.transact(w,"enchant",a).ok,"second seal")
	for i in [1,2]:
		if i==2:
			w.reels[1].slots[i].enchant = "taichu_ink"
			w.reels[1].slots[i].extraEnchant = "crimson_gold"
		a.index = i
		a.id = "soul_jade"
		var before := w.duplicate(true)
		for extra in [true,false]:
			a.extra = extra
			check(not E.transact(w,"enchant",a).ok and before==w,"never add third seal")
func _shot(id: String) -> void:
	if not capture: return
	for i in 3: await get_tree().process_frame
	RenderingServer.force_draw(false)
	var img := get_viewport().get_texture().get_image()
	if img.get_format() in [Image.FORMAT_RGBAH,Image.FORMAT_RGBH,Image.FORMAT_RGBAF,Image.FORMAT_RGBF]:
		img.convert(Image.FORMAT_RGBA8)
		img.linear_to_srgb()
	var path := "/tmp/godot_home/m5-"+id+".png"
	check(img.save_png(path)==OK,path)
	print("Captured ",path," ",img.get_size())

func _live() -> bool:
	var old := _world("liubo")
	var map_old := E._map(old)
	old.day = 6
	old.pos = [map_old.sandbars[3].x,map_old.sandbars[3].y]
	check(SaveManager.save_world_slot(1,old),"old shoal save")
	SceneRouter.current_payload = {"world_slot":1}
	var rescue := MAP.instantiate() as OverworldScene
	add_child(rescue)
	check(rescue.player.tile not in rescue.map.sandbars and rescue.world.day==6 and SaveManager.load_world_slot(1).pos==rescue.world.pos,"reload on dry land")
	rescue.free()
	var open := _world("liubo")
	_accept(open)
	var stones := Q.targets(E._map(open))
	for i in 4:
		_go(open,stones[i])
		check(E.transact(open,"regional",{"id":stones[i].id}).ok,"live bridge setup")
	_go(open,stones[4])
	check(SaveManager.save_world_slot(1,open),"save before final stone")
	var shore := MAP.instantiate() as OverworldScene
	add_child(shore)
	check(shore.map.bridgeSpan.all(shore.player.grid.is_point_solid),"no bridge before fifth")
	shore.entities.interact(stones[4])
	check(shore.world.quests[Q.IDS.liubo].completed and shore.map.bridgeSpan.all(func(t):return not shore.player.grid.is_point_solid(t)),"collecting fifth stone updates live map")
	shore.free()
	for r in ["guishan","gouwu","liubo"]:
		var w := _world(r)
		if r=="liubo":
			_build_bridge(w)
			w.day = 6
			w.pos = w.regions.liubo.bridgeTiles[4].duplicate()
		elif r=="gouwu":
			var map := E._map(w)
			var ore: Vector2i = _site(map,"vein_0").tile
			for dir in [Vector2i(2,2),Vector2i(2,1),Vector2i(1,1),Vector2i.RIGHT]:
				var dest: Vector2i = ore+dir
				if W.can_traverse_tile(w,map.terrain[dest.y][dest.x],{}).ok:
					w.pos = [dest.x,dest.y]
					break
		check(SaveManager.save_world_slot(1,JSON.parse_string(JSON.stringify(w,"",true,true))),"save for scene")
		SceneRouter.current_payload = {"world_slot":1}
		var scene := MAP.instantiate() as OverworldScene
		add_child(scene)
		scene.set_quality(InkDepth.Quality.HIGH)
		scene.forced_quality = InkDepth.Quality.HIGH
		scene.camera.cam_yaw = -.42 if r=="liubo" else -.38
		scene.camera.cam_zoom = 1.42 if r=="liubo" else 1.6
		scene.fog.reveal(scene.player.tile,11)
		scene._sync_view()
		await get_tree().process_frame
		scene._action("journal")
		check(scene.hud.modal is QuestLogPanel and scene.hud.modal.find_children("*","Label",true,false).any(func(l): return l.text==Q.definition(w).name),"regional journal "+r)
		scene.hud.close()
		if r=="guishan":
			scene.open_town("guishan_pass")
			scene.hud.modal.navigate("tavern",3)
			check(scene.hud.modal.find_children("*","Button",true,false).any(func(b):return "接下委托" in b.text),"local tavern")
			scene.hud.close()
		if r=="liubo":
			check(scene.ground.high_tide and scene.map.bridgeSpan.all(func(t): return not scene.player.grid.is_point_solid(t)),"bridge live access")
			check(scene.renderer.chunks.values().reduce(func(n,c):return n+c.filter(func(p):return p.type=="stone_bridge").size(),0)==9,"nine stacked bridge tiles")
			await _shot("bridge")
		if r=="gouwu": await _shot("gouwu")
		scene.queue_free()
		await get_tree().process_frame
	var w := _world("liubo")
	_prepare(w)
	w.spirits.taotie.level = 5
	SaveManager.save_world_slot(1,w)
	var payload := B.pack_battle_payload(w,{"kind":"boss","enemy_id":"kuiniu_boss"})
	payload.skip_intro = true
	payload.battle = ShanhaiCombatReducer.reduce(payload.battle,{"type":"spin"}).state
	payload.journey_compat.battle = payload.battle
	SceneRouter.current_payload = payload
	var bs := BATTLE.instantiate() as BattleScene
	add_child(bs)
	await get_tree().process_frame
	bs.vfx.quality = InkDepth.Quality.HIGH
	SaveManager.prefs.merge({"simple":false,"speed":1.0 if capture else 2.0},true)
	bs._on_attack()
	var drama := false
	var fx := false
	while bs.director.busy:
		if bs.boss_drama.visible: drama = bs.boss_drama._verse_lbl.text==BossDrama.verse("kuiniu_boss","shift")
		if bs.boss_fx.visible and bs.boss_fx._time>=.65 and not fx:
			fx = "苍皮战鼓" in bs.boss_fx._caption
			await _shot("kuiniu")
		await get_tree().process_frame
	check(drama and fx and bs.state.stage==2 and bs.enemy_hp_lbl.text=="1200/2400","live verse and drum effect")
	bs.queue_free()
	await get_tree().process_frame
	return true
