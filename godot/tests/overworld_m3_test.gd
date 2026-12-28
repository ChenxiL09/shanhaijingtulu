extends Node

const W := preload("res://core/world_state.gd")
const B := preload("res://core/battle_bridge.gd")
const E := preload("res://core/world_economy.gd")
const Q := preload("res://core/world_quest.gd")
const Shots := preload("res://tests/capture_shots.gd")
const MAP := preload("res://scenes/overworld/overworld_scene.tscn")
const BOSS := {"kind":"boss","enemy_id":"fei_boss"}
const CHOICE := {"boss":"fei_boss","axis":1,"index":0,"branch":"divine_purify_body","equip":-1}
var checks := 0
var failures := 0
var capture := false

func _ready() -> void:
	SaveManager.begin_test()
	capture = "--shots" in OS.get_cmdline_user_args() and DisplayServer.get_name()!="headless"
	get_tree().create_timer(160,true,false,true).timeout.connect(func(): get_tree().quit(2))
	_run.call_deferred()

func check(ok: bool, msg: String) -> void:
	checks += 1
	if not ok:
		failures += 1
		push_error(msg)

func _run() -> void:
	check(_rules(),"boss tests completed")
	check(_divine(),"divine tests completed")
	check(_quest(),"spring tests completed")
	SaveManager.begin_test()
	SaveManager.prefs.merge({"mute":true,"speed":4.0,"simple":true},true)
	AudioDirector.apply_prefs()
	get_tree().current_scene = null
	check(await _journey(),"live MVP route completed")
	var last := get_tree().current_scene
	get_tree().current_scene = self
	if last: last.queue_free()
	await Shots.stop_audio()
	print("M3 RESULT: %d checks, %d failures"%[checks,failures])
	get_tree().quit(1 if failures else 0)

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

func _rules() -> bool:
	check(DataDB.enemy_order.size()==23 and DataDB.enemies.fei.rank=="normal" and DataDB.enemies.fei.hp==565,"classic Fei unchanged")
	check(DataDB.world_enemy_order[0]=="fei_boss" and DataDB.enemies.fei_boss.hp==580,"Taishan boss")
	var verses := []
	for cue in ["enter","shift","fall"]:
		var line := BossDrama.verse("fei_boss",cue)
		check(line==DataDB.boss_verses.fei_boss[cue] and line.length()>6 and line not in verses,cue)
		verses.append(line)
	for n in 4:
		var world := W.create_new(1,73)
		var ctx := BOSS.merged({"env_mods":{"purified_springs":n}})
		var s: Dictionary = B.pack_battle_payload(world,ctx).battle
		check(s.enemyId=="fei_boss" and s.enemyShield==72-24*n and s.plagueInterval==n+1 and s.intent.name=="行水则竭","spring level %d"%n)
		s.spell.shield = 10
		s.enemyShield = 2000
		var normal := s.duplicate(true)
		normal.stage = 2
		var clear := ShanhaiResolution.preview(normal)
		var dry := ShanhaiResolution.preview(s)
		check(dry.clash.advantage.is_empty() and clear.shield>0 and dry.shield==floori(clear.shield*0.7),"30% shield suppression")
		var struck := _strike(s)
		check(struck.state.reels[1].slots.size()==s.reels[1].slots.size()+1 and struck.state.reels[1].slots.back().partId=="rot","body blight")
		s.reels[2].slots[0].partId = "fish"
		normal.reels[2].slots[0].partId = "fish"
		check(ShanhaiResolution.preview(s).shield==ShanhaiResolution.preview(normal).shield,"water keeps shield")
		check(_strike(s).state.reels[1].slots.size()==s.reels[1].slots.size(),"water avoids blight")
		s.enemyShield = 0
		s.spell.attack = 5000
		var shift := _strike(s)
		var second: Dictionary = shift.state
		check(second.stage==2 and second.enemyHp==290 and second.intent.name=="天下大疫" and shift.events.filter(func(e):return e.type=="stage").size()==1,"no phase skip")
		var total := 0
		for t in range(1,13):
			var tick := second.duplicate(true)
			tick.turn = second.plagueStart+t
			tick.enemyShield = 9999
			tick.reels[0].locked = true
			tick.reels[1].locked = true
			var after := _strike(tick)
			check(not after.events.any(func(e):return e.type=="stage"),"one transition")
			for i in 5:
				var add: int = after.state.reels[i].slots.size()-tick.reels[i].slots.size()
				check(add==int(i==2 and t%(n+1)==0),"unlocked axis / interval %d/%d/%d"%[i,t,n])
				total += add
		check(total==[12,6,4,3][n],"four frequencies")
	return true

func _divine() -> bool:
	for id in DataDB.world_boss_part_ids:
		var part: Dictionary = DataDB.parts[id]
		check(part.tier=="divine" and part.axis in W.AXES and part.effects.size()>0 and DataDB.part_texture(id)!=null and id not in DataDB.part_order,"world definition "+id)
	var w := W.create_new(1,521)
	var seal := {"town":Q.CAMP,"axis":0,"index":0,"id":"soul_jade"}
	check(not E.transact(w,"enchant",seal,true).ok,"forge locked")
	var gate := w.duplicate(true)
	gate.pos = [2,24]
	gate.realmTier = 2
	check(not E.transact(gate,"gate",{"id":"guishan"},true).ok,"realm alone cannot open gate")
	check(SaveManager.save_world_slot(1,w),"initial slot")
	var boss: Dictionary = B.pack_battle_payload(w,BOSS).battle
	check(E.settle_battle(w,boss,BOSS,true).pending_boss_ascension=="fei_boss","save pending")
	w = SaveManager.load_world_slot(1)
	var before := w.duplicate(true)
	check(W.valid_save(JSON.parse_string(JSON.stringify(w)),1),"pending survives JSON")
	check(not W.valid_save(w.merged({"pending_boss_ascension":"missing"},true),1),"bad pending rejected")
	check(E.settle_battle(w,boss,BOSS,true).is_empty(),"no duplicate battle while pending")
	for bad in [{"axis":0},{"axis":3},{"index":-1},{"branch":"?"},{"equip":999},{"boss":"qiongqi_boss"},{"revision":-1}]:
		check(not E.transact(w,"ascend",CHOICE.merged(bad,true)).ok and w==before and SaveManager.load_world_slot(1)==before,"invalid grant rolls back "+str(bad))
	check(E.transact(w,"ascend",CHOICE,true).ok and w==before,"preview has no side effects")
	check(E.transact(w,"ascend",CHOICE).ok and w.bag.parts==["feiHead"] and w.seals==["seal_taishan"] and w.realmTier==2,"bag and seal")
	check(w.revision==before.revision+1 and not E.transact(w,"ascend",CHOICE).ok and w.bag.parts.size()==1,"one atomic claim")
	check(not E.transact(before,"ascend",CHOICE).ok,"stale grant rejected")
	w = SaveManager.load_world_slot(1)
	check(E.transact(w,"enchant",seal).ok and w.reels[0].slots[0].enchant==seal.id,"forge actually unlocked")
	var readback: Dictionary = JSON.parse_string(JSON.stringify(w))
	check(W.valid_save(readback,1),"divine save JSON")
	readback.reels[1].slots[0].divineBranches["1"].erase("shield")
	check(not W.valid_save(readback,1),"broken divine binding rejected")
	var slot: Dictionary = w.reels[1].slots[0]
	check(slot.divineBranchId==CHOICE.branch and slot.divineSourceBoss=="fei_boss" and slot.divineTier==1,"branch metadata")
	check(not W.bind_divine(slot,"fei_boss","divine_plague_body"),"same tier needs confirmation")
	var extra := slot.duplicate(true)
	check(W.bind_divine(extra,"fei_boss","divine_plague_body",true) and extra.divineBranches.size()==1 and extra.divineAttackBonus==16,"replace, never stack same tier")
	var second: Dictionary = DataDB.boss_ascensions.xiangliu_boss.divineBranches[0]
	check(W.bind_divine(extra,"xiangliu_boss",second.id) and extra.divineBranches.size()==2 and extra.divineAttackBonus==16+second.bonusAttack,"two tiers remain independent")
	w.bag.parts.append("horse")
	check(W.transfer_slot_essence(w,1,0,"horse",0) and slot.divineBranchId==CHOICE.branch and slot.partId=="horse","essence carries divinity")
	check(W.transfer_slot_essence(w,0,0,"feiHead",0),"equip from bag")
	slot.permAttackBonus = 12
	slot.permShieldBonus = 8
	slot.permMultBonus = 0.3
	var ctx := {"kind":"wild","enemy_id":"xingxing"}
	for turn in 4:
		var state: Dictionary = B.pack_battle_payload(w,ctx).battle
		var folded: Dictionary = state.reels[1].slots[0]
		check(folded.permAttackBonus==20 and folded.permShieldBonus==22 and is_equal_approx(folded.permMultBonus,0.9),"fold once")
		var plain := state.duplicate(true)
		plain.reels[1].slots[0].permAttackBonus -= 8
		plain.reels[1].slots[0].permShieldBonus -= 14
		plain.reels[1].slots[0].permMultBonus -= 0.6
		var old := ShanhaiResolution.preview(plain)
		var active := ShanhaiResolution.preview(state)
		check(active.steps[1].attack==old.steps[1].attack+8 and active.baseShield==old.baseShield+14 and active.mult>old.mult,"divinity affects receipt")
		folded.permAttackBonus += 100
		folded.permShieldBonus += 100
		W.clamp_slot_growth(state)
		check(folded.permAttackBonus==20 and folded.permShieldBonus==22,"live cap")
		if turn==0:
			state.enemyShield = 9000
			for i in [1,2]:
				var reel: Dictionary = state.reels[i]
				reel.currentIndex = reel.slots.size()
				reel.slots.append(ShanhaiSetup.make_slot("junk"+str(i),"rot" if i==1 else "rock"))
			var receipt := ShanhaiResolution.preview(state)
			check(receipt.trueDamage==48 and receipt.hpDamage==48 and receipt.steps.any(func(beat):return "白首" in beat.label),"two junk slots pierce 9000 armor")
			check(_strike(state).state.enemyHp==62,"actual plague damage")
			state.reels[2].slots.pop_back()
			state.reels[2].currentIndex = 0
		B.apply_battle_result(w,state,ctx,true)
		slot = w.reels[1].slots[0]
		check(slot.permAttackBonus==12 and slot.permShieldBonus==8 and is_equal_approx(slot.permMultBonus,0.3) and slot.divineShieldBonus==14,"unfold without drift")
	return true

func _quest() -> bool:
	var w := W.create_new(1,218,"sky")
	var region := DataDB.world_region("taishan")
	var overlap := false
	for seed_val in 24:
		var live := ShanhaiWorldGenerator.generate(seed_val,region)
		var reload := live.duplicate(true)
		var runtime := {"purifiedSprings":{}}
		var reverse := Q.springs(live)
		reverse.reverse()
		for site in reverse:
			for other in reverse:
				if site!=other and site.tile.distance_squared_to(other.tile)<64: overlap = true
			runtime.purifiedSprings[site.id] = true
			Q.apply_region_mutations(live,runtime)
		Q.apply_region_mutations(reload,runtime)
		check(live==reload,"reverse purification order %d"%seed_val)
	check(overlap,"tested intersecting springs")
	var base := ShanhaiWorldGenerator.generate(w.seed,region)
	var sites := Q.springs(base)
	check(sites.size()==3,"three stable springs")
	var collected: String = sites[0].id
	w.regions.taishan = {"revealedHidden":{collected:true},"clearedEntities":{collected:true}}
	check(SaveManager.save_world_slot(1,w),"old M2 save")
	SceneRouter.current_payload = {"world_slot":1}
	var scene := MAP.instantiate() as OverworldScene
	add_child(scene)
	scene.set_process(false)
	w = scene.world
	check(not scene.entities.visible(sites[0]),"collected spring absent before quest")
	check(E.transact(w,"meet_fuzhu",{"town":Q.CAMP}).ok and not E.transact(w,"meet_fuzhu",{"town":Q.CAMP}).ok,"one quest")
	scene.after_transaction()
	scene._sync_view()
	check(scene.entities.visible(sites[0]) and w.markers.journal.site==collected,"previously collected spring can be purified")
	var before: Array = scene.map.terrain.duplicate(true)
	var old_trees: Dictionary = scene.map.springGroves.duplicate()
	var points := {}
	for prop in scene.ground.props: points[prop.id]=prop.point
	var sorts := scene.renderer.full_sorts
	var uploads := scene.renderer.uploads
	for i in 3:
		var site: Dictionary = sites[i]
		var ctx := Q.guardian(site)
		scene.fog.scan(site.tile,1,sites)
		var state: Dictionary = B.pack_battle_payload(w,ctx).battle
		check(E.settle_battle(w,state,ctx,true).is_empty(),"no long-range guardian credit")
		w.pos = [site.tile.x,site.tile.y]
		var defeated := w.duplicate(true)
		B.apply_battle_result(defeated,state,ctx,false)
		check(Q.purified_count(defeated)==i and defeated.injuryDaysLeft==5,"lost guardian does not clear")
		var reward := E.settle_battle(w,state,ctx,true)
		check(reward.purified==site.id and Q.purified_count(w)==i+1 and w.quests[Q.SPRINGS].progress==i+1,"quest progress")
		check(E.settle_battle(w,state,ctx,true).is_empty(),"single-use guardian and gift")
		scene.apply_region_mutations()
		check(not Q.apply_region_mutations(scene.map,scene.runtime),"overlay idempotent")
		check(B.pack_battle_payload(w,BOSS).battle.enemyShield==24*(2-i),"springs affect boss immediately")
		var reference := ShanhaiWorldGenerator.generate(w.seed,region)
		check(reference==base,"deterministic source terrain and POIs")
		Q.apply_region_mutations(reference,JSON.parse_string(JSON.stringify(scene.runtime)))
		check(scene.map.terrain==reference.terrain and scene.map.springGroves==reference.springGroves,"load overlays reproduce every tile and grove")
	var cleared := 0
	for p in scene.map.springZones:
		if before[p.y][p.x]=="hazard":
			cleared += 1
			check(scene.map.terrain[p.y][p.x]=="plain" and scene.player.grid.get_point_weight_scale(p)==1.0 and scene.ground._terrain.get_pixelv(p).b==0,"terrain + path + GPU mask")
	check(cleared>0 and old_trees.size()>0,"real blight coverage")
	for p in old_trees:
		check(old_trees[p]=="tree_b" and scene.ground._grove_trees[p].type=="tree_a","green slices")
	check(sorts==scene.renderer.full_sorts and scene.renderer.uploads>uploads,"only dirty depth bands uploaded")
	check(w.features.fuzhu_resident and scene.runtime.residents.fuzhu==Q.CAMP and w.quests[Q.SPRINGS].completed and "deer" in w.bag.parts and "gather" in w.bag.cards,"Fuzhu settles and gifts")
	check(scene.runtime.clearedEntities.has(collected) and scene.runtime.clearedEntities.size()==4,"ordinary collection independent")
	var recovered := MAP.instantiate() as OverworldScene
	add_child(recovered)
	check(recovered.world==w and recovered.map.terrain==scene.map.terrain and recovered.ground._terrain.get_data()==scene.ground._terrain.get_data(),"reload terrain texture and state")
	for prop in recovered.ground.props: check(points[prop.id]==prop.point,"no forest or mountain drift "+str(prop.id))
	scene.free()
	recovered.free()
	return true

func _shot(id: String) -> void:
	if not capture: return
	for i in 3: await get_tree().process_frame
	RenderingServer.force_draw(false)
	var img := get_viewport().get_texture().get_image()
	if img.get_format() in [Image.FORMAT_RGBAH,Image.FORMAT_RGBH,Image.FORMAT_RGBAF,Image.FORMAT_RGBF]:
		img.convert(Image.FORMAT_RGBA8)
		img.linear_to_srgb()
	var path := "/tmp/godot_home/m3-"+id+".png"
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

func _walk(scene: OverworldScene, site: Dictionary) -> bool:
	var player := scene.player
	scene.hud.close()
	if site.tile!=player.tile and not player.walk_to(site.tile): return false
	while player.route:
		player.advance(0.35)
		if scene.hud.modal and player.route: scene.hud.close()
	scene.hud.close()
	if site.hidden: scene._action("scan")
	scene.entities.interact(site)
	return site.tile==player.tile and scene.hud.modal!=null

func _fight(button_text: String, id: String) -> bool:
	var scene := get_tree().current_scene as OverworldScene
	if not await _click(scene.hud.modal,button_text): return false
	var bs := get_tree().current_scene as BattleScene
	if not bs or bs.state.enemyId!=id: return false
	while bs.boss_drama.visible or bs.boss_fx.visible: await get_tree().process_frame
	var is_boss := id=="fei_boss"
	if is_boss: check(bs.state.enemyShield==0 and bs._overworld_ctx.encounter.env_mods.purified_springs==3,"actual altar + purified environment")
	var saw_shift := false
	var saw_mist := false
	for i in 15:
		bs._on_spin()
		while bs.director.busy: await get_tree().process_frame
		if bs.state.phase!="modify": return false
		var shifting: bool = is_boss and bs.state.stage==1 and bs.state.enemyHp-bs.preview.hpDamage==290
		if shifting:
			SaveManager.prefs.merge({"speed":1.0 if capture else 2.0,"simple":false},true)
			bs.vfx.quality = InkDepth.Quality.HIGH
			bs.enemy._quality = InkDepth.Quality.HIGH
		bs._on_attack()
		while bs.director.busy:
			if shifting and bs.boss_drama.visible and not saw_shift:
				saw_shift = true
				check(bs.boss_drama._verse_lbl.text==DataDB.boss_verses.fei_boss.shift,"live transition verse")
				if capture:
					await get_tree().create_timer(.44).timeout
					await _shot("fei")
			if shifting and bs.boss_fx.visible and "天下大疫" in bs.boss_fx._caption: saw_mist = true
			await get_tree().process_frame
		SaveManager.prefs.merge({"speed":4.0,"simple":true},true)
		if bs.state.phase=="won": break
		if bs.state.phase=="lost" or bs._modal_root: return false
	print("M3 battle ",id," · ",bs.state.turn," turns · HP ",bs.state.hp)
	if bs.state.phase!="won" or not bs._modal_root: return false
	if is_boss:
		check(saw_shift and saw_mist and bs.state.stage==2,"boss ran both phases with verse and plague effect")
		check(bs._modal_root.find_children("*","Label",true,false).any(func(l):return l.text==BossDrama.verse(id,"fall")),"fall verse")
		check(SaveManager.load_world_slot(1).pending_boss_ascension==id,"already durable before victory button")
	return await _click(bs._modal_root,"收卷归途")

func _journey() -> bool:
	var w := W.create_new(1,218,"sky")
	check(SaveManager.save_world_slot(1,w),"fresh world")
	SceneRouter.goto_scene(B.MAP_SCENE,{"world_slot":1},true)
	await get_tree().scene_changed
	var scene := get_tree().current_scene as OverworldScene
	check(scene.world.realmTier==1 and not scene.world.reels[3].unlocked and not scene.world.reels[4].unlocked,"three-axis start")
	var initial := scene.fog.mask.count(0)
	if not _walk(scene,scene.map.sites[12]) or not await _fight("切入造化轮实战","xingxing"): return false
	scene = get_tree().current_scene
	check(scene.world.gold>50 and scene.fog.mask.count(0)<initial,"explore and earn")
	if not _walk(scene,scene.map.sites[0]): return false
	var town := scene.hud.modal as TownPanel
	if not await _click(town,"天工铸炉") or not await _click(town,"永久攻") or not await _click(town,"确认"): return false
	check(scene.world.reels[0].slots[0].permAttackBonus==2,"actually forged starter")
	if not await _click(town,"听闻阁") or not await _click(town,"幼年夫诸") or not await _click(town,"接下委托") or not await _click(town,"确认"): return false
	check(Q.SPRINGS in scene.world.quests,"tavern accepts quest")
	scene.hud.close()
	for i in 3:
		var site: Dictionary = Q.springs(scene.map)[i]
		Shots.press_key(get_viewport(),KEY_J)
		await get_tree().process_frame
		var journal := scene.hud.modal as QuestLogPanel
		if not journal: return false
		if i==1: await _shot("journal")
		if not await _click(journal,site.id): return false
		check(scene.world.markers.journal.site==site.id and scene._pan+scene.player.point==scene.camera.tile_to_world(site.tile),"J locate + pan")
		if not _walk(scene,site) or not await _fight("迎战守泉疫兽","gudiao"): return false
		scene = get_tree().current_scene
		check(Q.purified_count(scene.world)==i+1 and site.id in scene.runtime.purifiedSprings,"actual guardian settlement")
	check(scene.world.features.fuzhu_resident and scene.world.wins==4,"three springs cleared")
	if not _walk(scene,scene.map.sites[4]) or not await _fight("切入造化轮实战","fei_boss"): return false
	scene = get_tree().current_scene
	check(scene.hud.modal is BossAscensionModal and scene.world.wins==5 and scene.world.realmTier==1,"pending panel automatically opened")
	if not await _click(scene.hud.modal,"存档回标题"): return false
	var title := get_tree().current_scene as TitleScene
	if not title: return false
	# Exercise the disk JSON representation without touching a user's save files.
	var serialized := JSON.stringify(SaveManager.load_world_slot(1),"",true,true)
	check(SaveManager.save_world_slot(1,JSON.parse_string(serialized)),"resume pending from serialized world")
	title._enter_world(1)
	while SceneRouter._busy: await get_tree().process_frame
	scene = get_tree().current_scene
	var choice := scene.hud.modal as BossAscensionModal
	if not choice: return false
	Shots.press_key(get_viewport(),KEY_ESCAPE)
	check(scene.hud.modal==choice and scene.world.seals.is_empty(),"pending survives title and Esc")
	for target in ["equip_0","index_2","divine_plague_body"]:
		if not await _click(choice,target): return false
	await _shot("ascension")
	if not await _click(choice,"受印蜕变"): return false
	w = scene.world
	check(not scene.hud.modal and w.realmTier==2 and w.features.town_enchant and w.seals==["seal_taishan"] and not w.pending_boss_ascension,"ascended atomically")
	check(w.reels[0].slots[0].partId=="feiHead" and w.reels[0].slots[0].permAttackBonus==2 and "feiHead" not in w.bag.parts,"equipped without losing forge")
	check(w.reels[1].slots[2].divineBranchId=="divine_plague_body" and not E.transact(w,"ascend",CHOICE).ok,"chosen branch and no duplicate")
	check(SaveManager.load_world_slot(1)==w,"grant reload")
	var loaded: Dictionary = JSON.parse_string(JSON.stringify(w,"",true,true))
	check(W.valid_save(loaded,1) and B.pack_battle_payload(loaded,{"kind":"wild","enemy_id":"xingxing"}).battle.reels[1].slots[2].permAttackBonus==16,"serialized divine branch reaches next battle")
	if not _walk(scene,scene.map.sites[2]) or not await _click(scene.hud.modal,"邽山恶风谷"): return false
	scene = get_tree().current_scene
	check(scene.region.id=="guishan" and scene.world.regionId=="guishan" and scene.player.tile==scene.map.gate,"entered Guishan")
	check(Q.purified_count(scene.world)==3 and scene.world.defeatedBosses==["fei_boss"],"prior region and boss preserved")
	var dummy := B.pack_battle_payload(scene.world,{"kind":"boss","enemy_id":"xiangliu_boss"})
	var practice := B.apply_battle_result(scene.world,dummy.battle,dummy.encounter,true)
	check(practice.is_empty() and not scene.world.pending_boss_ascension and scene.world.seals==["seal_taishan"],"foreign boss cannot grant a seal")
	return true
