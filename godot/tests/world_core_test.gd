extends Node

const World := preload("res://core/world_state.gd")
const Bridge := preload("res://core/battle_bridge.gd")
const Shots := preload("res://tests/capture_shots.gd")
const TITLE := "res://scenes/title/title_screen.tscn"
const WILD := {"kind": "wild", "enemy_id": "xingxing", "entity_id": "boar_1"}
var checks := 0
var failures := 0

func _ready() -> void:
	SaveManager.begin_test()
	get_tree().create_timer(90, true, false, true).timeout.connect(func(): get_tree().quit(2))
	_run.call_deferred()

func _check(ok: bool, message: String) -> void:
	checks += 1
	if not ok:
		failures += 1
		push_error(message)

func _run() -> void:
	_check(_data(), "data tests completed")
	_check(_slots(), "slot tests completed")
	await _audio_qa()
	_check(_growth(), "growth tests completed")
	_check(_travel(), "travel tests completed")
	_check(_combat(), "combat tests completed")
	var drill := World.create_new(3,414)
	for won in [true,false]:
		var payload := Bridge.pack_battle_payload(drill,{"kind":"spar","enemy_id":"xingxing","practice":true})
		var prev := drill.duplicate(true)
		var result := Bridge.apply_battle_result(drill,payload.battle,payload.encounter,won)
		prev.battles += 1
		_check(result.get("practice",false) and drill==prev,"release practice neither farms rewards nor triggers injury")
	SaveManager.begin_test()
	SaveManager.prefs.merge({"mute": true, "speed": 4.0, "simple": true}, true)
	AudioDirector.apply_prefs()
	_check(await _axes(), "battle scene tests completed")
	get_tree().current_scene = null
	_check(await _old_routes(), "old routes completed")
	_check(await _world_flow(), "title to battle and back completed")
	var last := get_tree().current_scene
	get_tree().current_scene = self
	if last: last.queue_free()
	await Shots.stop_audio()
	print("WORLD CORE RESULT: %d checks, %d failures" % [checks, failures])
	get_tree().quit(0 if failures == 0 else 1)

func _data() -> bool:
	var ids := ["taishan", "guishan", "gouwu", "liubo", "jiushan", "xiongli", "zhangwei"]
	var bosses := ["fei", "qiongqi", "taotie", "kuiniu", "xiangliu", "yinglong", "zhulong"]
	var parts := ["feiHead", "qiongqiHide", "taotieMaw", "kuiniuDrum", "xiangliuCrown", "yinglongWing", "zhulongEye"]
	_check(DataDB.world_regions.size() == 7 and DataDB.boss_ascensions.size() == 7, "seven regions and bosses")
	_check(DataDB.enemy_order.size() == 23 and "fei" in DataDB.enemy_order and DataDB.recipe_order.size() == 10 and DataDB.world_recipe_order == ["zhuyin_true"] and DataDB.recipes.size() == 11, "legacy catalog")
	_check(DataDB.world_enemy_order == ["fei_boss","qiongqi_boss","taotie_boss","kuiniu_boss","xiangliu_boss","yinglong_boss","zhulong_boss"] and DataDB.enemies.size() == 30 and DataDB.world_enemy_order.all(func(id): return id in DataDB.enemies and id not in DataDB.enemy_order), "world boss catalog")
	_check(DataDB.world_boss_part_ids == parts and parts.all(func(id): return id in DataDB.parts and id not in DataDB.part_order), "world parts stay out of classic loot")
	for i in ids.size():
		var region := DataDB.world_region(ids[i])
		var boss := DataDB.boss_ascension(region.bossId)
		_check(region.order == i + 1 and region.requiredRealm == i + 1 and region.bossId == bosses[i] + "_boss", "region " + ids[i])
		_check(region.palette.size() == 6 and region.palette.values().all(func(c): return Color.html_is_valid(c)), "palette")
		_check(region.nextRegions == ids.slice(i + 1, i + 2), "next region")
		for enemy in region.normalEnemies + region.eliteEnemies:
			_check(enemy in DataDB.enemies, "encounter " + enemy)
		for town in region.towns:
			var info := DataDB.world_town(town.id)
			_check(info.regionId == ids[i] and info.name == town.name and info.facilities.has("inn"), "town " + town.id)
		_check(boss.bossPartId == parts[i] and boss.divineBranches.size() == 2 and boss.nextRealm == mini(7, i + 2), "ascension " + region.bossId)
		_check(boss.unlockAxis == ("wing" if i == 2 else ("aura" if i == 4 else "")), "axis matrix")
		_check(DataDB.stack_atlas(ids[i]).texture == region.stackAtlas, "atlas " + ids[i])
		var ctx := {"kind": "boss", "enemy_id": region.bossId, "region_id": ids[i]}
		var packed := Bridge.pack_battle_payload(World.create_new(1, 3), ctx)
		_check(packed.battle.enemyId in DataDB.enemies and packed.encounter.enemy_id == region.bossId, "regional altar")
	_check(DataDB.world_quest(DataDB.world_npc("fuzhu").questId).regionId == "taishan", "NPC quest")
	_check(DataDB.boss_ascension("zhulong_boss").unlockBoss == "chaos" and DataDB.stack_prototypes.size() == 13, "endgame and prototypes")
	for row in [DataDB.world_region("?"), DataDB.world_quest("?"), DataDB.world_town("?"), DataDB.world_npc("?"), DataDB.boss_ascension("?"), DataDB.stack_atlas("?")]:
		_check(row.is_empty(), "safe lookup")
	_check(DataDB.stack_texture("?") == null, "missing texture")
	return true

func _slots() -> bool:
	_check(SaveManager.test_no_save and SaveManager.list_world_slots().size() == 3, "no-save slots")
	SaveManager.current_run = {"mode": "campaign"}
	for slot in [1, 2, 3]:
		var world := World.create_new(slot, slot * 11)
		_check(SaveManager.save_world_slot(slot, world), "save slot")
		world.reels[0].slots[0].partId = "fox"
		var loaded := SaveManager.load_world_slot(slot)
		_check(loaded.seed == slot * 11 and loaded.reels[0].slots[0].partId == "tiger", "snapshot isolation")
		_check(World.valid_save(JSON.parse_string(JSON.stringify(loaded)), slot), "JSON round trip")
	_check(SaveManager.list_world_slots().map(func(s): return s.seed) == [11, 22, 33] and SaveManager.active_world.slot == 3, "non-activating list")
	var bad := SaveManager.load_world_slot(1)
	bad.reels[0].slots.clear()
	_check(not SaveManager.save_world_slot(1, bad) and not SaveManager.load_world_slot(1).reels[0].slots.is_empty(), "refuse damaged overwrite")
	bad = SaveManager.load_world_slot(1).duplicate(true)
	bad.reels[0].slots[0].permShieldBonus = "invalid"
	_check(not World.valid_save(bad, 1), "reject damaged growth data")
	bad = SaveManager.load_world_slot(1).duplicate(true)
	bad.regions.taishan = {"towns": {"taishan_camp": {"springPos": [3]}}}
	_check(not World.valid_save(bad, 1), "reject damaged spring coordinates")
	_check(not SaveManager.save_world_slot(2, SaveManager.active_world), "slot ID mismatch")
	for i in [0, 4, -1]:
		_check(SaveManager.load_world_slot(i).is_empty() and not SaveManager.save_world_slot(i, bad) and not SaveManager.delete_world_slot(i), "slot bounds")
	_check(SaveManager.delete_world_slot(2) and SaveManager.active_world.slot == 1 and SaveManager.list_world_slots()[1].status == "empty", "delete one")
	_check(SaveManager.load_world_slot(3).seed == 33 and SaveManager.current_run == {"mode": "campaign"}, "legacy isolation")
	_check(SaveManager.delete_world_slot(3) and SaveManager.active_world.is_empty(), "active delete")
	SaveManager.load_world_slot(1)
	SaveManager.begin_test()
	_check(SaveManager.active_world.is_empty() and SaveManager.list_world_slots().all(func(s): return s.status == "empty"), "reset all world caches")
	return true

func _growth() -> bool:
	for id in DataDB.machine_order:
		var w := World.create_new(2, 0, id)
		_check(w.reels.map(func(r): return r.axis) == World.AXES and w.reels.map(func(r): return r.unlocked) == [true, true, true, false, false], "hatchling " + id)
		_check(w.hp == DataDB.machines[id].hp and w.deck.has(DataDB.machine_card(id)) and w.realmTier == 1, "starter " + id)
	var world := World.create_new(1, 100)
	var slot: Dictionary = world.reels[0].slots[0]
	var prev := Vector2i.ZERO
	for realm in range(1, 8):
		world.realmTier = realm
		var cap := World.perm_cap_for_realm(realm)
		slot.permAttackBonus = 999
		slot.permShieldBonus = 999
		World.clamp_slot_growth(world)
		_check(slot.permAttackBonus == cap.x and slot.permShieldBonus == cap.y and cap.x > prev.x and cap.y > prev.y, "growth cap")
		_check(World.relic_slot_limit(realm) == mini(8, realm + 2), "relic cap")
		prev = cap
	_check(World.perm_cap_for_realm(-1) == World.perm_cap_for_realm(1) and World.perm_cap_for_realm(9) == prev, "realm bounds")
	world.realmTier = 1
	slot.merge({"permAttackBonus": 4, "permShieldBonus": 2.5, "permMultBonus": 0.4, "enchant": "soul_jade", "extraEnchant": "taichu_ink", "evolutionProgress": {"zouwu": 2}}, true)
	world.bag.parts.append("deer")
	var before := world.duplicate(true)
	for args in [[-1, 0, "fox", 0], [0, 999, "fox", 1], [0, 0, "horse", 10], [0, 0, "missing", 1], [0, 0, "fox", -1], [0, 0, "fox", 999], [3, 0, "plume", 10]]:
		_check(not World.transfer_slot_essence(world, args[0], args[1], args[2], args[3]) and world == before, "invalid transfer")
	_check(World.transfer_slot_essence(world, 0, 0, "deer", 10) and world.gold == before.gold - 10 and world.bag.parts == ["tiger"], "part and cost")
	_check(slot.partId == "deer" and slot.evolutionProgress.is_empty() and slot.permAttackBonus == 4 and slot.permShieldBonus == 2.5 and slot.permMultBonus == 0.4, "essence")
	_check(slot.enchant == "soul_jade" and slot.extraEnchant == "taichu_ink" and slot.uid == "head-0", "enchantments and slot identity")
	world.bag.relics = DataDB.relic_order.slice(0, 9)
	for i in 3: _check(World.equip_relic(world, DataDB.relic_order[i]), "equip")
	_check(not World.equip_relic(world, DataDB.relic_order[3]) and world.bag.relics.size() == 6, "full relic slots")
	world.realmTier = 7
	for i in range(3, 8): _check(World.equip_relic(world, DataDB.relic_order[i]), "late equip")
	_check(not World.equip_relic(world, DataDB.relic_order[8]) and world.relics.size() == 8, "eight relic ceiling")
	return true

func _travel() -> bool:
	var w := World.create_new(2, 450)
	_check(ShanhaiRoots.LINES == ["司轮", "兽祖", "窃天", "游历"] and ShanhaiRoots.NODES.size() == 20, "four root lines")
	_check(ShanhaiRoots.level({"arts": ["needle"]}, "needle") == 1, "legacy arts")
	var base := ShanhaiRoots.travel_bonuses(w)
	_check(base.vision == 0 and base.scanRadius == 8 and base.goldBonus == 0, "untrained")
	for id in ["keen_eye", "wind_step", "geomancy", "fortune_coin", "kin_charm"]:
		for lv in [-1, 0, 1, 2, 3, 4]:
			w.roots[id] = lv
			_check(ShanhaiRoots.level(w, id) == clampi(lv, 0, 3), id)
	var bonus := ShanhaiRoots.travel_bonuses(w)
	_check(bonus.vision == 2 and bonus.scanRadius == 11 and bonus.dropBonus > 0 and bonus.teleportDiscount > 0, "travel perks")
	_check(bonus.goldBonus == 0.25 and bonus.bargainDiscount > 0 and bonus.affinityBonus > 0 and bonus.luckBonus > 0, "reward perks")
	_check(World.can_traverse_tile(w, "hazard", {}).days == 1, "step discount")
	w.roots.clear()
	_check(World.can_traverse_tile(w, "hazard", {}).days == 3 and World.can_traverse_tile(w, "road", {}).days == 1, "step cost")
	for terrain in ["shallow_cliff", "mountain", "water", "unknown"]:
		var verdict := World.can_traverse_tile(w, terrain, {})
		_check(not verdict.ok and verdict.days == 0 and not verdict.reason.is_empty(), "block " + terrain)
	w.reels[3].unlocked = true
	_check(World.can_traverse_tile(w, "shallow_cliff", {}).ok and not World.can_traverse_tile(w, "mountain", {}).ok, "wing crossing")
	_check(not World.can_traverse_tile(w, "sandbar", {"highTide": true}).ok and not World.can_traverse_tile(w, "red_water", {"frozen": true}).ok and World.can_traverse_tile(w, "ice_bridge", {}).ok, "seasonal terrain")
	w.features.free_flight = true
	for terrain in ["mountain", "water", "forest", "sandbar"]:
		_check(World.can_traverse_tile(w, terrain, {"highTide": true}).days == 1, "free flight " + terrain)
	w.realmTier = 4
	_check(World.can_intimidate_enemy(w, {"realm": 2}) and not World.can_intimidate_enemy(w, {"realm": 3}) and not World.can_intimidate_enemy(w, {"realm": 1, "kind": "boss"}), "intimidation threshold")
	w.litTowns.append("taishan_spring_post")
	w.pos = [41, 21]
	w.regions.taishan = {"fog": [9, 2, 8], "towns": {"taishan_spring_post": {"springPos": [40, 21]}}}
	w.gold = 101
	w.roots.keen_eye = 2
	w.relics = ["stone", "staff"]
	w.spirits.fuzhu = {"level": 1, "uses": 1}
	w.customSpecies.example = {"name": "山灵"}
	w.bag.parts.append("fox")
	var before := w.duplicate(true)
	var loss := World.apply_defeat_penalty_a(w)
	_check(loss.town_id == "taishan_spring_post" and w.pos == [40, 21] and w.pos == loss.pos, "nearest lit runtime spring")
	_check(loss.lost_gold == 16 and w.gold == 85 and loss.injury_days == 5 and w.hp == 60, "plan A")
	for key in ["roots", "reels", "deck", "bag", "relics", "spirits", "customSpecies", "regions", "litTowns", "features", "realmTier"]:
		_check(w[key] == before[key], "preserved " + key)
	_check(Bridge.pack_battle_payload(w, WILD).battle.maxHp == 60, "injury in battle")
	World.advance_days(w, 4)
	_check(w.injuryDaysLeft == 1 and World.effective_max_hp(w) == 60, "four days")
	World.advance_days(w, 1)
	_check(w.injuryDaysLeft == 0 and World.effective_max_hp(w) == 75, "five days")
	w.gold = 1
	World.apply_defeat_penalty_a(w)
	World.apply_defeat_penalty_a(w)
	_check(w.gold == 0 and World.effective_max_hp(w) == 60, "no negative gold or compounding")
	World.rest_at_inn(w)
	_check(w.injuryDaysLeft == 0 and w.hp == 75, "inn")
	w.month = 12
	w.day = 30
	_check(World.advance_days(w, 0).is_empty() and w.day == 30, "zero-day travel")
	var events := World.advance_days(w, 1)
	_check(w.year == 2 and w.month == 1 and w.day == 1 and events.map(func(e): return e.type) == ["month", "term", "weather"], "calendar rollover")
	return true

func _combat() -> bool:
	var w := World.create_new(1, 501)
	w.deck.erase(DataDB.machine_card("bronze"))
	w.roots = {"needle": 2, "draft": 1, "pivot": 1, "incise": 1, "debt": 1, "fortune_coin": 3}
	w.severed = 2
	w.relics = ["stone", "staff", "scroll", "taiji"]
	w.quests.hunt = {"count": 2}
	w.bounties.boar = {"enemyId": "xingxing", "count": 3}
	var snapshot := w.duplicate(true)
	var ctx := WILD.duplicate()
	ctx.merge({"quest_id": "hunt", "env_mods": {"climate": "water"}, "ally_npc_id": "fuzhu"})
	var p := Bridge.pack_battle_payload(w, ctx)
	var s: Dictionary = p.battle
	_check(p.return_mode == "overworld" and p.world_slot == 1 and p.journey_compat.mode == "overworld" and w == snapshot, "pack is isolated")
	_check(s.deck == w.deck and not is_same(s.deck, w.deck), "a removed machine card stays removed")
	_check(s.overworld and not s.get("campaign", false) and not s.get("tower", false) and not s.has("hazard") and s.machineArts, "no campaign/tower")
	_check(s.climate == "water" and s.ally_npc_id == "fuzhu" and s.relics.size() == 3 and w.relics.size() == 4, "environment and relic cap")
	_check(s.freeLocks == 3 and s.hand.size() == 5 and ShanhaiRoots.root_factor(s, {}) == 1.5625, "opening and multiplier roots")
	var next := ShanhaiCombatReducer.reduce(s, {"type": "spin"}).state as Dictionary
	next.energy = 0
	next.enemyHp = 50000
	next.enemyMaxHp = 50000
	next = ShanhaiCombatReducer.reduce(next, {"type": "attack"}).state
	_check(next.turn == 2 and next.openRecast and next.energy >= 4 and not next.get("campaign", false), "reap and second-turn roots")
	for kind in ["elite", "quest"]:
		var match_ctx := {"kind": kind, "enemy_id": "gudiaoElite"}
		var trial := w.duplicate(true)
		var battle: Dictionary = Bridge.pack_battle_payload(trial, match_ctx).battle
		_check(battle.enemyShield == 0 and not battle.has("hazard"), "no old armor or hazard")
		_check(Bridge.apply_battle_result(trial, battle, match_ctx, true).insight >= 1, kind + " rewards")
	s.hp = 29
	s.spirits.fuzhu = {"level": 2, "uses": 0}
	s.customSpecies.test = {"name": "试兽"}
	s.reels[0].slots[0].permAttackBonus = 999
	s.reels[0].slots[0].permShieldBonus = 999
	s.reels[0].locked = true
	s.reels[1].slots.append(ShanhaiSetup.make_slot("rot", "rot"))
	s.reels[3].unlocked = true
	_check(w == snapshot, "battle mutations cannot escape")
	var win := Bridge.apply_battle_result(w, s, p.encounter, true)
	_check(w.hp == 29 and w.spirits == s.spirits and w.customSpecies == s.customSpecies and not is_same(w.spirits, s.spirits), "HP and species writeback")
	_check(w.reels[0].slots[0].permAttackBonus == World.CAPS[0].x and w.reels[0].slots[0].permShieldBonus == World.CAPS[0].y, "victory cap")
	_check(not w.reels[3].unlocked and not w.reels[0].locked and w.reels[1].slots.size() == 6, "no transient status or unseal")
	_check(win.gold > 0 and w.gold == snapshot.gold + win.gold and w.insight == win.insight and win.drops.size() <= 1 and win.drops.all(func(drop): return drop.id in w.bag[drop.kind]), "rewards")
	_check(w.quests.hunt.progress == 1 and w.bounties.boar.progress == 1 and w.regions.taishan.clearedEntities.boar_1, "kill progression")
	var boss_ctx := {"kind": "boss", "enemy_id": "fei_boss"}
	var boss: Dictionary = Bridge.pack_battle_payload(w, boss_ctx).battle
	_check(Bridge.apply_battle_result(w, boss, boss_ctx, true).pending_boss_ascension == "fei_boss" and w.defeatedBosses == ["fei_boss"], "boss first kill")
	w.pending_boss_ascension = ""
	_check(not Bridge.apply_battle_result(w, boss, boss_ctx, true).has("pending_boss_ascension") and w.pending_boss_ascension == "", "no duplicate ascension")
	var spar := {"kind": "spar", "entity_id": "fuzhu"}
	for won in [true, false]:
		var duel: Dictionary = Bridge.pack_battle_payload(w, spar).battle
		_check(duel.has("rival"), "NPC matchup")
		duel.hp = 0
		duel.reels.clear()
		var old := w.duplicate(true)
		var gift := Bridge.apply_battle_result(w, duel, spar, won)
		_check(gift.affinity > 0 and w.hp == old.hp and w.gold == old.gold and w.reels == old.reels and w.injuryDaysLeft == 0, "spar without casualties")
	var gifts := []
	for i in 12:
		World.advance_days(w,30,false)
		var outcome := Bridge.apply_battle_result(w, {"seed": i}, spar, true)
		_check(outcome.drops.size()==1 and Bridge.apply_battle_result(w, {"seed":i},spar,true).drops.is_empty(), "monthly spar reward")
		if outcome.drops:
			var gift: Dictionary = outcome.drops.front()
			_check(w.bag[gift.kind].back() == gift.id, "spar gift delivered")
			if gift.kind not in gifts: gifts.append(gift.kind)
	_check("parts" in gifts and "cards" in gifts, "both spar gift pools")
	var prior := w.duplicate(true)
	var loss := Bridge.apply_battle_result(w, {"hp": 0}, WILD, false)
	_check(w.gold == prior.gold - ceili(prior.gold * 0.15) and loss.injury_days == 5 and w.regions == prior.regions and w.reels == prior.reels, "battle defeat")
	_check(Bridge.pack_battle_payload(w, {"kind": "wild", "enemy_id": "unknown"}).is_empty(), "unknown foe")
	return true

func _axes() -> bool:
	var w := World.create_new(1, 912)
	for n in [3, 4, 5]:
		w.reels[n - 1].unlocked = true
		var payload := Bridge.pack_battle_payload(w, WILD)
		# A compatibility view must never be interpreted as an old act-4 save.
		payload.journey_compat.mode = "campaign"
		payload.journey_compat.act = 4
		SceneRouter.current_payload = payload
		var bs := preload("res://scenes/battle/battle_scene.tscn").instantiate() as BattleScene
		add_child(bs)
		await get_tree().process_frame
		_check(not bs._overworld_ctx.is_empty() and bs.state.reels == w.reels and bs.slot_machine._drums.size() == n, "real scene axes %d" % n)
		_check(bs.beast._part_ids.size() == n and ShanhaiControls.movable(bs.state).size() == n and not bs.ui_layer.has_node("ExpandNotice"), "rig and available reels")
		_check(SaveManager.current_run.is_empty(), "no legacy repair")
		bs.queue_free()
		await get_tree().process_frame
	return true

func _button(root: Node, title: String) -> Button:
	for button in root.find_children("*", "Button", true, false):
		if button.text == title and button.is_visible_in_tree(): return button
	_check(false, "missing button " + title)
	return null

func _click(button: Button) -> void:
	_check(not button.disabled and Rect2(0, 0, 1920, 1080).encloses(button.get_global_rect()), "button bounds " + button.text)
	for down in [true, false]:
		var event := InputEventMouseButton.new()
		event.position = button.get_global_rect().get_center()
		event.button_index = MOUSE_BUTTON_LEFT
		event.pressed = down
		get_viewport().push_input(event, true)
	await get_tree().process_frame
	while SceneRouter._busy: await get_tree().process_frame
	await get_tree().process_frame

func _title() -> TitleScene:
	SceneRouter.goto_scene(TITLE, {}, true)
	await get_tree().scene_changed
	await get_tree().process_frame
	return get_tree().current_scene as TitleScene

func _old_routes() -> bool:
	var run := ShanhaiJourney.create_journey({"mode": "campaign", "seed": 6})
	SaveManager.current_run = run
	var modes := {"继续上局（四卷）": "campaign", "经典四卷游历": "campaign", "问道三十六关": "trials", "无尽天梯": "tower",
		"每日残卷": "sandbox", "三关试炼": "sandbox", "山海图鉴": "codex", "命星工坊": "roots"}
	for label in modes:
		var title := await _title()
		var entry := _button(title, label)
		_check(_button(title, "大荒游历 · 开放世界").global_position.y < entry.global_position.y, "world comes first")
		await _click(entry)
		var page := get_tree().current_scene
		match modes[label]:
			"trials": _check(page is TrialsScene, label)
			"codex": _check(page is CodexScene, label)
			"roots": _check(page is RootsScene, label)
			"campaign":
				_check(page is JourneyScene and page.journey.mode == "campaign" and is_same(page.journey, run) == label.begins_with("继续"), label)
			_:
				_check(page is BattleScene and page.journey.mode == modes[label] and page._overworld_ctx.is_empty(), label)
				if label == "每日残卷": _check(page.state.machineId == "kunlun", "daily machine")
				if label == "三关试炼": _check(page.journey.initialSeed == 143, "trial seed")
	return true

func _world_flow() -> bool:
	var title := await _title()
	var classic := SaveManager.current_run.duplicate(true)
	await _click(_button(title, "大荒游历 · 开放世界"))
	_check(title._world_dialog.find_children("*", "Button", true, false).filter(func(b): return b.text == "新建游历").size() == 3, "three slot rows")
	await _click(_button(title._world_dialog, "新建游历"))
	var selector := title._world_dialog.find_children("*", "OptionButton", true, false)[0] as OptionButton
	var field := title._world_dialog.find_child("WorldSeed", true, false) as LineEdit
	selector.select(DataDB.machine_order.find("kunlun"))
	field.text = "-9"
	await _click(_button(title._world_dialog, "启程游历"))
	_check(SaveManager.active_world.is_empty(), "bad seed")
	field.text = "401"
	await _click(_button(title._world_dialog, "启程游历"))
	_check(SaveManager.active_world.seed == 401 and SaveManager.active_world.machineId == "kunlun", "create via title")
	_check(get_tree().current_scene is OverworldScene, "title to map")
	var ow := get_tree().current_scene as OverworldScene
	Shots.press_key(get_viewport(),KEY_K)
	var discoveries := ow.fog.revealed.duplicate()
	_check(discoveries.size()>=3, "K scan from live map")
	var fog_before := ow.fog.rle()
	SceneRouter.debug_panel.toggle()
	_check(SceneRouter.debug_panel._nav.all(func(b): return b.disabled), "no classic debug writes from map")
	SceneRouter.debug_panel.toggle()
	await _click(_button(get_tree().current_scene, "进入 M0 开放世界测试战"))
	var bs := get_tree().current_scene as BattleScene
	_check(bs.slot_machine._drums.size() == 3 and bs.state.overworld, "M0 real battle")
	var debug := SceneRouter.debug_panel
	debug.toggle()
	_check(debug._nav.all(func(b): return b.disabled) and _button(debug, "全开 5 轴").disabled, "debug campaign and axis shortcuts isolated")
	debug._change("permAttackBonus", 100)
	debug.toggle()
	bs._on_spin()
	while bs.director.busy: await get_tree().process_frame
	_check(bs.state.reels[0].slots[0].permAttackBonus == World.CAPS[0].x, "growth clipped during battle")
	_check(bs.state.phase == "modify" and SaveManager.current_run == classic, "real spin, no legacy autosave")
	await _click(bs.codex_btn)
	_check(get_tree().current_scene is CodexScene, "battle codex")
	await _click(_button(get_tree().current_scene, "返回"))
	bs = get_tree().current_scene as BattleScene
	_check(bs.state.phase == "modify" and bs._overworld_ctx.world_slot == 1 and not bs.state.reels[3].unlocked, "codex round trip")
	bs.state.enemyHp = 1
	bs.state.spell.attack = 1000
	bs._on_attack()
	while bs.director.busy: await get_tree().process_frame
	Shots.press_key(get_viewport(), KEY_ESCAPE)
	_check(bs._modal_root != null and bs.state.phase == "won", "cannot dismiss pending result")
	var go := _button(bs._modal_root, "收卷归途 · 回到大荒")
	go.pressed.emit()
	go.pressed.emit()
	while SceneRouter._busy: await get_tree().process_frame
	_check(get_tree().current_scene is OverworldScene, "battle to map")
	ow = get_tree().current_scene as OverworldScene
	_check(ow.fog.rle()==fog_before and ow.fog.revealed==discoveries, "battle round trip preserves fog and discoveries")
	var saved := SaveManager.load_world_slot(1)
	_check(saved.battles == 1 and saved.wins == 1 and saved.insight == 1 and saved.gold > 50 and get_tree().current_scene.visible, "autosave exactly once")
	_check(SaveManager.current_run == classic and SaveManager.archive.slain.is_empty(), "no classic archive or run mutations")
	await _click(_button(get_tree().current_scene, "与夫诸切磋"))
	bs = get_tree().current_scene as BattleScene
	bs.state.phase = "lost"
	bs.state.hp = 0
	bs._on_playback_finished(bs.state)
	await _click(_button(bs._modal_root, "切磋收手 · 互道珍重"))
	_check(get_tree().current_scene is OverworldScene, "return to map")
	_check(SaveManager.active_world.gold == saved.gold and SaveManager.active_world.hp == saved.hp and SaveManager.active_world.affinity.fuzhu > 0, "spar save")
	await _click(_button(get_tree().current_scene, "存档归卷"))
	title = get_tree().current_scene as TitleScene
	await _click(_button(title,"大荒游历 · 开放世界"))
	await _click(_button(title._world_dialog, "继续游历"))
	await _click(_button(get_tree().current_scene, "进入 M0 开放世界测试战"))
	bs = get_tree().current_scene as BattleScene
	bs.state.phase = "lost"
	bs._on_playback_finished(bs.state)
	await _click(_button(bs._modal_root, "元神遁归 · 返城休整"))
	_check(get_tree().current_scene is OverworldScene, "return to map")
	_check(SaveManager.active_world.gold == saved.gold - ceili(saved.gold * 0.15) and SaveManager.active_world.injuryDaysLeft == 5, "defeat save")
	await _click(_button(get_tree().current_scene, "存档归卷"))
	title = get_tree().current_scene as TitleScene
	await _click(_button(title,"大荒游历 · 开放世界"))
	await _click(_button(title._world_dialog, "删除存档"))
	await _click(_button(title._world_dialog, "保留存档"))
	_check(SaveManager.list_world_slots()[0].status == "ok", "cancel deletion")
	await _click(_button(title._world_dialog, "删除存档"))
	await _click(_button(title._world_dialog, "确认删除"))
	_check(SaveManager.list_world_slots()[0].status == "empty" and SaveManager.current_run == classic, "delete from title")
	return true

func _audio_qa() -> void:
	var bus := AudioServer.get_bus_index("Ambient")
	_check(bus>0 and AudioServer.get_bus_send(bus)==&"Master","ambient routed to master")
	for key in ["master","effects","mute"]:
		SaveManager.prefs[key] = true if key=="mute" else 0.
		AudioDirector.apply_prefs()
		_check(AudioServer.is_bus_mute(bus if key=="effects" else 0),"ambient obeys "+key)
		SaveManager.prefs[key] = SaveManager.DEFAULT_PREFS[key]
	AudioDirector.apply_prefs()
	for id in DataDB.world_regions:
		var wav := load("res://assets/audio/ambient/%s.wav"%id) as AudioStreamWAV
		_check(wav and wav.mix_rate==48000 and wav.loop_mode==AudioStreamWAV.LOOP_FORWARD,"loop "+id)
		AudioDirector.set_ambient(id)
		await get_tree().process_frame
	for cue in ["geomancy","teleport","gavel","ascension"]:
		var wav := AudioDirector._load_wav("res://assets/audio/sfx/%s.wav"%cue) as AudioStreamWAV
		_check(wav and wav.mix_rate==48000 and wav.loop_mode==AudioStreamWAV.LOOP_DISABLED,"cue "+cue)
	var voices := AudioDirector._ambient
	_check(voices.all(func(p):return p.playing and p.bus==&"Ambient"),"overlapping beds")
	await get_tree().create_timer(.95).timeout
	var live := voices.filter(func(p):return p.stream!=null)
	_check(live.size()==1 and live[0].playing and live[0].stream.resource_path.ends_with("zhangwei.wav"),"last destination wins")
	AudioDirector.set_ambient()
	await get_tree().create_timer(.95).timeout
	_check(voices.all(func(p):return not p.playing and p.stream==null),"unload after exit")
