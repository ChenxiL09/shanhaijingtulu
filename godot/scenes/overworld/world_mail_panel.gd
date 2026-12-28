class_name WorldMailPanel
extends WorldLedger

const TITLES := {"gift":"故交赠礼","invite":"切磋邀约","help":"山中求援"}
var report_index := 0
var letter_id := ""

func setup(scene: OverworldScene) -> void:
	attach(scene)
	if w.simulation.monthlyReports.any(func(r): return not r.read):
		var result := E.transact(w,"report")
		if not result.ok: note = result.message
		view.hud.refresh()
	rebuild()

func _report(i: int) -> void:
	report_index = i
	rebuild()

func _read(key: String) -> void:
	letter_id = key
	var result := E.transact(w,"read",{"id":key})
	if not result.ok: note = result.message
	view.hud.refresh()
	rebuild()

func rebuild() -> void:
	var sim: Dictionary = w.simulation
	var letter := {}
	for m in sim.letters:
		if m.id==letter_id: letter = m
	var feedback := note
	shell("山海传书","四 时 月 报　　·　　第 %d 年 %d 月　　·　　未读 %d 封"%[w.year,w.month,sim.letters.filter(func(m):return not m.read).size()],"朱砂标示未读或未领附件　·　选信拆阅，点异闻可定位")
	confirm.hide()
	InkTheme.lacquer(frame,Rect2(44,126,355,707),Color("202C26"))
	label(Rect2(61,144,319,62),"岁时记",37,GOLD,"brush")
	var months := list_at(Rect2(65,226,312,570))
	for i in sim.monthlyReports.size():
		var r: Dictionary = sim.monthlyReports[i]
		var text := "%d 年　%02d 月　·　%d 封"%[r.year,r.month,r.mail]
		button(months,Rect2(),text,_report.bind(i),"primary" if i==report_index else "dark").custom_minimum_size.y = 63
	if sim.monthlyReports: _chronicle(sim.monthlyReports[report_index])
	else:
		label(Rect2(457,170,628,104),"山中尚无新报",39,JADE,"brush")
		label(Rect2(457,293,628,64),"每月初一，山海异闻与故交来信会一同送达。",22)
	_landscape()
	label(Rect2(1159,144,470,64),"故交来信",36,JADE,"brush",true)
	InkTheme.lacquer(frame,Rect2(1158,220,511,3),Color("996C41"),false)
	var list := list_at(Rect2(1158,246,519,246 if letter else 550))
	for m in sim.letters:
		var status := "收讫" if m.claimed else "未读" if not m.read else "待领" if m.type=="gift" else "已阅"
		var text := "%s　·　%s　·　%s"%[DataDB.world_npcs[m.npc].name,TITLES[m.type],status]
		var btn := button(list,Rect2(),text,_read.bind(m.id),"primary" if status in ["未读","待领"] else "dark",20)
		btn.custom_minimum_size.y = 62
		if m.id==letter_id: list.get_parent().ensure_control_visible.call_deferred(btn)
	if letter: _letter(letter)
	if feedback: footer.text = feedback

func _landscape() -> void:
	var hills := AtlasTexture.new()
	hills.atlas = preload("res://assets/art/mountains.png")
	var size_px := hills.atlas.get_size()
	hills.region = Rect2(size_px*Vector2(.16,.003),size_px*Vector2(.68,.232))
	InkTheme.texture_at(frame,Rect2(444,604,648,212),hills).modulate.a = .81

func _chronicle(r: Dictionary) -> void:
	var title := "%d 年 %d 月　·　%s"%[r.year,r.month,DataDB.world_region(r.regionId).name]
	label(Rect2(453,136,658,78),title,40,JADE,"brush",true)
	InkTheme.lacquer(frame,Rect2(455,220,639,3),Color("996C41"),false)
	label(Rect2(454,237,645,51),"七域重现野兽 %d 只　·　%s"%[r.revived,r.meeting],21,INK,"serif",true)
	var news := "本月主城拍卖开槌　·　月底结算" if r.auction else "时令异闻　·　月尽即散"
	label(Rect2(454,297,640,60),news,27,RED,"brush",true)
	for i in r.events.size():
		var ev: Dictionary = r.events[i]
		var live: bool = ev.id in w.simulation.activeEvents
		var local: bool = w.regionId==ev.regionId
		var title_ev: String = ev.label+"　　·　　"+("已散" if not live else "舆图定位" if local else DataDB.world_region(ev.regionId).name)
		button(frame,Rect2(453,374+76*i,637,61),title_ev,locate.bind(ev.id,ev.label),"dark").disabled = not live or not local

func _letter(m: Dictionary) -> void:
	var npc := DataDB.world_npc(m.npc)
	var from := "%s　·　%d 年 %d 月"%( [npc.name,(int(m.monthKey)-1)/12+1,(int(m.monthKey)-1)%12+1])
	InkTheme.texture_at(frame,Rect2(1153,509,152,142),npc_portrait(m.npc))
	label(Rect2(1317,525,355,51),from,21,JADE,"serif",true)
	label(Rect2(1317,582,349,55),TITLES[m.type],30,RED,"brush",true)
	var text := "愿与你一试身手。若得闲，来山中寻我。"
	if m.type=="gift": text = "偶得一物，随信寄去，愿助君远行。\n附赠　"+E.item_name(m.item.kind,m.item.id)
	if m.type=="help": text = "请助我降伏%s，事成回%s领赏 50 妖丹。"%[DataDB.enemies[m.enemyId].name,DataDB.world_town(npc.townId).name]
	label(Rect2(1160,650,512,88),text,21,INK,"serif",true).autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	var local: bool = m.regionId==w.regionId
	button(frame,Rect2(1159,749,509,55),"舆图定位 · "+npc.name if local else "前往"+DataDB.world_region(m.regionId).name,locate.bind(m.npc,npc.name),"secondary").disabled = not local
	if m.claimed: footer.text = "此信已办妥。"
	elif m.type!="invite":
		confirm.show()
		offer("mail",{"id":m.id},text)
		confirm.text = "收下赠礼" if m.type=="gift" else "接下悬赏"
