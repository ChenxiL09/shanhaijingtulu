class_name EndingScrollModal
extends WorldLedger

var level := 1
var choosing := false
var beast: BeastRig

func setup(scene: OverworldScene) -> void:
	attach(scene)
	level = maxi(1,int(w.ending.tribulationLevel))
	rebuild()
	if not SaveManager.prefs.simple:
		frame.pivot_offset = frame.size*.5
		var opening := create_tween().set_parallel().set_ease(Tween.EASE_OUT).set_trans(Tween.TRANS_CUBIC)
		opening.tween_property(frame,"scale:x",1.,.68).from(.06)
		opening.tween_property(frame,"modulate:a",1.,.48).from(.2)

func rebuild() -> void:
	var error := note
	shell("登神长卷","山 海 造 化 轮　　　·　　　大 荒 游 历　终 章","")
	confirm.hide()
	footer.hide()
	# The first mountain panel is a four-to-one handscroll.
	var mountains := AtlasTexture.new()
	mountains.atlas = preload("res://assets/art/mountains.png")
	var size := mountains.atlas.get_size()
	mountains.region = Rect2(0,0,size.x,size.y/4.)
	var art := InkTheme.texture_at(frame,Rect2(46,129,1668,417),mountains)
	art.clip_contents = true
	InkTheme.lacquer(art,Rect2(180,61,425,271),Color("e8dec6da"))
	InkTheme.label_at(art,Rect2(183,77,420,100),"七 印 归 一",68,INK,"brush")
	InkTheme.label_at(art,Rect2(194,181,396,52),"山河万里，皆入一轮。",26,JADE)
	InkTheme.label_at(art,Rect2(194,232,396,52),"今朝凌绝顶，回首见苍生。",24,JADE)
	InkTheme.lacquer(art,Rect2(1379,58,82,276),RED)
	InkTheme.label_at(art,Rect2(1379,58,82,276),"大\n荒\n登\n神",42,PAPER,"brush")
	beast = BeastRig.new()
	beast.rig_scale = .70
	beast.position = Vector2(913,367)
	art.add_child(beast)
	var ids := []
	for r in w.reels:
		if r.unlocked: ids.append(r.slots[int(r.currentIndex)].partId)
	beast.set_overworld_lineup(ids,w.get("activeSpirit",""))
	var spirit := ""
	for id in w.spirits:
		if not spirit or w.spirits[id].level>w.spirits[spirit].level: spirit = id
	var name_line: String = DataDB.recipes[spirit].name+" · Lv.%d"%w.spirits[spirit].level if spirit else "本命异兽"
	var stats := "历时 %d 日　　　降伏 %d 战　　　五轴齐明　　　%s　　　镇域印 %d / 7"%[ShanhaiWorldRegions.absolute_day(w)-1,w.wins,name_line,w.seals.size()]
	InkTheme.lacquer(frame,Rect2(46,547,1668,64),JADE)
	label(Rect2(46,547,1668,64),stats,26,PAPER,"serif")
	for region in DataDB.world_regions.values():
		var x := 93+int(region.order-1)*230
		var reward := DataDB.boss_ascension(region.bossId)
		var owned: bool = region.sealId in w.seals
		var tint := RED if owned else JADE
		InkTheme.texture_at(frame,Rect2(x+32,621,132,132),InkTheme.fitting(1)).modulate = tint
		InkTheme.lacquer(frame,Rect2(x+60,648,76,76),tint)
		label(Rect2(x+60,648,76,76),reward.sealName.substr(0,1) if owned else "·",42,PAPER,"brush")
		label(Rect2(x,755,196,52),reward.sealName,27,tint,"brush")
	for x in [22,1710]:
		InkTheme.lacquer(frame,Rect2(x,101,28,756),Color("70452e"))
		for y in [115,803]: InkTheme.lacquer(frame,Rect2(x-3,y,34,34),GOLD)
	if choosing:
		label(Rect2(422,872,640,78),"敌气运 +%d%%　攻 +%d%%　战利妖丹 +%d%%"%[15*level,7*level,10*level],22,PAPER)
		button(frame,Rect2(1064,882,55,60),"−",_change.bind(-1))
		label(Rect2(1122,879,128,66),"第 %d 重"%level,22,GOLD)
		button(frame,Rect2(1252,882,55,60),"＋",_change.bind(1))
		button(frame,Rect2(1330,882,130,60),"返回",_toggle)
		button(frame,Rect2(1472,882,216,60),"确认重游",finish.bind(level),"primary",23)
	else:
		label(Rect2(423,876,703,69),"「大荒无极」 · 浑沌已伏" if w.ending.chaosDefeated else "极境已开　·　章尾赤溟山可战浑沌",23,GOLD)
		button(frame,Rect2(1140,879,283,66),"开启天劫重游",_toggle,"dark",23)
		button(frame,Rect2(1444,879,243,66),"续游大荒",finish.bind(0),"primary",25)
	if error:
		label(Rect2(420,806,920,36),error,19,RED)

func _toggle() -> void:
	choosing = not choosing
	rebuild()

func _change(delta: int) -> void:
	level = clampi(level+delta,1,12)
	rebuild()

func finish(chosen: int) -> void:
	if not visible or view.hud.modal!=self: return
	var result := E.transact(w,"ending",{"level":chosen})
	if not result.ok:
		note = result.message
		rebuild()
		return
	view.hud.close()
	view.after_transaction()
	view.hud.message(result.message+"　·　按 J 再阅登神卷",6)
