extends Node

const W := preload("res://core/world_state.gd")
const B := preload("res://core/battle_bridge.gd")
const E := preload("res://core/world_economy.gd")
const A := preload("res://core/world_regions.gd")
const Q := preload("res://core/regional_quest.gd")
const F := preload("res://core/world_bosses.gd")
const Shots := preload("res://tests/capture_shots.gd")
const MAP := preload("res://scenes/overworld/overworld_scene.tscn")
const BATTLE := preload("res://scenes/battle/battle_scene.tscn")
const RELICS := ["xiangliuCrown","qiongqiHide","kuiniuDrum","yinglongWing","zhulongEye"]
const CHAOS := {"kind":"quest","challenge_id":"chaos","enemy_id":"chaos","entity_id":"chaos_altar_3"}
var checks := 0
var failures := 0
var capture := false

func _ready() -> void:
	SaveManager.begin_test()
	capture = "--shots" in OS.get_cmdline_user_args() and DisplayServer.get_name()!="headless"
	SaveManager.prefs.merge({"mute":true,"speed":2.0,"simple":false},true)
	AudioDirector.apply_prefs()
	get_tree().create_timer(140,true,false,true).timeout.connect(func(): get_tree().quit(2))
	_run.call_deferred()

func check(ok: bool, msg: String) -> void:
	checks += 1
	if not ok:
		failures += 1
		if failures<=25: push_error(msg)

func _run() -> void:
	check(_catalog(),"catalog completed")
	check(_marsh(),"nine peaks completed")
	check(_climate(),"climate and spar completed")
	check(_ice(),"polar crossing completed")
	check(_combat(),"boss rules completed")
	check(_recipe(),"true spirit completed")
	check(await _route(),"three domains, ending and secret challenge completed")
	check(await _live(),"live scenes completed")
	check(await _polar_ui(),"polar battle scene completed")
	await Shots.stop_audio()
	print("M6 RESULT: %d checks, %d failures"%[checks,failures])
	get_tree().quit(1 if failures else 0)

func fresh(region: String, seed_val := 3812) -> Dictionary:
	SaveManager.begin_test()
	var w := W.create_new(1,seed_val)
	var def := DataDB.world_region(region)
	w.regionId = region
	w.realmTier = def.order
	w.reels[3].unlocked = true
	w.reels[4].unlocked = def.order>=6
	w.regions[region] = {}
	w.gold = 1000
	w.litTowns.append(def.towns[0].id)
	w.pos = DataDB.world_town(def.towns[0].id).springPos.duplicate()
	return w

func site(map: Dictionary, kind: String) -> Dictionary:
	return map.sites.filter(func(s): return s.kind==kind)[0]

func go(w: Dictionary, p: Vector2i) -> void:
	w.pos = [p.x,p.y]

func boss(w: Dictionary) -> Dictionary:
	return B.pack_battle_payload(w,{"kind":"boss","enemy_id":DataDB.world_region(w.regionId).bossId})

func scene_for(w: Dictionary) -> OverworldScene:
	check(SaveManager.save_world_slot(1,w),"save for scene")
	SceneRouter.current_payload = {"world_slot":1}
	var v := MAP.instantiate() as OverworldScene
	add_child(v)
	return v

func accept(w: Dictionary) -> void:
	var id := Q.definition(w).startTown as String
	w.pos = DataDB.world_town(id).springPos.duplicate()
	check(E.transact(w,"regional_quest",{"town":id}).ok,"accepted "+id)

func interact(w: Dictionary, target: Dictionary, expected := true) -> void:
	go(w,target.tile)
	var before := w.duplicate(true)
	var args := {"id":target.id}
	var quote := E.transact(w,"regional",args,true)
	check(quote.ok==expected and w==before,"pure quote "+target.id+" "+quote.message)
	var result := E.transact(w,"regional",args)
	check(result.ok==expected and (expected or w==before),"regional "+target.id)

func _catalog() -> bool:
	check(DataDB.recipe_order.size()==10 and DataDB.world_recipe_order==["zhuyin_true"],"separate recipes")
	check(DataDB.enemy_order.size()==23 and DataDB.world_enemy_order.size()==7,"separate boss roster")
	check(CodexScene.recipe_rows({}).size()==10 and CodexScene.recipe_rows({"worldRecipes":["zhuyin_true"]}).size()==11,"codex isolation")
	for id in F.IDS:
		check(id in DataDB.world_enemy_order and id not in DataDB.enemy_order and DataDB.enemy_texture(id)!=null,"boss art "+id)
		for cue in ["enter","shift","fall"]:
			check(BossDrama.verse(id,cue)==DataDB.boss_verses[id][cue] and BossDrama.verse(id,cue).length()>6,"verse "+id+cue)
		if id!="yinglong_boss": check(BossDrama.verse(id,"final")==DataDB.boss_verses[id].final,"last verse")
	for region in ["jiushan","xiongli","zhangwei"]:
		var tex := DataDB.stack_texture(region).get_image()
		var used := {}
		for spec in DataDB.stack_atlas(region).frames.values():
			for uv in spec.slices+[spec.baked]:
				var cell := Vector2i(uv[0],uv[1])
				var rect := Rect2i(cell*128,Vector2i(128,128))
				check(not used.has(cell) and Rect2i(0,0,2048,2048).encloses(rect),"independent UV")
				var bounds := tex.get_region(rect).get_used_rect()
				check(bounds.has_area() and Rect2i(4,4,120,120).encloses(bounds),"baked bounds")
				used[cell] = true
		check(used.size()>193,"regional stack "+region)
	var w := fresh("jiushan")
	w.erase("ending")
	check(SaveManager.save_world_slot(1,w) and SaveManager.load_world_slot(1).ending==W.ENDING,"M5 slot migration")
	w.ending = W.ENDING.duplicate()
	w.ending.tribulationLevel = 13
	check(not SaveManager.save_world_slot(1,w),"invalid difficulty rejected")
	return true

func _marsh() -> bool:
	var w := fresh("jiushan")
	var map := E._map(w)
	var original: Array = map.sites.duplicate(true)
	var targets := Q.targets(map)
	accept(w)
	check(targets.size()==9 and boss(w).battle.poisonStacks==9,"nine unsealed peaks")
	var union := {}
	for i in 9:
		var altar: Dictionary = targets[(i*5)%9]
		interact(w,altar)
		interact(w,altar,false)
		var ctx := boss(w)
		check(ctx.encounter.env_mods.poison_stacks==8-i and ctx.battle.poisonStacks==8-i,"poison reduction")
		var rt: Dictionary = w.regions.jiushan
		check(rt.sealedHeads.size()==i+1 and not rt.has("purifiedTiles"),"only stable IDs")
		var changed := ShanhaiWorldQuest.apply_region_mutations(map,rt)
		for p in changed:
			check(altar.tile.distance_squared_to(p)<=16 and not union.has(p) and map.terrain[p.y][p.x]!="hazard","disjoint delta")
			union[p] = true
		check(map.purifiedTiles==union and map.sites==original,"union and RNG")
		var saved: Dictionary = JSON.parse_string(JSON.stringify(SaveManager.load_world_slot(1),"",true,true))
		var rebuilt := E._map(saved)
		check(W.valid_save(saved,1) and rebuilt.terrain==map.terrain and rebuilt.purifiedTiles==union,"marsh deterministic reload")
	check(w.quests[Q.IDS.jiushan].completed and w.insight==5,"nine altars reward")
	w.regions.jiushan.sealedHeads[0] = w.regions.jiushan.sealedHeads[1]
	check(not W.valid_save(w,1),"duplicate altar rejected")
	return true

func _climate() -> bool:
	var w := fresh("xiongli")
	for d in range(1,62):
		check(A.climate_at(d)==("drought" if (d-1)/10%2==0 else "rain"),"day %d"%d)
	var spring := site(E._map(w),"spring")
	go(w,spring.tile)
	w.regions.xiongli.revealedHidden = {spring.id:true}
	check(not E.transact(w,"collect",{"id":spring.id}).ok and boss(w).battle.climate=="fire","spring sealed in drought")
	accept(w)
	for i in 2: check(E.transact(w,"rest",{"town":"xiongli_city","days":5}).ok,"rest")
	go(w,spring.tile)
	check(w.day==11 and E.transact(w,"collect",{"id":spring.id}).ok and boss(w).battle.climate=="water","rain opens spring")
	var after := w.duplicate(true)
	W.advance_days(w,51,false)
	for i in 51: W.advance_days(after,1,false)
	check(w==after and A.season(w)=="大旱","months equal")
	var map := E._map(w)
	interact(w,site(map,"spear"),false)
	interact(w,site(map,"denglin"))
	interact(w,site(map,"spear"))
	check(w.quests[Q.IDS.xiongli].completed and not w.features.has("weather_seal"),"optional soul")
	var ctx := {"kind":"spar","enemy_id":"xingtian","challenge_id":"war_soul"}
	check(not B.pack_battle_payload(w,ctx),"spar must be nearby")
	go(w,site(map,"soul").tile)
	for won in [false,true,true]:
		var p := B.pack_battle_payload(w,ctx)
		var original := w.duplicate(true)
		p.battle.hp = 1 if won else 0
		p.battle.phase = "won" if won else "lost"
		var loot := E.settle_battle(w,p.battle,p.encounter,won)
		check(loot.has("warSoul") and w.hp==original.hp and w.gold==original.gold and w.wins==original.wins and w.reels==original.reels and w.features.has("weather_seal")==won,"nonlethal spar")
		check(not E.settle_battle(w,p.battle,p.encounter,won),"no duplicate")
	check(ShanhaiResolution.preview(boss(w).battle).forceRain,"seal grants opening rain")
	w.features.free_flight = true
	for kind in ["mountain","red_water","water","hazard","forest","sandbar","hill","shallow_cliff"]:
		check(W.can_traverse_tile(w,kind,{}).days==1,"flying "+kind)
	w.realmTier = 7
	w.pos = [2,24]
	check(not E.transact(w,"gate",{"id":"zhangwei"}).ok,"flight never grants seal")
	return true

func _ice() -> bool:
	for flying in [false,true]:
		for seed_val in 12:
			var w := fresh("zhangwei",seed_val)
			w.features.free_flight = flying
			w.day = 20
			w.hp = 3 if seed_val%2 else 61
			var hp: int = w.hp
			var map := E._map(w)
			check(map.iceBridgeTiles.size()==9 and not A.daylight(w),"ice ready")
			var p: Vector2i = map.bridgeSpan[4]
			var pos := p+Vector2i.LEFT
			go(w,pos)
			var mover := PlayerOverworldBeast.new()
			add_child(mover)
			mover.configure(w,map,StackCameraRig.new())
			check(mover.walk_to(p+Vector2i.RIGHT) and mover.days==2,"ice crossing")
			mover.advance(1.)
			check(w.day==21 and A.daylight(w) and map.iceBridgeTiles.is_empty(),"dawn")
			check(w.hp==(hp if flying else maxi(1,hp-5)) and mover.tile==ShanhaiWorldSim.tile(w.pos),"health floor")
			if flying:
				check(mover.tile==p and mover.route.size()==1 and not mover.grid.is_point_solid(p),"hover exemption")
			else:
				check(mover.tile==A.landing(w,map,p,true) and mover.route.is_empty() and mover.grid.is_point_solid(p) and mover.tile!=p,"zero day refuge")
			mover.free()
	var w := fresh("zhangwei")
	w.features.free_flight = true
	accept(w)
	var map := E._map(w)
	for target in Q.targets(map):
		check(not Q.active(w,target.kind),"day hides mechanism even when flying")
		check(not ShanhaiWorldSim.track(w,target.id,target.label).ok and not Q.marker_visible(w,{"regionId":w.regionId,"site":target.id}),"day hides marker")
		interact(w,target,false)
	W.advance_days(w,10,false)
	for target in Q.targets(map):
		check(Q.active(w,target.kind) and Q.marker_visible(w,{"regionId":w.regionId,"site":target.id}),"night reveals mechanism")
		interact(w,target)
	check(w.quests[Q.IDS.zhangwei].completed and w.regions.zhangwei.peakOpen,"opened peak")
	check(not B.pack_battle_payload(w,CHAOS),"secret still locked")
	return true

func lineup(s: Dictionary, parts: Array) -> void:
	for i in parts.size():
		s.reels[i].currentIndex = 0
		s.reels[i].slots[0].partId = parts[i]

func strike(s: Dictionary) -> Dictionary:
	var snapshot := s.duplicate(true)
	var p := ShanhaiResolution.preview(s)
	var res := B.commit_action(s,{"type":"attack"})
	check(snapshot==s and res.changed,"strike input immutable")
	var hit: Dictionary = res.events.filter(func(e):return e.type=="strike")[0].result
	check(hit==p,"forecast equals committed strike")
	check(res.state.enemyHp==maxi(0,s.enemyHp-p.hpDamage) and res.state.hp==p.clash.hpAfter,"actual HP and retaliation")
	return res

func _combat() -> bool:
	var w := fresh("jiushan")
	var s: Dictionary = boss(w).battle
	s.hp = 600
	s.maxHp = 600
	for i in 3:
		check(s.stage==i+1 and s.pose==F.POSES[i] and s.severedHeads==i*3,"rotation %d"%i)
		s.phase = "modify"
		s.spell.attack = 8000
		var p := ShanhaiResolution.preview(s)
		check(p.transition==(i<2) and p.clash.recoil>=(12 if i<2 else 0),"sever recoil")
		var res := strike(s)
		s = res.state
		check(s.enemyHp==[2267,1134,0][i] and res.events.any(func(ev):return ev.type=="stage")==(i<2),"three floors")
	check(s.phase=="won","defeated Xiangliu")
	w = fresh("xiongli")
	var day := A.absolute_day(w)
	for mode in ["plain","cycle","lock"]:
		s = boss(w).battle
		s.phase = "modify"
		lineup(s,["xiangliuCrown","horse" if mode=="cycle" else "sheep","claw","yinglongWing","drought"])
		s.reels[4].locked = mode=="lock"
		var p := ShanhaiResolution.preview(s)
		check(p.forceRain==(mode!="plain") and s.weather=="drought","precise rain trigger "+mode)
		if p.forceRain: check(p.clash.interrupted and p.stunned and p.clash.incoming==0,"rain cancels attack")
		var bundle := ShanhaiResolution.resolve_attack(s)
		check(bundle.next.weak and bundle.curse==18 and bundle.next.draws>=2,"crown and wing proc")
		var res := strike(s)
		if mode!="plain":
			check(res.state.weather=="rain" and res.state.rainForcedTurn==1 and res.state.climate=="water","force rain committed")
		check(A.absolute_day(w)==day and res.state.env_mods.weather=="drought","calendar immutable")
	s = boss(fresh("zhangwei")).battle
	for i in 2:
		var snap := s.duplicate(true)
		for j in 10:
			ShanhaiResolution.preview(s)
			ShanhaiCombatReducer.reduce(s,{"type":"spin"})
		check(s==snap,"AI and forecasts never tick polarity")
		var result := B.commit_action(s,{"type":"spin"})
		check(result.changed and result.state.daylight!=s.daylight and result.state.frozenAxis<0,"one real spin, one tick")
		s = result.state
	s.stage = 2
	s.reels[0].locked = true
	s.spinsLeft = 8
	s = B.commit_action(s,{"type":"spin"}).state
	check(not s.daylight and s.frozenAxis==1 and not ShanhaiEvaluator.is_available(s.reels[1]),"winter skips locked head")
	check(B.commit_action(s,{"type":"lock","reel":1}).state.frozenAxis==-1,"lock thaws")
	s.hand = ["gather"]
	s.costs = [0]
	var card := B.commit_action(s,{"type":"card","index":0,"choice":"shield"})
	check(card.changed and card.state.frozenAxis==-1 and not card.state.daylight,"apply card thaw without day tick")
	var denied := B.commit_action(s,{"type":"card","index":9})
	check(not denied.changed and denied.state==s,"invalid card keeps frost")
	var slipped := false
	for i in 24:
		s.seed = i
		s.rerollsThisTurn = 1
		s.overloadMult = 0.
		var summer := B.commit_action(s,{"type":"spin"})
		check(summer.state.daylight and summer.state.overloadMult>1.1 and summer.state.rerollsThisTurn==2 and summer.state.frozenAxis==-1,"summer early overload")
		if summer.events.any(func(e): return e.has("slip")): slipped = true
	check(slipped,"summer can slip before third normal re-spin")
	s.spinsLeft = 0
	s.spell.freeSpin = false
	check(not B.commit_action(s,{"type":"spin"}).changed and not s.daylight,"no spin on rejected input")
	var blocked := {"flow":{"hold":false},"damage":60,"trueDamage":10,"hpDamage":10,"enemyShieldAfter":100,"xMult":1.,"formation":{},"clash":{"ward":0}}
	F._scale_hit(s,blocked,1.5)
	check(blocked.hpDamage==10 and blocked.enemyShieldAfter==75,"armour absorbs amplified normal damage")
	return true

func _recipe() -> bool:
	var w := fresh("zhangwei")
	lineup(w,RELICS)
	var ctx := {"kind":"wild","enemy_id":"xingxing"}
	var s: Dictionary = B.pack_battle_payload(w,ctx).battle
	s.phase = "modify"
	check(ShanhaiResolution.preview(s).formation.get("recipeId")!="zhuyin_true","locked recipe")
	w.features.zhuyin_true = true
	var payload := B.pack_battle_payload(w,ctx)
	s = payload.battle
	s.phase = "modify"
	var day := ShanhaiResolution.preview(s)
	check(day.formation.recipeId=="zhuyin_true" and day.formation.kind=="spirit" and day.formation.baseMult==9.,"five-part match")
	check(day.trueDamage>=day.baseAttack*2 and day.steps.any(func(b):return b.kind=="seal" and b.label=="烛阴真身"),"true damage and score")
	var trace := SynthChoreographer.formation_trace(s,day.formation)
	check(RELICS.all(func(id):return DataDB.parts[id].name in trace),"five part formation trace")
	var night := B.commit_action(s,{"type":"stance"})
	var dark := ShanhaiResolution.preview(night.state)
	check(night.changed and dark.shield>day.shield and day.damage>dark.damage and s.daylight==night.state.daylight,"eye stance independent")
	for i in 5:
		var partial := s.duplicate(true)
		partial.reels[i].currentIndex = 1
		check(ShanhaiResolution.preview(partial).formation.get("recipeId")!="zhuyin_true","missing ingredient %d"%i)
		check(BattleScene.near_recipes(partial).any(func(row):return row.recipeId=="zhuyin_true" and row.missingAxis==partial.reels[i].axis),"five-axis clue")
	var res := strike(s)
	check(res.state.phase=="won" and res.events.any(func(e):return e.type=="seal" and e.text=="烛照九阴"),"reducer seal")
	check(res.state.spirits.zhuyin_true.level==2 and E.settle_battle(w,res.state,payload.encounter,true).has("gold"),"victory level")
	var next: Dictionary = B.pack_battle_payload(SaveManager.load_world_slot(1),ctx).battle
	check(ShanhaiResolution.preview(next).formation.baseMult==10.75,"persisted higher score")
	var classic := ShanhaiSetup.create_battle({"enemyId":"xingxing","reels":w.reels})
	check(ShanhaiResolution.preview(classic).formation.get("recipeId")!="zhuyin_true" and not B.commit_action(classic,{"type":"stance"}).changed,"classic remains pure")
	return true

func prepare(w: Dictionary) -> void:
	w.spirits.taotie = {"level":5,"uses":0}
	w.relics = ["scroll","xuanyuan"]
	w.roots.needle = 1
	for i in 3:
		var r: Dictionary = w.reels[i]
		r.slots.resize(3)
		for sl in r.slots:
			sl.partId = ["face","sheep","claw"][i]
			sl.permAttackBonus = 42
			sl.permShieldBonus = 32
			sl.enchant = "thunder_seal"
	check(W.valid_save(w,1),"valid specialist build")

func fight(payload: Dictionary) -> Dictionary:
	var s: Dictionary = payload.battle
	var stages := []
	for i in 12:
		if s.phase in ["lost","won"]: break
		if s.stage not in stages: stages.append(s.stage)
		check(s.reels.all(func(r):return r.unlocked) or s.enemyId=="xiangliu_boss","full lineup")
		s = B.commit_action(s,{"type":"spin"}).state
		if s.enemyId=="zhulong_boss" and s.daylight and ShanhaiResolution.preview(s).hpDamage<s.enemyHp:
			s = B.commit_action(s,{"type":"spin"}).state
		if s.get("frozenAxis",-1)>=0: s = B.commit_action(s,{"type":"lock","reel":s.frozenAxis}).state
		if s.enemyId=="yinglong_boss": s = B.commit_action(s,{"type":"lock","reel":4}).state
		var res := strike(s)
		s = res.state
		if res.events.any(func(e):return e.type=="stage") and s.enemyId!="chaos":
			var floors := {"xiangliu_boss":[2267,1134],"yinglong_boss":[2400],"zhulong_boss":[18000,9000]}
			check(s.enemyHp==floors[s.enemyId][s.stage-2],"actual transition HP "+s.enemyId)
	print("M6 battle ",s.enemyId," · ",s.phase," · stages ",stages," · turn ",s.turn," · HP ",s.hp)
	check(s.phase=="won" and stages==([1,2] if s.enemyId=="yinglong_boss" else [1,2,3]),"real victory "+s.enemyId)
	return s

func _route() -> bool:
	var w := fresh("jiushan")
	w.seals = ["seal_taishan","seal_guishan","seal_gouwu","seal_liubo"]
	w.defeatedBosses = DataDB.world_enemy_order.slice(0,4)
	w.wins = w.defeatedBosses.size()
	w.battles = w.wins
	w.features.town_enchant = true
	w.features.double_enchant = true
	w.bag.parts = ["qiongqiHide","kuiniuDrum"]
	prepare(w)
	var first: Dictionary = DataDB.boss_ascensions.fei_boss.divineBranches[0]
	check(W.bind_divine(w.reels[1].slots[0],"fei_boss",first.id),"tier one")
	for id in F.IDS:
		accept(w)
		if id=="zhulong_boss": W.advance_days(w,10,false)
		var map := E._map(w)
		for target in Q.targets(map): interact(w,target)
		check(w.quests[Q.IDS[w.regionId]].completed,"quest "+id)
		go(w,map.boss)
		var altar := site(map,"boss_altar")
		var payload := B.pack_battle_payload(w,{"kind":"boss","entity_id":altar.id,"enemy_id":altar.enemy_id})
		check(payload.battle.enemyId==id,"real altar "+id)
		var s := fight(payload)
		if s.phase!="won": return false
		var result := E.settle_battle(w,s,payload.encounter,true)
		check(result.get("pending_boss_ascension")==id and not E.settle_battle(w,s,payload.encounter,true),"first victory pending")
		var v := scene_for(SaveManager.load_world_slot(1))
		var panel := v.hud.modal as BossAscensionModal
		check(panel!=null and panel.boss==id,"durable grant panel")
		var axis := 1 if id=="xiangliu_boss" else 4 if id=="yinglong_boss" else 2
		panel._choose("axis",axis)
		panel._choose("equip",0)
		if id=="xiangliu_boss": panel._choose("equip",-1)
		check(not panel.confirm.disabled,"award preview")
		var args: Dictionary = panel.pending.args.duplicate(true)
		panel.confirm.pressed.emit()
		w = SaveManager.load_world_slot(1)
		check(not w.pending_boss_ascension and not E.transact(w,"ascend",args).ok,"idempotent grant")
		if id=="xiangliu_boss":
			var sl: Dictionary = w.reels[1].slots[0]
			check(w.reels[4].unlocked and sl.divineTier==2 and sl.divineBranches.size()==2 and sl.divineBranches["1"].id==first.id and w.realmTier==6,"two independent tiers")
		if id=="yinglong_boss": check(w.features.free_flight and w.realmTier==7 and not v.player.grid.is_point_solid(site(v.map,"gate").tile),"flight")
		if id=="zhulong_boss": check(v.hud.modal is EndingScrollModal and w.ending.pendingEnding and w.ending.chaosUnlocked and w.features.zhuyin_true,"ending opens")
		v.free()
		if id!="zhulong_boss":
			w.pos = [2,24]
			check(E.transact(w,"gate",{"id":DataDB.world_region(w.regionId).nextRegions[0]}).ok,"next region")
		w = JSON.parse_string(JSON.stringify(SaveManager.load_world_slot(1),"",true,true))
		check(W.valid_save(w,1) and w.reels[4].unlocked,"JSON five reels")
	check(w.seals.size()==7 and w.regionId=="zhangwei","seven seals")
	var resumed := scene_for(w)
	var scroll := resumed.hud.modal as EndingScrollModal
	check(scroll and scroll.beast and w.ending.pendingEnding,"resumed scroll")
	check(scroll.frame.find_children("*","Button",true,false).any(func(b):return b.text=="存档回标题"),"pending ending safe exit")
	if capture:
		await get_tree().create_timer(.85).timeout
		await _shot("ending")
	scroll.finish(0)
	w = SaveManager.load_world_slot(1)
	check(w.ending.endingSeen and not w.ending.pendingEnding and not w.ending.chaosDefeated,"continue roaming")
	resumed.free()
	check(not B.pack_battle_payload(w,CHAOS),"no remote challenge")
	# Fit the counter build through the town ledger. Reflected mirror damage punishes an unguarded repeat.
	var town := "zhangwei_keep"
	w.pos = DataDB.world_town(town).springPos.duplicate()
	w.litTowns.append(town)
	check(E.transact(w,"heal",{"town":town}).ok,"rest before the mirror")
	for axis in 2:
		for i in 3:
			check(E.transact(w,"enchant",{"town":town,"id":"omni_pattern","axis":axis,"index":i,"extra":true}).ok,"forge mirror counters")
	go(w,site(E._map(w),"chaos_altar").tile)
	var extreme := B.pack_battle_payload(w,CHAOS)
	var victory := fight(extreme)
	if victory.phase!="won": return false
	var loot := E.settle_battle(w,victory,extreme.encounter,true)
	check(w.ending.chaosDefeated and loot.gold>3000 and loot.insight>=30 and w.title=="大荒无极" and w.seals.size()==7,"secret settlement")
	check(not B.pack_battle_payload(w,CHAOS) and not E.settle_battle(w,victory,extreme.encounter,true),"no double claim")
	var before := w.duplicate(true)
	var regular := {"kind":"wild","enemy_id":"fei","entity_id":"test"}
	var orig: Dictionary = B.pack_battle_payload(w,regular).battle
	check(not E.transact(w,"ending",{"level":13}).ok and w==before,"decline out-of-bounds")
	var v := scene_for(w)
	v.open_ending()
	check(v.hud.modal.frame.find_children("*","Button",true,false).any(func(b):return "Esc" in b.text),"voluntary replay may close")
	v.hud.modal._toggle()
	v.hud.modal._change(11)
	v.hud.modal.finish(12)
	v.free()
	w = SaveManager.load_world_slot(1)
	var strong: Dictionary = B.pack_battle_payload(w,regular).battle
	check(strong.enemyHp>orig.enemyHp and strong.intent.attack>orig.intent.attack and w.ending.tribulationLevel==12,"tribulation scales")
	check(E.rewards(w.duplicate(true),regular,{"seed":1}).gold>E.rewards(before.duplicate(true),regular,{"seed":1}).gold,"reward scales")
	check(w.seals==before.seals and w.spirits==before.spirits and w.ending.chaosDefeated and w.title==before.title,"archive retained")
	for region in DataDB.world_regions:
		var local := w.duplicate(true)
		local.regionId = region
		var rematch := boss(local)
		check(rematch.encounter.entity_id.begins_with("trial_12_") and rematch.battle.tribulationLevel==12,"rematch "+region)
	var retry := boss(w)
	var trial_view := scene_for(w)
	check(trial_view.entities.visible(site(trial_view.map,"boss_altar")),"restored altar")
	trial_view.free()
	retry.battle.phase = "won"
	check(E.settle_battle(w,retry.battle,retry.encounter,true).has("gold") and not w.pending_boss_ascension and w.seals==before.seals,"trial loot without repeat grant")
	check(not boss(w) and E.transact(w,"ending",{"level":1}).ok and boss(w) and E.transact(w,"ending",{"level":12}).ok and not boss(w),"one victory per altar and difficulty")
	return true

func _shot(id: String) -> void:
	if not capture: return
	for i in 3: await get_tree().process_frame
	RenderingServer.force_draw(false)
	var img := get_viewport().get_texture().get_image()
	if img.get_format() in [Image.FORMAT_RGBAH,Image.FORMAT_RGBH,Image.FORMAT_RGBAF,Image.FORMAT_RGBF]:
		img.convert(Image.FORMAT_RGBA8)
		img.linear_to_srgb()
	var path := "/tmp/godot_home/m6-"+id+".png"
	check(img.save_png(path)==OK,path)
	print("Captured ",path," ",img.get_size())

func _live() -> bool:
	for region in ["jiushan","xiongli","zhangwei"]:
		var w := fresh(region,73)
		var map := E._map(w)
		accept(w)
		go(w,Q.targets(map)[0].tile)
		if region=="zhangwei":
			w.features.free_flight = true
			w.day = 11
			go(w,map.bridgeSpan[4])
		var v := scene_for(w)
		v.forced_quality = 3
		v.set_quality(3)
		v._action("journal")
		check(v.hud.modal is QuestLogPanel and v.hud.modal.find_children("*","Label",true,false).any(func(l):return l.text==Q.definition(w).name),"journal "+region)
		v.hud.close()
		match region:
			"jiushan":
				var target: Dictionary = Q.targets(v.map)[0]
				v.entities.interact(target)
				check(v.map.purifiedTiles.has(target.tile) and not v.entities.visible(target) and v.map.terrain[target.tile.y][target.tile.x]!="hazard","live seal")
			"xiongli":
				var sp := site(v.map,"spring")
				v.runtime.revealedHidden[sp.id] = true
				var color: Color = v.ground.material.get_shader_parameter("ground_tint")
				check(not v.entities.visible(sp),"dry well")
				W.advance_days(v.world,10,false)
				v.after_transaction()
				check(v.entities.visible(sp) and v.ground.material.get_shader_parameter("ground_tint")!=color and "甘霖" in v.hud.date.text,"rain and tint")
			"zhangwei":
				v.camera.cam_yaw = -.41
				v.camera.cam_zoom = 1.46
				v.fog.reveal(v.player.tile,12)
				v._sync_view()
				check(v._sites.has(site(map,"shrine").tile) and v.map.iceBridgeTiles.size()==9 and v.ground.material.get_shader_parameter("water_mode")==4,"live ice")
				await _shot("ice")
				W.advance_days(v.world,10,false)
				v.after_transaction()
				check(not v._sites.has(site(map,"shrine").tile) and not v.map.iceBridgeTiles and v.ground.material.get_shader_parameter("water_mode")==3,"day hides shrine")
		v.queue_free()
		await get_tree().process_frame
	var w := fresh("xiongli")
	prepare(w)
	SaveManager.save_world_slot(1,w)
	var payload := boss(w)
	payload.skip_intro = true
	payload.battle = B.commit_action(payload.battle,{"type":"spin"}).state
	payload.battle = B.commit_action(payload.battle,{"type":"lock","reel":4}).state
	payload.journey_compat.battle = payload.battle
	SceneRouter.current_payload = payload
	var bs := BATTLE.instantiate() as BattleScene
	add_child(bs)
	await get_tree().process_frame
	bs.vfx.quality = 3
	SaveManager.prefs.merge({"simple":false,"speed":1.0 if capture else 2.0},true)
	bs._on_attack()
	var drama := false
	var fx := false
	while bs.director.busy:
		if bs.boss_drama.visible: drama = bs.boss_drama._verse_lbl.text==BossDrama.verse("yinglong_boss","shift")
		if bs.boss_fx.visible and bs.boss_fx._time>=.64 and not fx:
			fx = "云雷决水" in bs.boss_fx._caption
			await _shot("yinglong")
		await get_tree().process_frame
	check(drama and fx and bs.state.stage==2 and bs.enemy_hp_lbl.text=="2400/4800" and bs.slot_machine._drums.size()==5,"five-axis rain effect")
	bs.queue_free()
	await get_tree().process_frame
	return true

func _polar_ui() -> bool:
	var w := fresh("zhangwei")
	prepare(w)
	w.features.zhuyin_true = true
	# Use a finished five-axis loadout so the two visible strikes cross real phase floors.
	w.features.double_enchant = true
	for reel in w.reels.slice(0,3):
		for sl in reel.slots: sl.extraEnchant = "crimson_gold"
	check(W.valid_save(w,1),"legal endgame enchants")
	SaveManager.save_world_slot(1,w)
	var payload := boss(w)
	var s: Dictionary = B.commit_action(payload.battle,{"type":"spin"}).state
	s = strike(s).state
	if s.stage==1:
		s = B.commit_action(s,{"type":"spin"}).state
		if s.daylight: s = B.commit_action(s,{"type":"spin"}).state
		s = strike(s).state
	check(s.stage==2 and not s.daylight,"second phase begins at night")
	payload.battle = s
	payload.journey_compat.battle = s
	SceneRouter.current_payload = payload
	var bs := BATTLE.instantiate() as BattleScene
	add_child(bs)
	await get_tree().process_frame
	bs.vfx.quality = 3
	SaveManager.prefs.speed = 2.
	bs._on_spin()
	while bs.director.busy: await get_tree().process_frame
	check(bs.state.daylight and bs.state.phase=="modify","UI spin ticks once")
	lineup(bs.state,RELICS)
	for i in 4: bs._refresh_all(bs.state)
	check(bs.state.daylight and bs.stance_btn.visible and bs.preview.formation.get("recipeId")=="zhuyin_true","pure five-axis refresh")
	bs._open_recipe_guide()
	check(bs._modal_root.find_children("*","GridContainer",true,false).any(func(grid):return grid.get_child_count()==11),"eleven unlocked recipe cards")
	bs._close_modal()
	bs.stance_btn.pressed.emit()
	while bs.director.busy: await get_tree().process_frame
	check(not bs.state.get("eyeDay",true) and bs.state.daylight and "夜守" in bs.stance_btn.text,"eye action in battle")
	bs._on_attack()
	check(bs._lethal_confirmed and not bs.director.busy,"lethal daylight prompts before commitment")
	bs._on_spin()
	while bs.director.busy: await get_tree().process_frame
	check(not bs.state.daylight and bs.state.frozenAxis==0,"second roll freezes left axis")
	bs._on_lock(0)
	while bs.director.busy: await get_tree().process_frame
	lineup(bs.state,RELICS)
	bs._refresh_all(bs.state)
	check(bs.state.frozenAxis==-1 and bs.preview.clash.hpAfter>0,"recover guard at night")
	bs._on_attack()
	var final_verse := false
	var final_fx := false
	while bs.director.busy:
		if bs.boss_drama.visible and bs.boss_drama._verse_lbl.text==BossDrama.verse("zhulong_boss","final"): final_verse = true
		if bs.boss_fx.visible and "烛照九阴" in bs.boss_fx._caption: final_fx = true
		await get_tree().process_frame
	check(final_verse and final_fx and bs.state.stage==3 and bs.state.enemyHp==9000,"third stage final verse and cue "+str([final_verse,final_fx,bs.state.stage,bs.state.enemyHp,bs.director.busy]))
	bs.queue_free()
	await get_tree().process_frame
	return true
