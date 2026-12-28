class_name NpcInteractModal
extends WorldLedger

const N := preload("res://core/world_npc.gd")
const ACTS := ["交谈打听","赠礼易物","切磋","请教参悟","结义誓约"]
var id: String
var npc: Dictionary
var tab := 0
var encounter := {}
var chosen := ""

func setup(scene: OverworldScene, who: String, battle := {}) -> void:
	attach(scene)
	id = who
	encounter = battle
	npc = DataDB.world_npc(id)
	rebuild()

func _choose(i: int) -> void:
	tab = i
	rebuild()

func _portrait() -> void:
	var s: Dictionary = w.simulation.npcStates[id]
	InkTheme.lacquer(frame,Rect2(44,126,509,707),Color("202C26"))
	label(Rect2(56,153,484,52),"山 海 异 闻　　·　　"+npc.personality,21,GOLD)
	InkTheme.texture_at(frame,Rect2(77,208,441,430),InkTheme.fitting(1)).modulate = Color("C99E5280")
	InkTheme.texture_at(frame,Rect2(60,222,473,390),npc_portrait(id))
	label(Rect2(60,615,470,78),npc.name,48,PAPER,"brush")
	var affinity := int(w.affinity.get(id,0))
	InkTheme.lacquer(frame,Rect2(104,717,390,10),Color("594834"),false)
	if affinity: InkTheme.lacquer(frame,Rect2(104,717,3.9*affinity,10),GOLD,false)
	label(Rect2(60,741,473,60),"好感 %d / 100　·　%s"%( [affinity,"金兰" if s.bonded else "相识" if affinity else "初遇"]),23,GOLD)

func rebuild() -> void:
	if encounter:
		_allies()
		return
	var s: Dictionary = w.simulation.npcStates[id]
	var month: Dictionary = s.month
	var feedback := note
	shell("山海故交",DataDB.world_region(npc.originRegion).name+"　·　"+DataDB.world_town(npc.townId).name+"　·　"+s.activity,"交游以月为期，过月可再赠礼、参悟与助战")
	_portrait()
	for i in ACTS.size():
		button(frame,Rect2(594+i*217,156,201,60),ACTS[i],_choose.bind(i),"primary" if i==tab else "dark",22)
	InkTheme.lacquer(frame,Rect2(594,237,1071,3),Color("956C43"),false)
	label(Rect2(606,260,1051,83),"「"+npc.dialogue+"」",31,JADE,"brush",true)
	match tab:
		0:
			_info("山林所闻","本月初谈可得一条线索，朱砂印会记在舆图上。\n过月再访，可打听新的消息。")
			offer("talk",{"id":id},"打听山中消息　·　每月一次")
		1:
			label(Rect2(607,345,1020,62),"偏爱　%s、%s　　 本月已赠 %d / 3"%( [E.item_name("materials",npc.preferences[0]),E.item_name("materials",npc.preferences[1]),month.get("gifts",0)]),24,RED,"serif",true)
			var list := list_at(Rect2(610,430,1049,357))
			for kind in ["materials","parts","cards"]:
				var seen := {}
				for item in w.bag[kind]:
					if item in seen or E.item_price(kind,item)<=0: continue
					seen[item] = true
					var title := E.item_name(kind,item)
					var data := {"id":id,"kind":kind,"item":item}
					button(list,Rect2(),"赠礼　·　"+title+"　× %d"%w.bag[kind].count(item),offer.bind("gift",data,"赠予"+title),"dark").custom_minimum_size.y = 58
					if item in npc.preferences:
						var gift: Dictionary = npc.gifts[int(month.get("gifts",0))%2]
						var swap := title+"　换　"+E.item_name(gift.kind,gift.id)
						button(list,Rect2(),"易物　·　"+swap,offer.bind("gift",data.merged({"exchange":true}),swap),"secondary").custom_minimum_size.y = 58
			if not list.get_child_count(): label(Rect2(610,459,1049,100),"行囊暂无可赠之物，可在坊市购入所好。",24,JADE)
		2:
			_info("以武会友","气运、妖丹与构筑无损，切磋不消耗助战。\n每 %d 回合施展一张符牌。%s"%[npc.spar.period,"本月战礼已领。" if month.get("won",false) else "本月首胜赠部位或符牌。"])
			offer("spar",{"id":id},"与"+npc.name+"切磋")
			confirm.text = "切入造化轮"
		3:
			var list := list_at(Rect2(608,356,1045,431))
			button(list,Rect2(),"悟道　·　得 1 悟点",offer.bind("lesson",{"id":id},"参悟 · 每月一次")).custom_minimum_size.y = 61
			for r in w.reels:
				if not r.unlocked: continue
				for i in r.slots.size():
					var slot: Dictionary = r.slots[i]
					if not ShanhaiProgression.nearest_branch(w,slot): continue
					var title := "%s轴 %02d　·　%s　·　蜕变进度 +1"%[DataDB.axis_names[r.axis],i+1,DataDB.parts[slot.partId].name]
					button(list,Rect2(),title,offer.bind("lesson",{"id":id,"uid":slot.uid},title),"dark").custom_minimum_size.y = 57
		4:
			var b: Dictionary = npc.blessing
			_info("结义 · "+b.name,"开战%s +%d　·　好感 90 时提升至 +%d。\n好感 60 可结义，每月可助战两次。"%[N.STAT_NAMES[b.stat],b.value,2*b.value])
			offer("bond",{"id":id},"同心结义 · "+b.name)
	if feedback: footer.text = feedback

func _info(title: String, desc: String) -> void:
	label(Rect2(612,381,1020,64),title,33,RED,"brush",true)
	label(Rect2(615,464,1012,97),desc,23,INK,"serif",true)
	for i in 3:
		var part: String = npc.spar.parts[i]
		var x := 613+i*344
		InkTheme.lacquer(frame,Rect2(x,603,320,152),Color("253930"))
		InkTheme.texture_at(frame,Rect2(x+9,611,132,132),DataDB.part_texture(part))
		label(Rect2(x+140,632,167,44),DataDB.axis_names[DataDB.parts[part].axis]+"轴",19,GOLD)
		label(Rect2(x+136,682,174,52),DataDB.parts[part].name,26,PAPER,"brush")

func _pick_ally(who: String) -> void:
	chosen = who
	if who:
		id = who
		npc = DataDB.world_npc(id)
	rebuild()

func _allies() -> void:
	shell("战前请援","金 兰 誓 约　　·　　每战限一位故交","胜负结算时扣一次，过月恢复两次")
	_portrait()
	label(Rect2(610,142,1018,74),"择一位故交，携祝福入轮",36,JADE,"brush",true)
	var list := list_at(Rect2(606,245,1032,546))
	for who in [""]+DataDB.world_npcs.keys():
		var title := "独自赴战　·　不消耗助战"
		if who:
			var b := N.blessing(w,who)
			if not b: continue
			title = "%s　·　%s　·　余 %d / 2 次"%[DataDB.world_npcs[who].name,b.text,b.left]
		var btn := button(list,Rect2(),title,_pick_ally.bind(who),"primary" if who==chosen else "dark",22)
		btn.custom_minimum_size.y = 74
		btn.disabled = who!="" and N.blessing(w,who).left<=0
	confirm.disabled = false
	confirm.text = "携祝福入战" if chosen else "独自赴战"
	if chosen: footer.text = npc.name+"　·　"+N.blessing(w,chosen).text

func commit() -> void:
	if encounter:
		view.enter_battle(encounter.merged({"ally_npc_id":chosen},true))
	elif tab==2 and pending:
		var result := E.transact(w,"spar",pending.args)
		if result.ok: view.enter_battle(result.encounter)
		else: footer.text = result.message
	else:
		super.commit()
