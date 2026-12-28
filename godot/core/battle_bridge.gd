class_name ShanhaiBattleBridge
extends RefCounted

const MAP_SCENE := "res://scenes/overworld/overworld_scene.tscn"
const KINDS := ["wild", "elite", "boss", "spar", "quest"]

# Trial kills have their own permanent record. Switching levels never resets the main seals.
static func rematch_id(w: Dictionary, enemy: String) -> String:
	var level := int(w.get("ending",{}).get("tribulationLevel",0))
	if level and enemy in w.defeatedBosses: return "trial_%d_%s"%[level,enemy]
	return ""

static func pack_battle_payload(world: Dictionary, encounter: Dictionary) -> Dictionary:
	if encounter.get("kind") not in KINDS: return {}
	var ctx := encounter.duplicate(true)
	ctx.merge({"region_id": world.regionId, "entity_id": "", "env_mods": {}, "ally_npc_id": ""})
	var region := DataDB.world_region(ctx.region_id)
	var npc := DataDB.world_npc(ctx.get("npc_id", ctx.entity_id)) if ctx.kind == "spar" else {}
	var enemy := str(ctx.get("enemy_id", npc.get("spar", {}).get("enemyId", "")))
	ctx.enemy_id = enemy
	if ctx.kind=="boss":
		var trial := rematch_id(world,enemy)
		if trial:
			if trial in world.regions.get(ctx.region_id,{}).get("clearedEntities",{}): return {}
			ctx.entity_id = trial
	if enemy == "fei_boss":
		ctx.env_mods.merge({"purified_springs":ShanhaiWorldQuest.purified_count(world)})
	if enemy == "qiongqi_boss":
		var valley: Dictionary = world.regions.get("guishan",{})
		ctx.env_mods.merge({"verdict":valley.get("verdict",""),"karma":valley.get("karma",0)},true)
	if enemy=="xiangliu_boss":
		ctx.env_mods.poison_stacks = 9-world.regions.get("jiushan",{}).get("sealedHeads",[]).size()
	if ctx.region_id=="xiongli":
		ctx.env_mods.weather = ShanhaiWorldRegions.climate_at(ShanhaiWorldRegions.absolute_day(world))
		ctx.env_mods.climate = "fire" if ctx.env_mods.weather=="drought" else "water"
		ctx.env_mods.weather_seal = world.features.get("weather_seal",false)
	if ctx.region_id=="zhangwei": ctx.env_mods.daylight = ShanhaiWorldRegions.daylight(world)
	if not _challenge_allowed(world,ctx,enemy): return {}
	# Stand-ins remain playable, but cannot award a real boss's seal.
	if ctx.kind == "boss" and enemy not in DataDB.world_enemy_order:
		enemy = str(DataDB.boss_ascension(enemy).get("battleProxyId", ""))
		ctx.kind = "spar"
		ctx.practice = true
	if region.is_empty() or not DataDB.enemies.has(enemy): return {}
	var battle := _create_battle(world, enemy, ctx)
	if ctx.kind in ["wild", "elite", "quest"]:
		battle.enemyMaxHp = maxi(1, roundi(battle.enemyMaxHp * float(region.get("enemyHpScale", 1))))
		battle.enemyHp = battle.enemyMaxHp
	if npc and npc.spar.get("parts", []).size() == 3:
		battle.rival = {"partIds": npc.spar.parts.duplicate(), "enchants": ["none", "none", "none"],
			"npcName":npc.name,"deck":npc.spar.deck.duplicate(),"period":npc.spar.period}
		ShanhaiSetup.set_intent(battle)
	var compat := {"mode": "overworld", "act": clampi(int(region.order), 1, 4),
		"gold": world.gold, "wins": world.wins, "battle": battle}
	return {"return_mode": "overworld", "encounter": ctx, "world_slot": world.slot,
		"battle": battle, "journey_compat": compat}

static func _challenge_allowed(w: Dictionary, ctx: Dictionary, enemy: String) -> bool:
	match ctx.get("challenge_id",""):
		"war_soul":
			return enemy=="xingtian" and ctx.kind=="spar" and w.regionId=="xiongli" and ShanhaiRegionalQuest.near(w,"soul")
		"chaos":
			return enemy=="chaos" and ctx.kind=="quest" and w.regionId=="zhangwei" and ctx.get("entity_id")=="chaos_altar_3" \
				and ShanhaiRegionalQuest.active(w,"chaos_altar") and ShanhaiRegionalQuest.near(w,"chaos_altar")
		"": return enemy!="chaos"
	return false

static func commit_action(state: Dictionary, action: Dictionary) -> Dictionary:
	if action.get("type")=="stance":
		if state.phase!="modify" or state.get("pendingSpecies")!=null or not ShanhaiWorldBosses.eye_active(state):
			return {"state":state,"events":[],"changed":false}
		var updated := state.duplicate(true)
		updated.eyeDay = not state.get("eyeDay",true)
		updated.erase("undo")
		return {"state":updated,"changed":true,"events":[{"type":"seal","text":"昼攻" if updated.eyeDay else "夜守"}]}
	if state.enemyId=="zhulong_boss": return ShanhaiWorldBosses.commit_polar(state,action)
	return ShanhaiCombatReducer.reduce(state,action)

static func _create_battle(world: Dictionary, enemy: String, ctx: Dictionary) -> Dictionary:
	var arts := []
	for node in ShanhaiRoots.NODES:
		if ShanhaiRoots.level(world, node[0]) > 0: arts.append(node[0])
	var cap := ShanhaiWorldState.effective_max_hp(world)
	var config := {
		"seed": int(ctx.get("vein_seed",int(world.seed) + int(world.battles) * 7919)) & ShanhaiRng.MASK32,
		"machineId": world.machineId, "machineArts": true, "enemyId": enemy,
		"overworld": true, "env_mods":ctx.env_mods, "roots": world.roots, "arts": arts, "charm": world.get("charm", ""), "severed": world.get("severed", 0),
		"hp": mini(int(world.hp), cap), "maxHp": cap, "deck": world.deck, "reels": world.reels,
		"relics": world.relics.slice(0, ShanhaiWorldState.relic_slot_limit(int(world.realmTier))),
		"spirits": world.spirits, "customSpecies": world.customSpecies,
	}
	for key in ["pinDebt","bloodPrice","melted"]:
		if world.has(key): config[key] = world[key]
	if ctx.env_mods.has("climate"): config.climate = ctx.env_mods.climate
	# The starting signature card is already in the persistent deck and may have been removed.
	var battle := ShanhaiSetup.create_battle(config, false)
	battle.realmTier = world.realmTier
	battle.worldRecipes = DataDB.world_recipe_order.filter(func(id): return world.features.get(id,false))
	# The mirror phase threshold uses trial, but campaign starting rocks never enter a world reel.
	if ctx.get("challenge_id")=="chaos": battle.trial = int(DataDB.boss_rules.get("thirdStageTrial",12))
	var level := int(world.get("ending",{}).get("tribulationLevel",0))
	if level and ctx.kind!="spar":
		battle.tribulationLevel = level
		battle.enemyMaxHp = roundi(battle.enemyMaxHp*(1.0+0.15*level))
		battle.enemyHp = battle.enemyMaxHp
		ShanhaiSetup.set_intent(battle)
	battle.battleNumber = world.battles
	battle.bonusMult += world.get("eventMult",0.0)
	battle.relicStars = {}
	for id in battle.relics:
		var stars := clampi(int(world.get("relicStars", {}).get(id, 1)), 1, 3)
		battle.relicStars[id] = stars
		battle.shield += (stars - 1) * int(DataDB.world_economy.shieldPerStar)
	if ctx.kind != "spar" and world.get("wine", 0) > 0: battle.energy += 1
	battle.ally_npc_id = ctx.ally_npc_id if ctx.kind!="spar" else ""
	if battle.ally_npc_id: ShanhaiWorldNpc.assist(world,battle,battle.ally_npc_id)
	ShanhaiWorldState.clamp_slot_growth(battle)
	_fold_divine(battle.reels,1)
	battle.divineFolded = true
	return battle

static func _fold_divine(reels: Array, signum: int) -> void:
	for reel in reels:
		if not reel.unlocked: continue
		for slot in reel.slots:
			if not slot.has("divineBranchId"): continue
			slot.permAttackBonus += signum*slot.divineAttackBonus
			slot.permShieldBonus += signum*slot.divineShieldBonus
			slot.permMultBonus = snappedf(slot.permMultBonus+signum*slot.divineMultBonus,0.000001)

static func apply_battle_result(world: Dictionary, battle_state: Dictionary, encounter: Dictionary, won: bool) -> Dictionary:
	if encounter.get("kind") not in KINDS: return {}
	if not _challenge_allowed(world,encounter,battle_state.get("enemyId","")): return {}
	if encounter.has("challenge_id") and (battle_state.phase!=("won" if won else "lost") or encounter.region_id!=world.regionId): return {}
	var rng := {"seed": int(battle_state.get("seed", world.seed)) ^ 0x57A9}
	var entity := str(encounter.get("entity_id", ""))
	if won and encounter.kind != "spar" and entity and world.regions.get(encounter.get("region_id",world.regionId),{}).get("clearedEntities",{}).has(entity): return {}
	if won and encounter.kind == "boss":
		var foe := str(encounter.get("enemy_id",""))
		if world.get("pending_boss_ascension","") or foe not in DataDB.world_enemy_order: return {}
		if foe != battle_state.enemyId or foe != DataDB.world_region(world.regionId).bossId: return {}
		if foe in world.defeatedBosses and (not entity or entity!=rematch_id(world,foe)): return {}
	if encounter.has("vein_id") and not ShanhaiRegionalQuest.valid_ambush(world,encounter,battle_state): return {}
	if encounter.has("spring_id") and not ShanhaiWorldQuest.valid_guardian(world,encounter,battle_state): return {}
	if battle_state.get("battleNumber",world.battles)!=world.battles: return {}
	if encounter.kind=="spar":
		if encounter.get("challenge_id")=="war_soul":
			world.battles += 1
			var first: bool = won and not world.features.get("weather_seal",false)
			if first: world.features.weather_seal = true
			return {"warSoul":"战魂授予控天符印 · 对应龙首回合祈雨" if first else "切磋归来 · 气运与妖丹无损"}
		if encounter.get("practice",false):
			world.battles += 1
			return {"practice":true}
		var spar := ShanhaiWorldNpc.spar_result(world,encounter.get("npc_id",entity),won)
		if spar: world.battles += 1
		return spar
	if encounter.has("timed_id"):
		var ev := ShanhaiWorldEvent.nearby(world,encounter.timed_id)
		if ev.get("type")!="horde" or ev.enemyId!=battle_state.enemyId or encounter.kind!="elite": return {}
	if not ShanhaiWorldNpc.consume(world,battle_state,encounter): return {}
	world.battles += 1
	if world.get("wine", 0) > 0: world.wine -= 1
	if not won: return ShanhaiWorldState.apply_defeat_penalty_a(world)
	world.hp = clampi(int(battle_state.hp), 1, ShanhaiWorldState.effective_max_hp(world))
	for key in ["spirits", "customSpecies"]:
		world[key] = battle_state[key].duplicate(true)
	# Unlocking is a world progression decision. A temporary battle effect cannot grant an axis.
	for i in world.reels.size():
		if world.reels[i].unlocked:
			world.reels[i] = battle_state.reels[i].duplicate(true)
			world.reels[i].unlocked = true
	ShanhaiSetup.clear_reels(world.reels)
	if battle_state.get("divineFolded",false): _fold_divine(world.reels,-1)
	ShanhaiWorldState.clamp_slot_growth(world)
	world.wins += 1
	var result := ShanhaiWorldEconomy.rewards(world, encounter, rng)
	if encounter.get("challenge_id")=="chaos": result.title = world.title
	_record_kill(world, encounter)
	if encounter.has("vein_id"): ShanhaiRegionalQuest.harvest(world,encounter.vein_id,result)
	if encounter.has("spring_id"): ShanhaiWorldQuest.purify(world,encounter.spring_id,result)
	var id := str(encounter.get("enemy_id", battle_state.get("enemyId", "")))
	if encounter.kind == "boss" and DataDB.boss_ascensions.has(id) and id not in world.defeatedBosses:
		world.defeatedBosses.append(id)
		world.pending_boss_ascension = id
		result.pending_boss_ascension = id
	return result

static func _record_kill(world: Dictionary, encounter: Dictionary) -> void:
	var region := str(encounter.get("region_id", world.regionId))
	var entity := str(encounter.get("entity_id", ""))
	if encounter.has("timed_id"): ShanhaiWorldEvent.finish(world,encounter.timed_id)
	elif entity:
		var runtime: Dictionary = world.regions.get_or_add(region, {})
		var cleared: Dictionary = runtime.get_or_add("clearedEntities", {})
		cleared[entity] = true
		ShanhaiWorldEconomy.clear_markers(world,entity)
	if encounter.get("practice",false): return
	for group in ["quests", "bounties"]:
		var target := str(encounter.get("quest_id" if group == "quests" else "bounty_id", ""))
		for id in world[group]:
			if id == ShanhaiWorldQuest.SPRINGS or id in ShanhaiRegionalQuest.IDS.values(): continue
			var task: Dictionary = world[group][id]
			if task.get("regionId", region) != region or task.get("completed", false): continue
			if id != target and task.get("enemyId", "") != encounter.get("enemy_id"): continue
			task.progress = mini(int(task.get("count", 1)), int(task.get("progress", 0)) + 1)
			if group=="bounties" and task.progress>=task.get("count",1): world.get("markers",{}).erase(id)
