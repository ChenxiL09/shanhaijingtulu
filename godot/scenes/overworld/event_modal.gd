class_name EventModal
extends WorldLedger

const Event := preload("res://core/world_event.gd")
const ART := ["xingxing","jingwei","yulu","qitu","bixie","qingqiu","zheng","suanni","baize","fuzhu","bashu","luwu","bifang","yinglong","zhuyan","jingwei","yulu","qitu","suanni","zheng","fuzhu","taowu"]
var id: String
var night := ""
var choice := -1
var slots := []
var targets := []

func setup(scene: OverworldScene, key: String) -> void:
	attach(scene)
	if key in w.simulation.activeEvents and w.simulation.activeEvents[key].type=="night":
		night = key
		key = ""
	_open(key)

func _open(key: String) -> void:
	id = key
	slots.clear()
	targets.clear()
	choice = -1
	rebuild()

func _choose(index: int) -> void:
	choice = index
	rebuild()

func _slot(uid: String, target: String) -> void:
	var at := slots.find(uid)
	if at>=0:
		slots.remove_at(at)
		targets.remove_at(at)
	else:
		var max_slots := 1 if DataDB.world_events[id].trade=="pin" else 2
		if slots.size()>=max_slots:
			slots.pop_front()
			targets.pop_front()
		slots.append(uid)
		targets.append(target)
	rebuild()

func _blood(i: int) -> void:
	slots = Event.best_three(w.reels[i])
	rebuild()

func _pact_options(trade: String) -> void:
	var list := list_at(Rect2(642,579,1019,223))
	if trade=="melt":
		var names := PackedStringArray()
		for item in Event.offerings(w): names.append(DataDB.relics[item.id].name+" ★%d"%item.stars)
		var content := "将献祭　"+"　·　".join(names) if names else "尚无普通法宝"
		var l := InkTheme.label_at(list,Rect2(),content,22,RED)
		l.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		l.custom_minimum_size = Vector2(949,125)
		return
	for i in w.reels.size():
		var reel: Dictionary = w.reels[i]
		if not reel.unlocked: continue
		var axis: String = DataDB.axis_names[reel.axis]+"轴"
		if trade=="blood":
			var keep := Event.best_three(reel)
			var names := PackedStringArray()
			for k in reel.slots.size():
				if reel.slots[k].uid in keep: names.append("%02d %s"%[k+1,DataDB.parts[reel.slots[k].partId].name])
			var b := button(list,Rect2(),axis+"　·　保留　"+"　　".join(names),_blood.bind(i),"primary" if keep==slots else "dark",21)
			b.custom_minimum_size.y = 60
			b.disabled = keep.size()!=3 or reel.slots.size()<=3
			continue
		for k in reel.slots.size():
			var slot: Dictionary = reel.slots[k]
			var part: Dictionary = DataDB.parts[slot.partId]
			if part.tier=="junk" or (trade=="pin" and slot.get("extraEnchant","") not in ["","none"]): continue
			for branch in part.get("evolutions",[]) if trade=="life" else [{}]:
				var target: String = branch.get("targetPartId","")
				var text := "%s %02d　·　%s"%[axis,k+1,part.name]
				if target: text += "　→　"+DataDB.parts[target].name
				var picked: bool = slots.has(slot.uid) and targets[slots.find(slot.uid)]==target
				button(list,Rect2(),text,_slot.bind(slot.uid,target),"primary" if picked else "dark",21).custom_minimum_size.y = 60

func _stall() -> void:
	shell("鬼市暗摊","夜 市 血 契　　·　　所立之约，随卷长存","夜市仅可选一契" if night else "推辞也会了结此缘，请谨慎选择")
	confirm.hide()
	_portrait("qingqiu","无面摊主","契成无悔")
	label(Rect2(640,173,1030,73),"四契陈前，愿取哪一卷？",38,JADE,"brush",true)
	for i in 4:
		var row: Dictionary = DataDB.stories[18+i]
		var key := "pact_"+str(row.trade)
		var done: bool = key in w.eventHistory
		var b := button(frame,Rect2(646,290+i*128,980,98),row.name+("　·　已了结" if done else "　　展卷细读"),_open.bind(key),"dark",27)
		b.disabled = done

func _portrait(who: String, title: String, tag: String) -> void:
	InkTheme.lacquer(frame,Rect2(44,126,534,707),Color("202C26"))
	InkTheme.texture_at(frame,Rect2(76,175,459,458),InkTheme.fitting(1)).modulate = Color("C99E5280")
	InkTheme.texture_at(frame,Rect2(63,214,497,364),npc_portrait(who))
	label(Rect2(51,596,516,78),title,44,GOLD,"brush")
	InkTheme.lacquer(frame,Rect2(171,710,279,64),RED)
	label(Rect2(171,708,279,64),tag,27,PAPER,"brush")

func _timed(ev: Dictionary) -> void:
	shell("大荒异闻","时 令　·　"+view.region.name,"本月有效　·　过月即散")
	_portrait("zhuyan" if ev.type=="horde" else "baize",ev.label,"限时奇遇")
	var texts := {"meteor":"星陨山中，青石犹温。拂去石上浮灰，隐约可辨两行天书。","treasure":"石门半掩，金气自缝中溢出。匣内珍物，唯有缘者可得。","horde":"群兽踏碎林间小径。若能击退领头的疫兽，行旅便可平安过山。"}
	label(Rect2(647,266,951,204),texts[ev.type],32,JADE,"brush",true).autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	if ev.type=="horde":
		confirm.hide()
		var ctx := {"kind":"elite","timed_id":id,"entity_id":id,"enemy_id":ev.enemyId}
		button(frame,Rect2(655,561,809,86),"迎战 · "+DataDB.enemies[ev.enemyId].name,view.start_battle.bind(ctx),"primary",26)
	else:
		offer("timed",{"id":id},"参悟灵石 · 悟点 +2" if ev.type=="meteor" else "开启宝匣 · 获取珍品")
		confirm.text = "收取"

func rebuild() -> void:
	if note and (id in w.eventHistory or id not in w.simulation.activeEvents and id not in DataDB.world_events):
		view.hud.close()
		view.hud.message(note,6)
		return
	if not id:
		_stall()
		return
	if id in w.simulation.activeEvents:
		_timed(w.simulation.activeEvents[id])
		return
	var def: Dictionary = DataDB.world_events[id]
	var story: Dictionary = DataDB.stories[int(def.story)]
	var trade: String = def.get("trade","")
	var tag := "鬼市血契" if trade else "旧缘重逢" if def.has("requires") else "山海奇遇"
	var feedback := note
	shell(tag,view.region.name+"　　·　　第 %d 年 %d 月"%[w.year,w.month],"选定之后再落印　·　合卷可稍后抉择")
	_portrait(ART[int(def.story)],story.name,"一诺千金" if trade else "山海因缘")
	label(Rect2(637,157,947,75),story.name,43,JADE,"brush",true)
	if trade: button(frame,Rect2(1461,164,190,53),"重选契约",_open.bind(""),"secondary")
	InkTheme.lacquer(frame,Rect2(638,246,1010,3),Color("996C41"),false)
	var text: String = story.text
	if trade=="blood": text = "精选一轴最强三槽，凿去其余轮槽。保留的每槽永久倍率 +0.35，每战开局失 8 气运，最低保留 1 点。"
	if trade=="melt": text = "献尽随身与行囊中的普通法宝，至少两件。每星为混沌百宝鉴独立增幅 ×1.22，寄售托管品除外。"
	if trade=="life": text += " 立契后气运上限不得低于 30。"
	if trade=="pin": text += " 仅此一槽，不开启铸炉双印。"
	label(Rect2(643,259,991,123),text,24,INK,"serif",true).autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	for i in 2:
		var c: Dictionary = story.choices[i]
		var x := 641+i*516
		var pick := button(frame,Rect2(x,405,490,142 if trade else 282),"",_choose.bind(i),"primary" if i==choice else "dark")
		pick.name = "choice_"+str(i)
		InkTheme.label_at(pick,Rect2(5,12,479,64),c.name,32,GOLD,"brush")
		var desc: String = c.description if not trade or i else {"life":"选择两个部位及其分支","melt":"查看献祭清单","pin":"选择一个轮槽","blood":"选择保留三槽的轮轴"}[trade]
		if trade and i: desc = "得 25 妖丹，此契不再出现。"
		InkTheme.label_at(pick,Rect2(25,76,440,54 if trade else 167),desc,20,PAPER).autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	if choice<0:
		if trade: footer.text = "立契与推辞都会了结此缘，合卷可保留此次机会。"
		return
	if trade and choice==0: _pact_options(trade)
	var data := {"id":id,"choice":choice,"night":night,"slots":slots,"targets":targets}
	offer("event",data,story.name+"　·　"+story.choices[choice].name)
	confirm.text = "立契" if trade and choice==0 else "落印"
	if feedback: footer.text = feedback
