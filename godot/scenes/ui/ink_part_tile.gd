class_name InkPartTile
extends Control

signal pressed

const COMPACT := Vector2(188, 238)
const FULL := Vector2(260, 310)
const VERMILION := Color("#C93B2B")
const JADE := Color("#237767")
var part_id: String
var opts: Dictionary
var art: Texture2D
var _hover := false
var _down := false
var _tilt := Vector2.ZERO
var _lift := 0.
var _depth := true
var _tween: Tween
var _description: Array[String] = []
static var _paper: StyleBoxTexture

func setup(id: String, options: Dictionary = {}) -> void:
	part_id = id
	opts = options
	art = DataDB.part_texture(id)
	_depth = int(opts.quality) > 0 if opts.has("quality") else InkDepth.new().quality(SaveManager.prefs,true,SaveManager.test_depth_quality) > 0
	var part: Dictionary = DataDB.parts[part_id]
	var desc := str(part.get("description",part.get("effect","")))
	var compact := bool(opts.get("compact",false))
	if opts.get("detail",false):
		var slot: Dictionary = opts.slot
		var mult := float(part.addMult)+float(slot.get("permMultBonus",0))
		opts.header_text = ("已装" if compact else "当前停位") + ("　"+mult_text(mult) if mult > 0 else "")
		var width := 222 if compact else 330
		var px := 15 if compact else 16
		_description = _wrap(desc,width-24,px,0)
		for enchant in _enchants(slot):
			if enchant.get("description",""):
				_description.append_array(_wrap(enchant.name+" · "+enchant.description,width-24,px,0))
		custom_minimum_size = Vector2(width,(183 if compact else 164)+_description.size()*19)
	else:
		custom_minimum_size = COMPACT if compact else FULL
		_description = _wrap(desc,custom_minimum_size.x-22,14 if compact else 17)
	size = custom_minimum_size
	tooltip_text = desc
	var interactive := bool(opts.get("interactive",true))
	mouse_filter = MOUSE_FILTER_STOP if interactive else MOUSE_FILTER_IGNORE
	mouse_default_cursor_shape = CURSOR_POINTING_HAND if interactive else CURSOR_ARROW
	queue_redraw()

func _ready() -> void:
	mouse_entered.connect(_set_hover.bind(true))
	mouse_exited.connect(_set_hover.bind(false))

func _set_hover(active: bool) -> void:
	_hover = active
	z_index = 2 if active else 0
	if not active: _down = false
	if _tween: _tween.kill()
	_tween = create_tween()
	_tween.tween_method(func(v: float): _lift = v; queue_redraw(), _lift, 1. if active else 0., .12)

func _gui_input(event: InputEvent) -> void:
	if event is InputEventMouseMotion and _hover:
		_tilt = (event.position*2./size - Vector2.ONE).clamp(-Vector2.ONE,Vector2.ONE)
		queue_redraw()
	elif event is InputEventMouseButton and event.button_index == MOUSE_BUTTON_LEFT:
		if event.pressed:
			_down = true
		elif _down and Rect2(Vector2.ZERO,size).has_point(event.position):
			_down = false
			pressed.emit()
		accept_event()

static func _wrap(text: String, limit: float, px: int, max_lines := 2) -> Array[String]:
	var lines: Array[String] = [""]
	var font := InkTheme.font_serif()
	for ch in text:
		if font.get_string_size(lines[-1]+ch,0,-1,px).x > limit:
			if max_lines and lines.size() == max_lines:
				lines[-1] = lines[-1].left(-1) + "…"
				break
			lines.append("")
		lines[-1] += ch
	return lines

static func traits(part: Dictionary) -> String:
	return DataDB.element_names[part.element] + " · " + DataDB.genus_names[part.genus]

static func mult_text(bonus: float) -> String:
	return "+%s倍" % String.num(bonus,3).trim_suffix(".0") if bonus > 0 else ""

static func short_effect(p: Dictionary) -> String:
	var desc := str(p.get("description",""))
	var mult := mult_text(p.get("addMult",0))
	if desc.is_empty() or desc == "高额基础攻防，无额外词条。": return mult
	var tags := PackedStringArray()
	if p.has("xMult"):
		var damage := "×"+String.num(p.xMult,2).trim_suffix(".0")
		tags.append(damage if p.get("effects",[]) else "伤害"+damage)
	for effect in p.get("effects",[]):
		var v := String.num(effect.value,3).trim_suffix(".0")
		match effect.action:
			"draw_card": tags.append("抽%s牌" % v)
			"heal_hp": tags.append("回%s气运" % v)
			"self_damage": tags.append(("落槽损" if effect.trigger=="on_spin_land" else "自损")+v)
			"gain_energy_next_turn": tags.append("下回灵+"+v)
			"discount_card": tags.append("减%s费" % v)
			"extra_lock": tags.append("下回钉+"+v)
			"free_respin": tags.append("首重转免费")
			"pierce": tags.append("穿盾")
			"retrigger_axis": tags.append(DataDB.axis_names[effect.targetAxis]+"轴重演")
			"weaken_enemy_and_curse": tags.append("敌攻减半 咒+"+v)
			"eldritch_mult": tags.append("每诡+"+v+"倍")
			"convert_shield_to_mult": tags.append("每盾+"+v+"倍")
			"consume_all_shield_for_mult": tags.append("耗盾+"+v+"倍")
			"add_perm_attack_on_discard": tags.append("弃耗永攻+"+v)
	var text := " ".join(tags)
	if text.length()>10: text = text.replace(" ","")
	match p.get("id",""):
		"rock": text = "无攻盾 不成形"
		"carrion": text = "吞废攻+6倍+1.2"
		"smelter": text = "每废槽攻盾+5"
		"scorpion": text = "每明废敌攻−10"
		"eclipseSky": text = "×1.8损3穿盾"
		"abyssTide": text = "×1.5诡+0.25"
		"nightMask": text = "灵+1诡+0.35倍"
		"ghostBrush": text = "抽1诡+0.4倍"
		"bloodSpur": text = "损4诡+0.6倍"
	if not text:
		text = desc.replace(" ","").replace("。","").replace("回复","回").replace("点气运","气运").replace("张牌","牌")
		text = text.replace("基础攻击","基攻").replace("基础护盾","基盾").replace("点护盾","盾").replace("倍率","倍").replace("回合","回")
	if mult and "倍" not in text and mult.length()+text.length()<10: return mult+" "+text
	return text.left(10)

static func _enchants(slot: Dictionary) -> Array:
	var items := DataDB.slot_enchants(slot)
	for value in slot.get("enchants",[]):
		var e: Dictionary = value if value is Dictionary else DataDB.enchants.get(value,{"name":str(value)})
		if e.get("name","") and not items.any(func(item): return item.name == e.name): items.append(e)
	return items

static func marks(part: Dictionary, slot: Dictionary, reel := {}) -> String:
	var tags: Array[String] = []
	if reel.get("brokenTurns",0) > 0: tags.append("断轴")
	if reel.get("tempWildThisTurn",false): tags.append("百搭")
	if slot.get("tempDisabledTurns",0) > 0: tags.append("封")
	if part.tier != "common": tags.append(DataDB.tier_names[part.tier])
	for enchant in _enchants(slot): tags.append(enchant.name)
	return " · ".join(tags)

static func rim(part: Dictionary) -> Color:
	return {"rare":Color("#D9921F"),"evolved":JADE,"cursed":Color("#894B85")}.get(part.tier, Color("#896136"))

static func draw_stock(g: CanvasItem, rect: Rect2, part: Dictionary, slot: Dictionary) -> void:
	var a := rect.position
	var b := rect.end
	var edge := rim(part)
	var tint: Color = InkTheme.elem_colors(part.element)[1]
	if not _paper: _paper = InkTheme.box(Color("#F5EBD3"),InkTheme.GILT,2,7)
	g.draw_style_box(_paper,rect)
	var paper := Color("#FFF0D140")
	var shade := Color(Color("#D5BD94").lerp(tint,.08),.62)
	g.draw_polygon(PackedVector2Array([a,Vector2(b.x,a.y),b,Vector2(a.x,b.y)]),PackedColorArray([shade,paper,shade,paper]))
	g.draw_rect(rect.grow(-1.5),Color("#493524"),false,3.)
	g.draw_rect(rect.grow(-4),edge,false,2.)
	g.draw_line(a+Vector2(6,6),Vector2(b.x-6,a.y+6),Color("#FFF5D6"),2.)
	if not DataDB.slot_enchants(slot).is_empty() or slot.get("enchants",[]):
		g.draw_rect(rect.grow(-6),Color("#C25423"),false,1.5)
		g.draw_rect(rect.grow(-7.5),InkTheme.AMBER_HI,false,1.)
	for side in [-1,1]:
		for end in [-1,1]:
			var p := rect.get_center() + (rect.size*.5-Vector2(8,8))*Vector2(side,end)
			var x := Vector2(-side,0)
			var y := Vector2(0,-end)
			g.draw_polyline(PackedVector2Array([p+x*19,p,p+y*17,p+y*10+x*4,p+x*4+y*4,p+x*9+y*4,p+x*9]),edge,1.5,true)
			g.draw_circle(p+(x+y)*3,2,tint)

static func draw_art(g: CanvasItem, tex: Texture2D, area: Rect2, tone: Color) -> void:
	var center := area.get_center()
	var radius := minf(area.size.y,area.size.x)*.47
	for i in 4:
		g.draw_circle(center,radius*(1.-i*.13),Color(tone,.055),true,-1,true)
	if not tex: return
	var dims := tex.get_size()
	dims *= minf(area.size.x/dims.x, area.size.y/dims.y)
	var pic := Rect2(center-dims*.5,dims)
	g.draw_texture_rect(tex,Rect2(pic.position+Vector2(3,4),dims),false,Color(.1,.06,.02,.32))
	g.draw_texture_rect(tex,pic,false)

static func draw_stats(g: CanvasItem, rect: Rect2, part: Dictionary, slot: Dictionary, show_bonus := false) -> void:
	var w := (rect.size.x-5)*.5
	for i in 2:
		var bonus := int(slot.get("permAttackBonus" if i==0 else "permShieldBonus",0))
		var value := int(part.baseAttack if i==0 else part.baseShield) + bonus
		var text := ("攻 " if i==0 else "盾 ") + str(value)
		if bonus > 0 and show_bonus: text += "(+%d)" % bonus
		var ink := VERMILION if i==0 else JADE
		var gold := InkTheme.AMBER_HI if i==0 else Color("#82FFE3")
		var at := rect.position + Vector2(i*(w+5),0)
		var end := at + Vector2(w,rect.size.y)
		var outline := PackedVector2Array([at+Vector2(4,0),Vector2(end.x-4,at.y),Vector2(end.x,at.y+4),end-Vector2(0,4),end-Vector2(4,0),Vector2(at.x+4,end.y),Vector2(at.x,end.y-4),at+Vector2(0,4),at+Vector2(4,0)])
		g.draw_colored_polygon(outline,ink)
		g.draw_polyline(outline,gold if bonus>0 else ink.darkened(.36),2. if bonus>0 else 1.,true)
		var font := InkTheme.font_sans_bold()
		var px := 16 if w>=54 else 15
		while px>11 and font.get_string_size(text,0,-1,px).x>w-4: px -= 1
		g.draw_string(font,at+Vector2(0,rect.size.y*.5+px*.36),text,HORIZONTAL_ALIGNMENT_CENTER,w,px,InkTheme.IVORY)

func _draw() -> void:
	if part_id.is_empty(): return
	var part: Dictionary = DataDB.parts[part_id]
	var slot: Dictionary = opts.get("slot",{})
	var compact := bool(opts.get("compact",false))
	var depth := _lift if _depth and not SaveManager.prefs.simple else 0.
	var tilt := _tilt*depth
	var scale_2d := Vector2.ONE*(1.+depth*.025)
	var xf := Transform2D(deg_to_rad(6.)*tilt.x,scale_2d,.035*tilt.y,Vector2.ZERO)
	xf.origin = size*.5-xf.basis_xform(size*.5)-Vector2(0,depth*5)
	draw_set_transform_matrix(xf)
	var stock := Rect2(2,1,size.x-5,size.y-8)
	for i in [3,2,1]:
		draw_rect(Rect2(stock.position+Vector2(i*.55,i*2)-tilt*i,stock.size),[Color.BLACK,Color("#BC965C"),Color("#61462C"),InkTheme.INK_CORE][i])
	draw_stock(self,stock,part,slot)
	var w := size.x
	var axis := str(DataDB.axis_names.get(opts.get("axis",part.axis),""))
	var caption := str(opts.get("header_text","兽骨"))
	var ink := InkTheme.INK_CORE
	draw_rect(Rect2(13,10,23,23),InkTheme.CINNABAR_DEEP)
	draw_string(InkTheme.font_serif_bold(),Vector2(13,28),axis,HORIZONTAL_ALIGNMENT_CENTER,23,17,InkTheme.IVORY)
	draw_string(InkTheme.font_sans_bold(),Vector2(36,27),caption,HORIZONTAL_ALIGNMENT_CENTER,w-72,15,ink)
	var tier: String = DataDB.tier_names[part.tier]
	draw_string(InkTheme.font_sans_bold(),Vector2(w-49,27),tier,HORIZONTAL_ALIGNMENT_CENTER,38,13,rim(part).darkened(.35))
	var tags := marks(part,slot,opts.get("reel",{})).trim_prefix(tier).trim_prefix(" · ")
	var tone: Color = InkTheme.elem_colors(part.element)[1]
	if opts.get("detail",false) and not compact:
		draw_art(self,art,Rect2(12,33,116,110),tone)
		draw_string(InkTheme.font_serif_bold(),Vector2(130,58),part.name,HORIZONTAL_ALIGNMENT_CENTER,w-145,21,ink)
		draw_string(InkTheme.font_sans_bold(),Vector2(130,80),traits(part),HORIZONTAL_ALIGNMENT_CENTER,w-145,15,tone.darkened(.45))
		draw_string(InkTheme.font_sans_bold(),Vector2(130,100),tags.replace(" · "," "),HORIZONTAL_ALIGNMENT_CENTER,w-145,12,InkTheme.CINNABAR_DEEP)
		draw_stats(self,Rect2(130,110,w-145,25),part,slot,true)
		for i in _description.size():
			draw_string(InkTheme.font_serif(),Vector2(12,160+i*19),_description[i],HORIZONTAL_ALIGNMENT_CENTER,w-24,16,ink)
		return
	var badges: Array = opts.get("badges",[]).duplicate()
	if badges.size() >= 2 and "触发双克破招!" in badges and "命中相克 ×1.4" in badges:
		badges.erase("命中相克 ×1.4")
		badges[badges.find("触发双克破招!")] += " ×1.4"
	var top := 35.
	for text in badges:
		draw_rect(Rect2(6,top-2,w-12,20),InkTheme.CINNABAR_DEEP)
		draw_rect(Rect2(6,top-2,w-12,20),InkTheme.AMBER_HI,false,1.)
		draw_string(InkTheme.font_sans_bold(),Vector2(5,top+13),text,HORIZONTAL_ALIGNMENT_CENTER,w-10,14,InkTheme.IVORY)
		top += 20
	var totals := opts.has("total_atk")
	var baseline := size.y-(126 if compact else 156)+(0 if totals else 20)
	if compact and opts.get("detail",false): baseline = 112.
	if compact:
		var middle := (top+baseline+24)*.5
		draw_art(self,art,Rect2(Vector2(10,top)+tilt*3,Vector2(77,baseline+24-top)),tone)
		var y := middle - (14 if tags else 4)
		draw_string(InkTheme.font_serif_bold(),Vector2(86,y),part.name,HORIZONTAL_ALIGNMENT_CENTER,w-96,17,ink)
		draw_string(InkTheme.font_sans_bold(),Vector2(86,y+21),traits(part),HORIZONTAL_ALIGNMENT_CENTER,w-96,14,tone.darkened(.45))
		if tags:
			var text := tags.replace(" · "," ")
			draw_string(InkTheme.font_sans_bold(),Vector2(83,y+40),text,HORIZONTAL_ALIGNMENT_CENTER,w-92,12,InkTheme.CINNABAR_DEEP)
	else:
		draw_art(self,art,Rect2(Vector2(15,top)+tilt*3,Vector2(w-30,baseline-top-18)),tone)
		draw_string(InkTheme.font_serif_bold(),Vector2(8,baseline+3),part.name,HORIZONTAL_ALIGNMENT_CENTER,w-16,23,ink)
		var info := traits(part) + ("  " + tags if tags else "")
		var px := 16
		while px > 11 and InkTheme.font_sans_bold().get_string_size(info,0,-1,px).x > w-24: px -= 1
		draw_string(InkTheme.font_sans_bold(),Vector2(8,baseline+23),info,HORIZONTAL_ALIGNMENT_CENTER,w-16,px,rim(part).darkened(.34))
	draw_stats(self,Rect2(15,baseline+29,w-30,22 if compact else 26),part,slot,true)
	if compact and opts.get("detail",false):
		for i in _description.size():
			draw_string(InkTheme.font_serif(),Vector2(12,182+i*19),_description[i],HORIZONTAL_ALIGNMENT_CENTER,w-24,15,ink)
		return
	for i in _description.size():
		draw_string(InkTheme.font_serif(),Vector2(10,baseline+(69+i*17 if compact else 80+i*21)),_description[i],HORIZONTAL_ALIGNMENT_CENTER,w-20,14 if compact else 17,ink)
	if totals:
		for i in 2:
			var key := "atk" if i==0 else "shd"
			var delta := int(opts["delta_"+key])
			var line := ("总攻" if i==0 else "总盾") + "%d (%+d)" % [opts["total_"+key],delta]
			var column := (w-26)*.5
			var x := 13.+i*column
			var font := InkTheme.font_sans_bold()
			var text_px := 14 if compact else 15
			while text_px>9 and font.get_string_size(line,0,-1,text_px).x>column-4: text_px -= 1
			draw_string(font,Vector2(x,size.y-19),line,HORIZONTAL_ALIGNMENT_CENTER,column,text_px,JADE if delta>0 else (InkTheme.CINNABAR_DEEP if delta<0 else ink))
