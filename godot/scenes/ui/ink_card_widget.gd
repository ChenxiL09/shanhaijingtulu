class_name InkCardWidget
extends Control

signal card_pressed(card_id: String)

const FOIL := preload("res://shaders/card_foil_tilt.gdshader")
var face := _CardFace.new()
var mat := ShaderMaterial.new()
var shadow := _CardShadow.new()
var _view: TextureRect
var _viewport := SubViewport.new()
var _card_id: String
var _opts: Dictionary
var _level := -1
var _tilt := Vector2.ZERO
var _time := 0.
var _hover := false
var _down := false
var _collecting := false

func setup(card_id: String, opts: Dictionary = {}) -> void:
	_card_id = card_id
	_opts = opts
	if size == Vector2.ZERO: size = Vector2(210,294)
	custom_minimum_size = size
	if is_node_ready(): _apply()

func _ready() -> void:
	add_child(shadow)
	_viewport.size = Vector2i(300,420)
	_viewport.transparent_bg = true
	_viewport.use_hdr_2d = true
	_viewport.disable_3d = true
	_viewport.render_target_update_mode = SubViewport.UPDATE_ONCE
	add_child(_viewport)
	_viewport.add_child(face)
	_view = InkTheme.texture_at(self,Rect2(),_viewport.get_texture())
	_view.stretch_mode = TextureRect.STRETCH_SCALE
	mat.shader = FOIL
	_view.material = mat
	mouse_entered.connect(func(): _hover = true)
	mouse_exited.connect(func(): _hover = false; _down = false)
	resized.connect(_layout)
	if _card_id: _apply()

func _layout() -> void:
	if size.y <= 0: return
	pivot_offset = size*.5
	shadow.extent = size
	shadow.queue_redraw()
	var width := size.y * 150./210.
	_view.size = Vector2(width,size.y)
	_view.position = Vector2((size.x-width)*.5,0)
	_view.pivot_offset = _view.size*.5
	face.w = minf(300.,300.*size.x/width)
	mat.set_shader_parameter("inset",(300.-face.w)/600.)
	mat.set_shader_parameter("card_size",_view.size)
	face.queue_redraw()
	_viewport.render_target_update_mode = SubViewport.UPDATE_ONCE

func _apply() -> void:
	var card: Dictionary = DataDB.cards[_card_id]
	var hand := bool(_opts.get("hand",false))
	var interactive := bool(_opts.get("interactive",true))
	set_process(not hand)
	mouse_filter = MOUSE_FILTER_STOP if interactive or hand else MOUSE_FILTER_IGNORE
	mouse_default_cursor_shape = CURSOR_POINTING_HAND if interactive else CURSOR_ARROW
	face.cost = int(_opts.get("cost_override",card.cost))
	face.card = card
	face.art = DataDB.card_texture(_card_id)
	face.playable = bool(_opts.get("playable",true))
	face.badge = str(_opts.get("badge_text",""))
	face.trim = Color("#2F8C70") if _card_id.ends_with("+") else {"rare":Color("#C88A28"),"special":Color("#8E4D85")}.get(card.rarity, Color("#7A603B"))
	mat.set_shader_parameter("edge_color",face.trim)
	mat.set_shader_parameter("foil_color",face.trim.lightened(.37))
	_layout()
	set_depth_quality(int(_opts.quality) if _opts.has("quality") else InkDepth.new().quality(SaveManager.prefs,true,SaveManager.test_depth_quality))

func set_depth_quality(level: int) -> void:
	_level = 0 if SaveManager.prefs.simple else level
	var config: Dictionary = DataDB.depth_visuals.get("card",{})
	var full := _level >= InkDepth.Quality.MEDIUM
	var foil := .84 if _card_id.ends_with("+") or face.card.get("rarity") in ["rare","special"] else .31
	mat.set_shader_parameter("foil",foil if full else (.16 if _level else 0.))
	mat.set_shader_parameter("thickness",float(config.get("thickness",5.)) if full else (3. if _level else 0.))
	mat.set_shader_parameter("edge_layers",3 if full else (2 if _level else 0))
	mat.set_shader_parameter("parallax_depth",float(config.get("parallax_depth",.028)) if full else 0.)
	mat.set_shader_parameter("bevel_strength",float(config.get("bevel_strength",.45)) if full else .15)
	if not _level:
		_tilt = Vector2.ZERO
		mat.set_shader_parameter("tilt",_tilt)
		mat.set_shader_parameter("ambient_tilt",_tilt)

func update_tilt(delta: float, active: bool, rel: Vector2, phase: float) -> void:
	_time += delta
	var t := 1.-exp(-delta*16.)
	var raised := active and _level > 0
	if _level:
		_tilt = _tilt.lerp(rel.clamp(-Vector2.ONE,Vector2.ONE) if raised else Vector2.ZERO,t)
		var breeze := Vector2(sin(_time*1.48+phase),cos(_time*1.21+phase))*.03 if _level>=2 else Vector2.ZERO
		mat.set_shader_parameter("ambient_tilt",breeze)
		mat.set_shader_parameter("tilt",_tilt)
		mat.set_shader_parameter("time_sec",_time+phase)
	shadow.position = shadow.position.lerp(Vector2(6,13)-_tilt*9. if raised else Vector2(3,5),t)
	shadow.scale = shadow.scale.lerp(Vector2.ONE*(1.055 if raised else 1.),t)
	if shadow.raised != raised:
		shadow.raised = raised
		shadow.queue_redraw()

func _process(delta: float) -> void:
	if _collecting or size.y <= 0 or not _card_id: return
	var active := _hover and bool(_opts.get("interactive",true))
	update_tilt(delta,active,get_local_mouse_position()*2./size-Vector2.ONE,0.)
	var lift := 1.05 if active else 1.
	scale = scale.lerp(Vector2.ONE*lift, minf(1.,delta*14.))

func _gui_input(event: InputEvent) -> void:
	if _opts.get("hand",false) or _collecting or not _opts.get("interactive",true): return
	if event is InputEventMouseButton and event.button_index == MOUSE_BUTTON_LEFT:
		if event.pressed: _down = true
		elif _down and Rect2(Vector2.ZERO,size).has_point(event.position):
			_down = false
			card_pressed.emit(_card_id)
		accept_event()

# Animate the artwork inside its layout slot, so a Container cannot reset the flight.
func play_collect_fly(target_global_pos: Vector2) -> void:
	if _collecting: return
	_collecting = true
	mouse_filter = MOUSE_FILTER_IGNORE
	shadow.hide()
	z_index = 40
	var dest := get_global_transform().affine_inverse()*target_global_pos
	var start := size*.5
	var duration := .08 if not _level else .46/maxf(1.,SaveManager.prefs.speed)
	var tw := create_tween()
	tw.tween_method(func(u: float):
		var zoom := lerpf(1.,.12,u*u)
		_view.position = start.lerp(dest,u)-_view.pivot_offset-Vector2(0,360.*u*(1.-u) if _level else 0.)
		_view.scale = Vector2(zoom*maxf(.025,absf(cos(PI*u))) if _level else zoom,zoom)
		_view.rotation = -.32*sin(PI*u) if _level else 0.
		_view.modulate.a = 1.-smoothstep(.8,1.,u)
	,0.,1.,duration)
	await tw.finished
	hide()

class _CardShadow extends Node2D:
	var extent: Vector2
	var raised := false
	func _draw() -> void:
		for i in 7:
			var spread := i*(2. if raised else 1.1)
			draw_rect(Rect2(Vector2(2,3),extent-Vector2(4,4)).grow(spread),Color(.025,.018,.012,(.135 if raised else .16)-i*.015))

class _CardFace extends Node2D:
	var w: float
	var cost: int
	var card: Dictionary
	var art: Texture2D
	var trim: Color
	var playable: bool
	var badge: String
	func _draw() -> void:
		var x := (300.-w)*.5
		var paper := Color("#F7E9CB") if playable else Color("#D6CFBE")
		var gilt := Color("#F7CC80")
		var ink := Color("#241911")
		var stock := Rect2(x+2,3,w-4,413)
		draw_style_box(InkTheme.box(paper,trim,3,12),stock)
		draw_rect(stock.grow(-9),trim,false,6)
		draw_rect(stock.grow(-15),gilt,false,2)
		for side in [-1,1]:
			var rail: float = 150.+(w*.5-11)*side
			for i in 6:
				var y := 250.+i*22.
				var p := Vector2(rail,y)
				draw_polyline(PackedVector2Array([p,p+Vector2(side*4,5),p+Vector2(0,10),p+Vector2(-side*4,5),p]),gilt,1.6,true)
		var window := Rect2(x+17,17,w-34,167)
		draw_rect(window.grow(3),ink)
		draw_rect(window,Color("#182429"))
		if art:
			var dims := art.get_size()
			dims *= minf(window.size.x/dims.x,window.size.y/dims.y)
			draw_texture_rect(art,Rect2(window.get_center()-dims*.5,dims),false)
		for k in 7:
			draw_rect(window.grow(-k*2.),Color(ink,.42-k*.053),false,2.)
		draw_rect(window,Color("#A98145"),false,3)
		for side in [-1.,1.]:
			for end in [-1.,1.]:
				var q := Vector2(150+side*(w*.5-10),210+end*198)
				var a := Vector2(-side*31,0)
				var b := Vector2(0,-end*31)
				draw_colored_polygon(PackedVector2Array([q,q+a,q+(a+b)*.63,q+b]),trim)
				draw_polyline(PackedVector2Array([q+a,q,q+b,q+b*.52+a*.52,q+a]),gilt,3,true)
		var banner := Rect2(x+7,173,w-14,58)
		draw_rect(Rect2(banner.position+Vector2(0,5),banner.size),Color("#43271499"))
		draw_style_box(InkTheme.box(Color("#E6CA90"),trim,2,8),banner)
		for side in [-1.,1.]:
			var pin := Vector2(150+side*(w*.5-19),201)
			draw_line(pin-Vector2(0,18),pin+Vector2(0,18),Color("#764525"),3)
			draw_circle(pin,5,trim)
			draw_circle(pin-Vector2(1,1),2,gilt)
		draw_string(InkTheme.font_serif_bold(),Vector2(x+9,215),str(card.get("name","")),HORIZONTAL_ALIGNMENT_CENTER,w-18,38,ink)
		var o := Vector2(x+39,41)
		for k in 5:
			draw_circle(o,36-k*3,[ink,gilt,Color("#775125"),Color("#0D3835"),Color("#19805E") if playable else Color("#5D625F")][k],true,-1,true)
		draw_arc(o,22,3.44,5.1,16,Color("#99E8D0"),3,true)
		draw_string_outline(InkTheme.font_num_heavy(),o+Vector2(-32,15),str(cost),HORIZONTAL_ALIGNMENT_CENTER,64,43,5,ink)
		draw_string(InkTheme.font_num_heavy(),o+Vector2(-32,15),str(cost),HORIZONTAL_ALIGNMENT_CENTER,64,43,Color.WHITE)
		if badge:
			draw_rect(Rect2(x+26,134,w-52,36),InkTheme.CINNABAR_DEEP)
			draw_string(InkTheme.font_sans_bold(),Vector2(x+26,161),badge,HORIZONTAL_ALIGNMENT_CENTER,w-52,24,InkTheme.IVORY)
		_text(str(card.get("description","")).replace(" ",""),ink)
		draw_rect(Rect2(139,379,22,22),Color("#A2412D"),false,3)
		draw_string(InkTheme.font_brush(),Vector2(141,398),"灵",0,-1,19,Color("#A2412D"))

	func _text(desc: String, ink: Color) -> void:
		var f := InkTheme.font_serif()
		var lines: Array[String] = []
		var line := ""
		var limit := w-33
		for ch in desc:
			if f.get_string_size(line+ch,0,-1,28).x>limit:
				lines.append(line)
				line = ""
			line += ch
		if line != "": lines.append(line)
		var step := minf(35.,139./maxi(lines.size(),1))
		var y := 313.-(lines.size()-1)*step*.5
		for text in lines:
			var x := 150.-f.get_string_size(text,0,-1,28).x*.5
			for ch in text:
				var tone := ink
				if ch in "攻击伤害": tone = Color("#9F2417")
				elif ch in "盾防": tone = Color("#075F48")
				elif ch in "倍率×0123456789%+": tone = Color("#914406")
				draw_char(f,Vector2(x,y),ch,28,tone)
				x += f.get_string_size(ch,0,-1,28).x
			y += step
