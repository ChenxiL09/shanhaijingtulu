class_name QuestLogPanel
extends WorldLedger

const Q := preload("res://core/world_quest.gd")

func setup(scene: OverworldScene) -> void:
	attach(scene)
	rebuild()

func rebuild() -> void:
	shell("山海志","七 境 游 记　　·　　历战 %d 场　　胜 %d 场　　镇域印 %d / 7"%[w.battles,w.wins,w.seals.size()],"舆图定位留下朱砂印　·　近前按 F 交互，按 K 堪舆隐迹")
	confirm.hide()
	button(frame,Rect2(1253,32,234,57),"月报 · 传书  L",view._action.bind("mail"),"primary" if ShanhaiWorldSim.unread(w) else "secondary")
	label(Rect2(69,878,1606,65),"已探 %d 格"%(2304-view.fog.mask.count(0)),21,GOLD).horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	InkTheme.lacquer(frame,Rect2(43,125,419,711),Color("202C26"))
	label(Rect2(60,137,386,70),"七境镇域",40,GOLD,"brush")
	for region in DataDB.world_regions.values():
		var y := 226+int(region.order-1)*71
		var here: bool = region.id==w.regionId
		var status := "已镇" if region.sealId in w.seals else "此域" if here else "可往" if region.requiredRealm<=w.realmTier else "未至"
		if here: InkTheme.lacquer(frame,Rect2(60,y,384,63),RED)
		label(Rect2(81,y,54,63),"%02d"%region.order,21,GOLD)
		label(Rect2(153,y,200,63),region.name,27,PAPER,"brush",true)
		label(Rect2(346,y,78,63),status,19,GOLD)
	var trial := ShanhaiBattleBridge.rematch_id(w,view.region.bossId)
	var done: bool = view.region.sealId in w.seals and (not trial or trial in view.runtime.get("clearedEntities",{}))
	var target: Dictionary = view.map.sites.filter(func(s): return s.kind == ("gate" if done else "boss_altar"))[0]
	button(frame,Rect2(72,744,361,60),"界门 · 舆图定位" if done else "镇域祭坛 · 舆图定位",locate.bind(target.id,target.label),"secondary")
	if w.ending.endingSeen:
		button(frame,Rect2(944,31,273,59),"登神卷 · 天劫 %d 重"%w.ending.tribulationLevel if w.ending.tribulationLevel else "登神卷 · 天劫重游",view.open_ending,"dark",21)
	if w.regionId in ShanhaiRegionalQuest.IDS: _regional()
	else: _springs()
	label(Rect2(1174,149,489,66),"行中悬赏",36,JADE,"brush",true)
	InkTheme.lacquer(frame,Rect2(1174,226,501,3),Color("996C41"),false)
	var list := list_at(Rect2(1174,254,507,289))
	for b in w.bounties.values():
		if b.get("completed",false) or not b.has_all(["town","site","enemyId"]): continue
		var ready: bool = b.progress>=b.count
		var title: String = ("交付 · "+DataDB.world_town(b.town).name) if ready else "追猎 · "+DataDB.enemies[b.enemyId].name
		var local: bool = b.regionId==w.regionId
		var text := "%s　%d / %d　·　%s"%[title,b.progress,b.count,"舆图定位" if local else DataDB.world_region(b.regionId).name]
		var btn := button(list,Rect2(),text,locate.bind(b.town if ready else b.site,title),"dark",20)
		btn.custom_minimum_size.y = 62
		btn.disabled = not local
	if not list.get_child_count():
		label(Rect2(1174,242,484,95),"暂无悬赏，可到各城听闻阁揭榜。",21,INK,"serif",true)
		var landscape := AtlasTexture.new()
		landscape.atlas = preload("res://assets/art/mountains.png")
		var extent := landscape.atlas.get_size()
		landscape.region = Rect2(extent*Vector2(.16,.003),extent*Vector2(.68,.232))
		InkTheme.texture_at(frame,Rect2(1176,342,493,169),landscape).modulate.a = .78
	label(Rect2(1174,552,504,60),"旅中札记",34,JADE,"brush",true)
	InkTheme.lacquer(frame,Rect2(1174,618,501,3),Color("996C41"),false)
	var notes := PackedStringArray([view.region.classicRef+"　·　发现隐迹 %d 处"%view.fog.revealed.size()])
	for receipt in w.get("receipts",[]).slice(-3): notes.append(receipt.text)
	var lines := label(Rect2(1174,638,504,166),"\n".join(notes),19,INK,"serif",true)
	lines.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	lines.add_theme_constant_override("line_spacing",8)

func _regional() -> void:
	var q := ShanhaiRegionalQuest.definition(w)
	var task: Dictionary = w.quests.get(q.id,{})
	label(Rect2(508,149,602,66),q.name,40,JADE,"brush",true)
	InkTheme.lacquer(frame,Rect2(507,226,600,3),Color("996C41"),false)
	InkTheme.texture_at(frame,Rect2(508,238,190,186),DataDB.enemy_texture(view.region.bossId))
	label(Rect2(715,241,404,52),"已结案" if task.get("completed",false) else "本域奇案　·　悟点 +%d"%q.rewards[0].insight,27,RED,"brush",true)
	label(Rect2(715,296,399,125),q.description,21,INK,"serif",true).autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	_step(0,DataDB.world_town(q.startTown).name+" · 听闻阁接卷",not task.is_empty(),q.startTown)
	if w.regionId=="liubo" and task.get("completed",false):
		button(frame,Rect2(893,445,219,51),"定位精卫石桥",locate.bind("jingwei_bridge","精卫石桥"),"secondary",20)
	var i := 1
	if w.regionId=="jiushan":
		var sealed := ShanhaiRegionalQuest.visited(w)
		for site in ShanhaiRegionalQuest.targets(view.map):
			var done: bool = site.id in sealed
			var pos := Rect2(510+(i-1)%3*201,511+(i-1)/3*80,190,67)
			var b := button(frame,pos,("已镇" if done else "定位")+" · %d 峰"%i,locate.bind(site.id,site.label),"dark" if done else "secondary",19)
			b.disabled = done or not task
			i += 1
		label(Rect2(510,755,594,51),"已封 %d / 9　·　相柳初毒 %d 层"%[sealed.size(),9-sealed.size()],22,RED)
		return
	if w.regionId=="xiongli": button(frame,Rect2(525,722,555,66),"战魂刑天 · "+("已得控天符印" if w.features.get("weather_seal",false) else "切磋定位"),locate.bind("soul_2","战魂刑天"))
	if w.regionId=="zhangwei":
		label(Rect2(520,705,590,51),"天明冰消 · 御空可止步赤水，机关仍须永夜",21,RED)
		if w.ending.chaosUnlocked and not w.ending.chaosDefeated: button(frame,Rect2(525,764,555,58),"浑沌 · 大荒极境定位",locate.bind("chaos_altar_3","大荒极境"))
	for site in ShanhaiRegionalQuest.targets(view.map):
		_step(i,site.label,site.id in task.get("visited",[]),site.id if task and ShanhaiRegionalQuest.active(w,site.kind) else "")
		i += 1
	if w.regionId=="guishan" and task.get("completed",false):
		label(Rect2(508,744,606,55),"护民 · 八折，穷奇盾 +40" if view.runtime.karma>0 else "纵盗 · 九五折，己盾 +40",22,RED)
	if w.regionId=="gouwu":
		label(Rect2(508,744,606,55),"苍玉入囊 %d 枚　·　各矿脉每月复生"%w.bag.materials.count("green_jade"),22,RED)

func _springs() -> void:
	var n := Q.purified_count(w)
	var met: bool = Q.SPRINGS in w.quests
	label(Rect2(508,149,403,66),"太山净泉录",44,JADE,"brush",true)
	label(Rect2(937,155,164,58),"已净 %d / 3"%n,23,RED)
	InkTheme.lacquer(frame,Rect2(507,226,600,3),Color("996C41"),false)
	InkTheme.texture_at(frame,Rect2(508,247,201,190),DataDB.spirit_texture("fuzhu"))
	label(Rect2(730,243,365,62),"幼年夫诸",33,RED,"brush",true)
	var story := "吾乡有三泉，今皆染赤瘴。\n愿君逐疫兽，还此山一溪清流。" if n<3 else "枯木已青，泉声穿林。\n我愿长留营中，替你守这一方水土。"
	label(Rect2(728,304,390,112),story,21,INK,"serif",true).autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	if w.regionId!="taishan":
		label(Rect2(506,455,604,135),"夫诸已定居避疫营" if n==3 else "返回太山疫野可继续此卷。",24,JADE)
		return
	_step(0,"避疫营 · 听闻阁结识夫诸",met,Q.CAMP)
	var sites := Q.springs(view.map)
	for i in sites.size():
		var site: Dictionary = sites[i]
		_step(i+1,"枯泉其"+"一二三"[i]+" · 降伏守泉疫兽",site.id in view.runtime.get("purifiedSprings",{}),site.id if met else "")
	_step(4,"夫诸定居 · 赠鹿首与聚灵诀",n==3,"")
	label(Rect2(502,769,614,47),"蜚　·　入场护体 %d　 /　每 %d 回合施疫"%[(3-n)*DataDB.enemies.fei_boss.armorPerSpring,n+1],21,RED)

func _step(i: int, title: String, done: bool, id: String) -> void:
	var y := 445+63*i
	label(Rect2(508,y,59,51),"成" if done else "%02d"%(i+1),22,RED if done else JADE,"brush")
	label(Rect2(576,y,360,51),title,21,JADE if done else INK,"serif",true)
	if not done and id:
		button(frame,Rect2(945,y,161,50),"舆图定位",locate.bind(id,title),"secondary",19).name = id
