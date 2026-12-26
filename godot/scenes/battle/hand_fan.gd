class_name HandFan
extends Control

## The hit box only covers opaque card stock, even when the twelve-card fan is full.

signal card_play_requested(index: int, params: Dictionary, origin_viewport: Vector2)
signal arm_changed(armed: bool, legal_reels: Array)

const FAN_W := 1470.0
const FAN_H := 282.0
const CARD_W := 150.0
const CARD_H := 210.0

var _quality := 0
var _card_nodes: Array = [] # Array of Dictionary
var _state: Dictionary = {}
var _hovered_idx: int = -1
var _armed_idx: int = -1
var _drag_idx: int = -1
var _drag_pos: Vector2 = Vector2.ZERO
var _aim_layer: _AimCurveLayer
var _popup: PanelContainer
var _popup_active: bool = false
var _forced := -1
var reel_at: Callable
var reel_center: Callable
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
	if _armed_idx < 0 or reel_idx < 0 or reel_idx >= _state.reels.size() or not ShanhaiEvaluator.is_available(_state.reels[reel_idx]):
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
		var cost := ShanhaiControls.card_cost(_state, i)
		var can_stitch := (phase == "initial" and str(_state.get("enemyId", "")) == "xingtian" and DataDB.base_card_id(raw_id) == "repair" and int(_state["reels"][0]["brokenTurns"]) > 0)
		var playable := (energy >= cost and (phase == "modify" or can_stitch))
		var options := {"hand":true,"cost_override":cost,"interactive":playable,"playable":playable,"quality":_quality}
		if i < _card_nodes.size():
			var cn: Dictionary = _card_nodes[i]
			if cn.id == raw_id and cn.face.cost == cost and cn.face.playable == playable: continue
			cn.id = raw_id
			cn.playable = playable
			cn.holder.setup(raw_id,options)
			continue

		var u := (float(i) - float(n - 1) * 0.5) / maxf(1.0, float(n - 1) * 0.5) if n > 1 else 0.0
		var base_pos := Vector2(start_x + i * step, 34.0 + u * u * 19.0)
		var base_rot := u * (.038 if n>=9 else .098)

		var holder := InkCardWidget.new()
		holder.position = base_pos
		holder.size = Vector2(_width, CARD_H)
		holder.pivot_offset = holder.size*.5
		holder.rotation = base_rot
		holder.z_index = i
		holder.setup(raw_id,options)
		holder.gui_input.connect(_on_card_gui_input.bind(i))
		holder.mouse_entered.connect(func():
			_hovered_idx = i
			AudioDirector.play_sfx("hover", 1.0, 0.03, -6.0)
		)
		holder.mouse_exited.connect(func():
			if _hovered_idx == i: _hovered_idx = -1
		)
		add_child(holder)

		_card_nodes.append({"holder":holder,"mat":holder.mat,"face":holder.face,"id":raw_id,"base_pos":base_pos,"base_rot":base_rot,
			"playable":playable,"pos":base_pos,"rot":base_rot,"scale":1.0,"shadow":holder.shadow})

func set_depth_quality(level: int) -> void:
	_quality = level
	for cn in _card_nodes: cn.holder.set_depth_quality(level)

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

	if _popup_active: cancel_arm()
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
	var dirs := [-2,-1,1,2] if str(_state.hand[idx]).ends_with("+") else [-1,1]
	_show_parts(idx,reel_idx,dirs)

func _show_pick_popup(idx: int, reel_idx: int) -> void:
	_show_parts(idx,reel_idx,[])

static func prediction_badges(before: Dictionary, after: Dictionary) -> Array[String]:
	var badges: Array[String] = []
	var form: Dictionary = after.formation
	var old: Dictionary = before.formation
	if form.kind == "spirit" and form.recipeId != old.get("recipeId",""):
		badges.append("可成真灵·" + form.name + "!")
	elif form.kind in ["pure","cycle"] and (old.kind != form.kind or old.get("pure") != form.get("pure")):
		badges.append("可成" + form.name)
	if after.clash.interrupted and not before.clash.interrupted:
		badges.append("触发双克破招!")
	if after.clash.advantage.size() > before.clash.advantage.size():
		badges.append("命中相克 ×1.4")
	return badges

func _show_parts(idx: int, reel_idx: int, dirs: Array) -> void:
	_clear_popup()
	var box := VBoxContainer.new()
	box.add_theme_constant_override("separation", 8)
	var title := Label.new()
	var reel: Dictionary = _state.reels[reel_idx]
	title.text = "%s · %s轴" % [DataDB.cards[_state.hand[idx]].name, DataDB.axis_names[reel.axis]]
	title.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	InkTheme.apply_label(title, 18, InkTheme.AMBER_HI, "serif")
	box.add_child(title)
	var grid := GridContainer.new()
	grid.add_theme_constant_override("h_separation", 12)
	grid.add_theme_constant_override("v_separation", 10)
	var slots: Array = reel.slots
	var base := ShanhaiResolution.preview(_state)
	for n in (range(slots.size()) if dirs.is_empty() else dirs):
		var pick := dirs.is_empty()
		var target := int(n) if pick else posmod(int(reel.currentIndex)+int(n),slots.size())
		var slot: Dictionary = slots[target]
		if pick and slot.get("tempDisabledTurns",0) > 0: continue
		var params := {"reel":reel_idx, "slot" if pick else "direction":n}
		var proj := ShanhaiCombatReducer.project_card(_state,{"type":"card","index":idx}.merged(params))
		var result: Dictionary = proj.result
		var header := "第 %d 格" % (target+1) if pick else ("▲ 上" if n < 0 else "▼ 下") + " %d 格" % absi(n)
		if not proj.changed: header += " · 不可选"
		var options := {"axis":reel.axis, "slot":slot, "target_idx":target, "header_text":header,
			"compact":true, "quality":_quality, "interactive":proj.changed, "badges":prediction_badges(base,result),
			"total_atk":result.damage, "total_shd":result.shield,
			"delta_atk":result.damage-base.damage, "delta_shd":result.shield-base.shield}
		var tile := InkPartTile.new()
		tile.setup(slot.partId,options)
		if proj.changed: tile.pressed.connect(_choose_part.bind(idx,params))
		else: tile.modulate = Color(.72,.72,.72)
		grid.add_child(tile)
	var count := grid.get_child_count()
	grid.columns = 3 if count in [5,6] else mini(4,maxi(1,count))
	if count > 8:
		var scroll := ScrollContainer.new()
		scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
		scroll.custom_minimum_size = Vector2(816,496)
		scroll.add_child(grid)
		box.add_child(scroll)
	else:
		box.add_child(grid)
	_open_popup_at(box, _card_nodes[idx].base_pos.x, reel_idx)

func _choose_part(idx: int, params: Dictionary) -> void:
	var origin := _card_center_viewport(idx)
	cancel_arm()
	card_play_requested.emit(idx, params, origin)

func _clear_popup() -> void:
	for c in _popup.get_children():
		_popup.remove_child(c)
		c.queue_free()

func _open_popup_at(content: Control, x_hint: float, reel_idx := -1) -> void:
	move_child(_popup,-1)
	_popup.add_child(content)
	_popup.show()
	_popup_active = true
	_popup.reset_size()
	var extent := _popup.size
	var pos := Vector2(x_hint-80.,-extent.y-6.)
	if reel_idx >= 0 and reel_center.is_valid():
		var center: Vector2 = get_global_transform_with_canvas().affine_inverse() * reel_center.call(reel_idx)
		pos.x = center.x-extent.x*.5
		pos.y = center.y+76 if center.y+global_position.y+extent.y+88 < 1080 else center.y-extent.y-14
	_popup.global_position = (global_position+pos).clamp(Vector2(12,12),Vector2(1908,1068)-extent)

func highlight_card_for_shot(idx: int) -> void:
	_forced = idx

func _process(delta: float) -> void:
	var mpos := get_local_mouse_position()
	var hover := _forced if _forced>=0 else (_drag_idx if _drag_idx>=0 else _hovered_idx)
	var focus := hover if hover>=0 else _armed_idx
	for i in range(_card_nodes.size()):
		var cn: Dictionary = _card_nodes[i]
		var bp: Vector2 = cn["base_pos"]
		var brot: float = cn["base_rot"]
		var is_hov := i == focus
		# Move each side as a group. Tapering the offset squeezed adjacent hit boxes in a full hand.
		var part_x := signf(i-focus)*(_width*.065+4.) if focus>=0 else 0.
		var target_pos := bp + Vector2(part_x,0)
		if is_hov: target_pos.y = 17.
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
		h.z_index = 26 if is_hov else i
		var rel := h.get_local_mouse_position()*2./h.size-Vector2.ONE
		if _forced >= 0: rel = Vector2(.9,-.72)
		cn.holder.update_tilt(delta,is_hov,rel,i*1.37)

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
