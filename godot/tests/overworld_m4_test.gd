extends Node

const W := preload("res://core/world_state.gd")
const B := preload("res://core/battle_bridge.gd")
const E := preload("res://core/world_economy.gd")
const S := preload("res://core/world_sim.gd")
const N := preload("res://core/world_npc.gd")
const Event := preload("res://core/world_event.gd")
const Shots := preload("res://tests/capture_shots.gd")
const MAP := preload("res://scenes/overworld/overworld_scene.tscn")
const FOE := {"kind":"wild","enemy_id":"xingxing"}
const HOME := "taishan_camp"
var checks := 0
var failures := 0
var capture := false
var w: Dictionary

func _ready() -> void:
	SaveManager.begin_test()
	capture = "--shots" in OS.get_cmdline_user_args() and DisplayServer.get_name()!="headless"
	get_tree().create_timer(150,true,false,true).timeout.connect(func(): get_tree().quit(2))
	_run.call_deferred()

func check(ok: bool, msg: String) -> void:
	checks += 1
	if not ok:
		failures += 1
		if failures<=30: push_error(msg)

func _run() -> void:
	check(_calendar(),"calendar completed")
	check(_mail(),"mail & events completed")
	check(_boundaries(),"season and persistence boundaries")
	check(_social(),"social completed")
	check(_stories(),"choices completed")
	check(_contracts(),"contracts completed")
	SaveManager.prefs.merge({"mute":true,"speed":4.0,"simple":true},true)
	AudioDirector.apply_prefs()
	check(await _ui(),"live UI completed")
	await Shots.stop_audio()
	print("M4 RESULT: %d checks, %d failures"%[checks,failures])
	get_tree().quit(1 if failures else 0)

func fresh(seed_val := 943) -> void:
	w = W.create_new(1,seed_val)
	w.hp = 31
	w.gold = 500
	check(SaveManager.save_world_slot(1,w),"fresh slot")

func tx(action: String, args: Dictionary, expect := true) -> Dictionary:
	var before := w.duplicate(true)
	var q := E.transact(w,action,args,true)
	check(before==w,"preview pure "+action)
	var r := E.transact(w,action,args)
	check(q.ok==r.ok and r.ok==expect,"%s %s · %s"%[action,str(args),r.message])
	if not expect: check(before==w,"failure rolled back "+action)
	else: check(w==SaveManager.load_world_slot(1),"durable "+action)
	return r

func _calendar() -> bool:
	fresh()
	w.erase("simulation")
	w.erase("eventHistory")
	w.erase("causality")
	var maps := {}
	for region in DataDB.world_regions.values():
		var map := ShanhaiWorldGenerator.generate(w.seed,region)
		var cleared := {"guardian_1":true}
		for site in map.sites:
			if site.kind not in ["town_major","town_minor","gate","waypoint"]: cleared[site.id] = true
		w.regions[region.id] = {"clearedEntities":cleared}
		maps[region.id] = map
	w.regions.taishan.residents = {"fuzhu":HOME}
	w.regions.taishan.purifiedSprings = {}
	for site in ShanhaiWorldQuest.springs(maps.taishan): w.regions.taishan.purifiedSprings[site.id] = true
	ShanhaiWorldQuest.apply_region_mutations(maps.taishan,w.regions.taishan)
	check(W.valid_save(w,1),"M3 save upgrade")
	var start := w.duplicate(true)
	var receipts := W.advance_days(w,1080)
	check(receipts.filter(func(r):return r.type=="month").size()==36,"36 months")
	check(w.year==4 and w.month==1 and w.day==1 and w.simulation.lastMonthKey==37,"absolute month key")
	check(SaveManager.load_world_slot(1)==w,"automatic rollover save")
	var expected := w.duplicate(true)
	w = start.duplicate(true)
	SaveManager.save_world_slot(1,w)
	var last := []
	var total := 0
	for i in 36:
		W.advance_days(w,30)
		var sim: Dictionary = w.simulation
		var report: Dictionary = sim.monthlyReports[0]
		check(report.revived==(119 if not i else 0),"bounded respawn")
		check(sim.activeEvents.size() in [2,3] and report.mail in [1,2],"event and letter counts")
		check(sim.monthlyReports.size()==mini(12,i+1) and report.auction==(int(w.month)%3==0),"quarter & reports")
		check(sim.npcStates.fuzhu.currentPos==DataDB.world_town(HOME).springPos and sim.npcStates.fuzhu.settledTown==HOME,"resident")
		check(sim.npcStates.size()==24 and report.meeting.length()>5,"itineraries and interactions")
		total += report.mail
		check(sim.letters.size()==total,"unread retained")
		for key in last: check(key not in sim.activeEvents,"expired event")
		last = sim.activeEvents.keys()
		for map in maps.values():
			var rt: Dictionary = w.regions[map.regionId]
			var busy := {}
			check(rt.patrol.size()==17 and rt.clearedEntities.has("guardian_1"),"respawn cap")
			for site in map.sites:
				if site.kind in ["wild","elite"]: continue
				busy[site.tile] = true
				if site.kind in ["boss_altar","chest_hidden","chest_plain","spring","stele"]: check(site.id in rt.clearedEntities,"permanent "+site.id)
			for pos in rt.patrol.values():
				var p := S.tile(pos)
				check(Rect2i(0,0,48,48).has_point(p) and not busy.has(p) and p.distance_squared_to(map.spawn)>=16 and W.can_traverse_tile(w,map.terrain[p.y][p.x],rt).ok,"safe respawn")
				busy[p] = true
			for ev in sim.activeEvents.values():
				if ev.regionId!=map.regionId: continue
				var p := S.tile(ev.pos)
				check(ev.expires==sim.lastMonthKey+1 and not busy.has(p) and map.terrain[p.y][p.x] not in ShanhaiWorldGenerator.SOLID,"timed position")
				busy[p] = true
			for s in sim.npcStates.values():
				if s.regionId!=map.regionId or s.settledTown: continue
				var p := S.tile(s.currentPos)
				check(not busy.has(p) and map.terrain[p.y][p.x] not in ShanhaiWorldGenerator.SOLID,"field NPC")
				busy[p] = true
	check(w==expected,"1080 == 36 x 30")
	w = start
	SaveManager.save_world_slot(1,w)
	for i in 1080:
		W.advance_days(w,1)
		if i%17==0 or w.day==30:
			check(SaveManager.save_world_slot(1,JSON.parse_string(JSON.stringify(w,"",true,true))),"JSON roundtrip")
			w = SaveManager.load_world_slot(1)
	# JSON loads integers as floats. Compare the complete states in the same disk representation.
	check(JSON.parse_string(JSON.stringify(w,"",true,true))==JSON.parse_string(JSON.stringify(expected,"",true,true)),"daily refresh + JSON reload equivalent")
	for m in w.simulation.letters: m.read = true
	var owed: Array = w.simulation.letters.filter(func(m):return m.type=="gift")
	S.trim_letters(w.simulation)
	check(owed.size()>0 and w.simulation.letters.size()==mini(36,total-owed.size())+owed.size(),"attachment exemption")
	for m in owed: check(m in w.simulation.letters,"owed gift retained")
	for m in owed: m.claimed = true
	S.trim_letters(w.simulation)
	check(w.simulation.letters.size()==36,"read mail cap")
	return true

func _mail() -> bool:
	fresh()
	var seen := {}
	for i in 18:
		W.advance_days(w,30)
		for ev in w.simulation.activeEvents.values():
			if ev.type in seen: continue
			seen[ev.type] = true
			tx("track",{"id":ev.id,"label":ev.label})
			check(w.markers.journal.pos==ev.pos,"event tracked")
			w.pos = ev.pos.duplicate()
			match ev.type:
				"horde":
					var p := B.pack_battle_payload(w,{"kind":"elite","enemy_id":ev.enemyId,"timed_id":ev.id,"entity_id":ev.id})
					check(E.settle_battle(w,p.battle,p.encounter,true).drops.size()==1,"horde reward")
					check(not E.settle_battle(w,p.battle,p.encounter,true),"horde once")
				"night":
					tx("event",{"id":"pact_blood","choice":1,"night":ev.id})
					tx("event",{"id":"pact_pin","choice":1,"night":ev.id},false)
				_:
					var before := w.duplicate(true)
					tx("timed",{"id":ev.id})
					check(w.insight==before.insight+2 if ev.type=="meteor" else w.bag!=before.bag,"seasonal treasure")
					tx("timed",{"id":ev.id},false)
			check(not w.markers.has("journal") and ev.id not in w.simulation.activeEvents,"timed cleared")
		for m in w.simulation.letters:
			if m.type in seen: continue
			seen[m.type] = true
			tx("read",{"id":m.id})
			if m.type=="invite":
				var p := B.pack_battle_payload(w,{"kind":"spar","entity_id":m.npc})
				E.settle_battle(w,p.battle,p.encounter,false)
				check(w.simulation.letters.any(func(x):return x.id==m.id and x.claimed),"invite answered")
			else:
				var bag := w.bag.duplicate(true) as Dictionary
				tx("mail",{"id":m.id})
				if m.type=="gift": check(bag!=w.bag and w.bag[m.item.kind].back()==m.item.id,"gift received")
				else:
					var bounty: Dictionary = w.bounties[m.id]
					check(w.markers.journal.site==bounty.site,"help tracking")
					var p := B.pack_battle_payload(w,{"kind":"wild","enemy_id":bounty.enemyId,"entity_id":bounty.site})
					E.settle_battle(w,p.battle,p.encounter,true)
					w.pos = DataDB.world_town(bounty.town).springPos.duplicate()
					if bounty.town not in w.litTowns: w.litTowns.append(bounty.town)
					tx("claim",{"town":bounty.town,"id":m.id})
					check(w.bounties[m.id].completed,"help delivered")
				tx("mail",{"id":m.id},false)
		if seen.size()==7: break
	check(seen.size()==7,"4 events and 3 types of letter")
	return true

func _boundaries() -> bool:
	fresh()
	W.advance_days(w,89)
	w.features.ghost_market = true
	tx("open",{"town":HOME})
	tx("bid",{"town":HOME})
	var sale := E.auction_key(w,HOME)
	var month: Dictionary = w.simulation.activeEvents.values()[0]
	tx("track",{"id":month.id,"label":month.label})
	var damaged := w.duplicate(true)
	damaged.simulation.activeEvents[month.id].pos = [-1,0]
	check(not SaveManager.save_world_slot(1,damaged) and SaveManager.load_world_slot(1)==w,"bad event cannot replace save")
	damaged = w.duplicate(true)
	damaged.simulation.npcStates.fuzhu.month.assists = -1
	check(not W.valid_save(damaged,1),"bad assist counter")
	w.regionId = "guishan"
	var before: int = w.gold
	var events := W.advance_days(w,1)
	check(events[0].type=="auction" and events[1].type=="month" and w.auctions[sale].settled and w.gold<before,"old auction closes before new month")
	check(not w.markers.has("journal") and not w.simulation.activeEvents.has(month.id),"off-region expiry")
	check(w.simulation.activeEvents.values().all(func(e):return e.regionId=="guishan"),"new month follows player")
	check(w.simulation.npcStates.values().filter(func(n):return n.has("met")).size()==14,"encounters in all seven regions")
	var receipt := w.duplicate(true)
	tx("timed",{"id":month.id},false)
	check(w==receipt,"expired event cannot be redeemed")
	fresh()
	_travel("jingwei_sea")
	tx("event",_order("jingwei_sea"))
	_travel("east_ridge")
	var dest := S.tile(w.pos)
	w.pos = [2,24]
	check(SaveManager.save_world_slot(1,JSON.parse_string(JSON.stringify(w))),"cause survives JSON")
	SceneRouter.current_payload = {"world_slot":1}
	var scene := MAP.instantiate() as OverworldScene
	add_child(scene)
	w = scene.world
	check(scene._sites[dest].id=="east_ridge" and scene.fog.mask[dest.y*48+dest.x]>0 and w.markers.has("cause_east_ridge"),"distant follow-up revealed at arrival")
	tx("track",{"id":"east_ridge","label":"东海露脊"})
	check(S.tile(w.markers.journal.pos)==dest,"follow-up location")
	w.pos = [dest.x,dest.y]
	tx("event",_order("east_ridge",1))
	scene.after_transaction()
	check(not scene._sites.has(dest) and not w.markers.has("cause_east_ridge") and not w.markers.has("journal"),"follow-up removed after decision")
	scene.free()
	return true

func _social() -> bool:
	fresh()
	var counts := {}
	for npc in DataDB.world_npcs.values():
		var reg: String = npc.originRegion
		counts[reg] = int(counts.get(reg,0))+1
		check(DataDB.world_town(npc.townId).regionId==reg and not npc.personality.is_empty() and WorldLedger.npc_portrait(npc.id)!=null,"NPC identity "+npc.id)
		check(npc.preferences.size()==2 and npc.preferences.all(func(k):return E.item_price("materials",k)>0),"preferences")
		var r: Dictionary = npc.spar
		check(r.parts.size()==3 and r.deck.size()>=3 and r.deck.all(func(k):return k in DataDB.cards) and r.machineId in DataDB.machines,"NPC build")
		for i in 3: check(DataDB.parts[r.parts[i]].axis==W.AXES[i],"three axes "+npc.id)
		var p := B.pack_battle_payload(w,{"kind":"spar","entity_id":npc.id})
		check(p.battle.rival.deck==r.deck and p.battle.rival.partIds==r.parts,"spar deck")
		for i in r.deck.size():
			var intent := ShanhaiDuels.rival_intent(p.battle.rival,(i+1)*int(r.period))
			check(intent.name==DataDB.cards[r.deck[i]].name and npc.name in intent.description,"derived intent")
		w.affinity[npc.id] = 90
		w.simulation.npcStates[npc.id].bonded = true
		var base: Dictionary = B.pack_battle_payload(w,FOE).battle
		var assisted: Dictionary = B.pack_battle_payload(w,FOE.merged({"ally_npc_id":npc.id})).battle
		var b: Dictionary = assisted.blessing
		check(b.left==2 and b.value==2*npc.blessing.value,"strong blessing")
		if b.stat=="attack": check(assisted.spell.attack==base.spell.attack+b.value,"attack buff")
		elif b.stat=="heal": check(assisted.hp==mini(w.maxHp,base.hp+b.value),"heal buff")
		else: check(assisted[b.stat]==base[b.stat]+b.value,"blessing "+b.stat)
	check(counts=={"taishan":4,"guishan":4,"gouwu":4,"liubo":3,"jiushan":3,"xiongli":3,"zhangwei":3},"24 NPC distribution")
	fresh()
	var who := {"id":"fuzhu"}
	tx("talk",who)
	check(w.affinity.fuzhu==5 and w.markers.has("tip_fuzhu"),"talk reward")
	tx("talk",who,false)
	w.bag.materials = ["medicine","ward","medicine","medicine"]
	var gift := {"id":"fuzhu","kind":"materials","item":"medicine"}
	tx("gift",gift.merged({"exchange":true}))
	tx("gift",gift)
	tx("gift",gift)
	tx("gift",{"id":"fuzhu","kind":"materials","item":"ward"},false)
	check(w.bag.materials==["ward"] and w.bag.parts==["deer"] and w.affinity.fuzhu==35,"three gifts / exchange")
	tx("lesson",who.merged({"uid":"head-0"}))
	check(not w.reels[0].slots[0].evolutionProgress.is_empty(),"lesson progress")
	tx("lesson",who,false)
	w.affinity.fuzhu = 59
	tx("bond",who,false)
	w.affinity.fuzhu = 60
	tx("bond",who)
	tx("bond",who,false)
	check(N.blessing(w,"fuzhu").value==12,"base blessing")
	w.affinity.fuzhu = 90
	var spar := tx("spar",who)
	var ctx: Dictionary = spar.encounter.merged({"ally_npc_id":"fuzhu"})
	for i in 3:
		var p := B.pack_battle_payload(w,ctx)
		var old := w.duplicate(true)
		p.battle.hp = 0
		var result := E.settle_battle(w,p.battle,p.encounter,i!=0)
		check(result.drops.size()==int(i==1) and w.affinity.fuzhu>old.affinity.fuzhu,"first win gift only")
		check(w.hp==old.hp and w.gold==old.gold and w.reels==old.reels and not w.injuryDaysLeft,"nonlethal spar")
		check(not p.battle.has("blessing") and N.blessing(w,"fuzhu").left==2,"spar consumes nothing")
	ctx = FOE.merged({"ally_npc_id":"fuzhu"})
	for i in 2:
		var p := B.pack_battle_payload(w,ctx)
		check(p.battle.blessing.value==24 and N.blessing(w,"fuzhu").left==2-i,"pack is pure")
		check(not E.settle_battle(w,p.battle,FOE,i==0),"no forged ally")
		check(not E.settle_battle(w,p.battle,p.encounter,i==0).is_empty(),"consume on win and loss")
		check(not E.settle_battle(w,p.battle,p.encounter,true),"stale receipt rejected")
	check(not B.pack_battle_payload(w,ctx).battle.has("blessing"),"two assists per month")
	W.advance_days(w,30)
	check(N.blessing(w,"fuzhu").left==2 and w.simulation.npcStates.fuzhu.month.is_empty(),"social monthly reset")
	tx("lesson",who)
	check(w.insight==2,"lesson insight")
	return true

func _travel(id: String) -> void:
	var def: Dictionary = DataDB.world_events[id]
	if def.has("trade"):
		w.features.ghost_market = true
		w.pos = DataDB.world_town(HOME).springPos.duplicate()
		return
	w.regionId = def.regionId
	var tile: Vector2i = Event.positions(w)[id]
	w.pos = [tile.x,tile.y]
	var map := E._map(w)
	ShanhaiWorldQuest.apply_region_mutations(map,{})
	check(map.terrain[tile.y][tile.x] in def.terrain,"terrain "+id)
	check(not map.sites.any(func(s):return s.kind in ["wild","elite"] and s.tile.distance_squared_to(tile)<=4),"outside legacy patrol "+id)

func _order(id: String, index := 0) -> Dictionary:
	var a := {"id":id,"choice":index}
	match id:
		"pact_life":
			a.slots = ["head-0","body-0"]
			a.targets = ["zouwu","cloudFleece"]
		"pact_blood": a.slots = Event.best_three(w.reels[0])
		"pact_pin": a.slots = ["body-0"]
	return a

func _stories() -> bool:
	var total := 0
	for def in DataDB.world_events.values():
		var story: Dictionary = DataDB.stories[int(def.story)]
		check(def.get("trade","")==story.get("trade","") and story.choices.size()==2,"dispatch "+def.id)
		for i in 2:
			fresh()
			w.relics = ["taiji"]
			w.bag.relics = ["shackle"]
			if def.has("requires"):
				_travel(def.id)
				tx("event",_order(def.id,i),false)
				_travel(def.requires)
				tx("event",_order(def.requires))
				check(w.causality[def.id].status=="pending" and not Event.available(w,def),"waiting in other region")
				w = JSON.parse_string(JSON.stringify(w))
			_travel(def.id)
			var before := w.duplicate(true)
			var order := _order(def.id,i)
			tx("event",order)
			check(w.eventHistory[def.id].choice==i and W.valid_save(w,1),"record "+def.id)
			if def.has("requires"): check(w.causality[def.id].status=="completed","causal completion")
			if i and def.story<4: check(w.causality.is_empty(),"declined cause")
			var c: Dictionary = story.choices[i]
			if not def.has("trade") or i: _effect(c,before)
			tx("event",order,false)
			total += 1
	check(total==44,"all choices")
	return true

func _effect(c: Dictionary, old: Dictionary) -> void:
	var head: Array = w.reels[0].slots
	var body: Array = w.reels[1].slots
	var tail: Array = w.reels[2].slots
	match c.get("effect",c.id):
		"staff":
			check("staff" in w.bag.relics and w.reels.slice(0,3).all(func(r):return r.slots.size()>=3 and r.slots.all(func(s):return DataDB.parts[s.partId].element!="water")),"water sacrifice")
		"coin": check(w.gold==old.gold+c.amount,"coins")
		"life": check(w.maxHp==old.maxHp+c.amount,"life")
		"rest": check(w.hp==mini(w.maxHp,old.hp+c.amount),"heal")
		"card","stone": check(w.deck==old.deck+[c.cardId] and w.hp==old.hp-c.get("amount",0),"card")
		"patch": check(w.hp==old.hp-6 and body[0].enchant=="omni_pattern","patch")
		"copy": check(head[-1].partId==head[0].partId,"copy")
		"curse": check(body[-1].partId=="rock" and w.bag.relics.size()==2,"curse")
		"melt": check(w.eventMult==0.35 and w.severed==1 and B.pack_battle_payload(w,FOE).battle.bonusMult==0.35,"sever")
		"vow": check(w.maxHp==old.maxHp-10 and w.insight==2,"vow")
		"cleanse": check(w.gold==old.gold-22 and head[0].evolutionProgress and body[0].evolutionProgress and tail[0].evolutionProgress,"cleanse")
		"stake": check(tail[-1].partId=="rock" or (tail[-1].enchant=="crimson_gold" and tail[-1].permAttackBonus==6),"stake")
		"forge": check(w.gold==old.gold-28 and w.reels.slice(0,3).all(func(r):return DataDB.parts[r.slots[-1].partId].tier=="rare"),"forge")
		"sun": check(tail[0].partId=="phoenix" and w.hp==old.hp-8,"sun")
		"fish": check(w.deck.size()==old.deck.size()-1 and w.gold==old.gold+48,"fish")
		"forest": check(head[0].enchant=="taichu_ink" and head[0].permAttackBonus==6,"forest")
		"jadeWing": check(tail[0].enchant=="azure_plume" and tail[0].permShieldBonus==4,"jade wing")
		"elixir": check(w.deck.size()==old.deck.size() and w.deck!=old.deck,"elixir")
		"bolt": check(body[0].enchant=="thunder_seal" and body[0].permAttackBonus==6,"bolt")
		_: check(false,"unverified effect "+c.id)

func _contracts() -> bool:
	fresh()
	tx("event",_order("pact_pin"),false)
	_travel("pact_pin")
	var locks: int = B.pack_battle_payload(w,FOE).battle.freeLocks
	tx("event",{"id":"pact_pin","choice":0,"slots":["head-0","head-1"]},false)
	tx("event",_order("pact_pin"))
	var s: Dictionary = w.reels[1].slots[0]
	check(w.pinDebt==1 and s.enchant=="taichu_ink" and s.extraEnchant=="crimson_gold" and not w.features.get("double_enchant",false),"pin exception stays local")
	var battle: Dictionary = B.pack_battle_payload(w,FOE).battle
	check(battle.freeLocks==locks-1 and battle.reels[1].slots[0].extraEnchant=="crimson_gold","lock debt in battle")
	tx("event",{"id":"pact_blood","choice":0,"slots":["head-0","body-0","head-2"]},false)
	w.reels[0].slots[4].permAttackBonus = 6
	tx("event",{"id":"pact_blood","choice":0,"slots":["head-3","head-4","head-5"]},false)
	var blood := _order("pact_blood")
	tx("event",blood)
	check(w.bloodPrice==8 and w.reels[0].slots.size()==3 and w.reels[0].slots.all(func(slot):return slot.uid in blood.slots and slot.permMultBonus==0.35),"three boosted slots")
	check(B.pack_battle_payload(w,FOE).battle.hp==w.hp-8,"blood price")
	w.hp = 4
	check(B.pack_battle_payload(w,FOE).battle.hp==1,"blood floor")
	fresh()
	_travel("pact_life")
	w.maxHp = 44
	tx("event",_order("pact_life"),false)
	w.maxHp = 45
	w.injuryDaysLeft = 5
	tx("event",_order("pact_life"))
	check(w.maxHp==30 and w.hp==24 and W.effective_max_hp(w)==24 and w.reels[0].slots[0].partId=="zouwu" and w.reels[1].slots[0].partId=="cloudFleece" and w.bag.relics.size()==1,"life injury floor and evolution")
	fresh()
	_travel("pact_life")
	tx("event",_order("pact_life"))
	tx("machine",{"town":HOME,"id":"sky"})
	check(w.maxHp==DataDB.machines.sky.hp-15,"switching machines preserves life price")
	fresh()
	_travel("pact_melt")
	w.month = 3
	w.relics = ["taiji"]
	w.bag.relics = ["shackle"]
	w.relicStars = {"taiji":3,"shackle":2}
	tx("open",{"town":HOME})
	tx("consign",{"town":HOME,"kind":"relics","id":"shackle"})
	tx("event",_order("pact_melt"),false)
	w.bag.relics.append_array(["sundial","stone"])
	w.relicStars.sundial = 2
	tx("event",_order("pact_melt"))
	check(w.melted==5 and w.auctions[E.auction_key(w,HOME)].consignments[0].stars==2 and w.bag.relics==["stone"],"escrow excluded, stars counted")
	check(B.pack_battle_payload(w,FOE).battle.melted==5 and "reliquary" in w.relics,"reliquary ready")
	fresh()
	_travel("pact_melt")
	w.relics = ["taiji"]
	w.relicStars.taiji = 3
	w.bag.relics = ["taiji"]
	tx("event",_order("pact_melt"))
	check(w.melted==4,"duplicate relic does not duplicate stars")
	fresh()
	_travel("artisan_box")
	w.gold = 27
	tx("event",_order("artisan_box"),false)
	return true

func _ui() -> bool:
	fresh(256)
	w.features.ghost_market = true
	w.affinity.fuzhu = 78
	w.simulation.npcStates.fuzhu.bonded = true
	W.advance_days(w,59)
	SaveManager.save_world_slot(1,w)
	SceneRouter.current_payload = {"world_slot":1}
	var scene := MAP.instantiate() as OverworldScene
	add_child(scene)
	w = scene.world
	await get_tree().process_frame
	check(scene.hud.unread.visible and scene._friends.size()==4,"mail dot and portraits")
	scene._action("interact")
	if not await _click(scene.hud.modal,"山海故交") or not await _click(scene.hud.modal,"幼年夫诸　"): return false
	var modal := scene.hud.modal as NpcInteractModal
	if not modal: return false
	await _shot("social")
	if not await _click(modal,"确认"): return false
	check(w.affinity.fuzhu==83,"tavern chat")
	for tab in NpcInteractModal.ACTS:
		if not await _click(modal,tab): return false
	scene.start_battle(FOE)
	modal = scene.hud.modal as NpcInteractModal
	if not modal or not await _click(modal,"泉生"): return false
	check(modal.chosen=="fuzhu" and "气运 +12" in modal.footer.text,"prebattle blessing preview")
	scene.open_town(HOME)
	scene.hud.modal.navigate("market",1)
	if not await _click(scene.hud.modal,"鬼市暗摊") or not await _click(scene.hud.modal,"血祭极简轴"): return false
	var event := scene.hud.modal as EventModal
	if not await _click(event,"choice_0") or not await _click(event,"首轴"): return false
	await _shot("pact")
	if not await _click(event,"立契"): return false
	check(not scene.hud.modal and w.reels[0].slots.size()==3,"contract through UI")
	w.bag.relics = ["shackle","taiji"]
	w.relicStars.shackle = 3
	scene.open_event("pact_melt")
	event = scene.hud.modal as EventModal
	if not await _click(event,"choice_0"): return false
	check(event.frame.find_children("*","Label",true,false).any(func(l):return DataDB.relics.shackle.name+" ★3" in l.text and DataDB.relics.taiji.name+" ★1" in l.text),"sacrifice inventory with stars")
	scene.open_town(HOME,"inn")
	if not await _click(scene.hud.modal,"静修") or not await _click(scene.hud.modal,"确认"): return false
	var mail := scene.hud.modal as WorldMailPanel
	check(mail!=null and w.month==3,"automatic month report")
	if not mail: return false
	for m in w.simulation.letters:
		if m.type=="gift":
			mail._read(m.id)
			break
	await _shot("mail")
	if mail.confirm.visible:
		if not await _click(mail,"收下赠礼"): return false
		check(w.simulation.letters.any(func(m):return m.type=="gift" and m.claimed),"attachment UI")
	if not await _click(mail,w.simulation.monthlyReports[0].events[0].label): return false
	check(not scene.hud.modal and w.markers.journal.site in w.simulation.activeEvents,"locate monthly event")
	scene._action("journal")
	if not await _click(scene.hud.modal,"月报"): return false
	check(scene.hud.modal is WorldMailPanel,"J mail")
	scene.hud.close()
	for site in scene.entities.extras:
		w.pos = [site.tile.x,site.tile.y]
		scene.player.tile = site.tile
		scene.entities.interact(site)
		check(scene.hud.modal is NpcInteractModal if site.kind=="npc" else scene.hud.modal is EventModal,"map interaction "+site.id)
		scene.hud.close()
	scene.free()
	return true

func _shot(id: String) -> void:
	if not capture: return
	for i in 3: await get_tree().process_frame
	RenderingServer.force_draw(false)
	var img := get_viewport().get_texture().get_image()
	if img.get_format() in [Image.FORMAT_RGBAH,Image.FORMAT_RGBH,Image.FORMAT_RGBAF,Image.FORMAT_RGBF]:
		img.convert(Image.FORMAT_RGBA8)
		img.linear_to_srgb()
	var path := "/tmp/godot_home/m4-"+id+".png"
	check(img.save_png(path)==OK,path)
	print("Captured ",path," ",img.get_size())

func _click(root: Node, text: String) -> bool:
	await get_tree().process_frame
	for b in root.find_children("*","Button",true,false):
		if (text not in b.text and text!=b.name) or not b.is_visible_in_tree() or b.disabled: continue
		check(Rect2(0,0,1920,1080).encloses(b.get_global_rect()),"button bounds "+text)
		for down in [true,false]:
			var ev := InputEventMouseButton.new()
			ev.position = b.get_global_rect().get_center()
			ev.button_index = MOUSE_BUTTON_LEFT
			ev.pressed = down
			get_viewport().push_input(ev,true)
		await get_tree().process_frame
		while SceneRouter._busy: await get_tree().process_frame
		await get_tree().process_frame
		return true
	push_error("Missing button "+text)
	return false

