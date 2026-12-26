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
	custom_minimum_size = COMPACT if opts.get("compact",false) else FULL
	size = custom_minimum_size
	var part: Dictionary = DataDB.parts[part_id]
	var desc := str(part.get("description",part.get("effect","")))
	_description = _wrap(desc, size.x-22, 14 if opts.get("compact",false) else 17)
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

static func _wrap(text: String, limit: float, px: int) -> Array[String]:
	var lines: Array[String] = [""]
	var font := InkTheme.font_serif()
	for ch in text:
		if font.get_string_size(lines[-1]+ch,0,-1,px).x > limit:
			if lines.size() == 2:
				lines[-1] = lines[-1].left(-1) + "…"
				break
			lines.append("")
		lines[-1] += ch
	return lines

static func traits(part: Dictionary) -> String:
	return DataDB.element_names[part.element] + " · " + DataDB.genus_names[part.genus]

static func marks(part: Dictionary, slot: Dictionary, reel := {}) -> String:
	var tags: Array[String] = []
	if reel.get("brokenTurns",0) > 0: tags.append("断轴")
	if reel.get("tempWildThisTurn",false): tags.append("百搭")
	if slot.get("tempDisabledTurns",0) > 0: tags.append("封")
	if part.tier != "common": tags.append(DataDB.tier_names[part.tier])
	for enchant in DataDB.slot_enchants(slot): tags.append(enchant.name)
	for enchant in slot.get("enchants",[]):
		var tag := str(enchant.get("name","")) if enchant is Dictionary else str(DataDB.enchants.get(enchant,{}).get("name",enchant))
		if tag not in tags: tags.append(tag)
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
	var tags := marks(part,slot).trim_prefix(tier).trim_prefix(" · ")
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
	var tone: Color = InkTheme.elem_colors(part.element)[1]
	if compact:
		var middle := (top+baseline+24)*.5
		draw_art(self,art,Rect2(Vector2(10,top)+tilt*3,Vector2(77,baseline+24-top)),tone)
		var y := middle - (14 if tags else 4)
		draw_string(InkTheme.font_serif_bold(),Vector2(86,y),part.name,HORIZONTAL_ALIGNMENT_CENTER,92,17,ink)
		draw_string(InkTheme.font_sans_bold(),Vector2(86,y+21),traits(part),HORIZONTAL_ALIGNMENT_CENTER,92,14,tone.darkened(.45))
		if tags:
			var text := tags.replace(" · "," ")
			draw_string(InkTheme.font_sans_bold(),Vector2(83,y+40),text,HORIZONTAL_ALIGNMENT_CENTER,96,12,InkTheme.CINNABAR_DEEP)
	else:
		draw_art(self,art,Rect2(Vector2(15,top)+tilt*3,Vector2(w-30,baseline-top-18)),tone)
		draw_string(InkTheme.font_serif_bold(),Vector2(8,baseline+3),part.name,HORIZONTAL_ALIGNMENT_CENTER,w-16,23,ink)
		var info := traits(part) + ("  " + tags if tags else "")
		draw_string(InkTheme.font_sans_bold(),Vector2(8,baseline+23),info,HORIZONTAL_ALIGNMENT_CENTER,w-16,16,rim(part).darkened(.34))
	draw_stats(self,Rect2(15,baseline+29,w-30,22 if compact else 26),part,slot,true)
	for i in _description.size():
		draw_string(InkTheme.font_serif(),Vector2(10,baseline+(69+i*17 if compact else 80+i*21)),_description[i],HORIZONTAL_ALIGNMENT_CENTER,w-20,14 if compact else 17,ink)
	if totals:
		for i in 2:
			var key := "atk" if i==0 else "shd"
			var delta := int(opts["delta_"+key])
			var line := ("总攻" if i==0 else "总盾") + "%d (%+d)" % [opts["total_"+key],delta]
			var x := 9.+i*(w-18)*.5
			var font := InkTheme.font_sans_bold()
			var text_px := mini(15, floori(14.*(w-19)*.5/font.get_string_size(line,0,-1,14).x))
			draw_string(font,Vector2(x,size.y-19),line,HORIZONTAL_ALIGNMENT_CENTER,(w-18)*.5,text_px,JADE if delta>0 else (InkTheme.CINNABAR_DEEP if delta<0 else ink))
