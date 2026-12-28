class_name OverworldScene
extends Node2D

const LABELS := {"stele":"古碑", "spring":"灵泉", "chest_hidden":"隐箱", "chest_plain":"宝箱", "cave":"洞府"}
const SITE_ART := {"denglin":"tree_a","soul":"boss_altar","tablet":"stele","peak_lock":"waypoint","chaos_altar":"boss_altar",
	"fragment":"stele","story":"special_prop","timed":"special_prop","gate":"waypoint","sign":"stele","cave":"special_prop"}
const TERRAIN := {"road":"驿路","plain":"原野","forest":"林地","hill":"丘陵","mountain":"高山","water":"水域",
	"ice_bridge":"赤水冰桥","bridge":"精卫石桥","shallow_cliff":"浅崖","sandbar":"潮间沙洲","red_water":"赤水","town":"城镇","boss_zone":"祭坛","hazard":"险地"}
var entities := MapEntityLayer.new()
var camera := StackCameraRig.new()
var renderer := StackWorldRenderer.new()
var ground := WorldGround.new()
var player := PlayerOverworldBeast.new()
var fog := InkFogMap.new()
var hud := OverworldHUD.new()
var governor := OverworldQualityGovernor.new()
var map: Dictionary
var world: Dictionary
var region: Dictionary
var runtime: Dictionary
var quality := 2
var forced_quality := -1
var _material := ShaderMaterial.new()
var _actors := {}
var _friends := {}
var _month := 0
var _season := ""
var _sites := {}
var _landmarks := {}
var _overlay := Node2D.new()
var _weather := preload("res://scenes/overworld/region_weather.gd").new()
var _hover := Vector2i(-1,-1)
var _time := 0.0
var _pan := Vector2.ZERO
var _cursor := Vector2(-1,-1)
var _foe_textures := {}
var _leaving := false
var _last_frame := 0

func _ready() -> void:
	var payload := SceneRouter.current_payload
	world = SaveManager.load_world_slot(int(payload.get("world_slot",0)))
	if world.is_empty():
		set_process(false)
		set_process_unhandled_input(false)
		SceneRouter.goto_scene.call_deferred("res://scenes/title/title_screen.tscn",{},true)
		return
	region = DataDB.world_region(world.regionId)
	runtime = world.regions.get_or_add(world.regionId,{})
	map = ShanhaiWorldGenerator.generate(int(world.seed),region)
	ShanhaiWorldQuest.apply_region_mutations(map,{})
	# An older save can predate the bay, or have been left on a submerged shoal.
	var relocated := false
	if region.id in ["liubo","zhangwei"]:
		var at := ShanhaiWorldSim.tile(world.pos)
		var dest := ShanhaiWorldEconomy.landing(world,map,at)
		if dest!=at and dest.x>=0:
			if region.id=="zhangwei" and at in map.bridgeSpan: world.hp = maxi(1,world.hp-5)
			world.pos = [dest.x,dest.y]
			relocated = true
	camera.viewport = get_viewport_rect().size
	add_child(ground)
	ground.configure(map,region,camera,runtime)
	_sync_season()
	ground.sync_tide(map,ShanhaiWorldRegions.high_tide(world))
	entities.setup(self)
	_month = ShanhaiWorldSim.month_key(world)
	add_child(renderer)
	renderer.add_child(player)
	player.configure(world,map,camera)
	player.stepped.connect(_on_step)
	player.blocked.connect(func(reason): hud.message(reason,1.1))
	camera.cam_pos = player.point
	add_child(fog)
	fog.setup(runtime,ground.noise,Color(region.palette.fog))
	_reveal()
	_material.shader = preload("res://shaders/overworld_sprite_stack.gdshader")
	_material.set_shader_parameter("region_tint",Color(region.palette.tint))
	_material.set_shader_parameter("wind_dir",Vector2(region.wind.dir[0],region.wind.dir[1])*float(region.wind.strength))
	_build_props()
	_overlay.z_index = 82
	add_child(_overlay)
	_overlay.draw.connect(_draw_guide)
	_weather.setup(region,map,camera,fog)
	add_child(_weather)
	AudioDirector.set_music("scroll",["","south","west","north","wilds"].find(region.musicSuite))
	AudioDirector.set_ambient(region.id)
	add_child(hud)
	hud.setup(world,region)
	hud.action.connect(_action)
	if entities.light_nearby() or relocated: _save()
	entities.update_prompt()
	_graphics()
	_sync_view()
	var result: Dictionary = payload.get("world_result",{})
	if runtime.get("purifiedSprings",{}) or runtime.get("sealedHeads",[]): apply_region_mutations()
	if world.get("pending_boss_ascension",""):
		var modal := BossAscensionModal.new()
		hud.modal = modal
		hud.add_child(modal)
		modal.setup(self)
		return
	if world.ending.pendingEnding:
		open_ending()
		return
	if result.get("title",""): hud.message("浑沌伏诛　·　获称号「大荒无极」　·　妖丹 +%d　悟点 +%d"%[result.gold,result.insight],7)
	elif result.has("warSoul"): hud.message(result.warSoul,5)
	elif relocated: hud.message("御气遁岸　·　不耗时日",4)
	elif result.has("lost_gold"): hud.message("元神遁归　遗落 %d 妖丹，伤势尚余 5 日" % result.lost_gold)
	elif result.has("gold"):
		var line := "得胜归来　妖丹 +%d　悟点 +%d" % [result.gold,result.insight]
		for item in result.drops: line += "　·　"+ShanhaiWorldEconomy.item_name(item.kind,item.id)
		if result.has("mine"): line = result.mine+"　·　"+line
		if result.has("purified"):
			fog.pulse(player.tile,ShanhaiWorldQuest.RADIUS)
			var n := ShanhaiWorldQuest.purified_count(world)
			line = ("三泉尽净，夫诸定居避疫营　·　" if n==3 else "泉复清明 %d / 3　·　"%n)+line
		hud.message(line,4)
	elif result.has("affinity"):
		var line := "切磋归来　好感 +%d" % result.affinity
		for gift in result.drops: line += "　·　首胜获赠 "+ShanhaiWorldEconomy.item_name(gift.kind,gift.id)
		hud.message(line,4)
	elif world.regionId in ShanhaiRegionalQuest.IDS and ShanhaiRegionalQuest.IDS[world.regionId] not in world.quests:
		var q := ShanhaiRegionalQuest.definition(world)
		hud.message("%s听闻阁可接《%s》 · 按 J 定位"%[DataDB.world_town(q.startTown).name,q.name],6)
	elif world.regionId=="taishan" and ShanhaiWorldQuest.SPRINGS not in world.quests:
		hud.message("按 F 进避疫营，在听闻阁结识幼年夫诸　·　按 J 查阅山海志",6)
	else: hud.message("循路入山，按 K 堪舆周围 %d 格的隐箱、灵泉与洞府" % ShanhaiRoots.travel_bonuses(world).scanRadius,4.0)

func open_ending() -> void:
	hud.close()
	var panel := EndingScrollModal.new()
	hud.modal = panel
	hud.add_child(panel)
	panel.setup(self)

func _sync_season() -> bool:
	var now := ShanhaiWorldRegions.season(world)
	if _season==now: return false
	_season = now
	ShanhaiWorldRegions.sync_ice(map,world)
	ground.season(region,now)
	return true

func apply_region_mutations() -> void:
	var tiles := ShanhaiWorldQuest.apply_region_mutations(map,runtime)
	if not tiles: return
	for tree in ground.refresh_springs(map,tiles): renderer.invalidate(tree)
	player.refresh_access()
	_sync_view()

func _build_props() -> void:
	entities.refresh_dynamic()
	for id in _friends.keys():
		if world.simulation.npcStates[id].settledTown:
			_friends[id].queue_free()
			_friends.erase(id)
	_sites.clear()
	_landmarks.clear()
	for tile in _actors.keys():
		if not map.sites.any(func(s): return s.tile==tile and entities.visible(s)):
			_actors[tile].queue_free()
			_actors.erase(tile)
	var props := ground.props.duplicate()
	for p in map.get("iceBridgeTiles",[]):
		props.append({"id":"ice_%d"%p.x,"type":"ice_bridge","point":camera.tile_to_world(p)})
	if region.id=="liubo":
		if ShanhaiWorldRegions.apply_bridge(map,runtime): player.refresh_access()
		if runtime.get("bridgeTiles",[]):
			for p in [map.bridgeSpan.front()+Vector2i.LEFT,map.bridgeSpan.back()+Vector2i.RIGHT]:
				for dy in [-1,1]:
					var at: Vector2i = p+Vector2i(0,dy)
					if not map.sites.any(func(s): return s.tile==at):
						props.append({"id":"bridge_post_%d_%d"%[at.x,at.y],"type":"stele","point":camera.tile_to_world(at),"scale":1.28})
		for p in map.bridgeSpan:
			if map.terrain[p.y][p.x]=="bridge":
				props.append({"id":"bridge_%d"%p.x,"type":"stone_bridge","point":camera.tile_to_world(p)})
	for site in map.sites+entities.extras:
		if not entities.visible(site): continue
		var p := camera.tile_to_world(site.tile)
		_sites[site.tile] = site
		if site.kind=="npc":
			if not _friends.has(site.id):
				var npc := DataDB.world_npc(site.id)
				var base := Node2D.new()
				base.scale = Vector2.ONE*0.76
				base.draw.connect(PlayerOverworldBeast.draw_base.bind(base))
				renderer.add_child(base)
				var rig := BeastRig.new()
				rig.rig_scale = 0.245
				base.add_child(rig)
				rig.set_overworld_lineup(npc.spar.parts,npc.portrait)
				_friends[site.id] = base
			continue
		if site.kind in ["wild","elite"]:
			if _actors.has(site.tile): continue
			var foe := EnemyRig.new()
			foe.rig_scale = 0.26 if site.kind == "elite" else 0.21
			renderer.add_child(foe)
			foe.set_enemy(site.enemy_id)
			# Small billboards use the source painting with prefiltered detail.
			if not _foe_textures.has(site.enemy_id):
				var img := DataDB.enemy_texture(site.enemy_id).get_image()
				img.generate_mipmaps()
				_foe_textures[site.enemy_id] = ImageTexture.create_from_image(img)
			foe._mesh.material = null
			foe._mesh.texture = _foe_textures[site.enemy_id]
			foe._mesh.texture_filter = CanvasItem.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS
			foe._shadow.hide()
			foe._shield_rect.hide()
			foe.set_process(false)
			_actors[site.tile] = foe
			continue
		var town: bool = site.kind.begins_with("town")
		if town: p += Vector2(0,-104)
		var size := 1.58 if town else (1.7 if site.kind=="boss_altar" else 1.0)
		var prop := {"id":site.id,"type":SITE_ART.get(site.kind,site.kind),"point":p,"scale":size,"highlight":site.tile==_hover}
		_landmarks[site.tile] = prop
		props.append(prop)
	renderer.configure(camera,props,DataDB.stack_atlas(region.id).frames,DataDB.stack_texture(region.id),_material)

func _graphics() -> void:
	governor.configure(SaveManager.prefs)
	forced_quality = SaveManager.test_depth_quality
	set_quality(forced_quality if forced_quality>=0 else governor.level)

func set_quality(level: int) -> void:
	quality = clampi(level,0,3)
	hud.quality.text = "画质 · "+["单帧","低","中","高"][quality]
	_material.set_shader_parameter("edge_ink",[0.0,0.0,0.15,0.24][quality])
	fog.material.set_shader_parameter("octaves",[0,2,3,4][quality])

func _process(delta: float) -> void:
	if _leaving or hud.modal or hud.settings.visible or SceneRouter.debug_panel.visible:
		_last_frame = 0
		return
	var now := Time.get_ticks_usec()
	if forced_quality<0 and _last_frame and governor.sample((now-_last_frame)/1000.0):
		set_quality(governor.level)
	_last_frame = now
	var turn := float(Input.is_physical_key_pressed(KEY_E))-float(Input.is_physical_key_pressed(KEY_Q))
	camera.cam_yaw = wrapf(camera.cam_yaw+turn*delta*1.55,-PI,PI)
	var move := Vector2(float(Input.is_physical_key_pressed(KEY_D))-float(Input.is_physical_key_pressed(KEY_A)),
		float(Input.is_physical_key_pressed(KEY_S))-float(Input.is_physical_key_pressed(KEY_W)))
	player.advance(minf(0.1,delta),move)
	if move or player.route: _pan = _pan.lerp(Vector2.ZERO,1.0-exp(-delta*6.0))
	camera.cam_pos = camera.cam_pos.lerp((player.point+_pan).clamp(Vector2.ZERO,Vector2.ONE*StackCameraRig.EXTENT),1.0-exp(-delta*10.0))
	_time += delta
	_sync_view()
	_update_hint(delta)

func _sync_view() -> void:
	camera.viewport = get_viewport_rect().size
	renderer.sync(player.point,quality)
	if region.id in ["liubo","zhangwei"]: player.sync_deck()
	player.position = renderer.to_local(camera.world_to_screen(player.point))
	ground.sync(renderer._visible)
	fog.transform = camera.ground_transform().scaled_local(Vector2.ONE*StackCameraRig.TILE_SIZE)
	_material.set_shader_parameter("time_sec",_time)
	ground.material.set_shader_parameter("time_sec",_time if quality else 0.0)
	fog.material.set_shader_parameter("time_sec",_time)
	hud.compass.rotation = -camera.cam_yaw
	for id in _friends:
		var tile := ShanhaiWorldSim.tile(world.simulation.npcStates[id].currentPos)
		var friend: Node2D = _friends[id]
		friend.visible = fog.mask[tile.y*48+tile.x]==255
		friend.position = renderer.to_local(camera.world_to_screen(camera.tile_to_world(tile)))
	for tile in _actors:
		var actor: EnemyRig = _actors[tile]
		var p := camera.tile_to_world(tile)
		actor.visible = fog.mask[tile.y*48+tile.x]==255 and Rect2(Vector2.ZERO,camera.viewport).grow(96).has_point(camera.world_to_screen(p))
		if actor.visible:
			actor.position = renderer.to_local(camera.world_to_screen(p))
			actor.scale.y = 1.0+sin(_time*2.2+tile.x)*0.027
	_overlay.queue_redraw()
	_weather.sync(_time,quality,_season)

func _update_hint(delta: float) -> void:
	var text := ""
	if player.route:
		text = "沿墨迹行进　余 %d 格 · %d 日" % [player.route.size(),player.days]
	elif _cursor.x >= 0:
		var at := _pick_tile(_cursor)
		if at != _hover:
			renderer.highlight(_landmarks.get(_hover,{}),false)
			_hover = at
			renderer.highlight(_landmarks.get(_hover,{}),true)
		player.plan(_hover)
		if player.grid.is_in_boundsv(_hover):
			var terrain: String = map.terrain[_hover.y][_hover.x]
			var site: Dictionary = _sites.get(_hover,{})
			var title: String = TERRAIN.get(terrain,terrain)
			if site and fog.mask[_hover.y*48+_hover.x]: title = _label(site)
			text = "%s  〔%d, %d〕  " % [title,_hover.x+1,_hover.y+1]
			if player.days: text += "点击前往  ·  %d 格  ·  预计 %d 日" % [player.preview.size(),player.days]
			elif _hover!=player.tile: text += str(player._cost[terrain].reason)
	hud.update_hint(delta,text)

func _pick_tile(screen: Vector2) -> Vector2i:
	var tile := camera.screen_to_tile(screen)
	var closest := INF
	for key in _landmarks:
		if not fog.mask[key.y*48+key.x]: continue
		var prop: Dictionary = _landmarks[key]
		var spec: Dictionary = DataDB.stack_atlas(region.id).frames[prop.type]
		var center := camera.world_to_screen(prop.point, spec.stepPx*spec.sliceCount*prop.scale*0.45)
		var distance := center.distance_to(screen)
		if distance < closest and distance < spec.footprintRadius*prop.scale*camera.cam_zoom:
			tile = key
			closest = distance
	return tile

func _label(site: Dictionary) -> String:
	if site.kind in ["elite","wild"]: return DataDB.enemies[site.enemy_id].name
	if site.kind=="boss_altar" and site.enemy_id in DataDB.world_enemy_order:
		var level := int(world.ending.tribulationLevel)
		return ("天劫 %d 重 · "%level if level else "镇域 · ")+DataDB.enemies[site.enemy_id].name
	if ShanhaiWorldQuest.needs_guardian(world,site): return "枯泉 · 守泉疫兽"
	if site.id in runtime.get("purifiedSprings",{}): return "净泉"
	return site.get("label",LABELS.get(site.kind,"遗迹"))

func _draw_guide() -> void:
	var c := _overlay
	var path := player.route if player.route else player.preview
	var prev := camera.world_to_screen(player.point)
	for tile in path:
		var p := camera.world_to_screen(camera.tile_to_world(tile))
		for i in range(1,4):
			var spot := prev.lerp(p,i/3.0)
			var radius := (6.0 if i==3 else 3.0)*camera.cam_zoom
			var r := radius*2.0
			c.draw_texture_rect(PlayerOverworldBeast.DOT,Rect2(spot-Vector2.ONE*(r+3),Vector2.ONE*(2*r+6)),false,Color("E8DEC6"))
			c.draw_texture_rect(PlayerOverworldBeast.DOT,Rect2(spot-Vector2.ONE*r,Vector2.ONE*(2*r)),false,Color("32271D"))
		prev = p
	if path:
		c.draw_arc(prev,20*camera.cam_zoom,0,TAU,40,Color("B83423"),3.0,true)
	for mark in world.markers.values():
		if mark.regionId!=world.regionId or not ShanhaiRegionalQuest.marker_visible(world,mark): continue
		var spot := camera.world_to_screen(camera.tile_to_world(Vector2i(mark.pos[0],mark.pos[1])))
		if spot.y<136 or spot.y>966: continue
		c.draw_arc(spot,30,0,TAU,32,Color("AF3021"),4,true)
		c.draw_circle(spot,7,Color("AF3021"))
	var labels := []
	for tile in _sites:
		var site: Dictionary = _sites[tile]
		if not fog.mask[tile.y*48+tile.x]: continue
		if site.kind not in ["town_major","town_minor","boss_altar","waypoint","gate","npc","story","timed","chaos_altar","soul"] \
				and site.kind not in ShanhaiRegionalQuest.KINDS and not site.hidden and tile != _hover: continue
		var p: Vector2 = _landmarks[tile].point if _landmarks.has(tile) else camera.tile_to_world(tile)
		var town: bool = site.kind.begins_with("town")
		var at := camera.world_to_screen(p,149 if town else 75)
		if not Rect2(Vector2.ZERO,camera.viewport).grow(80).has_point(at): continue
		var label := _label(site)
		var width := label.length()*22+26
		var box := Rect2(at-Vector2(width*0.5,36),Vector2(width,35))
		if box.position.y<104 or box.end.y>999: continue
		c.draw_rect(box,Color("19221D",0.87))
		c.draw_rect(Rect2(box.position,Vector2(5,35)),Color("B83423"))
		labels.append([box,label])
	for row in labels:
		c.draw_string(InkTheme.font_serif_bold(),row[0].position+Vector2(0,25),row[1],HORIZONTAL_ALIGNMENT_CENTER,row[0].size.x,21,Color("E8DEC6"))

func _reveal() -> void:
	fog.reveal(player.tile,8+int(ShanhaiRoots.travel_bonuses(world).vision))

func _on_step(_tile: Vector2i, _days: int) -> void:
	ground.sync_tide(map,ShanhaiWorldRegions.high_tide(world))
	if _sync_season() and region.id in ["zhangwei","xiongli"]: _build_props()
	_reveal()
	if _month!=ShanhaiWorldSim.month_key(world):
		_month = ShanhaiWorldSim.month_key(world)
		_build_props()
		_action("mail")
	hud.refresh()
	entities.step()

func _exit_tree() -> void:
	if region:
		DataDB.release_stack(region.id)
		AudioDirector.set_ambient()

func _notification(what: int) -> void:
	if what == NOTIFICATION_WM_CLOSE_REQUEST and not _leaving and not world.is_empty(): _save()

func _save() -> bool:
	runtime.fogRle = fog.rle()
	if SaveManager.save_world_slot(world.slot,world): return true
	hud.message("存档未写入，请检查存储后重试",6)
	return false

func open_town(id: String, tab := "") -> void:
	hud.close()
	var panel := TownPanel.new()
	hud.modal = panel
	hud.add_child(panel)
	panel.setup(self,id,tab)

func reload_region() -> void:
	_leaving = true
	SceneRouter.goto_scene(ShanhaiBattleBridge.MAP_SCENE,{"world_slot":world.slot})

func open_npc(id: String, battle := {}) -> void:
	hud.close()
	var panel := NpcInteractModal.new()
	hud.modal = panel
	hud.add_child(panel)
	panel.setup(self,id,battle)

func open_event(id: String) -> void:
	hud.close()
	var panel := EventModal.new()
	hud.modal = panel
	hud.add_child(panel)
	panel.setup(self,id)

func start_battle(ctx: Dictionary) -> void:
	if ctx.kind!="spar" and (ctx.kind!="boss" or ctx.enemy_id in DataDB.world_enemy_order):
		for id in DataDB.world_npcs:
			if ShanhaiWorldNpc.blessing(world,id).get("left",0)>0:
				open_npc(id,ctx)
				return
	enter_battle(ctx)

func enter_battle(ctx: Dictionary) -> void:
	if _leaving or SceneRouter._busy or not _save(): return
	var payload := ShanhaiBattleBridge.pack_battle_payload(world,ctx)
	if payload:
		_leaving = true
		SceneRouter.goto_scene("res://scenes/battle/battle_scene.tscn",payload)
	else: hud.message("未找到对应战斗")

func after_transaction() -> void:
	_sync_season()
	if region.id=="jiushan": apply_region_mutations()
	ground.sync_tide(map,ShanhaiWorldRegions.high_tide(world))
	_month = ShanhaiWorldSim.month_key(world)
	fog.revealed = runtime.get_or_add("revealedHidden",{})
	player.refresh_lineup()
	player.refresh_access()
	_reveal()
	_build_props()
	hud.refresh()
	entities.update_prompt()

func _action(key: String) -> void:
	if _leaving: return
	if (world.get("pending_boss_ascension","") or world.ending.pendingEnding) and key!="leave": return
	match key:
		"scan":
			AudioDirector.play_sfx("geomancy")
			var boosted := bool(world.get("compass",false))
			var found := fog.scan(player.tile,16 if boosted else ShanhaiRoots.travel_bonuses(world).scanRadius,map.sites.filter(func(s): return ShanhaiRegionalQuest.active(world,s.kind)))
			if found:
				world.erase("compass")
				_build_props()
				entities.update_prompt()
				if _save(): hud.message("堪舆显形　发现 %d 处隐迹" % found.size())
			else: hud.message("堪舆已毕　附近暂无新的隐迹")
		"interact": entities.interact(entities.nearby())
		"map":
			hud.close()
			var atlas := WorldAtlasOverlay.new()
			hud.modal = atlas
			hud.add_child(atlas)
			atlas.setup(self)
		"build": open_town("","loadout")
		"mail":
			hud.close()
			var mail := WorldMailPanel.new()
			hud.modal = mail
			hud.add_child(mail)
			mail.setup(self)
		"journal":
			hud.close()
			var journal := QuestLogPanel.new()
			hud.modal = journal
			hud.add_child(journal)
			journal.setup(self)
		"settings": hud.settings.open()
		"graphics": _graphics()
		"close": hud.close()
		"quality":
			var next := (quality+1)%4
			governor.configure({"quality":InkDepth.LEVELS[next]})
			set_quality(next)
		"reset":
			_pan = Vector2.ZERO
			camera.cam_yaw = 0.0
			camera.cam_zoom = 1.0
		"practice": start_battle({"kind":"spar","enemy_id":"xingxing","practice":true})
		"battle":
			if OS.is_debug_build() and SaveManager.test_no_save:
				start_battle({"kind":"wild","enemy_id":"xingxing","practice":true})
		"spar":
			var result := ShanhaiWorldEconomy.transact(world,"spar",{"id":"fuzhu"})
			if result.ok: start_battle(result.encounter)
			else: hud.message("请在太山避疫营或夫诸身旁切磋")
		"leave":
			if _save():
				_leaving = true
				SceneRouter.goto_scene("res://scenes/title/title_screen.tscn")

func _unhandled_input(event: InputEvent) -> void:
	if _leaving or SceneRouter.debug_panel.visible: return
	if event is InputEventKey and event.pressed and not event.echo:
		if event.keycode == KEY_ESCAPE:
			if world.ending.pendingEnding: return
			if hud.modal is BossAscensionModal: hud.modal.footer.text = "请受印蜕变，或选择右上角存档回标题，稍后继续。"
			elif hud.settings.visible: hud.settings._close()
			elif hud.modal: hud.close()
			else: _action("settings")
			get_viewport().set_input_as_handled()
			return
		if hud.modal or hud.settings.visible: return
		var cmd: String = {KEY_F:"interact",KEY_K:"scan",KEY_M:"map",KEY_B:"build",KEY_J:"journal",KEY_L:"mail",KEY_R:"reset"}.get(event.keycode,"")
		if cmd: _action(cmd)
	if hud.modal or hud.settings.visible: return
	if event is InputEventMouseMotion:
		_cursor = event.position if event.position.y>100 and event.position.y<1003 else Vector2(-1,-1)
		if event.button_mask&MOUSE_BUTTON_MASK_RIGHT: camera.cam_yaw += event.relative.x*0.007
		if event.button_mask&MOUSE_BUTTON_MASK_MIDDLE:
			_pan += camera.screen_to_world(event.position-event.relative)-camera.screen_to_world(event.position)
	elif event is InputEventMouseButton and event.pressed:
		match event.button_index:
			MOUSE_BUTTON_WHEEL_UP: camera.cam_zoom += 0.08
			MOUSE_BUTTON_WHEEL_DOWN: camera.cam_zoom -= 0.08
			MOUSE_BUTTON_LEFT:
				if event.position.y>100 and event.position.y<1003:
					var tile := _pick_tile(event.position)
					if tile==player.tile and _sites.has(tile): entities.interact(_sites[tile])
					else: player.walk_to(tile)
