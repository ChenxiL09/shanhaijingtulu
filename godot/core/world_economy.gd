class_name ShanhaiWorldEconomy
extends RefCounted

const SERVICES := {
	"tavern":["accept","claim","intel","wine"], "inn":["heal","rest"],
	"market":["buy","sell"], "forge":["forge","enchant","star","dismantle"],
	"cards":["card","upgrade","remove"], "altar":["evolve","carve","transfer","machine"],
	"roots":["root","reset"], "auction":["open","bid","pass","consign","settle"]
}

static func price(base: int, faction: float, root: float, npc: float) -> int:
	return maxi(1, ceili(base * maxf(0.5, (1.0-faction)*(1.0-root)*(1.0-npc))))

static func item_price(kind: String, id: String) -> int:
	return int(DataDB.world_economy.prices.get(kind, {}).get(id, 0))

static func item_name(kind: String, id: String) -> String:
	if kind == "materials":
		if id in DataDB.enchants: return DataDB.enchants[id].name + "卷"
		return DataDB.world_economy.materials.get(id, [id])[0]
	return str(DataDB.get(kind).get(id, {}).get("name", id))

static func _ok(message: String, cost := 0, insight := 0) -> Dictionary:
	return {"ok":true, "message":message, "cost":cost, "insightCost":insight}

static func _no(reason: String) -> Dictionary:
	return {"ok":false, "message":reason, "cost":0, "insightCost":0}

# No balance, stock or success flag from the UI is authoritative. Quotes discard the staged copy.
static func transact(world: Dictionary, action: String, args := {}, preview := false) -> Dictionary:
	var rev := int(world.get("revision",0))
	if int(args.get("revision",rev)) != rev: return _no("账目已变，请重新选择")
	var draft := world.duplicate(true)
	var result := _apply(draft,action,args)
	if not result.ok: return result
	if result.cost > world.gold or result.insightCost > world.insight:
		result.ok = false
		result.message = "妖丹不足" if result.cost > world.gold else "悟点不足"
	if preview or not result.ok: return result
	draft.gold -= result.cost
	draft.insight -= result.insightCost
	if not _commit(world,draft): return _no("未能存档，交易已撤回")
	return result

static func _commit(world: Dictionary, draft: Dictionary) -> bool:
	var active := SaveManager.active_world
	if active.get("slot")==world.slot and active.get("seed")==world.seed and active.get("revision",0)>world.get("revision",0):
		return false
	ShanhaiWorldState.clamp_slot_growth(draft)
	draft.revision = int(world.get("revision",0))+maxi(1,ShanhaiWorldSim.month_key(draft)-ShanhaiWorldSim.month_key(world))
	if not SaveManager.save_world_slot(draft.slot,draft): return false
	# Keep the live map, fog and player bound to their region object.
	for id in world.regions:
		if id not in draft.regions: continue
		var runtime: Dictionary = world.regions[id]
		if runtime == draft.regions[id]:
			draft.regions[id] = runtime
		else:
			for key in draft.regions[id]:
				if runtime.get(key) != draft.regions[id][key]: runtime[key] = draft.regions[id][key]
			draft.regions[id] = runtime
	world.assign(draft)
	SaveManager.active_world = world
	return true

static func settle_battle(world: Dictionary, battle: Dictionary, encounter: Dictionary, won: bool) -> Dictionary:
	var draft := world.duplicate(true)
	var result := ShanhaiBattleBridge.apply_battle_result(draft,battle,encounter,won)
	return result if result and _commit(world,draft) else {}

static func _loot(table: Dictionary, rng: Dictionary) -> Dictionary:
	var kind: String = ShanhaiRng.pick(rng,table.keys())
	return {"kind":kind, "id":ShanhaiRng.pick(rng,table[kind])}

static func _give(w: Dictionary, item: Dictionary) -> void:
	w.bag[item.kind].append(item.id)
	if item.get("stars",1)>1:
		var stars: Dictionary = w.get_or_add("relicStars",{})
		stars[item.id] = maxi(int(stars.get(item.id,1)),int(item.stars))

static func rewards(w: Dictionary, ctx: Dictionary, rng: Dictionary, intimidate := false) -> Dictionary:
	var db := DataDB.world_economy
	var region: Dictionary = db.regions[ctx.get("region_id",w.regionId)]
	var rank: Array = db.ranks[ctx.kind]
	var entity := str(ctx.get("entity_id",ctx.get("id","")))
	if entity: rng = {"seed":int(w.seed)^entity.hash()^str(ctx.get("region_id",w.regionId)).hash()}
	var bounds: Array = region.goldRange
	var base := int(bounds[0])+ShanhaiRng.rand_int(rng,int(bounds[1]-bounds[0])+1)
	var bonus := ShanhaiRoots.travel_bonuses(w)
	var level := int(w.get("ending",{}).get("tribulationLevel",0))
	var gold := roundi(base*rank[0]*(1.0+bonus.goldBonus)*(1.0+0.10*level))
	var insight := int(rank[1])
	var drops := []
	if ctx.get("challenge_id")=="chaos":
		w.ending.chaosDefeated = true
		w.title = "大荒无极"
		gold += 3000
		insight += 30
	if intimidate:
		gold = floori(gold*db.intimidate)
		insight = 0
	elif ShanhaiRng.next_float(rng)<rank[2]:
		var item := _loot(region.elite if ctx.kind=="elite" else region.wild,rng)
		_give(w,item)
		drops.append(item)
	w.gold += gold
	w.insight += insight
	return {"gold":gold,"insight":insight,"drops":drops}

static func _apply(w: Dictionary, action: String, a: Dictionary) -> Dictionary:
	var id := str(a.get("id",""))
	var fees: Dictionary = DataDB.world_economy.fees
	var town := DataDB.world_town(str(a.get("town","")))
	for service in SERVICES:
		if action not in SERVICES[service]: continue
		if service not in town.get("facilities",[]) or town.regionId!=w.regionId or town.id not in w.litTowns or Vector2i(town.springPos[0],town.springPos[1])!=_pos(w):
			return _no("请先前往设有此设施的城镇")
		if service=="auction": return _auction(w,town,action,a)
		if service=="tavern": return _tavern(w,town,action,id)
		break
	match action:
		"ascend": return _ascend(w,a)
		"ending":
			var level := int(a.get("level",0))
			if not w.has("ending") or not (w.ending.pendingEnding or w.ending.endingSeen): return _no("尚未登神")
			if level<0 or level>12 or level!=a.get("level",0): return _no("请选择一至十二重")
			w.ending.pendingEnding = false
			w.ending.endingSeen = true
			if level: w.ending.tribulationLevel = level
			return _ok("天劫重游 · 第 %d 重"%level if level else "长卷已记 · 续游大荒")
		"regional_quest": return ShanhaiRegionalQuest.accept(w,a.get("town",""))
		"regional": return ShanhaiRegionalQuest.interact(w,a)
		"meet_fuzhu":
			if ShanhaiWorldQuest.SPRINGS in w.quests: return _no("已与夫诸相识")
			if town.get("id") != ShanhaiWorldQuest.CAMP or w.regionId != "taishan" or _pos(w) != Vector2i(town.springPos[0],town.springPos[1]): return _no("请前往避疫营")
			ShanhaiWorldQuest.accept(w,_map(w))
			return _ok("接下《太山净泉录》 · 朱砂已标泉眼")
		"track": return ShanhaiWorldSim.track(w,id,a.label)
		"report","read","mail": return ShanhaiWorldSim.mail(w,action,id)
		"talk","gift","lesson","bond","spar": return ShanhaiWorldNpc.interact(w,action,a)
		"event": return ShanhaiWorldEvent.choose(w,a)
		"timed": return ShanhaiWorldEvent.timed(w,id)
		"collect","intimidate": return _collect(w,id,action)
		"teleport": return _teleport(w,id)
		"gate":
			var region := DataDB.world_region(id)
			if region.is_empty() or absi(region.order-DataDB.world_region(w.regionId).order)!=1 or _pos(w)!=Vector2i(2,24): return _no("请在界门选择相邻地域")
			if region.requiredRealm>w.realmTier: return _no("需兽阶 %d 才可穿越界门"%region.requiredRealm)
			var here := DataDB.world_region(w.regionId)
			if region.order > here.order and here.bossId in DataDB.world_enemy_order and here.sealId not in w.seals:
				return _no("尚缺"+DataDB.boss_ascension(here.bossId).sealName)
			w.regionId = id
			w.get("markers",{}).erase(ShanhaiWorldQuest.MARK)
			return _ok("穿越界门 · "+region.name)
		"buy","sell","dismantle","card","use","inscribe":
			return _trade(w,town,action,a)
		"heal":
			if w.hp==w.maxHp and not w.injuryDaysLeft: return _no("气运充盈，无需疗伤")
			ShanhaiWorldState.rest_at_inn(w)
			return _ok("伤势消散，气运已满",fees.inn+(w.realmTier-1)*fees.realmStep)
		"rest":
			var days := int(a.get("days",0))
			if days not in [1,5,15]: return _no("静修日数无效")
			ShanhaiWorldState.advance_days(w,days,false)
			return _ok("静修 %d 日 · %d 年 %d 月 %d 日"%[days,w.year,w.month,w.day])
		"equip":
			if not ShanhaiWorldState.equip_relic(w,id): return _no("法宝已佩戴或槽位不足")
			return _ok("法宝已佩戴")
		"unequip":
			if id not in w.relics: return _no("法宝未佩戴")
			w.relics.erase(id)
			w.bag.relics.append(id)
			return _ok("法宝已卸下")
		"star":
			if id not in w.relics: return _no("请先佩戴法宝")
			var stars: Dictionary = w.get_or_add("relicStars",{})
			var level := int(stars.get(id,1))
			if level>=3: return _no("已至三星")
			stars[id] = level+1
			return _ok("升至 %d 星 · 开战护盾 +%d"%[level+1,level*DataDB.world_economy.shieldPerStar],fees.star[level-1])
		"upgrade","remove":
			var index := int(a.get("index",-1))
			if index<0 or index>=w.deck.size() or w.deck[index]!=id: return _no("符牌已变")
			if action=="upgrade":
				var upgraded := DataDB.upgrade_card_id(id)
				if upgraded==id: return _no("此牌无法再淬炼")
				w.deck[index] = upgraded
				return _ok("淬炼 · "+DataDB.cards[upgraded].name,fees.upgrade)
			if w.deck.size()<=6: return _no("牌组至少保留六张")
			w.deck.remove_at(index)
			w.removed = int(w.get("removed",0))+1
			return _ok("删去 · "+DataDB.cards[id].name,fees.remove+(w.removed-1)*fees.removeStep)
		"machine":
			if id not in DataDB.machines or w.machineId==id: return _no("请选择其他机匣")
			w.machineId = id
			w.maxHp = maxi(30,int(DataDB.machines[id].hp)+int(w.get("lifeDelta",0)))
			w.hp = mini(w.hp,ShanhaiWorldState.effective_max_hp(w))
			return _ok("更换机匣，原有轮槽与牌组保留")
		"root":
			if not ShanhaiRoots.NODES.any(func(node): return node[0]==id): return _no("命星无效")
			var level := ShanhaiRoots.level(w,id)
			if level==3: return _no("命星已臻圆满")
			w.roots[id] = level+1
			return _ok("命星升至 %d 级"%(level+1),fees.root[level],level+1)
		"reset":
			if not w.roots: return _no("尚未点亮命星")
			var refund := 0
			for key in w.roots:
				var lv := ShanhaiRoots.level(w,key)
				refund += lv*(lv+1)/2
			w.roots.clear()
			return _ok("洗点 · 返还 %d 悟点"%refund,fees.reset,-refund)
		"forge","enchant","carve","reorder","transfer","evolve": return _slot(w,action,a)
	return _no("未知操作")

static func _ascend(w: Dictionary, args: Dictionary) -> Dictionary:
	var boss := str(args.get("boss",""))
	var reward := DataDB.boss_ascension(boss)
	if not reward or boss != w.get("pending_boss_ascension","") or boss not in w.defeatedBosses: return _no("没有待领的镇域印")
	var region := DataDB.world_region(w.regionId)
	if region.bossId != boss or region.sealId in w.seals: return _no("镇域印不符或已领取")
	var axis := int(args.get("axis",-1))
	var index := int(args.get("index",-1))
	if axis < 0 or axis >= w.reels.size() or not w.reels[axis].unlocked: return _no("请选择已解封的轮轴")
	var reel: Dictionary = w.reels[axis]
	if reward.moltAxis not in ["any",reel.axis] or index < 0 or index >= reel.slots.size(): return _no("请选择指定轴位的轮槽")
	var slot: Dictionary = reel.slots[index]
	if DataDB.parts[slot.partId].tier == "junk": return _no("废槽无法承载神性")
	if not ShanhaiWorldState.bind_divine(slot,boss,args.get("branch",""),args.get("overwrite",false)):
		return _no("请另择分支、空槽或确认覆盖同阶神性")
	var part: String = reward.bossPartId
	w.bag.parts.append(part)
	var target := int(args.get("equip",-1))
	if target != -1:
		var dest := ShanhaiWorldState.AXES.find(DataDB.parts[part].axis)
		if not ShanhaiWorldState.transfer_slot_essence(w,dest,target,part,0): return _no("无法入轮，请换一槽或收入行囊")
		w.reels[dest].currentIndex = target
	w.seals.append(region.sealId)
	w.realmTier = maxi(w.realmTier,reward.nextRealm)
	if reward.unlockAxis: w.reels[ShanhaiWorldState.AXES.find(reward.unlockAxis)].unlocked = true
	if reward.unlockFeature: w.features[reward.unlockFeature] = true
	for key in reward.get("additionalFeatures",[]): w.features[key] = true
	if reward.has("unlockRecipe"): w.features[reward.unlockRecipe] = true
	if boss=="zhulong_boss":
		w.ending = ShanhaiWorldState.ENDING.duplicate()
		w.ending.pendingEnding = true
		w.ending.chaosUnlocked = true
	w.pending_boss_ascension = ""
	return _ok("得%s · 兽阶 %d" % [reward.sealName,w.realmTier])

static func _slot(w: Dictionary, action: String, a: Dictionary) -> Dictionary:
	var fees: Dictionary = DataDB.world_economy.fees
	var axis := int(a.get("axis",-1))
	var index := int(a.get("index",-1))
	if axis<0 or axis>=w.reels.size() or not w.reels[axis].unlocked: return _no("此轴尚未解封")
	var reel: Dictionary = w.reels[axis]
	var slots: Array = reel.slots
	if index<0 or index>=slots.size(): return _no("轮槽已变")
	var slot: Dictionary = slots[index]
	var id := str(a.get("id",""))
	match action:
		"forge":
			var cap := ShanhaiWorldState.perm_cap_for_realm(w.realmTier)
			if slot.permAttackBonus>=cap.x and slot.permShieldBonus>=cap.y: return _no("已达兽阶上限")
			slot.permAttackBonus += 2
			slot.permShieldBonus += 1
			slot.forged = int(slot.get("forged",0))+1
			return _ok("锻骨 · 攻 +2  盾 +1，封顶即止",fees.forge+(slot.forged-1)*fees.forgeStep)
		"enchant":
			if not w.features.get("town_enchant",false): return _no("击败蜚并完成蜕变后解锁附魔")
			if id not in DataDB.enchants or DataDB.has_enchant(slot,id): return _no("请选择另一种附魔")
			if slot.get("extraEnchant","none") not in ["none","",null]: return _no("此槽已有双印，不可再镶")
			var extra: bool = a.get("extra",false)
			if extra and (slot.enchant=="none" or not w.features.get("double_enchant",false)): return _no("需先镶主印并解锁夔牛双印")
			slot["extraEnchant" if extra else "enchant"] = id
			var scroll: bool = id in w.bag.materials
			if scroll: w.bag.materials.erase(id)
			return _ok("镶入"+DataDB.enchants[id].name+(" · 抵用卷轴" if scroll else ""),0 if scroll else DataDB.enchants[id].price)
		"evolve":
			if not ShanhaiProgression.nearest_branch(w,slot): return _no("此部位已无蜕变分支")
			var evolved := ShanhaiProgression.advance_evolution(w,slot,1)
			return _ok("蜕变为"+DataDB.parts[evolved].name if evolved else "蜕变进度 +1",fees.evolve)
		"transfer":
			if id not in w.bag.parts or not ShanhaiWorldState.transfer_slot_essence(w,axis,index,id,0): return _no("需同轴且不同的背包部位")
			return _ok("灵髓传承 · 保留永久强化与附魔",fees.transfer)
		"carve":
			if slots.size()<=3: return _no("每轴至少保留三槽")
			var kept: Dictionary = slots[int(reel.currentIndex)]
			slots.remove_at(index)
			reel.currentIndex = maxi(0,slots.find(kept))
			w.severed = int(w.get("severed",0))+1
			var rebate := [0,30,35,40][ShanhaiRoots.level(w,"barter")] as int
			return _ok("凿去此槽 · 散财返还 %d 妖丹"%rebate,fees.carve+(w.severed-1)*fees.carveStep-rebate)
		"reorder":
			var dest := int(a.get("to",-1))
			if dest<0 or dest>=slots.size() or dest==index: return _no("请选择同轴另一槽")
			var kept: Dictionary = slots[int(reel.currentIndex)]
			slots.remove_at(index)
			slots.insert(dest,slot)
			reel.currentIndex = slots.find(kept)
			return _ok("轮槽已重排")
	return _no("轮槽操作无效")

static func _take(w: Dictionary, kind: String, id: String) -> Dictionary:
	var item := {"kind":kind,"id":id}
	w.bag[kind].erase(id)
	if kind=="relics" and id not in w.relics and id not in w.bag.relics:
		item.stars = int(w.get("relicStars",{}).get(id,1))
		w.get("relicStars",{}).erase(id)
	return item

static func _trade(w: Dictionary, town: Dictionary, action: String, a: Dictionary) -> Dictionary:
	var id := str(a.get("id",""))
	var kind := str(a.get("kind",""))
	if kind not in w.bag: return _no("物品类别无效")
	var amount := item_price(kind,id)
	if action in ["sell","dismantle","use","inscribe"]:
		if id not in w.bag[kind]: return _no("物品不在背包")
		if action=="inscribe":
			if kind!="cards" or id not in DataDB.cards: return _no("无效符牌")
			w.deck.append(id)
		elif action=="use":
			if kind!="materials": return _no("请选择消耗品")
			match id:
				"medicine":
					var cap := ShanhaiWorldState.effective_max_hp(w)
					if w.hp>=cap: return _no("气运已满")
					w.hp = mini(cap,w.hp+25)
				"ward": w.ward = int(w.get("ward",0))+3
				"compass":
					if w.get("compass",false): return _no("罗盘已备好，请按 K 堪舆")
					w.compass = true
				_: return _no("请在铸炉使用附魔卷轴")
		else:
			if amount<=0 or (action=="dismantle" and kind!="parts"): return _no("不可回收")
			_take(w,kind,id)
			return _ok("回收 · "+item_name(kind,id),-(amount*roundi(DataDB.world_economy.recycle*100)/100))
		_take(w,kind,id)
		return _ok("已使用 · "+item_name(kind,id))
	var ghost: bool = a.get("ghost",false)
	if ghost and not w.features.get("ghost_market",false): return _no("击败穷奇并完成蜕变后开放鬼市")
	var stock: Dictionary = town.get("ghost",{}) if ghost else town.stock
	if (action=="card")!=(kind=="cards") or id not in stock.get(kind,[]) or amount<=0: return _no("本店无此物")
	var cost := price(amount,w.get("factionDiscount",0),ShanhaiRoots.travel_bonuses(w).bargainDiscount,w.get("npcDiscount",0))
	if kind=="cards": w.deck.append(id)
	elif kind=="materials" and id=="box":
		var pool: Dictionary = DataDB.world_economy.regions[w.regionId].elite
		var item := _loot({"parts":pool.parts,"relics":pool.relics},{"seed":int(w.seed)^int(w.get("boxes",0))})
		w.boxes = int(w.get("boxes",0))+1
		_give(w,item)
		return _ok("开匣所得 · "+item_name(item.kind,item.id),cost)
	else: w.bag[kind].append(id)
	return _ok("购入 · "+item_name(kind,id),cost)

static func _pos(w: Dictionary) -> Vector2i:
	return Vector2i(w.pos[0],w.pos[1])

static func _map(w: Dictionary) -> Dictionary:
	var map := ShanhaiWorldGenerator.generate(int(w.seed),DataDB.world_region(w.regionId))
	if w.regionId!="taishan": ShanhaiWorldQuest.apply_region_mutations(map,w.regions.get(w.regionId,{}))
	ShanhaiWorldRegions.sync_ice(map,w)
	return map

static func _mark(w: Dictionary, site: Dictionary, key: String, label: String) -> void:
	w.get_or_add("markers",{})[key] = {"regionId":w.regionId,"site":site.id,"pos":[site.tile.x,site.tile.y],"label":label}

static func bounty_board(w: Dictionary, town: Dictionary, map: Dictionary) -> Array:
	var candidates := []
	var cleared: Dictionary = w.regions.get(w.regionId,{}).get("clearedEntities",{})
	for site in map.sites:
		if site.kind in ["wild","elite"] and not cleared.has(site.id): candidates.append(site)
	var rng := {"seed":int(w.seed)^town.id.hash()}
	var board := []
	var enemies := []
	for site in ShanhaiRng.shuffle(rng,candidates):
		if site.enemy_id in enemies: continue
		enemies.append(site.enemy_id)
		var key: String = town.id+"_"+site.enemy_id
		if key in w.bounties: continue
		board.append({"id":key,"regionId":w.regionId,"town":town.id,"enemyId":site.enemy_id,
			"site":site.id,"count":1,"progress":0,"reward":60 if site.kind=="elite" else 35,"completed":false})
		if board.size()==3: break
	return board

static func _tavern(w: Dictionary, town: Dictionary, action: String, id: String) -> Dictionary:
	var fees: Dictionary = DataDB.world_economy.fees
	if action=="wine":
		if w.get("wine",0)>0: return _no("酒意尚在")
		w.wine = int(DataDB.world_economy.wineBattles)
		return _ok("灵酒 · 未来三战初始灵气 +1",fees.wine)
	if action=="claim":
		var b: Dictionary = w.bounties.get(id,{})
		if not b or b.town!=town.id or b.completed or b.progress<b.count: return _no("悬赏尚未完成或已领取")
		b.completed = true
		w.get_or_add("markers",{}).erase(id)
		return _ok("悬赏交付",-int(b.reward))
	var map := _map(w)
	if action=="accept":
		if id in w.bounties: return _no("此榜已揭")
		for b in bounty_board(w,town,map):
			if b.id!=id: continue
			w.bounties[id] = b
			for site in map.sites:
				if site.id==b.site:
					_mark(w,site,id,"悬赏 · "+DataDB.enemies[b.enemyId].name)
					var pos: Array = w.regions.get(w.regionId,{}).get("patrol",{}).get(site.id,[])
					if pos: w.markers[id].pos = pos.duplicate()
			return _ok("已接悬赏 · 实战击杀后回城交付")
		return _no("榜单已变")
	if id not in fees.intel: return _no("暂无线索")
	var region: Dictionary = DataDB.world_economy.regions[w.regionId]
	var label: String = {"npc":"驻城异兽","chest_plain":"宝箱","cave":"秘境 · 需堪舆","boss_altar":region.weakness}[id]
	if id=="npc":
		for who in ShanhaiWorldSim.ensure(w).npcStates:
			var state: Dictionary = w.simulation.npcStates[who]
			if state.regionId!=w.regionId or "intel_"+who in w.get("markers",{}): continue
			var at := ShanhaiWorldSim.tile(state.currentPos)
			label = DataDB.world_npcs[who].name
			_mark(w,{"id":who,"tile":at},"intel_"+who,label)
			return _ok("%s　〔%d, %d〕"%[label,at.x+1,at.y+1],fees.intel[id])
	for site in map.sites:
		if site.kind!=id: continue
		var key: String = w.regionId+"_"+site.id
		if key in w.get("markers",{}) or site.id in w.regions.get(w.regionId,{}).get("clearedEntities",{}): continue
		_mark(w,site,key,label)
		return _ok("%s　〔%d, %d〕"%[label,site.tile.x+1,site.tile.y+1],fees.intel[id])
	return _no("该线索已标明或已探尽")

static func _collect(w: Dictionary, id: String, action: String) -> Dictionary:
	var runtime: Dictionary = w.regions.get_or_add(w.regionId,{})
	var cleared: Dictionary = runtime.get_or_add("clearedEntities",{})
	if id in cleared: return _no("此处已探明")
	for site in _map(w).sites:
		if site.id!=id: continue
		if not ShanhaiRegionalQuest.active(w,site.kind): return _no("旱天泉涸，请候甘霖")
		if site.hidden and id not in runtime.get("revealedHidden",{}): return _no("尚未堪舆")
		var at: Vector2i = site.tile
		if site.kind in ["wild","elite"]:
			var patrol: Array = runtime.get("patrol",{}).get(id,[at.x,at.y])
			at = Vector2i(patrol[0],patrol[1])
		if at.distance_squared_to(_pos(w))>2: return _no("请靠近再试")
		var rng := {"seed":int(w.seed)^id.hash()}
		var result := _ok("探明遗迹")
		if action=="intimidate":
			if not ShanhaiWorldState.can_intimidate_enemy(w,site): return _no("仅可驱散低两阶的凡兽")
			result.merge(rewards(w,site,rng,true))
			result.message = "威压驱散 · 仅获 %d 妖丹"%result.gold
		else:
			match site.kind:
				"spring":
					w.hp = ShanhaiWorldState.effective_max_hp(w)
					result.message = "掬泉洗尘 · 气运回满"
				"stele":
					w.insight += 1
					result.message = "参悟古碑 · 悟点 +1"
				"chest_plain","chest_hidden","special_prop","cave":
					var region: Dictionary = DataDB.world_economy.regions[w.regionId]
					var rare: bool = site.hidden or ShanhaiRng.next_float(rng)<ShanhaiRoots.travel_bonuses(w).dropBonus
					var item := _loot(region.elite if rare else region.wild,rng)
					_give(w,item)
					result.message = "探得 · "+item_name(item.kind,item.id)
				_: return _no("此处无法采集")
		cleared[id] = true
		clear_markers(w,id)
		return result
	return _no("此处无遗迹")

static func clear_markers(w: Dictionary, entity: String) -> void:
	var markers: Dictionary = w.get("markers",{})
	for key in markers.keys():
		var mark: Dictionary = markers[key]
		if mark.regionId==w.regionId and mark.site==entity: markers.erase(key)

static func waypoint_id(region: String, site: Dictionary) -> String:
	return site.id if site.kind.begins_with("town") else region+":"+site.id

static func teleport_price(w: Dictionary, destination: String) -> int:
	var distance := absi(int(DataDB.world_region(destination).order)-int(DataDB.world_region(w.regionId).order))
	var fees: Dictionary = DataDB.world_economy.fees
	var base := int(fees.local if distance==0 else fees.cross+distance*fees.distance)
	return price(base,0,ShanhaiRoots.travel_bonuses(w).teleportDiscount,0)

static func waypoints(w: Dictionary, only := "") -> Array:
	var result := []
	var maps := {}
	for key in w.get("litWaypoints",[]):
		if only and key!=only: continue
		var town := DataDB.world_town(key)
		var region: String = town.regionId if town else key.get_slice(":",0)
		if region not in DataDB.world_regions: continue
		if not maps.has(region): maps[region] = ShanhaiWorldGenerator.generate(int(w.seed),DataDB.world_region(region))
		for site in maps[region].sites:
			if not (site.kind.begins_with("town") or site.kind=="waypoint") or waypoint_id(region,site)!=key: continue
			result.append({"id":key,"regionId":region,"tile":site.tile,"name":site.label,"landing":landing(w,maps[region],site.tile) if only else site.tile})
	return result

static func landing(w: Dictionary, map: Dictionary, target: Vector2i) -> Vector2i:
	ShanhaiWorldQuest.apply_region_mutations(map,w.regions.get(map.regionId,{}))
	ShanhaiWorldRegions.sync_ice(map,w)
	return ShanhaiWorldRegions.landing(w,map,target)

static func _teleport(w: Dictionary, key: String) -> Dictionary:
	for point in waypoints(w,key):
		if point.id!=key: continue
		if point.regionId==w.regionId and point.tile==_pos(w): return _no("已在此灵枢")
		if point.landing.x<0: return _no("附近无可通行的落点")
		var cost := teleport_price(w,point.regionId)
		w.regionId = point.regionId
		w.pos = [point.landing.x,point.landing.y]
		return _ok("传送 · "+point.name,cost)
	return _no("尚未点亮此灵枢")

static func season_key(w: Dictionary) -> String:
	return "%dQ%d"%[w.year,ceili(w.month/3.0)]

static func auction_key(w: Dictionary, town: String) -> String:
	return town+"_"+season_key(w)

static func _new_auction(w: Dictionary, town: Dictionary) -> Dictionary:
	var seed_val := int(w.seed)^auction_key(w,town.id).hash()
	var rng := {"seed":seed_val}
	var pool := []
	for kind in ["parts","relics"]:
		for id in town.ghost[kind]:
			pool.append({"kind":kind,"id":id,"estimate":item_price(kind,id)})
	var bidders := []
	for npc in ShanhaiRng.shuffle(rng,town.bidders).slice(0,2+ShanhaiRng.rand_int(rng,2)):
		bidders.append({"name":npc,"budget":650+ShanhaiRng.rand_int(rng,400)})
	var lots := ShanhaiRng.shuffle(rng,pool).slice(0,5)
	for lot in lots:
		lot.limits = []
		for npc in bidders: lot.limits.append(roundi(lot.estimate*(0.8+ShanhaiRng.next_float(rng)*0.6)))
	return {"seasonKey":season_key(w),"seed":seed_val,"townId":town.id,"lots":lots,"bidders":bidders,
		"currentLot":0,"highestBid":0,"highestBidder":"","bidRound":0,"consignments":[],"settled":false}

static func next_bid(auction: Dictionary) -> int:
	if auction.currentLot>=auction.lots.size(): return 0
	if auction.highestBid==0: return ceili(auction.lots[int(auction.currentLot)].estimate*0.7)
	return int(auction.highestBid+DataDB.world_economy.auction.increment)

static func _auction(w: Dictionary, town: Dictionary, action: String, args: Dictionary) -> Dictionary:
	if not w.features.get("town_auction",w.features.get("ghost_market",false)): return _no("击败穷奇并完成蜕变后开放拍卖行")
	if int(w.month)%3: return _no("每年三、六、九、十二月开拍")
	var key := auction_key(w,town.id)
	var auctions: Dictionary = w.get_or_add("auctions",{})
	if key not in auctions:
		if action!="open": return _no("请先入场")
		auctions[key] = _new_auction(w,town)
	var sale: Dictionary = auctions[key]
	if action=="open": return _ok("本季拍品已封签")
	if sale.settled: return _no("本季已落槌")
	if action=="consign":
		var kind := str(args.get("kind",""))
		var id := str(args.get("id",""))
		if kind not in ["parts","relics"] or id not in w.bag[kind] or item_price(kind,id)<=0: return _no("背包中无此珍品")
		if kind=="parts" and DataDB.parts[id].tier!="rare": return _no("只能寄售珍稀部位或法宝")
		var item := _take(w,kind,id)
		item.estimate = item_price(kind,id)
		sale.consignments.append(item)
		return _ok("珍品已入托管，结算时扣一成佣金")
	if action=="settle":
		_finish(w,sale)
		return _ok("本季已结清 · 详见回执")
	if sale.currentLot>=sale.lots.size(): return _no("拍品已尽，可寄售或结算")
	var amount := next_bid(sale)
	if action=="bid":
		if sale.highestBidder=="player": return _no("您已领价")
		if amount>w.gold: return _no("妖丹不足")
		sale.highestBid = amount
		sale.highestBidder = "player"
		sale.bidRound += 1
		return _ok("领价 %d 妖丹，落槌时扣款"%amount)
	if sale.highestBidder in ["","player"] and _npc_bid(sale):
		return _ok("%s 出价 %d 妖丹"%[sale.highestBidder,sale.highestBid])
	return _ok(_hammer(w,sale))

static func _npc_bid(sale: Dictionary) -> bool:
	var lot: Dictionary = sale.lots[int(sale.currentLot)]
	var amount := next_bid(sale)
	for offset in sale.bidders.size():
		var i: int = (int(sale.bidRound)+offset)%sale.bidders.size()
		var npc: Dictionary = sale.bidders[i]
		if npc.budget<amount or lot.limits[i]<amount: continue
		sale.highestBid = amount
		sale.highestBidder = npc.name
		sale.bidRound += 1
		return true
	return false

static func _receipt(w: Dictionary, sale: Dictionary, item: Dictionary, result: String, net: int) -> String:
	var line := "%s · %s　%+d 妖丹"%[item_name(item.kind,item.id),result,net]
	w.get_or_add("receipts",[]).append({"townId":sale.townId,"seasonKey":sale.seasonKey,"id":item.id,"net":net,"text":line})
	return line

static func _hammer(w: Dictionary, sale: Dictionary) -> String:
	var lot: Dictionary = sale.lots[int(sale.currentLot)]
	var message := ""
	if sale.highestBidder=="player":
		if w.gold>=sale.highestBid:
			w.gold -= sale.highestBid
			_give(w,lot)
			lot.buyer = "player"
			message = _receipt(w,sale,lot,"竞得",-int(sale.highestBid))
		else:
			lot.buyer = ""
			message = _receipt(w,sale,lot,"余额不足，流拍",0)
	else:
		if not sale.highestBidder: _npc_bid(sale)
		lot.buyer = sale.highestBidder
		for npc in sale.bidders:
			if npc.name==lot.buyer: npc.budget -= sale.highestBid
		message = "%s 拍得 %s"%[lot.buyer,item_name(lot.kind,lot.id)]
	lot.price = sale.highestBid if lot.buyer else 0
	sale.currentLot += 1
	sale.highestBid = 0
	sale.highestBidder = ""
	sale.bidRound = 0
	return message

static func _finish(w: Dictionary, sale: Dictionary) -> void:
	if sale.settled: return
	while sale.currentLot<sale.lots.size(): _hammer(w,sale)
	var rules: Dictionary = DataDB.world_economy.auction
	var rng := {"seed":int(sale.seed)^0x59EB}
	for item in sale.consignments:
		var rate := int(rules.minRate)+ShanhaiRng.rand_int(rng,int(rules.maxRate-rules.minRate)+1)
		var bid := roundi(item.estimate*rate/100.0)
		var sold := false
		if ShanhaiRng.next_float(rng)<rules.saleChance:
			for npc in sale.bidders:
				if npc.budget<bid: continue
				npc.budget -= bid
				var net := bid*(100-roundi(rules.commission*100))/100
				w.gold += net
				_receipt(w,sale,item,"寄售成交 · 佣金 %d"%(bid-net),net)
				sold = true
				break
		if not sold:
			_give(w,item)
			_receipt(w,sale,item,"流拍退回背包",0)
	sale.consignments.clear()
	sale.settled = true

static func close_season(w: Dictionary) -> int:
	var count := 0
	for sale in w.get("auctions",{}).values():
		if not sale.settled and sale.seasonKey==season_key(w):
			_finish(w,sale)
			count += 1
	return count

static func advance_calendar(w: Dictionary, days: int) -> Array:
	var draft := w.duplicate(true)
	var events := ShanhaiWorldState.advance_days(draft,days,false)
	if not _commit(w,draft): return [{"type":"save_failed"}]
	return events

# Old worlds omit these fields. Reject a malformed escrow before it can replace a good backup.
static func valid_ledger(w: Dictionary) -> bool:
	for id in w.get("litWaypoints",[]):
		if not id is String: return false
	for id in w.get("relicStars",{}):
		var stars = w.relicStars[id]
		if id not in DataDB.relics or not (stars is float or stars is int) or stars!=int(stars) or stars<1 or stars>3: return false
	for mark in w.get("markers",{}).values():
		if not mark is Dictionary or not InkDepth.numeric_array(mark.get("pos"),2) or mark.get("regionId") not in DataDB.world_regions: return false
		if not mark.get("site") is String or not mark.get("label") is String: return false
	for receipt in w.get("receipts",[]):
		if not receipt is Dictionary or not receipt.has_all(["townId","seasonKey","text","net"]): return false
	for key in w.get("auctions",{}):
		var sale = w.auctions[key]
		if not sale is Dictionary or not sale.has_all(["seasonKey","townId","settled","highestBidder"]): return false
		if not sale.settled is bool or sale.townId not in DataDB.world_towns or key!=str(sale.townId)+"_"+str(sale.seasonKey): return false
		for field in ["seed","currentLot","highestBid","bidRound"]:
			var n = sale.get(field)
			if not (n is float or n is int) or n!=int(n) or (field!="seed" and n<0): return false
		if not sale.get("lots") is Array or sale.lots.size()!=5 or sale.currentLot>5: return false
		if not sale.get("bidders") is Array or sale.bidders.size() not in [2,3]: return false
		if not sale.get("consignments") is Array or (sale.settled and (sale.consignments or sale.currentLot!=5)): return false
		for npc in sale.bidders:
			if not npc is Dictionary or not npc.get("name") is String or not (npc.get("budget") is int or npc.get("budget") is float) or npc.budget<0: return false
		for item in sale.lots+sale.consignments:
			if not item is Dictionary or item.get("kind") not in ["parts","relics"] or not item.get("id") is String: return false
			if item.id not in DataDB.get(item.kind) or not (item.get("estimate") is int or item.get("estimate") is float) or item.estimate<=0: return false
		for i in sale.lots.size():
			if not InkDepth.numeric_array(sale.lots[i].get("limits"),sale.bidders.size()): return false
			if i<sale.currentLot and not sale.lots[i].get("buyer") is String: return false
	return true
