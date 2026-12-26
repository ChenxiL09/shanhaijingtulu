class_name HandFan
extends Control

## The hit box only covers opaque card stock, even when the twelve-card fan is full.

signal card_play_requested(index: int, params: Dictionary, origin_viewport: Vector2)
signal arm_changed(armed: bool, legal_reels: Array)

const FAN_W := 1470.0
const FAN_H := 282.0
const CARD_W := 150.0
const CARD_H := 210.0

const FOIL := preload("res://shaders/card_foil_tilt.gdshader")
var _card_nodes: Array = [] # Array of Dictionary
var _state: Dictionary = {}
var _hovered_idx: int = -1
var _armed_idx: int = -1
var _drag_idx: int = -1
var _drag_pos: Vector2 = Vector2.ZERO
var _aim_layer: _AimCurveLayer
var _popup: PanelContainer
var _popup_active: bool = false
var _time: float = 0.0
var _forced := -1
var reel_at: Callable
var _width := CARD_W

func _ready() -> void:
	custom_minimum_size = Vector2(FAN_W, FAN_H)
	size = Vector2(FAN_W, FAN_H)

	_aim_layer = _AimCurveLayer.new()
	_aim_layer.z_index = 40
	add_child(_aim_layer)

	_popup = PanelContainer.new()
	_popup.visible = false
	_popup.z_index = 50
	_popup.add_theme_stylebox_override("panel", InkTheme.box(Color("#1A1F26"), InkTheme.AMBER, 3, 12, 6, InkTheme.INK_CORE, 14, 10))
	add_child(_popup)

func update_state(state: Dictionary) -> void:
	_state = state
	if _armed_idx >= 0 or _popup_active or _drag_idx >= 0:
		cancel_arm()
	_rebuild_cards()

func cancel_arm() -> void:
	_armed_idx = -1
	_drag_idx = -1
	_popup.visible = false
	_popup_active = false
	_aim_layer.active = false
	_aim_layer.queue_redraw()
	arm_changed.emit(false, [])

func get_armed_index() -> int:
	return _armed_idx

func resolve_armed_on_reel(reel_idx: int) -> void:
	if _armed_idx < 0:
		return
	var hand: Array = _state.get("hand", [])
	if _armed_idx >= hand.size():
		cancel_arm()
		return
	var cid := DataDB.base_card_id(str(hand[_armed_idx]))
	var origin := _card_center_viewport(_armed_idx)
	if cid == "nudge":
		_show_nudge_popup(_armed_idx, reel_idx)
	elif cid == "pick":
		_show_pick_popup(_armed_idx, reel_idx)
	else:
		var idx := _armed_idx
		cancel_arm()
		card_play_requested.emit(idx, {"reel": reel_idx}, origin)

func _card_center_viewport(idx: int) -> Vector2:
	if idx >= 0 and idx < _card_nodes.size():
		var h: Control = _card_nodes[idx]["holder"]
		return h.get_global_transform_with_canvas() * (h.size * .5)
	return get_global_transform_with_canvas() * (size * .5)

func _rebuild_cards() -> void:
	var hand: Array = _state.get("hand", [])
	var n := hand.size()
	if n != _card_nodes.size():
		for cn in _card_nodes:
			cn.holder.queue_free()
		_card_nodes.clear()
		_hovered_idx = -1
	if n == 0:
		return
	_width = minf(CARD_W, floorf((FAN_W-20.0)/n)-3.0)
	var usable_w := FAN_W - _width - 20.0
	var step := minf(173.0, usable_w / maxf(1.0, float(n - 1))) if n > 1 else 0.0
	var total_w := _width + step * float(maxi(0, n - 1))
	var start_x := (FAN_W - total_w) * 0.5
	var energy := int(_state.get("energy", 0))
	var phase := str(_state.get("phase", "initial"))

	for i in range(n):
		var raw_id := str(hand[i])
		var cdef: Dictionary = DataDB.cards.get(raw_id, {})
		var cost := ShanhaiControls.card_cost(_state, i)
		var is_upg := raw_id.ends_with("+")
		var rarity := str(cdef.get("rarity", "common"))
		var can_stitch := (phase == "initial" and str(_state.get("enemyId", "")) == "xingtian" and DataDB.base_card_id(raw_id) == "repair" and int(_state["reels"][0]["brokenTurns"]) > 0)
		var playable := (energy >= cost and (phase == "modify" or can_stitch))
		var trim := Color("#3A8E73") if is_upg else (Color("#9C5385") if rarity=="special" else (Color("#C67B23") if rarity=="rare" else Color("#726046")))
		if i < _card_nodes.size():
			var cn: Dictionary = _card_nodes[i]
			var face: _CardFace = cn.face
			if cn.id == raw_id and face.cost == cost and face.playable == playable: continue
			cn.id = raw_id
			cn.playable = playable
			cn.holder.mouse_default_cursor_shape = Control.CURSOR_POINTING_HAND if playable else Control.CURSOR_ARROW
			_set_face(cn, cdef, cost, trim, is_upg or rarity in ["rare","special"])
			continue

		var u := (float(i) - float(n - 1) * 0.5) / maxf(1.0, float(n - 1) * 0.5) if n > 1 else 0.0
		var base_pos := Vector2(start_x + i * step, 34.0 + u * u * 19.0)
		var base_rot := u * (.038 if n>=9 else .098)

		var holder := Control.new()
		holder.position = base_pos
		holder.size = Vector2(_width, CARD_H)
		holder.pivot_offset = holder.size*.5
		holder.rotation = base_rot
		holder.z_index = i
		holder.mouse_default_cursor_shape = Control.CURSOR_POINTING_HAND if playable else Control.CURSOR_ARROW
		holder.gui_input.connect(_on_card_gui_input.bind(i))
		holder.mouse_entered.connect(func():
			_hovered_idx = i
			AudioDirector.play_sfx("hover", 1.0, 0.03, -6.0)
		)
		holder.mouse_exited.connect(func():
			if _hovered_idx == i: _hovered_idx = -1
		)
		add_child(holder)

		var shadow := _CardShadow.new()
		shadow.extent = holder.size
		holder.add_child(shadow)
		var vp := SubViewport.new()
		vp.size = Vector2i(300,420)
		vp.transparent_bg = true
		vp.use_hdr_2d = true
		vp.disable_3d = true
		vp.render_target_update_mode = SubViewport.UPDATE_ONCE
		holder.add_child(vp)
		var face := _CardFace.new()
		face.w = _width*2.
		vp.add_child(face)
		var view := InkTheme.texture_at(holder,Rect2((_width-CARD_W)*.5,0,CARD_W,CARD_H),vp.get_texture())
		view.stretch_mode = TextureRect.STRETCH_SCALE
		var smat := ShaderMaterial.new()
		smat.shader = FOIL
		smat.set_shader_parameter("inset",(CARD_W-_width)/300.)
		view.material = smat
		_card_nodes.append({"idx":i,"holder":holder,"mat":smat,"face":face,"id":raw_id,"base_pos":base_pos,"base_rot":base_rot,
			"playable":playable,"pos":base_pos,"rot":base_rot,"scale":1.0,"shadow":shadow,"tilt":Vector2.ZERO})
		_set_face(_card_nodes[i], cdef, cost, trim, is_upg or rarity in ["rare","special"])

func _set_face(cn: Dictionary, card: Dictionary, cost: int, trim: Color, foil: bool) -> void:
	var face: _CardFace = cn.face
	face.cost = cost
	face.card = card
	face.art = DataDB.card_texture(cn.id)
	face.playable = cn.playable
	face.trim = trim
	cn.mat.set_shader_parameter("foil",.84 if foil else .31)
	cn.mat.set_shader_parameter("foil_color",trim.lightened(.37))
	face.queue_redraw()
	face.get_viewport().render_target_update_mode = SubViewport.UPDATE_ONCE

class _CardShadow extends Node2D:
	var extent: Vector2
	func _draw() -> void:
		for i in 7:
			draw_rect(Rect2(Vector2(2,3),extent-Vector2(4,4)).grow(i*1.1),Color(.025,.018,.012,.11))

class _CardFace extends Node2D:
	var w: float
	var cost: int
	var card: Dictionary
	var art: Texture2D
	var trim: Color
	var playable: bool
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

func _on_card_gui_input(ev: InputEvent, idx: int) -> void:
	if idx < 0 or idx >= _card_nodes.size():
		return
	var playable := bool(_card_nodes[idx]["playable"])
	if ev is InputEventMouseButton and ev.button_index == MOUSE_BUTTON_LEFT:
		var holder: Control = _card_nodes[idx].holder
		var at := InkDepth.between(holder, self, ev.position)
		if ev.pressed:
			if not playable:
				AudioDirector.play_sfx("repel", 0.75, 0.02, -4.0)
				return
			_drag_idx = idx
			_drag_pos = at
		else:
			if _drag_idx == idx:
				var end_pos := at
				_drag_idx = -1
				_aim_layer.active = false
				_aim_layer.queue_redraw()
				if end_pos.y < -35.0 or end_pos.distance_to(_drag_pos) < 14.0:
					_trigger_card_click(idx)
					if _armed_idx == idx and reel_at.is_valid():
						var reel := int(reel_at.call(get_global_transform_with_canvas() * end_pos))
						if reel >= 0: resolve_armed_on_reel(reel)

func _trigger_card_click(idx: int) -> void:
	var hand: Array = _state.get("hand", [])
	if idx < 0 or idx >= hand.size():
		return
	var raw_id := str(hand[idx])
	var cid := DataDB.base_card_id(raw_id)
	var cdef: Dictionary = DataDB.cards.get(raw_id, {})
	var target_kind := str(cdef.get("targetType", "none"))
	var origin := _card_center_viewport(idx)

	if cid == "gather":
		_show_gather_popup(idx)
		return
	if target_kind == "single_reel":
		var legal: Array = []
		var reels: Array = _state.get("reels", [])
		for ri in range(reels.size()):
			if ShanhaiEvaluator.is_available(reels[ri]):
				legal.append(ri)
		_armed_idx = idx
		arm_changed.emit(true, legal)
		return
	cancel_arm()
	card_play_requested.emit(idx, {}, origin)

func _show_gather_popup(idx: int) -> void:
	_clear_popup()
	var box := VBoxContainer.new()
	box.add_theme_constant_override("separation", 8)
	var ttl := Label.new()
	ttl.text = "聚意 · 择一增益"
	InkTheme.apply_label(ttl, 18, InkTheme.AMBER_HI, "serif")
	box.add_child(ttl)
	var row := HBoxContainer.new()
	row.add_theme_constant_override("separation", 10)
	for choice in ["attack", "shield"]:
		var proj := ShanhaiCombatReducer.project_card(_state, {"type": "card", "index": idx, "choice": choice})
		var res: Dictionary = proj["result"]
		var btn := Button.new()
		btn.text = ("聚攻 → %d" % int(res.get("damage", 0))) if choice == "attack" else ("聚盾 → %d" % int(res.get("shield", 0)))
		InkTheme.style_button(btn, "primary" if choice == "attack" else "secondary", 16)
		var ch: String = str(choice)
		btn.pressed.connect(func():
			var o := _card_center_viewport(idx)
			cancel_arm()
			card_play_requested.emit(idx, {"choice": ch}, o)
		)
		row.add_child(btn)
	box.add_child(row)
	_open_popup_at(box, _card_nodes[idx]["base_pos"].x)

func _show_nudge_popup(idx: int, reel_idx: int) -> void:
	_clear_popup()
	var box := VBoxContainer.new()
	box.add_theme_constant_override("separation", 8)
	var ttl := Label.new()
	ttl.text = "拨动 " + str(DataDB.axis_names.get(str(_state["reels"][reel_idx]["axis"]), ""))
	InkTheme.apply_label(ttl, 18, InkTheme.AMBER_HI, "serif")
	box.add_child(ttl)
	var row := HBoxContainer.new()
	row.add_theme_constant_override("separation", 10)
	var dirs := [-2,-1,1,2] if str(_state["hand"][idx]).ends_with("+") else [-1,1]
	for dir_v in dirs:
		var proj := ShanhaiCombatReducer.project_card(_state, {"type": "card", "index": idx, "reel": reel_idx, "direction": dir_v})
		var res: Dictionary = proj["result"]
		var btn := Button.new()
		btn.text = ("%s  攻%d 盾%d" % [("上" if dir_v < 0 else "下")+str(absi(dir_v))+"格", int(res.get("damage", 0)), int(res.get("shield", 0))])
		InkTheme.style_button(btn, "secondary", 15)
		var d: int = int(dir_v)
		btn.pressed.connect(func():
			var o := _card_center_viewport(idx)
			cancel_arm()
			card_play_requested.emit(idx, {"reel": reel_idx, "direction": d}, o)
		)
		row.add_child(btn)
	box.add_child(row)
	_open_popup_at(box, _card_nodes[idx]["base_pos"].x)

func _show_pick_popup(idx: int, reel_idx: int) -> void:
	_clear_popup()
	var box := VBoxContainer.new()
	box.add_theme_constant_override("separation", 6)
	var ttl := Label.new()
	ttl.text = "偷天换日 · 择格"
	InkTheme.apply_label(ttl, 18, InkTheme.AMBER_HI, "serif")
	box.add_child(ttl)
	var grid := GridContainer.new()
	grid.columns = 3
	grid.add_theme_constant_override("h_separation", 8)
	grid.add_theme_constant_override("v_separation", 8)
	var slots: Array = _state["reels"][reel_idx]["slots"]
	for si in range(slots.size()):
		if int(slots[si].get("tempDisabledTurns", 0)) > 0:
			continue
		var pname := str(DataDB.parts.get(str(slots[si]["partId"]), {}).get("name", ""))
		var proj := ShanhaiCombatReducer.project_card(_state, {"type": "card", "index": idx, "reel": reel_idx, "slot": si})
		var res: Dictionary = proj["result"]
		var btn := Button.new()
		btn.text = "%s\n攻%d 盾%d" % [pname, int(res.get("damage", 0)), int(res.get("shield", 0))]
		InkTheme.style_button(btn, "dark", 14)
		var s_val := si
		btn.pressed.connect(func():
			var o := _card_center_viewport(idx)
			cancel_arm()
			card_play_requested.emit(idx, {"reel": reel_idx, "slot": s_val}, o)
		)
		grid.add_child(btn)
	box.add_child(grid)
	_open_popup_at(box, _card_nodes[idx]["base_pos"].x)

func _clear_popup() -> void:
	for c in _popup.get_children():
		c.queue_free()

func _open_popup_at(content: Control, x_hint: float) -> void:
	_popup.add_child(content)
	_popup.visible = true
	_popup_active = true
	_popup.reset_size()
	_popup.position = Vector2(clampf(x_hint-80.,12.,maxf(12,FAN_W-_popup.size.x-6.)), -_popup.size.y-6.)

func highlight_card_for_shot(idx: int) -> void:
	_forced = idx

func _process(delta: float) -> void:
	_time += delta
	var mpos := get_local_mouse_position()
	var hover := _forced if _forced>=0 else (_drag_idx if _drag_idx>=0 else _hovered_idx)
	for i in range(_card_nodes.size()):
		var cn: Dictionary = _card_nodes[i]
		var bp: Vector2 = cn["base_pos"]
		var brot: float = cn["base_rot"]
		var is_hov := (i == hover or i == _armed_idx)
		var part_x := 0.0
		if hover >= 0 and i != hover:
			var dist := i - hover
			var span := hover if dist<0 else _card_nodes.size()-1-hover
			var clearance := 10. if _width<150 else 18.
			part_x = signf(dist)*clearance*(1.-float(absi(dist)-1)/span)
		var target_pos := bp + Vector2(part_x,0)
		if is_hov:
			target_pos.y = 17.
		target_pos.x = clampf(target_pos.x,8.,FAN_W-_width-8.)
		var target_rot := 0.0 if is_hov else brot
		var target_sc := 1.13 if is_hov else 1.0

		var t := minf(1.0, delta * 15.0)
		cn["pos"] = (cn["pos"] as Vector2).lerp(target_pos, t)
		cn["rot"] = lerpf(float(cn["rot"]), target_rot, t)
		cn["scale"] = lerpf(float(cn["scale"]), target_sc, t)
		var h: Control = cn["holder"]
		h.position = cn["pos"]
		h.rotation = cn["rot"]
		h.scale = Vector2.ONE * float(cn["scale"])
		h.z_index = 26 if i==hover else (25 if is_hov else i)
		var shadow: Node2D = cn["shadow"]
		shadow.position = shadow.position.lerp(Vector2(9,11) if is_hov else Vector2(3,4),t)
		shadow.scale = shadow.scale.lerp(Vector2(1.04,1.04) if is_hov else Vector2.ONE,t)

		var mat: ShaderMaterial = cn["mat"]
		mat.set_shader_parameter("time_sec", _time)
		var rel := (mpos-h.position-h.size*.5)/(h.size*.5)
		if _forced>=0: rel = Vector2(.66,-.52)
		cn.tilt = (cn.tilt as Vector2).lerp(rel.clamp(-Vector2.ONE,Vector2.ONE) if is_hov else Vector2.ZERO,t)
		mat.set_shader_parameter("tilt",cn.tilt)

	if _drag_idx >= 0 and _drag_idx < _card_nodes.size():
		var start := InkDepth.between(_card_nodes[_drag_idx].holder, self, Vector2(_width*.5,24))
		_aim_layer.active = true
		_aim_layer.from_pt = start
		_aim_layer.to_pt = mpos
		_aim_layer.queue_redraw()

class _AimCurveLayer extends Node2D:
	var active: bool = false
	var from_pt: Vector2 = Vector2.ZERO
	var to_pt: Vector2 = Vector2.ZERO
	func _draw() -> void:
		if not active or from_pt.distance_to(to_pt) < 28.0:
			return
		var mid := (from_pt + to_pt) * 0.5 + Vector2(0, -110.0)
		var pts := PackedVector2Array()
		for i in range(19):
			var u := float(i) / 18.0
			pts.append((1.0 - u) * (1.0 - u) * from_pt + 2.0 * (1.0 - u) * u * mid + u * u * to_pt)
		for i in range(1,pts.size()):
			var t := float(i)/pts.size()
			var n := (pts[i]-pts[i-1]).normalized().orthogonal()
			var w := 4.+15.*sin(t*PI)
			draw_line(pts[i-1],pts[i],InkTheme.INK_CORE,w+5,true)
			draw_line(pts[i-1],pts[i],InkTheme.CINNABAR,w,true)
			if i%4: draw_line(pts[i-1]+n*w*.24,pts[i]+n*w*.33,InkTheme.PAPER_WARM,1.7)
			if i%3: draw_line(pts[i-1]-n*(w*.7+4),pts[i]-n*w*.71,InkTheme.CINNABAR,2.5)
		var dir := (to_pt-pts[-3]).normalized()
		for k in 2:
			var back := to_pt-dir*(39-k*6)
			var side := dir.orthogonal()*(21-k*6)
			draw_colored_polygon(PackedVector2Array([to_pt-dir*k*5,back+side,back+dir*9,back-side]),InkTheme.INK_CORE if k==0 else InkTheme.CINNABAR)
