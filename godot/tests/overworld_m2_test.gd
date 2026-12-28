extends Node

const E := preload("res://core/world_economy.gd")
const W := preload("res://core/world_state.gd")
const B := preload("res://core/battle_bridge.gd")
const Shots := preload("res://tests/capture_shots.gd")
const TOWN := "taishan_camp"
const MAP := preload("res://scenes/overworld/overworld_scene.tscn")
var checks := 0
var failed := 0
var w: Dictionary
var map: Dictionary

func _ready() -> void:
	SaveManager.begin_test()
	get_tree().create_timer(100,true,false,true).timeout.connect(func():get_tree().quit(2))
	_run.call_deferred()

func check(ok: bool, text: String) -> void:
	checks += 1
	if not ok:
		failed += 1
		push_error(text)

func fresh(seed_val := 41) -> void:
	w = W.create_new(1,seed_val)
	w.gold = 50000
	w.insight = 150
	map = ShanhaiWorldGenerator.generate(seed_val,DataDB.world_region(w.regionId))
	SaveManager.save_world_slot(1,w)

func tx(action: String, args := {}, expect := true) -> Dictionary:
	var before := w.duplicate(true)
	var result := E.transact(w,action,args.merged({"town":TOWN}))
	check(result.ok==expect,action+" / "+result.message)
	if not expect: check(w==before,action+" rejected atomically")
	return result

func _run() -> void:
	check(_trade(),"trade completed")
	check(_growth(),"growth completed")
	check(_combat(),"combat completed")
	check(_auction(),"auction completed")
	check(_travel(),"travel completed")
	check(await _map_ui(),"map & UI completed")
	get_tree().current_scene = null
	check(await _round_trip(),"live encounter to atlas completed")
	var last := get_tree().current_scene
	get_tree().current_scene = self
	if last: last.queue_free()
	await Shots.stop_audio()
	print("M2 RESULT: %d checks, %d failures"%[checks,failed])
	get_tree().quit(1 if failed else 0)

func _trade() -> bool:
	fresh()
	check(DataDB.world_towns.size()==14 and DataDB.world_economy.regions.size()==7,"data tables")
	for town in DataDB.world_towns.values():
		check(town.facilities.size()==(8 if town.tier=="major" else 3),"town services "+town.id)
		for stock in [town.stock,town.get("ghost",{})]:
			for kind in stock:
				for id in stock[kind]:
					check(E.item_price(kind,id)>0 and (kind=="materials" or id in DataDB.get(kind)),town.id+" "+id)
					if kind in ["parts","relics"]:
						check(E.price(E.item_price("materials","box"),1,1,1)>floori(E.item_price(kind,id)*0.35),"box resale ceiling")
	for base in [1,39,60,97,101,180,350]:
		check(E.price(base,0.1,0.15,0.1)==ceili(base*0.9*0.85*0.9),"compound")
		check(E.price(base,0.7,0.8,0.8)==ceili(base*0.5),"discount cap")
	var part := {"kind":"parts","id":"tiger"}
	var old := w.duplicate(true)
	check(E.transact(w,"buy",part.merged({"town":TOWN}),true).ok and old==w,"quote isolation")
	w.roots.fortune_coin = 3
	w.npcDiscount = 0.6
	w.factionDiscount = 0.6
	var bought := tx("buy",part)
	var rev := int(w.revision)
	var stale := w.duplicate(true)
	tx("buy",part.merged({"revision":rev-1}),false)
	var sold := tx("dismantle",part)
	check(not E.transact(stale,"sell",part.merged({"town":TOWN})).ok,"stale inventory rejected")
	check(bought.cost==30 and sold.cost==-21 and w.gold==old.gold-9,"no arbitrage")
	tx("sell",part,false)
	tx("buy",{"kind":"materials","id":"box","ghost":true},false)
	w.features.ghost_market = true
	tx("buy",{"kind":"materials","id":"box","ghost":true})
	check(w.bag.parts.size()+w.bag.relics.size()==1,"ghost blind box")
	w.bag.parts.append("ghost")
	check(tx("sell",{"kind":"parts","id":"ghost"}).cost==-63,"exact 35 percent of 180")
	var med := {"kind":"materials","id":"medicine"}
	tx("buy",med)
	w.hp = 10
	tx("use",med)
	check(w.hp==35 and w.bag.materials.is_empty(),"consumable")
	tx("buy",med)
	tx("sell",med)
	w.gold = 0
	tx("buy",part,false)
	w.gold = 700
	w.injuryDaysLeft = 5
	w.realmTier = 3
	check(tx("heal").cost==30 and w.hp==w.maxHp and not w.injuryDaysLeft,"inn")
	for days in [1,5,15]: tx("rest",{"days":days})
	check(w.day==22,"meditate")
	tx("rest",{"days":16},false)
	for id in ["chest_plain","cave","boss_altar","npc"]: tx("intel",{"id":id})
	check(w.markers.size()==4 and SaveManager.load_world_slot(1).markers==w.markers,"intel persists")
	tx("intel",{"id":"cave"},false)
	tx("wine")
	tx("wine",{},false)
	var normal := {"kind":"wild","enemy_id":"xingxing"}
	var before := B.pack_battle_payload(w,normal).battle as Dictionary
	w.wine = 0
	check(before.energy==B.pack_battle_payload(w,normal).battle.energy+1,"wine bonus")
	w.wine = 3
	for n in 3: E.settle_battle(w,B.pack_battle_payload(w,normal).battle,normal,true)
	check(not w.wine,"wine consumed over 3 battles")
	return true

func _growth() -> bool:
	fresh()
	var slot := {"axis":0,"index":0}
	for cost in [40,55,70,85]: check(tx("forge",slot).cost==cost,"forge curve")
	tx("forge",slot,false)
	check(w.reels[0].slots[0].permAttackBonus==6 and w.reels[0].slots[0].permShieldBonus==4,"growth ceiling")
	var seal := slot.merged({"id":"taichu_ink"})
	tx("enchant",seal,false)
	w.features.town_enchant = true
	w.bag.materials.append(seal.id)
	check(tx("enchant",seal).cost==0 and not w.bag.materials,"scroll")
	var second := slot.merged({"id":"soul_jade","extra":true})
	tx("enchant",second,false)
	w.features.double_enchant = true
	tx("enchant",second)
	w.bag.parts = ["fox"]
	tx("evolve",slot)
	tx("transfer",slot.merged({"id":"fox"}))
	var part: Dictionary = w.reels[0].slots[0]
	check(part.permAttackBonus==6 and part.enchant=="taichu_ink" and part.extraEnchant=="soul_jade" and not part.evolutionProgress and w.bag.parts==["tiger"],"essence")
	for i in 4: tx("evolve",{"axis":0,"index":1})
	check(w.reels[0].slots[1].partId=="zouwu","evolves")
	tx("reorder",slot.merged({"to":2}))
	check(w.reels[0].slots[2].uid==part.uid and w.reels[0].currentIndex==2,"stable UID")
	for fee in [70,90,110]: check(tx("carve",{"axis":1,"index":0}).cost==fee,"carve")
	tx("carve",{"axis":1,"index":0},false)
	tx("forge",{"axis":3,"index":0},false)
	tx("machine",{"id":"fox"})
	tx("card",{"kind":"cards","id":"nudge"})
	tx("upgrade",{"index":0,"id":"nudge"})
	check(w.deck[0]=="nudge+","card upgraded")
	while w.deck.size()>6:
		var count := int(w.get("removed",0))
		if not tx("remove",{"id":w.deck[-1],"index":w.deck.size()-1}).ok: return false
		check(w.removed==count+1,"removed count")
	tx("remove",{"index":0,"id":"nudge+"},false)
	w.bag.relics = ["stone","staff","scroll","taiji"]
	for id in ["stone","staff","scroll"]: tx("equip",{"id":id})
	tx("equip",{"id":"taiji"},false)
	tx("unequip",{"id":"staff"})
	tx("equip",{"id":"taiji"})
	for fee in [140,260]: check(tx("star",{"id":"stone"}).cost==fee,"star fee")
	tx("star",{"id":"stone"},false)
	var old := int(w.insight)
	for id in ["needle","molt","incise","wind_step"]:
		for i in 3:
			var r := tx("root",{"id":id})
			check(r.cost==[30,70,140][i] and r.insightCost==i+1,"root curve")
		tx("root",{"id":id},false)
	var ctx := {"kind":"wild","enemy_id":"xingxing"}
	var s: Dictionary = B.pack_battle_payload(w,ctx).battle
	check(s.machineId=="fox" and s.relicStars.stone==3 and s.shield==6 and s.roots==w.roots and s.deck==w.deck,"battle loadout")
	check(s.reels[0].slots[2].extraEnchant=="soul_jade" and s.reels[0].slots[2].permAttackBonus==6,"battle slot")
	check(s.freeLocks==DataDB.machines.fox.locks+3 and ShanhaiRoots.travel_bonuses(w).stepDiscount==2,"root level applies")
	check(tx("reset").cost==60 and w.insight==old and not w.roots,"respec")
	check(SaveManager.load_world_slot(1)==w,"atomic autosave")
	check(W.valid_save(JSON.parse_string(JSON.stringify(w)),1),"upgraded gear JSON")
	return true

func _combat() -> bool:
	fresh()
	var normal := 0
	var kinds := {}
	for i in 4096:
		var result := E.rewards(w,{"kind":"wild"},{"seed":i})
		if result.drops:
			normal += 1
			kinds[result.drops[0].kind] = true
		if result.gold<25 or result.gold>42 or result.insight!=1 or result.drops.size()>1: return false
	check(normal>930 and normal<1120 and kinds.size()==2,"normal 25%% · %d/4096"%normal)
	for region in DataDB.world_regions.values():
		for kind in ["elite","boss"]:
			var result := E.rewards(w,{"kind":kind,"region_id":region.id},{"seed":324})
			var mult := 2 if kind=="elite" else 3
			check(result.gold>=mult*region.goldRange[0] and result.gold<=mult*region.goldRange[1],"region reward")
			check(result.insight==(2 if kind=="elite" else 5) and result.drops.size()==(1 if kind=="elite" else 0),"rank reward")
	fresh()
	var board := E.bounty_board(w,DataDB.world_town(TOWN),map)
	check(board.size()==3,"three local bounties")
	for b in board: tx("accept",{"id":b.id})
	tx("accept",{"id":board[0].id},false)
	var wild: Dictionary = map.sites[12]
	var id: String = wild.id
	w.bounties.hunt = {"enemyId":wild.enemy_id,"count":1,"progress":0}
	w.quests.hunt = {"enemyId":wild.enemy_id,"count":1,"progress":0}
	w.pos = [wild.tile.x,wild.tile.y]
	tx("intimidate",{"id":id},false)
	w.realmTier = 3
	var prior := w.duplicate(true)
	var amount := E.rewards(prior.duplicate(true),wild,{"seed":int(w.seed)^id.hash()})
	var r := tx("intimidate",{"id":id})
	check(r.gold==floori(amount.gold*0.4) and w.gold==prior.gold+r.gold and r.insight==0 and w.insight==prior.insight and not r.drops and prior.bag==w.bag,"rule A")
	check(w.bounties==prior.bounties and w.quests==prior.quests and w.battles==0,"no quest credit")
	tx("intimidate",{"id":id},false)
	var b: Dictionary = board[0] if board[0].site!=id else board[1]
	var ctx := {"kind":"wild","entity_id":b.site,"enemy_id":b.enemyId}
	var s: Dictionary = B.pack_battle_payload(w,ctx).battle
	var win := E.settle_battle(w,s,ctx,true)
	check(win.insight==1 and w.bounties[b.id].progress==1 and w.regions.taishan.clearedEntities[b.site],"battle settlement & hunt")
	check(E.settle_battle(w,s,ctx,true).is_empty(),"no duplicate reward")
	w.pos = [6,24]
	check(tx("claim",{"id":b.id}).cost==-b.reward,"claim")
	tx("claim",{"id":b.id},false)
	return true

func _auction() -> bool:
	fresh()
	tx("open",{},false)
	w.features.ghost_market = true
	tx("open",{},false)
	w.month = 3
	tx("open")
	var key := E.auction_key(w,TOWN)
	var initial: Dictionary = w.auctions[key].duplicate(true)
	check(initial.lots.size()==5 and initial.bidders.size() in [2,3],"quarterly sale")
	w = JSON.parse_string(JSON.stringify(SaveManager.load_world_slot(1)))
	tx("open")
	check(JSON.parse_string(JSON.stringify(initial))==w.auctions[key],"locked lots after JSON reload")
	var relic := {"kind":"relics","id":"stone"}
	w.bag.relics = ["stone"]
	w.relicStars.stone = 3
	tx("consign",relic)
	tx("consign",relic,false)
	tx("sell",relic,false)
	tx("equip",relic,false)
	check(w.auctions[key].consignments[0].stars==3 and not w.bag.relics,"escrow")
	tx("bid")
	tx("bid",{},false)
	var damaged := w.duplicate(true)
	damaged.auctions[key].consignments[0].erase("id")
	check(not SaveManager.save_world_slot(1,damaged),"reject damaged escrow")
	var paused: Dictionary = w.auctions[key].duplicate(true)
	w = SaveManager.load_world_slot(1)
	tx("open")
	check(w.auctions[key]==paused and paused.highestBidder=="player" and paused.bidRound==1,"resume bid")
	var before := int(w.gold)
	tx("pass")
	check(w.auctions[key].highestBidder not in ["player",""],"NPC counter")
	for i in 40:
		if w.auctions[key].currentLot>0: break
		tx("pass" if w.auctions[key].highestBidder=="player" else "bid")
	var lot: Dictionary = w.auctions[key].lots[0]
	check(lot.buyer=="player" and w.gold==before-lot.price and lot.id in w.bag[lot.kind],"live bid won once")
	tx("bid")
	var bid := int(w.auctions[key].highestBid)
	tx("settle")
	check(w.auctions[key].settled and w.auctions[key].lots[1].buyer=="player" and w.receipts[1].net==-bid,"early settlement")
	check(w.auctions[key].lots.slice(2).all(func(x):return x.buyer not in ["player",""]),"uncontested NPC lots")
	tx("settle",{},false)
	tx("open")
	check(w.auctions[key].settled,"no reopening")
	var sold := false
	var returned := false
	for i in 40:
		fresh(117+i)
		w.month = [3,6,9,12][i%4]
		w.day = 30
		w.features.ghost_market = true
		w.bag.parts.append("dragonHead")
		tx("open")
		key = E.auction_key(w,TOWN)
		tx("consign",{"kind":"parts","id":"dragonHead"})
		tx("bid")
		w.gold = 0
		var old := w.duplicate(true)
		W.advance_days(w,1)
		var auction: Dictionary = w.auctions[key]
		check(auction.settled and not auction.consignments and not auction.lots[0].buyer and w.gold>=0,"insufficient bid no debt")
		check(w.receipts.size()==2 and SaveManager.load_world_slot(1)==w,"automatic receipt persisted")
		W.advance_days(old,1,false)
		check(old.receipts==w.receipts and old.bag==w.bag,"seed repeatability")
		if w.receipts[-1].net==0:
			returned = true
			check(w.bag.parts==["dragonHead"],"unsold item returned")
		else:
			sold = true
			var estimate := E.item_price("parts","dragonHead")
			check(not w.bag.parts and w.gold==w.receipts[-1].net and w.gold>=floori(estimate*0.9*0.9) and w.gold<=ceili(estimate*1.35*0.9),"consignment paid")
		if sold and returned and i>=3: break
	check(sold and returned,"both consignment outcomes")
	fresh()
	w.features.ghost_market = true
	w.month = 12
	w.day = 30
	tx("open")
	key = E.auction_key(w,TOWN)
	tx("bid")
	var fee := int(w.auctions[key].highestBid)
	var gold := int(w.gold)
	tx("rest",{"days":5})
	check(w.year==2 and w.month==1 and w.day==5 and w.gold==gold-fee and w.auctions[key].settled,"inn closes year-end auction")
	check(SaveManager.load_world_slot(1).auctions==w.auctions,"inn saves settlement")
	check(W.valid_save(JSON.parse_string(JSON.stringify(w)),1),"settled ledger JSON")
	return true

func _travel() -> bool:
	fresh()
	var dest: Dictionary = map.sites[5]
	var id := E.waypoint_id(w.regionId,dest)
	w.litTowns.append("guishan_pass")
	tx("teleport",{"id":"guishan_pass"},false)
	w.litWaypoints.append(id)
	w.litWaypoints.append("guishan_pass")
	w.roots.wind_step = 2
	var old := int(w.gold)
	var full := w.duplicate(true)
	full.litWaypoints.clear()
	for region in DataDB.world_regions.values():
		for s in ShanhaiWorldGenerator.generate(int(w.seed),region).sites:
			if s.kind.begins_with("town") or s.kind=="waypoint": full.litWaypoints.append(E.waypoint_id(region.id,s))
	check(E.waypoints(full).size()==35,"all 35 keys including seven boss approach stones")
	check(tx("teleport",{"id":id}).cost==8 and w.pos==[dest.tile.x,dest.tile.y],"local waypoint")
	check(tx("teleport",{"id":"guishan_pass"}).cost==36 and w.regionId=="guishan","cross-region")
	check(old-w.gold==44 and w.day==1 and w.month==1 and w.year==1 and id not in w.litTowns,"zero days, networks separate")
	check(w.pos==[6,24] and SaveManager.load_world_slot(1).pos==w.pos,"landing")
	var test_map := {"regionId":w.regionId,"terrain":[["mountain","water"],["road","water"]]}
	check(E.landing(w,test_map,Vector2i.ZERO)==Vector2i(0,1),"nearest legal tile")
	w.features.free_flight = true
	check(E.landing(w,test_map,Vector2i.ZERO)==Vector2i.ZERO,"flight permission")
	w.pos = [2,24]
	tx("gate",{"id":"gouwu"},false)
	w.realmTier = 3
	tx("gate",{"id":"gouwu"},false)
	w.seals.append("seal_guishan")
	tx("gate",{"id":"gouwu"})
	check(w.regionId=="gouwu" and w.day==1,"gate checks realm")
	return true

func _view() -> OverworldScene:
	SaveManager.save_world_slot(1,w)
	SceneRouter.current_payload = {"world_slot":1}
	var scene := MAP.instantiate() as OverworldScene
	add_child(scene)
	scene.set_process(false)
	w = scene.world
	return scene

func _map_ui() -> bool:
	fresh(401)
	for key in ["litWaypoints","auctions","receipts","markers","revision","relicStars"]: w.erase(key)
	w.regions.taishan = {"revealed":{"legacy":true}}
	var scene := _view()
	check(TOWN in w.litWaypoints and scene.runtime.revealedHidden.legacy,"M1 discovery migration")
	var chest: Dictionary = scene.map.sites[8]
	var cave: Dictionary = scene.map.sites[10]
	check(not scene._sites.has(chest.tile) and not scene._landmarks.has(cave.tile),"no hidden meshes/labels")
	w.pos = [chest.tile.x,chest.tile.y]
	tx("collect",{"id":chest.id},false)
	w.pos = [6,24]
	var compass := {"kind":"materials","id":"compass"}
	tx("buy",compass)
	tx("use",compass)
	check(w.compass and not scene.entities.visible(chest),"compass still needs K")
	scene._action("scan")
	check(not w.get("compass",false),"successful scan consumes bonus")
	check(chest.id in scene.runtime.revealedHidden and scene._landmarks.has(chest.tile) and scene._sites.has(cave.tile),"scan renders")
	var sign: Dictionary = scene.map.sites[7]
	check(scene.entities.nearest_town(sign.tile).id==TOWN,"sign nearest town")
	for kind in ["chest_hidden","spring","chest_plain","stele","cave","special_prop"]:
		for site in scene.map.sites:
			if site.kind!=kind: continue
			w.pos = [site.tile.x,site.tile.y]
			scene.player.tile = site.tile
			scene.entities.interact(site)
			check(site.id in w.regions.taishan.clearedEntities and not scene._landmarks.has(site.tile),"collected "+kind)
			tx("collect",{"id":site.id},false)
			break
	var saved := SaveManager.load_world_slot(1)
	check(saved.regions.taishan.clearedEntities.size()==6,"persistent loot")
	var wp: Dictionary = scene.map.sites[5]
	scene.player.tile = wp.tile+Vector2i.LEFT
	check(scene.entities.light_nearby() and w.litWaypoints.size()==2 and w.litTowns.size()==1,"wild lighting")
	scene.player.tile = scene.map.sites[1].tile
	check(scene.entities.light_nearby() and w.litTowns.size()==2 and w.litWaypoints.size()==3,"town lighting")
	scene.entities.patrol()
	check(scene.runtime.get("patrol",{}).size()>0 and scene._actors.size()==17,"patrol")
	scene.free()
	fresh(401)
	w.features = {"ghost_market":true,"town_enchant":true,"double_enchant":true}
	w.month = 3
	w.gold = 1850
	w.insight = 25
	w.realmTier = 3
	w.bag.parts = ["dragonHead","fox","iron"]
	w.bag.relics = ["stone","scroll"]
	w.relics = ["taiji"]
	w.bag.cards = ["lock"]
	w.bag.materials = ["medicine"]
	w.litWaypoints.append("taishan_spring_post")
	w.litWaypoints.append("guishan_pass")
	for site in map.sites:
		if site.kind=="waypoint": w.litWaypoints.append(E.waypoint_id(w.regionId,site))
	tx("intel",{"id":"cave"})
	tx("accept",{"id":E.bounty_board(w,DataDB.world_town(TOWN),map)[0].id})
	scene = _view()
	scene._action("interact")
	var town := scene.hud.modal as TownPanel
	check(town.page=="tavern" and town.rows.get_child_count()==3,"enter town")
	for page in DataDB.world_town(TOWN).facilities:
		if page=="auction": continue
		for tab in maxi(1,TownPanel.TABS.get(page,[]).size()):
			town.navigate(page,tab)
			check(town.detail!=null,page+" tab "+str(tab))
			if town.rows.get_child_count(): town.rows.get_child(0).pressed.emit()
			await get_tree().process_frame
	town.navigate("forge")
	town.rows.get_child(0).pressed.emit()
	town.confirm.pressed.emit()
	check(w.reels[0].slots[0].permAttackBonus==2,"UI confirm")
	town.rows.get_child(0).pressed.emit()
	await _shot("forge")
	town.navigate("auction")
	var auction := scene.hud.modal as AuctionModal
	auction._switch(1)
	auction._switch(2)
	auction._switch(0)
	auction.offer("bid",{},"竞拍")
	auction.commit()
	check(auction.sale.highestBidder=="player","auction UI")
	await _shot("auction")
	scene.hud.close()
	scene._action("build")
	check(scene.hud.modal is TownPanel and scene.hud.modal.page=="loadout","B equipment")
	for key in ["loadout","wheels","bag","deck"]:
		scene.hud.modal.navigate(key)
		check(scene.hud.modal.detail!=null,"build page "+key)
		await get_tree().process_frame
	scene.hud.close()
	for tile in scene.player.grid.get_id_path(scene.player.tile,scene.map.sites[1].tile):
		scene.fog.reveal(tile,7)
	scene.fog.reveal(scene.player.tile,8)
	scene._action("map")
	var atlas := scene.hud.modal as WorldAtlasOverlay
	check(atlas.points.size()==6,"M lit points")
	atlas.offer("teleport",{"id":"guishan_pass"},"邽山恶风谷 · 传送消耗 0 日")
	await _shot("atlas")
	scene.free()
	return true

func _shot(id: String) -> void:
	if DisplayServer.get_name()=="headless" or "--shots" not in OS.get_cmdline_user_args(): return
	for i in 8: await get_tree().process_frame
	RenderingServer.force_draw(false)
	var img := get_viewport().get_texture().get_image()
	if img.get_format() in [Image.FORMAT_RGBAH,Image.FORMAT_RGBH,Image.FORMAT_RGBAF,Image.FORMAT_RGBF]:
		img.convert(Image.FORMAT_RGBA8)
		img.linear_to_srgb()
	var path := "/tmp/godot_home/m2-"+id+".png"
	check(img.save_png(path)==OK,path)
	print("Captured ",path," ",img.get_size())

func _click(root: Node, text: String) -> bool:
	for b in root.find_children("*","Button",true,false):
		if text not in b.text or not b.is_visible_in_tree() or b.disabled: continue
		check(Rect2(0,0,1920,1080).encloses(b.get_global_rect()),"bounds "+text)
		for pressed in [true,false]:
			var event := InputEventMouseButton.new()
			event.position = b.get_global_rect().get_center()
			event.button_index = MOUSE_BUTTON_LEFT
			event.pressed = pressed
			get_viewport().push_input(event,true)
		await get_tree().process_frame
		while SceneRouter._busy: await get_tree().process_frame
		await get_tree().process_frame
		return true
	return false

func _round_trip() -> bool:
	fresh(401)
	SaveManager.prefs.merge({"mute":true,"speed":4.0,"simple":true},true)
	AudioDirector.apply_prefs()
	w.realmTier = 3
	w.pos = [9,24]
	w.features.free_flight = true
	w.litWaypoints.append("guishan_pass")
	var target: Dictionary = map.sites[12]
	w.bounties.hunt = {"enemyId":target.enemy_id,"count":1,"progress":0}
	SaveManager.save_world_slot(1,w)
	SceneRouter.goto_scene(B.MAP_SCENE,{"world_slot":1},true)
	await get_tree().scene_changed
	var scene := get_tree().current_scene as OverworldScene
	check(scene.player.walk_to(Vector2i(10,24)),"approach wild")
	var until := Time.get_ticks_msec()+2000
	while not scene.hud.modal and Time.get_ticks_msec()<until: await get_tree().process_frame
	if not scene.hud.modal: return false
	check(scene.hud.modal.find_children("*","Button",true,false).any(func(b):return b.text=="威压驱散"),"two-level gap prompt")
	if not await _click(scene.hud.modal,"切入造化轮实战"): return false
	var bs := get_tree().current_scene as BattleScene
	if not bs or bs._overworld_ctx.encounter.entity_id!=target.id: return false
	bs._on_spin()
	while bs.director.busy: await get_tree().process_frame
	bs.state.enemyHp = 1
	bs.state.spell.attack = 1000
	bs._on_attack()
	while bs.director.busy: await get_tree().process_frame
	if not await _click(bs._modal_root,"收卷归途"): return false
	scene = get_tree().current_scene as OverworldScene
	check(scene.world.wins==1 and scene.world.bounties.hunt.progress==1 and scene._actors.size()==16 and target.id in scene.runtime.clearedEntities,"real wild return")
	var day := int(scene.world.day)
	var gold := int(scene.world.gold)
	Shots.press_key(get_viewport(),KEY_M)
	await get_tree().process_frame
	if not await _click(scene.hud.modal,"逆风关"): return false
	if not await _click(scene.hud.modal,"确认传送"): return false
	scene = get_tree().current_scene as OverworldScene
	check(scene.world.regionId=="guishan" and scene.world.day==day and scene.world.gold==gold-45 and scene.player.tile==Vector2i(6,24),"paid cross-region reload")
	check("guishan_pass" in scene.world.litTowns and scene.world.regions.taishan.clearedEntities.has(target.id),"town lit on arrival with original region intact")
	return true
