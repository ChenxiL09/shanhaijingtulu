class_name BossAscensionModal
extends WorldLedger

var boss: String
var reward: Dictionary
var axis := 0
var index := 0
var equip := -1
var branch := 0
var overwrite := false

func setup(scene: OverworldScene) -> void:
	attach(scene)
	boss = w.pending_boss_ascension
	reward = DataDB.boss_ascension(boss)
	axis = maxi(0,ShanhaiWorldState.AXES.find(reward.moltAxis))
	rebuild()

func _choose(key: String, value: int) -> void:
	if key=="axis": index = 0
	if key in ["axis","index"]: overwrite = false
	set(key,value)
	rebuild()

func _slots(x: int, y: int, reel: Dictionary, key: String) -> void:
	var width: float = 546.0/reel.slots.size()
	for i in reel.slots.size():
		var slot: Dictionary = reel.slots[i]
		var rect := Rect2(x+width*i,y,width-5,110)
		var b := button(frame,rect,"",_choose.bind(key,i),"primary" if get(key)==i else "dark")
		b.name = "%s_%d"%[key,i]
		b.tooltip_text = DataDB.parts[slot.partId].name+" · 第 %d 槽"%(i+1)
		InkTheme.texture_at(b,Rect2(5,4,rect.size.x-10,71),DataDB.part_texture(slot.partId))
		InkTheme.label_at(b,Rect2(0,72,rect.size.x,32),"%02d"%(i+1),18,PAPER)

func rebuild() -> void:
	if not w.pending_boss_ascension:
		view.hud.close()
		if w.ending.pendingEnding:
			view.open_ending()
			return
		view.hud.message(note+"　·　界门已开，按 J 定位",5)
		return
	var error := note
	shell("古神降伏","造 化 蜕 变　　·　　%s　　/　　兽阶 %d → %d"%[view.region.name,w.realmTier,reward.nextRealm],"")
	InkTheme.lacquer(frame,Rect2(42,126,465,708),Color("202C26"))
	InkTheme.texture_at(frame,Rect2(61,199,428,428),InkTheme.fitting(1)).modulate = Color("C99E5290")
	InkTheme.texture_at(frame,Rect2(54,212,438,390),DataDB.enemy_texture(boss))
	label(Rect2(49,141,450,79),DataDB.enemies.get(boss,DataDB.enemies.get(reward.get("battleProxyId",""),{})).name+"　·　镇域",44,GOLD,"brush")
	InkTheme.lacquer(frame,Rect2(118,600,314,80),RED)
	label(Rect2(118,599,314,80),reward.sealName,37,PAPER,"brush")
	var unlock: String = {"fei_boss":"铸炉附魔开启　·　邽山界门解封","qiongqi_boss":"鬼市与拍卖行开启　·　钩吾界门解封",
		"taotie_boss":"翼轴解封，可越浅崖　·　流波界门开","kuiniu_boss":"铸炉双印开启　·　九山界门解封",
		"xiangliu_boss":"解封天象轴　·　凶犁界门开","yinglong_boss":"御空腾云　·　章尾界门开",
		"zhulong_boss":"烛阴真身　·　登神长卷开启"}.get(boss,"镇域印入卷　·　新权能觉醒")
	label(Rect2(54,697,440,52),unlock,22,GOLD)
	label(Rect2(54,753,440,47),"返回标题后再读档，仍可领取",18,PAPER)
	var part: Dictionary = DataDB.parts[reward.bossPartId]
	var dest := ShanhaiWorldState.AXES.find(part.axis)
	label(Rect2(552,143,546,65),"壹　古神遗骨",35,JADE,"brush",true)
	InkTheme.lacquer(frame,Rect2(552,217,541,3),Color("996C41"),false)
	InkTheme.texture_at(frame,Rect2(548,240,186,179),DataDB.part_texture(part.id))
	label(Rect2(748,242,348,69),part.name,42,RED,"brush",true)
	label(Rect2(748,316,350,42),"古神　/　%s轴　/　%s"%[DataDB.axis_names[part.axis],DataDB.element_names[part.element]],22,JADE,"serif",true)
	label(Rect2(748,369,364,40),"攻 +%d　盾 +%d　倍率 +%.1f"%[part.baseAttack,part.baseShield,part.addMult],21,INK,"serif",true)
	label(Rect2(554,427,536,95),part.description,22,INK,"serif",true).autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	label(Rect2(554,535,543,45),"选槽即刻入轮　·　原部位退回行囊",21,JADE,"serif",true)
	if w.reels[dest].unlocked: _slots(552,589,w.reels[dest],"equip")
	button(frame,Rect2(553,729,541,66),"收入行囊"+("　✓" if equip<0 else ""),_choose.bind("equip",-1),"primary" if equip<0 else "dark",23)
	label(Rect2(1144,143,546,65),"贰　二阶神性蜕变" if reward.moltTier==2 else "贰　神性蜕变",35,JADE,"brush",true)
	InkTheme.lacquer(frame,Rect2(1144,217,541,3),Color("996C41"),false)
	if reward.moltAxis=="any":
		for i in w.reels.size():
			if w.reels[i].unlocked: button(frame,Rect2(1144+i*109,235,102,50),DataDB.axis_names[w.reels[i].axis]+"轴",_choose.bind("axis",i),"primary" if i==axis else "dark")
	else:
		label(Rect2(1145,237,542,48),"选一处%s轴轮槽　·　神性随灵髓传承"%DataDB.axis_names[reward.moltAxis],22,INK,"serif",true)
	_slots(1144,298,w.reels[axis],"index")
	var slot: Dictionary = w.reels[axis].slots[index]
	var taken: bool = str(int(reward.moltTier)) in slot.get("divineBranches",{})
	if taken:
		button(frame,Rect2(1144,421,541,52),"已确认覆盖" if overwrite else "此阶已有神性　·　点此确认覆盖",func(): overwrite = not overwrite; rebuild(),"primary" if overwrite else "dark")
	else: label(Rect2(1144,422,541,48),"第 %d 槽　·　%s　/　选一式受印"%[index+1,DataDB.parts[slot.partId].name],22,JADE,"serif",true)
	for i in reward.divineBranches.size():
		var b: Dictionary = reward.divineBranches[i]
		var rect := Rect2(1144,490+i*154,541,133)
		var style := "primary" if i==branch else "dark"
		var pick := button(frame,rect,"",_choose.bind("branch",i),style)
		pick.name = b.id
		InkTheme.label_at(pick,Rect2(0,9,541,60),b.name,34,PAPER,"brush")
		InkTheme.label_at(pick,Rect2(0,69,541,47),"攻 +%d　　 盾 +%d　　 倍率 +%.1f"%[b.bonusAttack,b.bonusShield,b.addMult],22,PAPER)
	var chosen: Dictionary = reward.divineBranches[branch]
	var summary := "%s%s　 ·　 %s受印「%s」"%[part.name,"入囊" if equip<0 else "入轮 · 第 %d 槽"%(equip+1),DataDB.parts[slot.partId].name,chosen.name]
	offer("ascend",{"boss":boss,"branch":chosen.id,"axis":axis,"index":index,"equip":equip,"overwrite":overwrite},summary)
	confirm.text = "受印蜕变"
	if error: footer.text = error
