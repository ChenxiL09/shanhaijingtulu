class_name WorldLedger
extends ColorRect

const E := preload("res://core/world_economy.gd")
const PAPER := Color("E8DEC6")
const INK := Color("191914")
const JADE := Color("23453E")
const GOLD := Color("D6AD67")
const RED := Color("9F3122")
var view: OverworldScene
var w: Dictionary
var town_id := ""
var frame: Control
var footer: Label
var confirm: Button
var pending := {}
var note := ""

func attach(scene: OverworldScene, town := "") -> void:
	view = scene
	w = view.world
	town_id = town
	color = Color("110f0cf2")
	set_anchors_and_offsets_preset(PRESET_FULL_RECT)
	view.runtime.fogRle = view.fog.rle()

func shell(title: String, subtitle: String, hint: String) -> void:
	if frame:
		frame.hide()
		frame.queue_free()
	pending.clear()
	frame = InkTheme.lacquer(self,Rect2(80,48,1760,984),Color("1B201B"))
	InkTheme.texture_at(frame,Rect2(44,24,75,75),InkTheme.fitting(2))
	label(Rect2(130,16,400,88),title,52,PAPER,"brush",true)
	label(Rect2(518,29,710,64),subtitle,23,GOLD)
	var locked: bool = str(w.get("pending_boss_ascension","")) != "" or w.get("ending",{}).get("pendingEnding",false)
	button(frame,Rect2(1520,32,191,57),"存档回标题" if locked else "合卷　Esc",view._action.bind("leave") if locked else view.hud.close,"dark")
	InkTheme.lacquer(frame,Rect2(29,113,1702,735),PAPER)
	InkTheme.lacquer(frame,Rect2(32,866,1696,91),Color("322A20"))
	label(Rect2(59,881,400,60),"妖丹  %d　 ·　 悟点  %d"%[w.gold,w.insight],24,GOLD,"serif",true)
	footer = label(Rect2(436,877,1000,68),note if note else hint,22,PAPER)
	footer.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	note = ""
	confirm = button(frame,Rect2(1460,879,238,66),"确认",commit,"primary",25)
	confirm.disabled = true

func label(rect: Rect2, text: String, px := 22, tint := INK, face := "serif", left := false) -> Label:
	var l := InkTheme.label_at(frame,rect,text,px,tint,face)
	if left: l.horizontal_alignment = HORIZONTAL_ALIGNMENT_LEFT
	return l

func button(parent: Node, rect: Rect2, text: String, callback: Callable, style := "secondary", px := 21) -> Button:
	var b := Button.new()
	b.text = text
	InkTheme.style_button(b,style,px)
	b.position = rect.position
	b.size = rect.size
	b.pressed.connect(callback)
	parent.add_child(b)
	return b

func list_at(rect: Rect2) -> VBoxContainer:
	var scroll := ScrollContainer.new()
	scroll.position = rect.position
	scroll.size = rect.size
	scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	frame.add_child(scroll)
	var v := VBoxContainer.new()
	v.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	v.add_theme_constant_override("separation",9)
	scroll.add_child(v)
	return v

func offer(action: String, args: Dictionary, title: String) -> void:
	args = args.duplicate()
	args.merge({"town":town_id,"revision":int(w.get("revision",0))})
	var q := E.transact(w,action,args,true)
	pending = {"action":action,"args":args} if q.ok else {}
	confirm.disabled = not q.ok
	confirm.text = "确认"+("传送" if action=="teleport" else "")
	var cost := "支出 %d 妖丹"%q.cost if q.cost>=0 else "收入 %d 妖丹"%(-q.cost)
	if q.insightCost: cost += "　悟点 %+d"%(-q.insightCost)
	footer.text = "%s　 ·　 %s"%[title if q.ok else q.message,cost] if q.cost or q.insightCost else (title if q.ok else q.message)

func commit() -> void:
	if not pending or not visible or view._leaving or SceneRouter._busy: return
	confirm.disabled = true
	var order := pending
	pending = {}
	var before := ShanhaiWorldSim.month_key(w)
	var result := E.transact(w,order.action,order.args)
	note = result.message
	if result.ok:
		if order.action=="ascend": AudioDirector.play_sfx("ascension")
		if order.action=="teleport":
			AudioDirector.play_sfx("teleport")
			view.reload_region()
			return
		view.after_transaction()
		if before!=ShanhaiWorldSim.month_key(w):
			view._action("mail")
			return
	rebuild()

func locate(site_id: String, caption: String) -> void:
	var result := E.transact(w,"track",{"id":site_id,"label":caption})
	if not result.ok:
		footer.text = result.message
		return
	var pos: Array = w.markers[ShanhaiWorldQuest.MARK].pos
	view.hud.close()
	if view.player.route:
		view.player.route.clear()
		view.player.point = view.camera.tile_to_world(view.player.tile)
		view.player.refresh_access()
	view._pan = view.camera.tile_to_world(Vector2i(pos[0],pos[1]))-view.player.point
	view.hud.message("%s　〔%d, %d〕　·　按 R 回到身边"%[caption,pos[0]+1,pos[1]+1],5)

func rebuild() -> void:
	pass

static func npc_portrait(id: String) -> Texture2D:
	var npc := DataDB.world_npc(id)
	return BeastRig.spirit_art(npc.portrait) if npc.portrait else DataDB.enemy_texture(npc.spar.enemyId)

func illustrate(parent: Control, center: Vector2, kind: String, id: String, slot := {}) -> void:
	var art: Control
	if kind=="parts":
		var tile := InkPartTile.new()
		tile.setup(id,{"slot":slot,"compact":true,"interactive":false})
		art = tile
	elif kind=="cards":
		var card := InkCardWidget.new()
		card.size = Vector2(179,250)
		card.setup(id,{"interactive":false})
		art = card
	else:
		var tex := DataDB.item_texture(id)
		if kind=="npc": tex = npc_portrait(id)
		if kind=="enemy": tex = DataDB.enemy_texture(id)
		if kind=="spirit": tex = DataDB.spirit_texture(id)
		if kind=="machine": tex = RootsScene.machine_art(id)
		InkTheme.texture_at(parent,Rect2(center-Vector2(119,119),Vector2(238,238)),tex)
		return
	art.position = center-art.size/2
	parent.add_child(art)
