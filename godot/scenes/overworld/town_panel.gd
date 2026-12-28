class_name TownPanel
extends WorldLedger

const NAMES := {"tavern":"听闻阁","market":"坊市 · 鬼市","forge":"天工铸炉","cards":"藏符阁",
	"altar":"女娲造物坛","roots":"观星台","inn":"灵泉客栈","auction":"山海拍卖行",
	"loadout":"随身法宝","wheels":"轮槽预览","bag":"行囊","deck":"符牌"}
const TABS := {"tavern":["悬赏榜","打听","饮灵酒"],"market":["坊市","鬼市","卖出"],
	"forge":["锻骨","镶印","法宝升星","配装","分解"],"cards":["购牌","淬炼","删牌","入组"],
	"altar":["加速蜕变","凿槽","重排","灵髓传承","切换机匣"],"roots":["点亮与强化","洗点"]}
const AXES := ["首","躯","尾","翼","灵"]
var town: Dictionary
var page := ""
var tab := 0
var axis := 0
var index := 0
var rows: VBoxContainer
var detail: Control
var selected: Button

class SlotButton extends Button:
	var panel: TownPanel
	var index: int
	func _get_drag_data(_at: Vector2) -> Variant:
		if panel.page!="altar" or panel.tab!=2: return null
		var copy := Label.new()
		copy.text = text
		InkTheme.apply_label(copy,24,InkTheme.IVORY,"serif",4)
		set_drag_preview(copy)
		return {"axis":panel.axis,"index":index}
	func _can_drop_data(_at: Vector2, data: Variant) -> bool:
		return data is Dictionary and data.get("axis")==panel.axis and data.get("index",index)!=index
	func _drop_data(_at: Vector2, data: Variant) -> void:
		panel.offer("reorder",{"axis":panel.axis,"index":data.index,"to":index},"将第 %d 槽移至第 %d 槽"%[data.index+1,index+1])

func setup(scene: OverworldScene, id: String, initial := "") -> void:
	attach(scene,id)
	town = DataDB.world_town(id)
	page = initial if initial else "tavern"
	rebuild()

func navigate(key: String, sub := 0) -> void:
	if key=="auction":
		var opened := E.transact(w,"open",{"town":town_id})
		if not opened.ok:
			footer.text = opened.message
			pending.clear()
			confirm.disabled = true
			return
		view.hud.close()
		var auction := AuctionModal.new()
		view.hud.modal = auction
		view.hud.add_child(auction)
		auction.setup(view,town_id)
		return
	page = key
	tab = sub
	rebuild()

func rebuild() -> void:
	var tabs: Array = town.facilities if town else ["loadout","wheels","bag","deck"]
	var day := "%d 年 %d 月 %d 日"%[w.year,w.month,w.day]
	var title: String = town.name if town else "行旅配装"
	shell(title,view.region.name+"　·　"+day+"　·　气运 %d / %d"%[w.hp,ShanhaiWorldState.effective_max_hp(w)],"选中条目查看详情及费用，再确认办理")
	InkTheme.lacquer(frame,Rect2(39,123,280,715),Color("202C26"))
	for i in tabs.size():
		var key: String = tabs[i]
		button(frame,Rect2(57,149+i*83,245,68),NAMES[key],navigate.bind(key),"primary" if key==page else "dark",24)
	if not town:
		InkTheme.texture_at(frame,Rect2(73,537,216,216),RootsScene.machine_art(w.machineId))
		label(Rect2(47,754,260,50),DataDB.machines[w.machineId].name,24,GOLD)
	label(Rect2(352,138,240,65),NAMES[page],39,JADE,"brush",true)
	var sub: Array = TABS.get(page,[]).duplicate()
	if page=="tavern" and town_id==ShanhaiWorldQuest.CAMP:
		sub.append("夫诸 · 定居" if w.features.get("fuzhu_resident",false) else "幼年夫诸")
	if page=="tavern" and town_id==ShanhaiRegionalQuest.definition(w).get("startTown",""): sub.append("本域奇案")
	if page=="tavern": sub.append("山海故交")
	for i in sub.size():
		button(frame,Rect2(616+i*207,145,193,54),sub[i],navigate.bind(page,i),"primary" if i==tab else "secondary")
	InkTheme.lacquer(frame,Rect2(352,221,1331,3),Color("966D42"),false)
	selected = null
	detail = null
	var slot_mode := (page=="forge" and tab<2) or (page=="altar" and tab<4) or page=="wheels"
	if slot_mode: _wheel()
	var y := 418 if slot_mode else 251
	rows = list_at(Rect2(358,y,805,812-y))
	InkTheme.lacquer(frame,Rect2(1192,245,495,570),Color("202D28"))
	match page:
		"tavern": _tavern()
		"market": _market()
		"inn":
			_row("疗伤　·　回满气运，清除伤势","heal",{},"当前伤势尚余 %d 日"%w.injuryDaysLeft,"enemy","yulu")
			for d in [1,5,15]:
				_row("静修　·　%d 日"%d,"rest",{"days":d},"休养推进历法。离开拍卖月时，所有未结场次自动落槌。","machine",w.machineId)
		"forge":
			if tab<2: _slot_actions()
			elif tab==2:
				for id in w.relics: _item("star","relics",id,"升星")
			elif tab==3: _loadout()
			else:
				for id in w.bag.parts: _item("dismantle","parts",id,"分解")
		"loadout": _loadout()
		"bag":
			for kind in w.bag:
				for id in w.bag[kind]:
					var act := {"relics":"equip","cards":"inscribe","materials":"use"}.get(kind,"") as String
					_item(act,kind,id,{"equip":"佩戴","inscribe":"入组","use":"使用"}.get(act,"查看"))
		"cards","deck": _cards()
		"wheels","altar":
			if slot_mode: _slot_actions()
			else:
				for id in DataDB.machine_order:
					var m: Dictionary = DataDB.machines[id]
					_row(("当前　" if id==w.machineId else "换为　")+m.name,"machine",{"id":id},m.description+"\n更换保留轮槽和牌组，不补气运。","machine",id)
		"roots":
			if tab==1: _row("洗点　·　返还全部投入的悟点","reset",{},"清空四脉，已花费的妖丹不返还。","machine",w.machineId)
			else:
				rows.hide()
				RootsScene.draw_constellation(frame,Vector2(326,300),w,_root)
				_root(ShanhaiRoots.NODES[0],false)
	if not detail:
		_detail("暂无可用条目","请先收集对应物品，或前往其他设施。","machine",w.machineId)

func _detail(title: String, desc: String, kind: String, id: String, slot := {}) -> void:
	if detail:
		detail.hide()
		detail.queue_free()
	detail = Control.new()
	detail.position = Vector2(1193,248)
	detail.size = Vector2(492,562)
	detail.mouse_filter = MOUSE_FILTER_IGNORE
	frame.add_child(detail)
	InkTheme.texture_at(detail,Rect2(94,20,300,300),InkTheme.fitting(1)).modulate = Color("c99e5273")
	illustrate(detail,Vector2(246,171),kind,id,slot)
	InkTheme.label_at(detail,Rect2(15,321,462,65),title,32,GOLD,"brush")
	var text := InkTheme.label_at(detail,Rect2(33,383,426,162),desc,18 if desc.length()>78 else 20,PAPER)
	text.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART

func _row(title: String, action: String, args: Dictionary, desc: String, kind: String, id: String, slot := {}) -> void:
	var cmd := args.duplicate()
	cmd.town = town_id
	var quote := E.transact(w,action,cmd,true) if action else {}
	var cost := ""
	if quote and quote.cost: cost = ("　 ·　%d 丹"%quote.cost if quote.cost>0 else "　 ·　回收 %d 丹"%(-quote.cost))
	if quote and not quote.ok and not quote.cost: cost = "　 ·　不可用"
	var b := Button.new()
	b.text = title+cost
	b.clip_text = true
	b.custom_minimum_size = Vector2(0,65)
	b.tooltip_text = quote.message if quote and not quote.ok else desc
	rows.add_child(b)
	InkTheme.style_button(b,"dark",22)
	b.pressed.connect(func():
		if selected: InkTheme.style_button(selected,"dark",22)
		selected = b
		InkTheme.style_button(b,"primary",22)
		_detail(title,desc,kind,id,slot)
		if action: offer(action,cmd,title)
	)
	if not detail: _detail(title,desc,kind,id,slot)

func _item(action: String, kind: String, id: String, verb: String, args := {}) -> void:
	args.merge({"id":id,"kind":kind})
	var title := verb+"　·　"+E.item_name(kind,id)
	var desc := ""
	if kind=="materials":
		desc = DataDB.enchants[id].description if id in DataDB.enchants else DataDB.world_economy.materials.get(id,["","灵材"])[1]
	else: desc = DataDB.get(kind)[id].get("description","")
	if kind=="relics":
		var level := int(w.get("relicStars",{}).get(id,1)) if action not in ["buy","sell"] else 1
		title += "　"+"★".repeat(level)
		desc += "\n每多一星，开战时护盾 +3。"
	if action=="buy" or action=="card": desc += "\n原价 %d 妖丹，折扣后最低五折。"%E.item_price(kind,id)
	_row(title,action,args,desc,kind,id)

func _market() -> void:
	if tab==1 and not w.features.get("ghost_market",false):
		_detail("鬼市封印","击败穷奇并完成蜕变后，解锁鬼市与主城拍卖行。","enemy","qiongqi")
		return
	var stock: Dictionary = [town.stock,town.get("ghost",{}),w.bag][tab]
	for k in stock:
		if k=="cards" and tab!=2: continue
		for id in stock[k]: _item("sell" if tab==2 else "buy",k,id,"售出" if tab==2 else "购入",{"ghost":tab==1})
	if tab==1:
		button(frame,Rect2(1250,145,391,54),"鬼市暗摊　·　血契四卷",view.open_event.bind(""),"primary")

func _tavern() -> void:
	if tab==0:
		var board := []
		for b in w.bounties.values():
			if b.get("town")==town_id and not b.completed: board.append(b)
		for b in E.bounty_board(w,town,view.map):
			if b.id not in w.bounties and board.size()<3: board.append(b)
		for b in board:
			var accepted: bool = b.id in w.bounties
			var target: String = DataDB.enemies[b.enemyId].name
			var status := "交付" if b.progress==b.count else "追猎中" if accepted else "揭榜"
			_row("%s　·　%s　 %d / %d　赏 %d 丹"%[status,target,b.progress,b.count,b.reward],"claim" if accepted else "accept",{"id":b.id},
				"在本域实战击败%s后回城交付。\n威压驱散不计入战绩。"%target,"enemy",b.enemyId)
	elif tab==1:
		var topics := {"chest_plain":"宝箱方位","cave":"秘境踪迹","boss_altar":"镇域首领弱点","npc":"异兽坐标"}
		for id in topics: _row(topics[id],"intel",{"id":id},"听闻后在地图与七域卷轴上留下朱砂印。隐迹仍需按 K 堪舆。","machine",w.machineId)
	elif tab==2: _row("饮一盏灵酒","wine",{},"未来三次实战，开战灵气 +1。\n酒意尚余 %d 战"%w.get("wine",0),"enemy","yulu")
	elif tab==3 and town_id==ShanhaiWorldQuest.CAMP:
		var met: bool = ShanhaiWorldQuest.SPRINGS in w.quests
		var desc := "山泉生了赤雾，连鸟儿也不敢来了。你愿替我赶走守泉的疫兽吗？\n接下后按 J 查看泉眼方位，近前按 K。"
		if met: desc = "我已在避疫营安家。你听，水声又回来了。" if w.features.get("fuzhu_resident",false) else "三处枯泉，已净 %d 处。请按 J 循朱砂印前往。"%ShanhaiWorldQuest.purified_count(w)
		_row("太山净泉录　·　"+("与夫诸叙话" if met else "接下委托"),"" if met else "meet_fuzhu",{},desc,"spirit","fuzhu")

	elif tab==3 and town_id==ShanhaiRegionalQuest.definition(w).get("startTown",""):
		var q := ShanhaiRegionalQuest.definition(w)
		var task: Dictionary = w.quests.get(q.id,{})
		var status := "已结案" if task.get("completed",false) else "追踪中" if task else "接下委托"
		_row(q.name+"　·　"+status,"" if task else "regional_quest",{},q.description+"\n按 J 查阅目标位置。","enemy",view.region.bossId)
	else:
		for npc in DataDB.world_npcs.values():
			if npc.townId!=town_id: continue
			var text := "%s　 ·　%s　 ·　好感 %d"%[npc.name,npc.personality,w.affinity.get(npc.id,0)]
			button(rows,Rect2(),text,view.open_npc.bind(npc.id),"dark",23).custom_minimum_size.y = 73
			if not detail: _detail("山海故交","选一位异兽交谈、赠礼、切磋、请教或缔结金兰。","npc",npc.id)

func _loadout() -> void:
	var capacity := ShanhaiWorldState.relic_slot_limit(w.realmTier)
	if page=="forge":
		label(Rect2(351,188,232,31),"已佩戴 %d / %d"%[w.relics.size(),capacity],18,JADE)
	else:
		label(Rect2(705,135,443,64),"已佩戴 %d / %d　·　兽阶 %d"%[w.relics.size(),capacity,w.realmTier],21,JADE)
	for id in w.relics: _item("unequip","relics",id,"卸下")
	for id in w.bag.relics: _item("equip","relics",id,"佩戴")

func _cards() -> void:
	if page=="cards" and tab==0:
		for id in town.stock.cards: _item("card","cards",id,"购入")
	elif tab==3:
		for id in w.bag.cards: _item("inscribe","cards",id,"入组")
	else:
		for i in w.deck.size():
			var action := "" if page=="deck" else "upgrade" if tab==1 else "remove"
			_item(action,"cards",w.deck[i],"第 %d 张"%(i+1),{"index":i})

func _wheel() -> void:
	for i in w.reels.size():
		var b := button(frame,Rect2(356+i*162,246,151,53),AXES[i]+"轴"+("" if w.reels[i].unlocked else " · 封"),_choose.bind(i,0),"primary" if i==axis else "secondary")
		b.disabled = not w.reels[i].unlocked
	var slots: Array = w.reels[axis].slots
	index = mini(index,slots.size()-1)
	var width := 807.0/slots.size()
	for i in slots.size():
		var b := SlotButton.new()
		b.panel = self
		b.index = i
		b.position = Vector2(356+width*i,312)
		b.size = Vector2(width-7,80)
		b.text = "%02d\n%s"%[i+1,DataDB.parts[slots[i].partId].name]
		b.clip_text = true
		InkTheme.style_button(b,"primary" if i==index else "dark",18)
		b.pressed.connect(_choose.bind(axis,i))
		frame.add_child(b)

func _choose(a: int, i: int) -> void:
	axis = a
	index = i
	rebuild()

func _slot_actions() -> void:
	var slots: Array = w.reels[axis].slots
	var slot: Dictionary = slots[index]
	var id: String = slot.partId
	var title: String = DataDB.parts[id].name
	var a := {"axis":axis,"index":index}
	var cap := ShanhaiWorldState.perm_cap_for_realm(w.realmTier)
	var info := "永久攻 %d / %d　永久盾 %s / %d\n"%( [slot.permAttackBonus,cap.x,str(slot.permShieldBonus),cap.y] )
	var seals := DataDB.slot_enchants(slot).map(func(e):return e.name)
	info += "镶印　"+(" · ".join(seals) if seals else "无")
	if slot.has("divineBranchId"): info += "\n神性　攻 +%d　盾 +%d　倍率 +%.1f"%[slot.divineAttackBonus,slot.divineShieldBonus,slot.divineMultBonus]
	var evo := ShanhaiProgression.nearest_branch(w,slot)
	if evo: info += "\n蜕变 · %s　%d / %d"%[DataDB.parts[evo.branch.targetPartId].name,evo.count,evo.goal]
	if page=="wheels":
		_detail(title,info,"parts",id,slot)
		for i in slots.size():
			if i!=index: _row("移至第 %d 槽"%[i+1],"reorder",a.merged({"to":i}),info,"parts",id,slot)
	elif page=="forge":
		if tab==0:
			_row("锻骨　·　永久攻 +2　盾 +1","forge",a,info,"parts",id,slot)
			InkTheme.texture_at(frame,Rect2(374,525,270,267),JourneyScene._landmark("forge","icon"))
			label(Rect2(662,531,459,64),"兽阶 %d　·　已锻 %d 次"%[w.realmTier,slot.get("forged",0)],30,JADE,"brush")
			for i in 2:
				var current: float = slot.permAttackBonus if i==0 else slot.permShieldBonus
				var limit := cap.x if i==0 else cap.y
				var after := minf(limit,current+(2 if i==0 else 1))
				label(Rect2(681,607+i*82,422,48),("永久攻" if i==0 else "永久盾")+"　%s → %s　 /　%d"%[str(current),str(after),limit],21,JADE)
				InkTheme.lacquer(frame,Rect2(682,661+i*82,421,12),Color("AC986F"),false)
				if after>0: InkTheme.lacquer(frame,Rect2(682,661+i*82,421*after/limit,12),RED,false)
				if current>0: InkTheme.lacquer(frame,Rect2(682,661+i*82,421*current/limit,12),JADE,false)
		elif seals.size()>=2: _detail("双印已满",info+"\n每槽最多两道附魔。","parts",id,slot)
		elif not w.features.get("town_enchant",false): _detail("附魔尚未解封","击败蜚并完成蜕变后可镶主印。\n夔牛解锁第二道附魔。","parts",id,slot)
		else:
			for extra in [false,true]:
				if extra and not w.features.get("double_enchant",false): continue
				for e in DataDB.enchants.values():
					_row(("副印" if extra else "主印")+"　·　"+e.name,"enchant",a.merged({"id":e.id,"extra":extra}),info+"\n"+e.description,"parts",id,slot)
	else:
		match tab:
			0: _row("推进蜕变一格","evolve",a,info,"parts",id,slot)
			1: _row("凿去第 %d 槽 · %s"%[index+1,title],"carve",a,info+"\n该槽与强化将永久消失。","parts",id,slot)
			2:
				for i in slots.size():
					if i!=index: _row("移至第 %d 槽　·　也可拖动上方轮槽"%[i+1],"reorder",a.merged({"to":i}),info,"parts",id,slot)
			3:
				for part in w.bag.parts:
					if DataDB.parts[part].axis==w.reels[axis].axis and part!=id:
						_row("传承至　"+DataDB.parts[part].name,"transfer",a.merged({"id":part}),info+"\n保留永久成长与附魔，重置进化。","parts",part)

func _root(node: Array, choose := true) -> void:
	var lv := ShanhaiRoots.level(w,node[0])
	_detail(node[1]+"　Lv.%d"%lv,node[2]+"\n每颗命星可强化至三级。","machine",w.machineId)
	if choose: offer("root",{"id":node[0]},"点亮 · "+node[1]+"　Lv.%d"%(lv+1))
