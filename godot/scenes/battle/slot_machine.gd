class_name SlotMachine
extends Control

signal spin_requested
signal lock_toggled(reel_idx: int)
signal reel_clicked(reel_idx: int)
signal guide_requested
signal machine_info_requested
signal drum_stopped(reel_idx: int)
signal depth_quality_changed(level: int)

const WINDOW := Rect2(267,59,1326,210)
const PITCH := 110.0
const GAP := 28.0
const BRASS := Color("#D4A761")
const DARK := Color("#141512")
const BLIND_RULE := "帝江 · 混沌蔽目：妖雾遮轮，出击后显形（可辨五行微光）"
var _state: Dictionary
var _drums: Array[Dictionary] = []
var _machine: Button
var _guide: Button
var _name: Label
var _energy: Label
var _nails: Label
var _spins: Label
var _wheel: TextureRect
var _marquee: Label
var _rule_strip: Label
var _foe := ""
var _day := false
var _flip := 0.
var _reverse := false
var _verdict := ""
var _law_progress := 0.
var _fox_axis := -1
var _alarm := 0.
var _impact_drop := 0.
var _rest_y := 0.
var _dynamic_seals := false
var _tag_skin := InkTheme.box(Color("#392720F7"),BRASS,2,6,2,DARK,0,0)
var _hot_skin := InkTheme.box(Color("#87281CF7"),InkTheme.AMBER_HI,2,6,3,DARK,0,0)
var _amber_skin := InkTheme.box(Color("#EDAC39"),InkTheme.IVORY,2,7,4,DARK,0,0)
var _ornament: Node2D
var _lever: Control
var _ball := InkTheme.fitting(3)
var _face := InkTheme.fitting(2)
var _clock := 0.0
var _pull := 0.0
var _velocity := 0.0
var _dragging := false
var _start := Vector2.ZERO
var _moved := false
var _ratchet := 0
var _armed := false
var _legal: Array
var _spinning := false
var can_preview: Callable
var _hover_index := -1
var _hover_time := 0.
var _detail := InkPartTile.new()
var _jackpot := false
var _flash := 0.0
var _sparks: Array[Dictionary] = []
var _spin_speed := 1.0
var _spin_time := 0.0
var _socket := InkTheme.box(Color("#0D1516"),BRASS,2,8,0,BRASS,0,0)
var _key_faces: Array[StyleBoxTexture] = []
var depth_profile: Dictionary = {}
var _machine_id := ""
var _quality := 0
var _depth_active := false
var _metal: ShaderMaterial
var _bronze: ShaderMaterial
var _atlas: Texture2D
var _rear := Node2D.new()
var _front := Node2D.new()
var _arm: Node2D
var _bearing: InkSpriteStack
var _stacks: Array[InkSpriteStack] = []
var _view := Vector2.ZERO
var _projected := Vector2.ZERO
var _pulse := 0.0
var _arm_pull := -1.0

func _ready() -> void:
	for tint: Color in [Color("#237767"),Color("#DD831C")]:
		for face: Color in [tint,tint.lightened(.12)]:
			_key_faces.append(InkTheme.box(face,BRASS,2,9,0,BRASS,0,0))
	size = Vector2(1860,342)
	custom_minimum_size = size
	var steel := ColorRect.new()
	steel.size = size
	steel.mouse_filter = MOUSE_FILTER_IGNORE
	_metal = ShaderMaterial.new()
	_metal.shader = preload("res://shaders/cabinet_metal.gdshader")
	steel.material = _metal
	add_child(steel)
	InkTheme.lacquer(self,Rect2(255,48,1350,231),Color("#0D1111"))
	InkTheme.lacquer(self,Rect2(29,55,200,259),Color("#172524"))
	InkTheme.lacquer(self,Rect2(1628,53,201,263),Color("#1D2825"))
	_rear.name = "RearHardware"
	add_child(_rear)
	_machine = _button(Rect2(35,60,188,76))
	_machine.pressed.connect(func(): machine_info_requested.emit())
	_name = InkTheme.label_at(self,Rect2(36,73,186,50),"",28,InkTheme.AMBER_HI,"brush",3)
	_energy = InkTheme.label_at(self,Rect2(40,136,179,34),"",22,InkTheme.JADE_HI,"bold",2)
	_nails = InkTheme.label_at(self,Rect2(32,202,194,39),"",19)
	_guide = Button.new()
	_guide.position = Vector2(43,253)
	_guide.size = Vector2(172,45)
	_guide.text = "古方 · 真灵图谱"
	InkTheme.style_button(_guide,"dark",17)
	_guide.pressed.connect(func(): guide_requested.emit())
	add_child(_guide)
	_wheel = InkTheme.texture_at(self,Rect2(1638,84,101,101),null)
	_wheel.pivot_offset = _wheel.size*.5
	_spins = InkTheme.label_at(self,Rect2(1631,195,116,38),"",20,InkTheme.AMBER_HI,"bold",3)
	InkTheme.label_at(self,Rect2(1631,253,194,46),"下拉 / 空格转轮",17)
	_lever = _button(Rect2(1735,53,101,202))
	_lever.gui_input.connect(_lever_input)
	_ornament = Node2D.new()
	_ornament.draw.connect(_draw_hardware)
	add_child(_ornament)
	_front.name = "FrontHardware"
	_front.draw.connect(_draw_mechanisms)
	add_child(_front)
	_rule_strip = InkTheme.label_at(self,Rect2(166,5,534,39),"",18,InkTheme.IVORY,"bold",2)
	_rule_strip.add_theme_stylebox_override("normal",_tag_skin)
	_rule_strip.hide()
	_marquee = InkTheme.label_at(self,Rect2(747,1,366,52),"",24,InkTheme.IVORY,"serif",4)
	_marquee.text_overrun_behavior = TextServer.OVERRUN_TRIM_ELLIPSIS
	_marquee.clip_text = true
	_detail.z_index = 34
	_detail.mouse_filter = MOUSE_FILTER_IGNORE
	_detail.hide()
	add_child(_detail)

func _button(rect: Rect2) -> Button:
	var hit := Button.new()
	hit.position = rect.position
	hit.size = rect.size
	hit.focus_mode = FOCUS_NONE
	hit.mouse_default_cursor_shape = CURSOR_POINTING_HAND
	for mode in ["normal","hover","pressed","focus","disabled"]:
		hit.add_theme_stylebox_override(mode,StyleBoxEmpty.new())
	add_child(hit)
	return hit

func _lever_input(ev: InputEvent) -> void:
	if ev is InputEventMouseButton and ev.button_index == MOUSE_BUTTON_LEFT:
		if ev.pressed:
			if _spinning or not ShanhaiControls.can_spin(_state): return
			_dragging = true
			_moved = false
			_start = ev.position
			_ratchet = 0
			_velocity = 0
		elif _dragging:
			_dragging = false
			if not _moved or _pull >= .94:
				_pull = 1.0
				spin_requested.emit()
			_velocity = -1.25
	elif ev is InputEventMouseMotion and _dragging:
		var drag: Vector2 = ev.position - _start
		_moved = _moved or drag.length() > 6
		_pull = clampf(drag.y / 127.0,0,1)
		var tooth := floori(_pull * 6)
		if tooth != _ratchet:
			_ratchet = tooth
			AudioDirector.play_sfx("tooth",.85+.057*tooth,.015,-3)

func update_state(state: Dictionary, preview: Dictionary = {}) -> void:
	_reset_detail()
	var same: bool = _foe == state.enemyId
	_state = state
	_foe = state.enemyId
	var mid := str(state.get("machineId","bronze"))
	_name.text = str(DataDB.machines.get(mid,{}).get("name","青铜造化轮"))
	_wheel.texture = DataDB.wheel_texture(mid)
	_energy.text = "灵气   %d / %d" % [state["energy"],state.get("maxEnergy",DataDB.rules["energy"])]
	_nails.text = "锁魂钉   %d 枚" % int(state.get("freeLocks",0))
	_spins.text = "免费转轮" if state["spell"].get("freeSpin",false) else "余转 %d 次" % int(state["spinsLeft"])
	_lever.mouse_default_cursor_shape = CURSOR_POINTING_HAND if ShanhaiControls.can_spin(state) else CURSOR_FORBIDDEN
	var form: Dictionary = preview.get("formation",{})
	var kind := str(form.get("kind",""))
	var prefix := str({"spirit":"真灵","custom":"新种","pure":"纯血","cycle":"相生","mixed":"混成","pair":"同源"}.get(kind,"造化"))
	var title := str(form.get("name","拨杆启轮"))
	var message := title if prefix == title else prefix+"  ·  "+title
	_jackpot = kind in ["spirit","pure"]
	if _jackpot and _marquee.text != message:
		_flash = 1.3
	_marquee.text = message
	var axes: Array[int] = []
	var reels: Array = state["reels"]
	for i in reels.size():
		if reels[i].get("unlocked",false): axes.append(i)
	var changed := mid != _machine_id
	_machine_id = mid
	if axes != _drums.map(func(d: Dictionary): return d.index):
		_rebuild(axes)
		changed = true
	for drum in _drums:
		var r: Dictionary = reels[drum.index]
		drum.strip.captive = state.get("captive",{})
		var content := [r.slots, r.get("brokenTurns",0), r.get("tempWildThisTurn",false),drum.strip.captive.keys()]
		if content != drum.get("content",[]):
			drum.content = content.duplicate(true)
			drum.row = -999
		drum.reel = r
		drum.strip.reel = r
		drum.stop = int(r["currentIndex"])
		drum.pin = 1.0 if r["locked"] else 0.0
		_veil(drum,r.get("blinded",false),same)
		var broken: bool = _foe == "xingtian" and drum.index == 0 and r.brokenTurns > 0
		if broken != drum.damaged: set_axis_damaged(drum.index,broken,same)
		drum.mat.set_shader_parameter("heat",.5 if int(state.get("rerollsThisTurn",0))>=3 else 0.0)
		_scroll(drum,drum.stop,0)
	if changed: _rebuild_cabinet_depth()
	elif _depth_active: _animate_depth()
	_update_mechanisms(form,preview)
	_ornament.queue_redraw()

func _rebuild(axes: Array[int]) -> void:
	_hover_drum(-1)
	for d in _drums:
		for node in [d.vp,d.window,d.hit,d.key]: node.queue_free()
	_drums.clear()
	var width := floorf((WINDOW.size.x-GAP*(axes.size()-1))/maxi(axes.size(),1))
	for di in axes.size():
		var index: int = axes[di]
		var origin := WINDOW.position + Vector2(di*(width+GAP),0)
		var rect := Rect2(origin,Vector2(width,WINDOW.size.y))
		var vp := SubViewport.new()
		vp.disable_3d = true
		vp.use_hdr_2d = true
		vp.size = Vector2i(int(width*2),int(5*PITCH*2))
		vp.render_target_update_mode = SubViewport.UPDATE_ONCE
		add_child(vp)
		var strip := _Strip.new()
		strip.scale = Vector2(2,2)
		strip.w = width
		vp.add_child(strip)
		var window := InkTheme.texture_at(self,rect,vp.get_texture())
		window.pivot_offset = rect.size*.5
		window.stretch_mode = TextureRect.STRETCH_SCALE
		var mat := ShaderMaterial.new()
		mat.shader = preload("res://shaders/reel_cylinder.gdshader")
		window.material = mat
		var hit := _button(rect)
		hit.mouse_entered.connect(_hover_drum.bind(di))
		hit.mouse_exited.connect(_hover_drum.bind(-1))
		hit.pressed.connect(func():
			if not _armed: lock_toggled.emit(index)
			elif _legal.has(index): reel_clicked.emit(index))
		var key := _button(Rect2(origin.x+width*.5-56,281,112,47))
		key.mouse_entered.connect(_ornament.queue_redraw)
		key.mouse_exited.connect(_ornament.queue_redraw)
		key.button_down.connect(_ornament.queue_redraw)
		key.button_up.connect(_ornament.queue_redraw)
		key.pressed.connect(func(): lock_toggled.emit(index))
		_drums.append({"index":index,"rect":rect,"vp":vp,"window":window,"mat":mat,"strip":strip,"hit":hit,"key":key,
			"roll":0.0,"angle":0.0,"speed":0.0,"drop":0.0,"pin":0.0,"damaged":false,"shock":0.,
			"blind":0.,"seal":"","warning":"","captive":""})
	move_child(_ornament,-1)
	move_child(_front,-1)
	move_child(_rule_strip,-1)
	move_child(_marquee,-1)

func _hover_drum(index: int) -> void:
	_hover_index = index
	_reset_detail()

func _reset_detail() -> void:
	_hover_time = 0.
	_detail.hide()

func _step_hover(dt: float) -> void:
	if _hover_index < 0: return
	var d := _drums[_hover_index]
	if _spinning or _dragging or _armed or d.blind > 0. or d.reel.get("blinded",false) or (can_preview.is_valid() and not can_preview.call()):
		_reset_detail()
		return
	if _detail.visible: return
	_hover_time += dt
	if _hover_time < .22: return
	var slot: Dictionary = d.reel.slots[d.stop]
	_detail.setup(slot.partId,{"slot":slot,"reel":d.reel,"axis":d.reel.axis,"detail":true,"interactive":false,"quality":_quality})
	var center: float = d.rect.get_center().x
	var x := minf(center-_detail.size.x*.5,1560.-_detail.size.x)
	var above_seals := x < 1230. and x+_detail.size.x > 625.
	_detail.position = Vector2(x,(-98. if above_seals else -12.)-_detail.size.y)
	_detail.show()

func set_depth_quality(level: int) -> void:
	if level == _quality:
		for d in _drums: d.mat.set_shader_parameter("blind_quality",_fog_level())
		return
	_quality = level
	if is_node_ready() and not _machine_id.is_empty(): _rebuild_cabinet_depth()

func _stack(parent: Node2D, id: String, at: Vector2, tiles := 1) -> InkSpriteStack:
	var part := InkSpriteStack.new()
	part.position = at
	part.material = _bronze
	part.configure(_atlas, depth_profile, id, _quality, tiles)
	parent.add_child(part)
	_stacks.append(part)
	return part

func _rebuild_cabinet_depth() -> void:
	_stacks.clear()
	_front.queue_redraw()
	for holder in [_rear, _front]:
		for child in holder.get_children(): child.free()
	depth_profile = DataDB.depth_profile("machine", _machine_id) if _machine_id == "bronze" else {}
	_atlas = DataDB.depth_texture(str(depth_profile.get("atlas", ""))) if _quality > 0 else null
	_depth_active = InkSpriteStack.valid_atlas(depth_profile, _atlas)
	_metal.set_shader_parameter("depth_strength", 1.0 if _depth_active else 0.0)
	_ornament.queue_redraw()
	depth_quality_changed.emit(_quality if _depth_active else 0)
	for d in _drums:
		d.mat.set_shader_parameter("blind_quality",_fog_level())
		d.mat.set_shader_parameter("blur_samples", int(depth_profile.blurSamples[_quality-1]) if _depth_active else 11)
		d.mat.set_shader_parameter("recess_strength", depth_profile.recess[_quality-1] if _depth_active else 0.0)
		d.mat.set_shader_parameter("cylinder_depth", depth_profile.cylinderDepth if _depth_active else 0.0)
		d.mat.set_shader_parameter("stop_kick", 0.0)
		d.mat.set_shader_parameter("view_offset", Vector2.ZERO)
		d.kick = 0.0
		d.gears = []
		d.pin_stack = null
		d.caps = []
	if not _depth_active:
		_view = Vector2.ZERO
		_projected = Vector2.ZERO
		return
	if not _bronze:
		_bronze = ShaderMaterial.new()
		_bronze.shader = preload("res://shaders/bronze_stack.gdshader")
	for rail in depth_profile.rails:
		_stack(_rear, "rail", Vector2(rail[0], rail[1]), int(rail[2]))
	for x in depth_profile.cornerX:
		for y in depth_profile.cornerY: _stack(_front, "corner", Vector2(x, y))
	for x in depth_profile.maskX: _stack(_front, "mask", Vector2(x, 25))
	for d in _drums: _build_drum_depth(d)
	_bearing = _stack(_front, "bearing", Vector2(1782,160))
	_arm_pull = -1.0
	_arm = Node2D.new()
	_arm.draw.connect(_draw_lever.bind(_arm))
	_front.add_child(_arm)
	_update_projection(true)
	_animate_depth()

func _build_drum_depth(d: Dictionary) -> void:
	var r: Rect2 = d.rect
	for x in [r.position.x, r.end.x]:
		d.caps.append(_stack(_front, "cap", Vector2(x, r.get_center().y)))
	d.pin_stack = _stack(_front, "pin", Vector2(r.get_center().x, 0))
	if d == _drums[0]: return
	var x := r.position.x - GAP * .5
	for y in depth_profile.gearY:
		var dy := signf(r.get_center().y - y) * float(depth_profile.pinionSpacing)
		d.gears.append(_stack(_front, "gear", Vector2(x, y)))
		d.gears.append(_stack(_front, "pinion", Vector2(x, y + dy)))

func set_view_angles(yaw: float, pitch: float) -> void:
	if not _depth_active: return
	var limits := Vector2(deg_to_rad(depth_profile.maxYawDeg), deg_to_rad(depth_profile.maxPitchDeg))
	_view = Vector2(yaw, pitch).clamp(-limits, limits)
	_update_projection()

func reset_depth_pose() -> void:
	_view = Vector2.ZERO
	if _depth_active: _update_projection(true)

func _update_projection(force := false) -> void:
	var strength := float(depth_profile.strength[_quality-1])
	var next := InkDepth.project(1, _view.x, _view.y, strength)
	if not force and next.distance_squared_to(_projected) < .00000001: return
	_projected = next
	if _dynamic_seals or _foe == "zhuyin": _front.queue_redraw()
	for part in _stacks: part.set_projection(next)
	_metal.set_shader_parameter("view_offset", next * float(depth_profile.glassZ))
	for d in _drums: d.mat.set_shader_parameter("view_offset", next / d.rect.size)
	_arm.queue_redraw()

func _animate_depth() -> void:
	var recoil := sin(PI * _spin_time / .085) if _spinning and _spin_time < .085 else 0.0
	var pulse := maxf(0, 1.0 - (1.3 - _flash) / float(depth_profile.flashSeconds)) if _quality > 1 else 0.0
	if _pulse != pulse:
		_pulse = pulse
		_bronze.set_shader_parameter("flash_amount", pulse)
		_bronze.set_shader_parameter("warmth", pulse)
	_front.position.y = recoil * float(depth_profile.recoilPx) - pulse
	if _arm_pull != _pull:
		_arm_pull = _pull
		_bearing.set_spin_angle(_pull * PI * .5)
		_arm.queue_redraw()
	for d in _drums:
		var kick := float(d.drop) / 6.0 - recoil
		if d.kick != kick:
			d.kick = kick
			d.mat.set_shader_parameter("stop_kick", kick)
			for cap in d.caps: cap.position.y = WINDOW.get_center().y + depth_profile.capKickPx * kick
		d.pin_stack.visible = d.pin > 0 and not d.damaged
		if d.pin_stack.visible:
			d.pin_stack.position.y = WINDOW.position.y - 19.0 + d.pin * 35.0
			d.pin_stack.scale = Vector2.ONE * (1.0 + depth_profile.pinScale * (1.0 - d.pin))
		for i in d.gears.size():
			d.gears[i].set_spin_angle(d.angle if i%2 == 0 else -d.angle * depth_profile.gearRatio + .2)

func set_test_pose(pose: String, progress: float) -> void:
	if not SaveManager.test_no_save: return
	if pose == "lever":
		_dragging = progress > 0
		_pull = clampf(progress, 0, 1)
		_velocity = 0
		_ornament.queue_redraw()
		if _depth_active: _animate_depth()

func _scroll(d: Dictionary, position_in_slots: float, speed: float) -> void:
	var row := roundi(position_in_slots)
	if row != d.row:
		d.row = row
		d.strip.reel = d.reel
		d.strip.row = row
		d.strip.queue_redraw()
		d.vp.render_target_update_mode = SubViewport.UPDATE_ONCE
		if d.blind > 0.: _hint_color(d,row)
	if d.get("active",false):
		d.angle += (position_in_slots-float(d.roll))*TAU/8.
	d.roll = position_in_slots
	d.speed = speed
	d.mat.set_shader_parameter("offset",position_in_slots-row)
	d.mat.set_shader_parameter("velocity",speed)
	d.mat.set_shader_parameter("time_sec",_clock)

func set_card_target_mode(armed: bool, legal_reels: Array = []) -> void:
	_armed = armed
	if armed: _reset_detail()
	_legal = legal_reels
	_ornament.queue_redraw()
	for d in _drums:
		d.hit.mouse_default_cursor_shape = CURSOR_POINTING_HAND if not armed or _legal.has(d.index) else CURSOR_FORBIDDEN

func reel_at(viewport_pos: Vector2) -> int:
	for d in _drums:
		var hit: Control = d.hit
		var local := hit.get_global_transform_with_canvas().affine_inverse() * viewport_pos
		if Rect2(Vector2.ZERO, hit.size).has_point(local): return d.index
	return -1

func get_reel_center_viewport(idx: int) -> Vector2:
	for d in _drums:
		if idx == d.index: return get_global_transform_with_canvas() * d.rect.get_center()
	return get_global_transform_with_canvas() * (size * .5)

# Convert the HUD glass lip to the same world canvas as the beast sockets.
func get_reel_window_center_world(reel_idx: int) -> Vector2:
	return get_viewport().get_canvas_transform().affine_inverse() * get_reel_window_center_viewport(reel_idx)

func get_reel_window_center_viewport(reel_idx: int) -> Vector2:
	for d in _drums:
		if reel_idx == d.index:
			var window: Control = d.window
			var relief := _projected*float(depth_profile.get("glassZ",0.))
			return window.get_global_transform_with_canvas() * (window.size*.5 + relief)
	return get_global_transform_with_canvas() * (size*.5)

func get_reel_center_world(idx: int) -> Vector2:
	for d in _drums:
		if idx == d.index: return global_position + d.rect.get_center()
	return global_position + size*.5

func pulse_lock(idx: int, locked: bool) -> void:
	for d in _drums:
		if d.index != idx: continue
		var tw := d.hit.create_tween() as Tween
		tw.set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_IN if locked or not _depth_active else Tween.EASE_OUT)
		tw.tween_method(func(x: float): d.pin = x; _ornament.queue_redraw(),float(d.pin),1.0 if locked else 0.0,.135)
		if locked: tw.tween_callback(trigger_slip_sparks.bind(idx))

func trigger_slip_sparks(idx: int) -> void:
	var at := get_reel_center_world(idx)-global_position+Vector2(0,89)
	for i in 13:
		_sparks.append({"p":at,"v":Vector2.from_angle(-.25-i*.22)*(118+i%4*62),"age":0.0})

# Land events supply intermediate stops for multi-spin cards. On the last pass use the
# reducer's precise slot index (duplicate part ids may have different enchantments).
func play_spin_anim(reels: Array, suspense: int, speed: float, stops: Dictionary = {}) -> void:
	_reset_detail()
	AudioDirector.play_sfx("spin")
	_spin_time = 0
	_spin_speed = speed
	_spinning = true
	var stagger := 0.0
	for d in _drums:
		d.active = reels.has(d.index)
		if not d.active: continue
		var n: int = d.reel["slots"].size()
		d.start = float(d.stop)
		d.stop = int(stops.get(d.index,d.stop))
		if d.index == suspense: stagger += .19
		d.brake = .53+stagger
		stagger += .07
		d.travel = n*maxi(1,ceili(float(d.brake)*15./n))+posmod(int(d.start)-d.stop,n)
	while _spinning and is_inside_tree():
		await get_tree().process_frame

func show_landing(idx: int, stop: int) -> void:
	for d in _drums:
		if d.index != idx: continue
		d.stop = stop
		_scroll(d,stop,0.)
		break

func accelerate_spin() -> void:
	_spin_speed = maxf(_spin_speed,3.0)

func _step_spin(dt: float) -> void:
	_spin_time += dt*_spin_speed
	var moving := false
	for d in _drums:
		if not d.get("active",false): continue
		var t := _spin_time
		var brake: float = d.brake
		var end: float = d.start - d.travel
		if t < .085:
			_scroll(d,d.start+.16*sin(t/.085*PI*.5),.04)
		elif t < brake:
			var u := (t-.085)/(brake-.085)
			var ramp := smoothstep(0.,.16,u)
			_scroll(d,d.start+.16-(d.travel+.16)*u*(.65+.35*ramp),ramp)
		else:
			var u := t-brake
			if not d.get("landed",false):
				d.landed = true
				AudioDirector.play_sfx("land",.94+.06*d.index,.018)
				trigger_slip_sparks(d.index)
			d.drop = 6.*sin(u*44.)*exp(-14.*u)
			d.window.position.y = WINDOW.position.y+d.drop
			_scroll(d,end-.23*sin(u*44.)*exp(-14.*u),.44*maxf(0,1.-u/.065))
			if u >= .19:
				d.active = false
				d.landed = false
				d.window.position.y = WINDOW.position.y
				d.drop = 0.0
				_scroll(d,d.stop,0.)
				drum_stopped.emit(d.index)
		moving = moving or bool(d.active)
	_spinning = moving

func _process(dt: float) -> void:
	_step_hover(dt)
	var previous := _clock
	var animated := _spinning or _flash > 0 or not _sparks.is_empty() or _dragging or _pull > .001
	_clock += dt
	_step_mechanisms(dt)
	_flash = maxf(0,_flash-dt)
	if _spinning: _step_spin(dt)
	_wheel.rotation += dt*(5. if _spinning else .14)
	if not _dragging:
		var h := minf(dt,.04)
		_velocity += (-_pull*225.-_velocity*23.)*h
		_pull = clampf(_pull+_velocity*h,0,1)
	for sp in _sparks:
		sp.age += dt
		sp.v.y += dt*800.
		sp.p += sp.v*dt
	while not _sparks.is_empty() and _sparks[0].age>.34: _sparks.pop_front()
	if _depth_active: _animate_depth()
	if animated or int(previous*3)!=int(_clock*3) or int(previous*4)!=int(_clock*4):
		_ornament.queue_redraw()

func _fog_level() -> int:
	return 0 if SaveManager.prefs.simple else mini(_quality,2)

func _broken(d: Dictionary) -> bool:
	return d.damaged if _foe == "xingtian" and d.index == 0 else d.reel.brokenTurns > 0

func set_impact_drop(pixels: float) -> void:
	if not _impact_drop: _rest_y = position.y
	position.y = _rest_y+pixels
	_impact_drop = pixels

func set_axis_damaged(axis_idx: int, damaged: bool, animated := true) -> void:
	for d in _drums:
		if d.index != axis_idx: continue
		var moving: bool = animated and damaged != d.damaged and _fog_level() > 0
		d.damaged = damaged
		d.shock = 1. if moving else 0.
		if damaged or moving: _dynamic_seals = true
		if moving: AudioDirector.play_sfx("chain" if damaged else "reveal")
		_tilt(d)
		_front.queue_redraw()
		_ornament.queue_redraw()
		break

func _tilt(d: Dictionary) -> void:
	var t := 1.-float(d.shock)
	var jam: float = sin(t*38.)*d.shock*d.shock
	d.window.rotation = -.039+jam*.045 if d.damaged else -.039*(1.-smoothstep(0.,.55,t))
	d.mat.set_shader_parameter("fracture",1. if d.damaged else d.shock)

func _hint_color(d: Dictionary, row: int) -> void:
	var slots: Array = d.reel.slots
	var id: String = slots[posmod(row,slots.size())].partId
	var color: Color = InkTheme.elem_colors(DataDB.parts[id].element)[2]
	d.mat.set_shader_parameter("blind_elem_hint",Vector3(color.r,color.g,color.b))

func _veil(d: Dictionary, on: bool, animated: bool) -> void:
	d.seal = "蔽" if on else ""
	if on:
		_reset_detail()
		d.blind = 1.
		_hint_color(d,d.stop)
	elif not animated or not _fog_level(): d.blind = 0.
	if d.blind == 0.: d.mat.set_shader_parameter("blind_elem_hint",Vector3.ZERO)
	d.mat.set_shader_parameter("blind",d.blind)

# Presentation-only sweep. Passing -1 restores each reel independently.
func sweep_veil(progress: float, animated := true, reels: Array = []) -> void:
	for i in _drums.size():
		var d := _drums[i]
		var on: bool = progress*_drums.size() > i
		if progress < 0.: on = (d.reel if reels.is_empty() else reels[d.index]).get("blinded",false)
		if animated and on == (d.seal != ""): continue
		_veil(d,on,animated)
	_blind_strip()
	_front.queue_redraw()

func _blind_strip() -> void:
	var covered := _drums.any(func(d): return d.seal != "")
	_dynamic_seals = covered or _drums.any(func(d): return d.blind > 0.)
	if covered == _rule_strip.visible and _rule_strip.text == (BLIND_RULE if covered else ""): return
	_rule_strip.text = BLIND_RULE if covered else ""
	_rule_strip.visible = covered
	_rule_strip.add_theme_stylebox_override("normal",_hot_skin)

func flip_daylight(daylight: bool, rate: float) -> void:
	_day = daylight
	_flip = 1. if _fog_level() and rate < 3. else 0.
	_rule_strip.text = "烛阴 · 昼 ×1.5 无盾" if _day else "烛阴 · 夜 ×0.5 双盾"
	_front.queue_redraw()

func _update_mechanisms(form: Dictionary, preview: Dictionary) -> void:
	_rule_strip.text = ""
	_rule_strip.add_theme_stylebox_override("normal",_tag_skin)
	_wheel.visible = _foe != "zhuyin"
	_reverse = bool(_state.get("reversed",false)) != bool(_state.spell.get("invert",false))
	_alarm = 0.
	_dynamic_seals = _foe in ["gonggong","fox","taotie","gudiao","gudiaoElite","fei"] or _drums.any(func(d): return d.damaged or d.shock>0. or d.blind>0.)
	for d in _drums:
		d.warning = ""
		d.captive = ""
	match _foe:
		"zhuyin": flip_daylight(_state.daylight,4.)
		"gonggong":
			_rule_strip.text = "共工 · 逆序结算（象→首）" if _reverse else "共工 · 顺序结算（首→象）"
		"qiongqi": _verdict = _judge(form)
		"luwu": _show_law(preview)
		"chaos":
			var names := PackedStringArray()
			for id in _state.get("memorized",[]): names.append(DataDB.recipes[id].name)
			var memo := "　记 · " + "、".join(names.slice(0,4)) if names else ""
			if names.size() > 4: memo += " 等%d方" % names.size()
			_rule_strip.text = "混沌 · " + ["闭窍","开镜","双镜"][int(_state.stage)-1] + memo
		"fox":
			_fox_axis = ShanhaiClash.fox_move(_state).reel
			_rule_strip.text = "妖狐 · %s轴　%s" % [DataDB.axis_names[_state.reels[_fox_axis].axis],
				"已锁免魅惑" if _state.reels[_fox_axis].locked else "锁此轴免魅惑"]
		"taotie": _mark_captives()
		"gudiao","gudiaoElite","fei":
			if _foe == "fei" or int(_state.turn)%2 == 0:
				_rule_strip.text = "躯轴 · 腐骨将至　" + ("双土可阻" if _foe != "fei" else ("水克赤瘴" if int(_state.turn)%2 else "木克疫土"))
	if _drums.any(func(d): return d.seal != ""): _blind_strip()
	_rule_strip.visible = not _rule_strip.text.is_empty()
	_front.queue_redraw()

func _mark_captives() -> void:
	var feast: bool = _state.get("campaign",false) and int(_state.turn)%2 == 1
	var previous: Array = _state.get("previousLocks",[])
	for d in _drums:
		var r: Dictionary = d.reel
		var uid := str(r.slots[r.currentIndex].uid)
		if feast: d.warning = "饥宴 · 锁即吞"
		elif d.index < previous.size() and str(previous[d.index]) == uid:
			d.warning = "连锁将吞" if r.locked else "再锁被吞"
		for slot in r.slots:
			var left := int(_state.captive.get(str(slot.uid),0))
			if left > 0:
				d.captive = "%s · 余%d伤" % [DataDB.parts[slot.partId].name,left]
				if str(slot.uid) == uid: d.warning = ""
				break
	if feast: _rule_strip.text = "饕餮 · 饥宴吞已锁槽，双克可免"

func _judge(form: Dictionary) -> String:
	if form.is_empty(): return ""
	if form.kind == "mixed": return "恶"
	for r in _state.reels:
		if not ShanhaiEvaluator.is_valid(r): continue
		var p := ShanhaiEvaluator.current_part(r)
		if _state.get("campaign",false):
			if p.genus == "eldritch" or p.get("extraGenus") == "eldritch": return "恶"
		elif ShanhaiEvaluator.has_genus(r,"eldritch"): return "恶"
	return "善" if form.kind == "pure" or form.get("recipeId") in ["fuzhu","yinglong"] else ""

func _show_law(preview: Dictionary) -> void:
	var cycle: bool = _state.law == "cycle"
	var goal := 3 if cycle else int(DataDB.boss_rules.lawShield)
	var amount := 0
	if not preview.is_empty():
		if cycle:
			for start in 5:
				var length := 0
				for i in 3:
					var r: Dictionary = _state.reels[i]
					if not ShanhaiEvaluator.is_valid(r) or not ShanhaiEvaluator.has_element(r,ShanhaiEvaluator.CYCLE[(start+i)%5]): break
					length += 1
				amount = maxi(amount,length)
		else:
			amount = int(preview.shield)-int(_state.crossTurn.storedShieldBonus)-(60 if preview.flow.storm > 0 else 0)
		amount = maxi(goal,amount) if preview.lawMet else clampi(amount,0,goal-1)
	_law_progress = minf(1.,float(amount)/goal)
	_rule_strip.text = "天律 · %s　%d/%d　%s" % ["五行相生" if cycle else "护盾",amount,goal,"奉律 · 眩晕" if _law_progress == 1. else "达成则伤害翻倍"]

func _step_mechanisms(dt: float) -> void:
	if not _dynamic_seals and _flip <= 0.: return
	var level := _fog_level()
	var redraw := level > 0 and int(_clock*30.) != int((_clock-dt)*30.)
	var step := dt*maxf(.5,float(SaveManager.prefs.speed))
	var moving := false
	if _flip > 0.:
		_flip = maxf(0.,_flip-step/.25)
		redraw = true
	for d in _drums:
		if d.shock > 0.:
			d.shock = maxf(0.,d.shock-step/.44)
			_tilt(d)
			redraw = true
		if d.blind > 0. and d.seal == "":
			d.blind = maxf(0.,d.blind-step/.36)
			d.mat.set_shader_parameter("blind",d.blind)
			if d.blind == 0.: d.mat.set_shader_parameter("blind_elem_hint",Vector3.ZERO)
			redraw = true
		if level and (d.blind > 0. or d.damaged): d.mat.set_shader_parameter("time_sec",_clock+d.index*2.7)
		if d.damaged or d.shock>0. or d.blind>0.: moving = true
	if redraw: _front.queue_redraw()
	if _foe in ["xingtian","dijiang"]: _dynamic_seals = moving

func body_doubled() -> bool:
	return _foe == "xingtian" and not _drums.is_empty() and _drums[0].damaged


func _tag(center: Vector2, text: String, width: float, hot := false, px := 16) -> void:
	var r := Rect2(center-Vector2(width*.5,16),Vector2(width,32))
	_front.draw_style_box(_hot_skin if hot else _tag_skin,r)
	_front.draw_string(InkTheme.font_sans_bold(),r.position+Vector2(0,16+px*.36),text,HORIZONTAL_ALIGNMENT_CENTER,width,px,InkTheme.IVORY)

func _draw_mechanisms() -> void:
	if _drums.is_empty(): return
	var g := _front
	var t := _clock if _fog_level() else 0.
	var pulse := .5+.5*sin(t*5.)
	var relief := _projected*32.
	for d in _drums:
		var r: Rect2 = d.rect
		var c := r.get_center()+relief
		if d.damaged or d.shock > 0.: _draw_fracture(d,c)
		if d.index == 1 and body_doubled():
			g.draw_rect(r.grow(1),Color(InkTheme.AMBER_HI,.5+.5*pulse),false,3.+pulse*2.)
			var at := Vector2(r.end.x-38,r.position.y+24)+relief
			g.draw_circle(at,29.+pulse*5.,Color(InkTheme.AMBER,.24))
			g.draw_style_box(_amber_skin,Rect2(at-Vector2(31,17),Vector2(62,34)))
			g.draw_string(InkTheme.font_sans_bold(),at+Vector2(-31,9),"×2",HORIZONTAL_ALIGNMENT_CENTER,62,24,DARK)
		if d.seal: _draw_veil(d,c,t)
		match _foe:
			"taotie": _draw_maw(d,c,pulse)
			"gonggong":
				if d.index != _drums[0].index: _draw_current(Vector2(r.position.x-GAP*.5,c.y),t)
				if d.reel.brokenTurns > 0: _tag(c,"水封",80,true,20)
			"fox":
				if d.index == _fox_axis: _draw_silk(r,t)
			"gudiao","gudiaoElite","fei":
				if d.index == 1 and _rule_strip.visible:
					g.draw_rect(r.grow(-3),Color("#C85869",.45+.5*pulse),false,4.,true)
					for i in 6:
						var p := r.end-Vector2(24+10*sin(t*2.+i),fmod(t*38.+32*i,200.))
						g.draw_circle(p,3+i%3,Color("#E083C7",.72))
	if _foe == "zhuyin": _draw_sun_moon(_wheel.position+_wheel.size*.5+relief)
	if _foe == "qiongqi":
		_tag(Vector2(293,25),"善 · 纯血祥瑞　敌盾+40%",254,_verdict=="善",17)
		_tag(Vector2(565,25),"恶 · 杂交诡异　承伤×1.8",264,_verdict=="恶",17)
	if _foe == "luwu":
		g.draw_line(Vector2(173,46),Vector2(692,46),DARK,6.)
		g.draw_line(Vector2(173,46),Vector2(173+519*_law_progress,46),InkTheme.AMBER_HI,4.)
	if _foe == "chaos":
		for j in (2 if _state.stage == 3 else 1):
			var p := Vector2(129+j*14,24)
			g.draw_circle(p,20,DARK)
			g.draw_arc(p,17,0,TAU,32,BRASS,3.,true)
			g.draw_arc(p,11,-2.6,-.6,16,InkTheme.PAPER_WARM,2.,true)
			if _state.stage == 1: g.draw_line(p-Vector2(11,-11),p+Vector2(11,-11),InkTheme.CINNABAR,4.)

func _draw_veil(d: Dictionary, c: Vector2, t: float) -> void:
	var g := _front
	var phase: float = t*1.8+d.index
	for side in [-1.,1.]:
		for k in (3 if _fog_level() > 1 else 1):
			var strand := PackedVector2Array()
			for i in 21:
				var x := i/20.-.5
				var curl := sin(x*9.+phase+k*.8)*7.+sin(19.*x-phase)*3.
				strand.append(c+Vector2(x*(d.rect.size.x-14.),side*(75.+k*6.+curl)))
			g.draw_polyline(strand,Color("#0C1018",.8-k*.16),5.-2.*k,true)
			if not k: g.draw_polyline(strand,Color(BRASS,.56),1.,true)
	g.draw_set_transform(c+_projected*18.+Vector2(0,2.*sin(phase)),-.112+.024*sin(phase),Vector2.ONE*(1.+.025*sin(phase)))
	for i in 4:
		g.draw_rect(Rect2(-41, -38+i,82,82),Color("#160F13",.26))
	g.draw_style_box(_hot_skin,Rect2(-40,-40,80,80))
	g.draw_rect(Rect2(-35,-35,70,70),Color(InkTheme.PAPER_WARM,.88),false,2.)
	g.draw_rect(Rect2(-31,-31,62,62),Color(InkTheme.PAPER,.13))
	g.draw_string(InkTheme.font_brush(),Vector2(-35,21),d.seal,HORIZONTAL_ALIGNMENT_CENTER,70,55,InkTheme.PAPER_WARM)
	for i in 13:
		g.draw_line(Vector2(-32+i*5,-36),Vector2(-33+i*5,-32+i%4),Color("#802318"),1.+i%2)
	g.draw_set_transform(Vector2.ZERO)

func _draw_fracture(d: Dictionary, c: Vector2) -> void:
	var g := _front
	var w: float = d.rect.size.x*.45
	var mend := 0. if d.damaged else 1.-float(d.shock)
	var amp := 1.-mend
	var cut := PackedVector2Array([Vector2(-w,96),Vector2(-w*.51,40),Vector2(-w*.56,34),
		Vector2(-7,7),Vector2(-20,2),Vector2(w*.29,-28),Vector2(w*.27,-36),Vector2(w,-96)])
	g.draw_set_transform(c,d.window.rotation)
	for i in 4:
		var hue: Color = [DARK,Color("#916545"),Color("#E0AF67"),Color("#190F12")][i]
		g.draw_polyline(cut,Color(hue,amp),(20.-4.*i)*amp+.1,true)
		for k in cut.size(): cut[k].y -= 1.6
	for i in [1,3,5]:
		var a := cut[i]
		var n := Vector2(13,28) if i==3 else Vector2(-13,-23)
		g.draw_polyline(PackedVector2Array([a,a+n,a+n*1.4+Vector2(-12,0),a+n*2.2]),Color(DARK,amp),3.,true)
	if mend > 0.: g.draw_polyline(cut,Color(InkTheme.AMBER_HI,sin(mend*PI)),12.,true)
	g.draw_set_transform(Vector2.ZERO)
	for s in [-1.,1.]:
		var reach := Vector2(w,s*88.)
		var n := maxi(4,roundi(reach.length()/22.))
		for i in range(-n,n+1):
			if i == 0: continue
			var p := c+reach*(i/float(n))+Vector2(signi(i)*mend*43.,mend*(mend*130.-76.))
			g.draw_set_transform(p,reach.angle()+mend*i*.7,Vector2(1.38,.52 if i%2 else .95))
			g.draw_arc(Vector2(0,2),9,0,TAU,16,Color(DARK,amp),8.,true)
			g.draw_arc(Vector2.ZERO,9,0,TAU,16,Color("#865B37",amp),5.,true)
			g.draw_arc(Vector2.ZERO,9,3.3,5.8,10,Color(BRASS,amp),2.,true)
	g.draw_set_transform(Vector2.ZERO)
	if d.damaged: _tag(c+Vector2(0,-2),"断首",78,true,19)
	elif d.shock > 0.:
		for i in 18:
			var v := Vector2.from_angle(i*2.4)
			var p := c+v*mend*(108.+i%4*23.)
			g.draw_line(p,p+v*18.,Color(InkTheme.AMBER_HI,amp),2.+i%3,true)

func _draw_maw(d: Dictionary, c: Vector2, pulse: float) -> void:
	var g := _front
	if d.warning or _alarm > 0.:
		var pin := Vector2(c.x,302)+Vector2(sin(_clock*90.)*5.*_alarm,0.)
		g.draw_set_transform(pin,0.,Vector2(1.,.48))
		g.draw_arc(Vector2.ZERO,61.+pulse*3.,0,TAU,44,Color(InkTheme.CINNABAR_HI,.65+pulse*.35),5.,true)
		g.draw_set_transform(Vector2.ZERO)
		if d.warning: _tag(c+Vector2(0,83),d.warning,144,true)
	if not d.captive: return
	var mouth := c+Vector2(0,-69)
	g.draw_set_transform(mouth,0.,Vector2(1.85,.68))
	g.draw_circle(Vector2.ZERO,41,Color("#210F2A"))
	g.draw_arc(Vector2.ZERO,41,0,TAU,42,Color("#AC75C3"),3.,true)
	for i in 18:
		var v := Vector2.from_angle(TAU*i/18.)
		g.draw_colored_polygon(PackedVector2Array([v*39.-v.orthogonal()*4.,v*39.+v.orthogonal()*4.,v*25.]),InkTheme.PAPER_WARM)
	g.draw_set_transform(Vector2.ZERO)
	_tag(mouth,d.captive,174,false,15)

func _draw_current(at: Vector2, t: float) -> void:
	var g := _front
	g.draw_set_transform(at,0.,Vector2(-1. if _reverse else 1.,1.))
	for j in 4:
		var y := j*19.-29.
		var x := sin(t*4.-j)*3.
		var arrow := PackedVector2Array([Vector2(-8+x,y-7),Vector2(6+x,y),Vector2(-8+x,y+7)])
		g.draw_polyline(arrow,Color("#0D3944"),8.,true)
		g.draw_polyline(arrow,InkTheme.AMBER_HI,3.,true)
	g.draw_set_transform(Vector2.ZERO)

func _draw_silk(r: Rect2, t: float) -> void:
	var g := _front
	for s in [-1.,1.]:
		var points := PackedVector2Array()
		for i in 27:
			var x := i/26.
			points.append(r.get_center()+Vector2((x-.5)*r.size.x,s*(80.+13.*sin(x*8.+t*3.)+6.*sin(x*13.-t))))
		g.draw_polyline(points,Color("#731939",.77),13.,true)
		g.draw_polyline(points,Color("#FF94B9",.68),8.,true)
		g.draw_polyline(points,Color("#FFE0D9",.82),1.8,true)
		g.draw_line(points[0],points[0]+Vector2(8,-s*78),Color("#E461A8",.76),5.,true)
		g.draw_line(points[-1],points[-1]+Vector2(-8,-s*78),Color("#E461A8",.76),5.,true)

func _draw_sun_moon(at: Vector2) -> void:
	var g := _front
	g.draw_set_transform(at,PI*(_flip+float(not _day)),Vector2(maxf(.08,absf(cos(PI*_flip))),1.))
	for i in 4: g.draw_circle(Vector2(0,5-i),50-i, [DARK,InkTheme.WOOD,BRASS,DARK][i])
	var light := Color("#F4C267")
	var night := Color("#143449")
	g.draw_circle(Vector2.ZERO,42.,night)
	g.draw_arc(Vector2.ZERO,21.,-PI*.5,PI*.5,48,light,42.,true)
	for side in [-1.,1.]:
		var p := Vector2(0,21.*side)
		g.draw_circle(p,21.,night if side > 0. else light)
		g.draw_circle(p,7.,light if side > 0. else night)
	g.draw_arc(Vector2.ZERO,44.,0,TAU,64,InkTheme.AMBER_HI,2.+sin(_flip*PI)*6.,true)
	g.draw_set_transform(Vector2.ZERO)


func _draw_hardware() -> void:
	var g := _ornament
	var canopy := PackedVector2Array([Vector2(74,46),Vector2(154,1),Vector2(1706,1),Vector2(1786,46)])
	g.draw_colored_polygon(canopy,Color("#403022"))
	g.draw_polyline(canopy,BRASS,4,true)
	g.draw_line(canopy[0],canopy[3],Color("#F1C781"),3)
	for side in [-1.,1.]:
		var corner := Vector2(930+side*827,39)
		for i in 4:
			var p := corner+Vector2(-side*i*16,-i*8)
			_bulb(g,p,5.5,BRASS,(i+int(_clock*(23 if _spinning else 3)))%3==0)
	for i in 48:
		var x := 166+i*32.5
		if absf(x-930)<(222 if _depth_active else 192): continue
		var step := int(_clock*(27. if _spinning else 4.))
		var lit := (i+step)%5 < 2
		if _flash>0 and not _spinning: lit = (i+int(_clock*9))%2 == 0
		_bulb(g,Vector2(x,24),10.,Color("#FFCA55") if lit else Color("#A94B19"),lit)
	for x in [37,1823]:
		for y in [29,316]:
			_bulb(g,Vector2(x,y),9,BRASS,false)
			g.draw_line(Vector2(x-4,y-3),Vector2(x+4,y+3),DARK,2)
	if not _depth_active:
		for x in [746,1114]:
			g.draw_texture_rect(_face,Rect2(x-22,3,44,44),false)
	var cap := mini(7,int(_state.get("maxEnergy",DataDB.rules["energy"])))
	for i in cap:
		_bulb(g,Vector2(130+(i-(cap-1)*.5)*22,184),9,Color("#47E5AF") if i<int(_state.get("energy",0)) else Color("#27342D"),i<int(_state.get("energy",0)))
	for i in _drums.size():
		var d: Dictionary = _drums[i]
		_draw_drum(g,d)
		if i == 0: continue
		var x: float = d.rect.position.x-GAP*.5
		g.draw_rect(Rect2(x-11,56,22,216),Color("#332719"))
		for j in 9:
			var hue := BRASS.lerp(Color("#27221A"),absf(j-3.)/6.)
			g.draw_rect(Rect2(x-9+j*2,59,2,210),hue)
		if _depth_active: continue
		for y in [84,242]:
			_gear(g,Vector2(x,y),14,d.angle)
			_gear(g,Vector2(x,y+22 if y==84 else y-22),10,-d.angle+.2)
	g.draw_rect(Rect2(1774,71,16,173),DARK)
	if not _depth_active: _draw_lever(g)
	for sp in _sparks:
		var p: Vector2 = sp.p
		var v: Vector2 = sp.v
		if v.length_squared()<144.: continue
		g.draw_colored_polygon(PackedVector2Array([p,p-v*.073,p-v*.042+v.orthogonal().normalized()*2.1]),Color(InkTheme.AMBER_HI,1.-float(sp.age)/.34))

func _draw_drum(g: Node2D,d: Dictionary) -> void:
	var r: Rect2 = d.rect
	var reel: Dictionary = d.reel
	var center := r.get_center()
	var locked: bool = d.pin>.5
	var hot := _armed and _legal.has(d.index)
	var rim := Color("#F8C551") if locked or hot else Color("#826442")
	if _broken(d): rim = InkTheme.CINNABAR
	elif d.speed > .01: rim = InkTheme.GILT.lerp(InkTheme.AMBER_HI, .5+.5*sin(_clock*20.))
	g.draw_rect(r.grow(3),rim,false,3)
	for side in [-1,1]:
		var edge := center+Vector2(side*r.size.x*.5,0)
		var tri := PackedVector2Array([edge+Vector2(0,-12),edge-Vector2(side*19,0),edge+Vector2(0,12)])
		g.draw_colored_polygon(tri,Color("#EB572E") if locked else Color("#F9C058"))
		tri.append(tri[0])
		g.draw_polyline(tri,Color("#482715"),2,true)
	if d.pin>0 and not _depth_active and not d.damaged:
		var at := Vector2(center.x,WINDOW.position.y-19.+d.pin*35.)
		g.draw_colored_polygon(PackedVector2Array([at+Vector2(-8,0),at+Vector2(0,28),at+Vector2(8,0)]),BRASS)
		_bulb(g,at,14.,Color("#D5451F"),true)
	var key: Button = d.key
	var inset := 5. if key.button_pressed else (3. if locked else 0.)
	var rect := Rect2(key.position+Vector2(0,inset),Vector2(112,42))
	var col := Color("#DD831C") if locked else Color("#237767")
	g.draw_style_box(_socket,key.get_rect().grow(2.))
	g.draw_line(rect.position+Vector2(7,42),rect.position+Vector2(105,42),col.darkened(.48),6,true)
	g.draw_style_box(_key_faces[2*int(locked)+int(key.is_hovered())],rect)
	for y in 10:
		g.draw_line(rect.position+Vector2(7,7+y),rect.position+Vector2(105,7+y),Color(1.,.98,.79,.15-.013*y),1.)
	g.draw_line(rect.position+Vector2(10,36),rect.position+Vector2(102,36),Color(col.lightened(.48),.63),2.)
	g.draw_line(rect.position+Vector2(12,6),rect.position+Vector2(100,6),Color(1,1,.8,.55),2)
	_bulb(g,rect.position+Vector2(17,21),6.5,Color("#FFF6AF") if locked else Color("#7DF4C9"),locked or key.is_hovered())
	var axis: String = DataDB.axis_names[reel.axis]
	var key_txt := axis + (" · 断轴" if _broken(d) else (" · 已锁" if locked else " · 锁魂"))
	g.draw_string(InkTheme.font_serif_bold(),rect.position+Vector2(26,28),key_txt,HORIZONTAL_ALIGNMENT_CENTER,77,17,InkTheme.IVORY)

func _draw_lever(g: Node2D) -> void:
	var pivot := Vector2(1782,160)
	if _depth_active:
		pivot += _projected * float(depth_profile.pieces.bearing.z[1])
	else:
		for i in 5:
			g.draw_arc(pivot,39-i*3,0,TAU,48,[DARK,BRASS,Color("#835935"),DARK,Color("#484841")][i],4,true)
		for i in 6:
			_bulb(g,pivot+Vector2.from_angle(i*PI/3.)*32,4,BRASS,false)
	var angle := lerpf(-1.28,1.17,_pull)
	var head := pivot+Vector2(cos(angle)*18.-7.,sin(angle)*69.)
	if _depth_active:
		head += _projected * (float(depth_profile.ballZ) - float(depth_profile.pieces.bearing.z[1]))
	var n := (head-pivot).normalized().orthogonal()
	g.draw_line(pivot+Vector2(6,7),head+Vector2(6,7),Color("#0909069A"),20,true)
	for i in 7:
		g.draw_line(pivot+n*(i-3)*2.5,head+n*(i-3)*2.5,[DARK,Color("#775438"),BRASS,Color("#FFF3D5"),Color("#A98F6E"),Color("#463626"),DARK][i],3,true)
	var rad := 32.+cos(angle)*6.
	if _depth_active: rad *= 1.0 + _pull * float(depth_profile.ballScale)
	g.draw_texture_rect(_ball,Rect2(head-Vector2.ONE*rad,Vector2.ONE*rad*2.),false)

static func _gear(g: Node2D,o: Vector2,r: float,a: float) -> void:
	g.draw_circle(o,r+1,DARK)
	for i in 10:
		var v := Vector2.from_angle(a+i*TAU/10.)
		g.draw_line(o+v*r*.66,o+v*r,BRASS,4,true)
	g.draw_arc(o,r*.65,0,TAU,24,Color("#A47743"),4,true)
	_bulb(g,o,r*.33,BRASS,false)

static func _bulb(g: Node2D,p: Vector2,r: float,hue: Color,lit: bool) -> void:
	g.draw_circle(p,r+1.5,DARK,true,-1,true)
	g.draw_circle(p,r,BRASS,true,-1,true)
	g.draw_circle(p,r*.84,hue.darkened(.48),true,-1,true)
	g.draw_circle(p-Vector2.ONE*r*.09,r*.68,hue,true,-1,true)
	if lit:
		g.draw_circle(p,r*1.48,Color(hue,.16))
		g.draw_circle(p,r*.46,hue.lightened(.45))
	g.draw_circle(p-Vector2.ONE*r*.28,r*.23,Color("#FFFAD9"),true,-1,true)

class _Strip extends Node2D:
	var reel: Dictionary
	var captive: Dictionary
	var row: int
	var w: float
	func _draw() -> void:
		var slots: Array = reel["slots"]
		for i in 5:
			var slot: Dictionary = slots[posmod(row+i-2,slots.size())]
			var id := str(slot["partId"])
			var p: Dictionary = DataDB.parts[id]
			var y := i*PITCH
			var tone: Color = InkTheme.elem_colors(p.element)[1]
			var x := floorf(w*.415)
			var margin := 17.
			var width := w-x-margin
			var narrow := w < 270.
			InkPartTile.draw_stock(self,Rect2(0,y,w,PITCH),p,slot)
			InkPartTile.draw_art(self,DataDB.part_texture(id),Rect2(16,y+10,x-21,90),tone)
			var special := InkPartTile.marks(p,slot,reel)
			var effect := InkPartTile.short_effect(p)
			var font := InkTheme.font_sans_bold()
			var title_w := width
			if p.addMult > 0 and not effect.begins_with("+"):
				var bonus := InkPartTile.mult_text(p.addMult)
				draw_string(font,Vector2(x,y+27),bonus,HORIZONTAL_ALIGNMENT_RIGHT,width,13,InkTheme.CINNABAR_DEEP)
				title_w -= font.get_string_size(bonus,0,-1,13).x+3
			var title_px := 19 if narrow else 22
			while title_px>14 and InkTheme.font_serif_bold().get_string_size(p.name,0,-1,title_px).x>title_w: title_px -= 1
			draw_string(InkTheme.font_serif_bold(),Vector2(x,y+28),p.name,0,title_w,title_px,InkTheme.INK_CORE)
			var traits := InkPartTile.traits(p)
			var px := 14 if narrow else 15
			draw_string(font,Vector2(x,y+47),traits,0,width,px,tone.darkened(.49))
			if special:
				var gap := font.get_string_size(traits,0,-1,px).x+5.
				var marks := special.replace(" · "," ")
				if font.get_string_size(marks,0,-1,12).x > width-gap:
					marks = ""
					for tag in special.split(" · "): marks += tag.left(1)
				draw_string(font,Vector2(x+gap,y+47),marks,0,width-gap,12,InkTheme.CINNABAR_DEEP)
			if effect:
				px = 12 if narrow else 14
				var tag_w := minf(width,font.get_string_size(effect,0,-1,px).x+14)
				var tag := Rect2(x,y+52,tag_w,19)
				draw_rect(tag,InkTheme.JADE_HI if "抽" in effect else InkTheme.AMBER_HI)
				draw_rect(tag,InkTheme.JADE_DEEP if "抽" in effect else InkTheme.AMBER_DEEP,false,1.5)
				draw_string(font,tag.position+Vector2(0,9.5+px*.36),effect,HORIZONTAL_ALIGNMENT_CENTER,tag_w,px,InkTheme.INK_CORE)
			InkPartTile.draw_stats(self,Rect2(w-margin-115,y+76,115,23),p,slot)
			if captive.has(str(slot.uid)):
				var at := Vector2(x*.5,y+PITCH*.5)
				draw_circle(at,41,Color("#29152FEE"))
				draw_arc(at,41,0,TAU,32,Color("#B786CF"),3.,true)
				for j in 14:
					var v := Vector2.from_angle(TAU*j/14.)
					var edge := at+v*40.
					draw_colored_polygon(PackedVector2Array([edge-v.orthogonal()*6.,edge+v.orthogonal()*6.,at+v*27.]),InkTheme.PAPER_WARM)
				draw_string(InkTheme.font_brush(),at+Vector2(-23,13),"噬",HORIZONTAL_ALIGNMENT_CENTER,46,32,InkTheme.IVORY)
