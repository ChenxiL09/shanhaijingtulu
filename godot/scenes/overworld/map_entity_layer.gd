class_name MapEntityLayer
extends RefCounted

var view: OverworldScene
var homes := {}
var stories := {}
var extras := []
const Sim := preload("res://core/world_sim.gd")
var last_enemy := ""

func setup(scene: OverworldScene) -> void:
	view = scene
	var w := view.world
	w.get_or_add("litWaypoints",w.litTowns.duplicate())
	w.get_or_add("markers",{})
	Sim.ensure(w)
	var area := Sim.layout(w,view.map)
	stories = area.stories
	Sim.move_npcs(w,area,true)
	for site in view.map.sites:
		if site.kind not in ["wild","elite"]: continue
		homes[site.id] = site.tile

func refresh_dynamic() -> void:
	var w := view.world
	extras.clear()
	for site in view.map.sites:
		if site.id not in homes: continue
		var pos: Array = view.runtime.get("patrol",{}).get(site.id,[])
		if pos: site.tile = Sim.tile(pos)
		if site.id in view.runtime.get("spawnPoints",{}): homes[site.id] = Sim.tile(view.runtime.spawnPoints[site.id])
	for id in stories:
		var def: Dictionary = DataDB.world_events[id]
		if not ShanhaiWorldEvent.available(w,def): continue
		var site := {"kind":"story","id":id,"tile":stories[id],"label":DataDB.stories[int(def.story)].name,"hidden":false}
		extras.append(site)
		if def.has("requires"):
			view.fog.mark_known(site.tile)
			ShanhaiWorldEconomy._mark(w,site,"cause_"+id,"续缘 · "+site.label)
	for ev in w.simulation.activeEvents.values():
		if ev.regionId==w.regionId:
			extras.append({"kind":"timed","id":ev.id,"tile":Sim.tile(ev.pos),"label":ev.label,"hidden":false})
	for id in w.simulation.npcStates:
		var s: Dictionary = w.simulation.npcStates[id]
		if s.regionId==w.regionId and not s.settledTown:
			extras.append({"kind":"npc","id":id,"tile":Sim.tile(s.currentPos),"label":DataDB.world_npcs[id].name,"hidden":false})

func visible(site: Dictionary) -> bool:
	if not ShanhaiRegionalQuest.active(view.world,site.kind): return false
	if site.kind=="boss_altar" and site.enemy_id in view.world.defeatedBosses:
		var trial := ShanhaiBattleBridge.rematch_id(view.world,site.enemy_id)
		return trial!="" and trial not in view.runtime.get("clearedEntities",{})
	if site.kind in ShanhaiRegionalQuest.KINDS:
		if site.kind=="vein":
			var vein: Dictionary = view.runtime.get("veins",{}).get(site.id,{})
			return vein.get("monthKey",0)!=Sim.month_key(view.world) or vein.get("remaining",0)>0
		return site.id not in ShanhaiRegionalQuest.visited(view.world)
	if view.runtime.get("clearedEntities",{}).has(site.id) and not ShanhaiWorldQuest.needs_guardian(view.world,site): return false
	return not site.hidden or view.runtime.get("revealedHidden",{}).has(site.id)

func light_nearby() -> bool:
	var changed := false
	var w := view.world
	for site in view.map.sites:
		var distance: int = site.tile.distance_squared_to(view.player.tile)
		if site.kind.begins_with("town"):
			if distance>0: continue
			if site.id not in w.litTowns:
				w.litTowns.append(site.id)
				changed = true
		elif site.kind!="waypoint" or distance>2: continue
		var key := ShanhaiWorldEconomy.waypoint_id(w.regionId,site)
		if key not in w.litWaypoints:
			w.litWaypoints.append(key)
			changed = true
			view.hud.message("灵枢已点亮 · "+site.label)
	return changed

# Patrol one cardinal step on the calendar, keeping the original site ID for saves and kills.
func patrol() -> void:
	var w := view.world
	var occupied := {}
	for site in view.map.sites+extras: occupied[site.tile] = true
	for p in stories.values(): occupied[p] = true
	var date := int(w.year*360+w.month*30+w.day)
	for site in view.map.sites:
		if site.id not in homes or not visible(site): continue
		var at: Vector2i = site.tile
		if at.distance_squared_to(view.player.tile)<=4 or at in view.player.route: continue
		var phase := date+str(site.id).hash()
		if phase%(2 if site.kind=="elite" else 3): continue
		for i in 4:
			var dest: Vector2i = at+[Vector2i.UP,Vector2i.LEFT,Vector2i.RIGHT,Vector2i.DOWN][(phase/3+i)%4]
			if dest in occupied or dest in view.player.route or dest==view.player.tile: continue
			if not view.player.grid.is_in_boundsv(dest) or dest.distance_squared_to(homes[site.id])>4: continue
			if dest.distance_squared_to(view.map.spawn)<Sim.MIN_TOWN_DIST*Sim.MIN_TOWN_DIST: continue
			if view.map.terrain[dest.y][dest.x] in ShanhaiWorldGenerator.SOLID: continue
			occupied[dest] = true
			view._actors[dest] = view._actors[at]
			view._actors.erase(at)
			view._sites.erase(at)
			view._sites[dest] = site
			site.tile = dest
			view.runtime.get_or_add("patrol",{})[site.id] = [dest.x,dest.y]
			for mark in w.markers.values():
				if mark.regionId==w.regionId and mark.site==site.id: mark.pos = [dest.x,dest.y]
			break

func nearest_town(tile: Vector2i) -> Dictionary:
	var nearest := {}
	for s in view.map.sites:
		if not s.kind.begins_with("town"): continue
		if not nearest or tile.distance_squared_to(s.tile)<tile.distance_squared_to(nearest.tile): nearest = s
	return nearest

func nearby(enemies_only := false) -> Dictionary:
	var result := {}
	var distance := 2 if enemies_only else 3
	for s in view._sites.values():
		if enemies_only and s.kind not in ["wild","elite"]: continue
		var d: int = view.player.tile.distance_squared_to(s.tile)
		if d>=distance or (s.kind.begins_with("town") or s.kind=="gate") and d>0: continue
		result = s
		distance = d
	return result

func step() -> void:
	patrol()
	var lit := light_nearby()
	var foe := nearby(true)
	if not foe: last_enemy = ""
	if lit or not view.player.route: view._save()
	if view.hud.modal: return
	var here: Dictionary = view._sites.get(view.player.tile,{})
	if here and not view.player.route: interact(here)
	elif foe and last_enemy!=foe.id: interact(foe)
	update_prompt()

func update_prompt() -> void:
	var site := nearby()
	view.hud.interact.visible = not site.is_empty()
	if site: view.hud.interact.text = "F　"+view._label(site)

func interact(site: Dictionary) -> void:
	if not site or not visible(site) or view.player.tile.distance_squared_to(site.tile)>2: return
	var kind: String = site.kind
	if (kind.begins_with("town") or kind=="gate") and site.tile!=view.player.tile: return
	view.runtime.fogRle = view.fog.rle()
	if kind.begins_with("town"):
		if light_nearby(): view._save()
		view.open_town(site.id)
	elif kind=="npc": view.open_npc(site.id)
	elif kind in ["story","timed"]: view.open_event(site.id)
	elif ShanhaiWorldQuest.needs_guardian(view.world,site):
		_prompt("太山净泉录 · 枯泉","守泉蛊雕染疫。降伏后清散瘴气，削弱蜚的护体与施疫。",
			[["迎战守泉疫兽",view.start_battle.bind(ShanhaiWorldQuest.guardian(site))]])
	elif kind=="verdict":
		_prompt("善恶残碑案 · 庭前一断","盗粟赈民，亦私藏嫁祸。护民得八折，纵盗得九五折。",
			[["护民 · 敌盾 +40",_regional.bind(site.id,"mercy")],["纵盗 · 己盾 +40",_regional.bind(site.id,"greed")]])
	elif kind=="vein":
		_prompt(site.label,"每月生苍玉三枚。若有饥妖伏击，须胜后方可取玉。",[["开采苍玉",_regional.bind(site.id)]])
	elif kind in ShanhaiRegionalQuest.KINDS: _regional(site.id)
	elif kind=="soul":
		_prompt("战魂 · 刑天","切磋无损。首胜获控天符印，对应龙首回合可引霆雨。",
			[["请战",view.start_battle.bind({"kind":"spar","enemy_id":"xingtian","challenge_id":"war_soul"})]])
	elif kind=="chaos_altar":
		_prompt("大荒极境 · 浑沌","三重镜境，败则遁回灵泉。胜得称号「大荒无极」。",
			[["踏入极境",view.start_battle.bind({"kind":"quest","enemy_id":"chaos","challenge_id":"chaos","entity_id":site.id})]])
	elif kind=="sign":
		var town := nearest_town(site.tile)
		var delta: Vector2i = town.tile-site.tile
		var direction := ("东" if delta.x>0 else "西" if delta.x<0 else "")+("南" if delta.y>0 else "北" if delta.y<0 else "")
		view.hud.message("最近城镇 · %s　向%s　〔%d, %d〕"%[town.label,direction,town.tile.x+1,town.tile.y+1],5)
	elif kind=="waypoint":
		if light_nearby(): view._save()
		view._action("map")
	elif kind=="gate":
		var options := []
		for region in DataDB.world_regions.values():
			if absi(region.order-view.region.order)==1:
				options.append([region.name+" · 兽阶 %d"%region.requiredRealm, _execute.bind("gate",region.id)])
		_prompt("界门","循镇域印而行，前往相邻地域。",options)
	elif kind in ["wild","elite","boss_altar"]:
		if site.get("enemy_id")=="zhulong_boss" and ShanhaiWorldRegions.daylight(view.world) and not view.runtime.get("peakOpen",false):
			view.hud.message("主峰封冰 · 永夜可战，解开冰锁后昼夜皆可",5)
			return
		last_enemy = site.id
		var ctx := {"kind":"boss" if kind=="boss_altar" else kind,"entity_id":site.id,"enemy_id":site.enemy_id}
		if kind=="boss_altar" and site.enemy_id not in DataDB.world_enemy_order:
			_prompt("镇域祭坛","真身未至，可与虚影切磋。气运无损，暂不授印。",[["与虚影切磋",view.start_battle.bind(ctx)]])
			return
		var options := []
		var text := "实战取胜可获妖丹、悟点并推进悬赏。"
		if site.enemy_id == "fei_boss":
			var n := ShanhaiWorldQuest.purified_count(view.world)
			text = "已净 %d / 3 泉　·　护体 %d　·　二阶每 %d 回合施疫" % [n,(3-n)*DataDB.enemies.fei_boss.armorPerSpring,n+1]
		if site.enemy_id in ShanhaiBosses.REGIONAL:
			text = DataDB.enemies[site.enemy_id].description
			if site.enemy_id=="xiangliu_boss": text = "尚余 %d 层初毒。每断三首沸泽反伤，锁象减半。"%(9-view.runtime.get("sealedHeads",[]).size())
			if site.enemy_id=="qiongqi_boss" and view.runtime.has("karma"):
				text = "纯血添敌盾，杂交伤 ×1.8　·　"+("憎善，敌盾 +40" if view.runtime.karma>0 else "扬恶，己盾 +40")
		if ShanhaiWorldState.can_intimidate_enemy(view.world,site):
			options.append(["威压驱散",_execute.bind("intimidate",site.id)])
			text = "驱散仅得四成妖丹，不计悬赏、悟点与掉落。"
		options.append(["切入造化轮实战",view.start_battle.bind(ctx)])
		_prompt(view._label(site),text,options)
	else: _execute("collect",site.id)

func _regional(id: String, verdict := "") -> void:
	var result := ShanhaiWorldEconomy.transact(view.world,"regional",{"id":id,"verdict":verdict})
	view.hud.close()
	if result.ok:
		view.after_transaction()
		if result.has("encounter"):
			view.start_battle(result.encounter)
			return
	view.hud.message(result.message,5)

func _execute(action: String, id: String) -> void:
	var result := ShanhaiWorldEconomy.transact(view.world,action,{"id":id})
	view.hud.close()
	if result.ok:
		if action=="gate":
			view.reload_region()
			return
		view._build_props()
		update_prompt()
		view.hud.refresh()
	view.hud.message(result.message)

func _prompt(title: String, text: String, options: Array) -> void:
	var hud := view.hud
	hud.close()
	hud.modal = ColorRect.new()
	hud.modal.color = Color("110e0b88")
	hud.modal.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	hud.add_child(hud.modal)
	var p := InkTheme.lacquer(hud.modal,Rect2(538,340,844,400),Color("171b18fa"))
	InkTheme.label_at(p,Rect2(10,32,824,92),title,54,InkTheme.GILT,"brush")
	InkTheme.label_at(p,Rect2(12,132,820,70),text,24)
	options.append(["暂且离开",hud.close])
	var width := 764.0/options.size()
	for i in options.size():
		var b := Button.new()
		p.add_child(b)
		b.position = Vector2(46+i*width,266)
		b.size = Vector2(width-12,70)
		b.text = options[i][0]
		InkTheme.style_button(b,"primary" if i==options.size()-2 else "secondary",22)
		b.pressed.connect(options[i][1])
