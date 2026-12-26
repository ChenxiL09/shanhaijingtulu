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
	add_child(_front)
	_marquee = InkTheme.label_at(self,Rect2(747,1,366,52),"",24,InkTheme.IVORY,"serif",4)
	_marquee.text_overrun_behavior = TextServer.OVERRUN_TRIM_ELLIPSIS
	_marquee.clip_text = true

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
	_state = state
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
		var content := [r.slots, r.get("brokenTurns",0), r.get("tempWildThisTurn",false)]
		if content != drum.get("content",[]):
			drum.content = content.duplicate(true)
			drum.row = -999
		drum.reel = r
		drum.strip.reel = r
		drum.stop = int(r["currentIndex"])
		drum.pin = 1.0 if r["locked"] else 0.0
		drum.mat.set_shader_parameter("blind",1.0 if r.get("blinded",false) else 0.0)
		drum.mat.set_shader_parameter("heat",.5 if int(state.get("rerollsThisTurn",0))>=3 else 0.0)
		_scroll(drum,drum.stop,0)
	if changed: _rebuild_cabinet_depth()
	elif _depth_active: _animate_depth()
	_ornament.queue_redraw()

func _rebuild(axes: Array[int]) -> void:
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
		window.stretch_mode = TextureRect.STRETCH_SCALE
		var mat := ShaderMaterial.new()
		mat.shader = preload("res://shaders/reel_cylinder.gdshader")
		window.material = mat
		var hit := _button(rect)
		hit.pressed.connect(func():
			if not _armed: lock_toggled.emit(index)
			elif _legal.has(index): reel_clicked.emit(index))
		var key := _button(Rect2(origin.x+width*.5-111,280,99,47))
		key.mouse_entered.connect(_ornament.queue_redraw)
		key.mouse_exited.connect(_ornament.queue_redraw)
		key.button_down.connect(_ornament.queue_redraw)
		key.button_up.connect(_ornament.queue_redraw)
		key.pressed.connect(func(): lock_toggled.emit(index))
		_drums.append({"index":index,"rect":rect,"vp":vp,"window":window,"mat":mat,"strip":strip,"hit":hit,"key":key,"roll":0.0,"angle":0.0,"speed":0.0,"drop":0.0,"pin":0.0})
	move_child(_ornament,-1)
	move_child(_front,-1)
	move_child(_marquee,-1)

func set_depth_quality(level: int) -> void:
	if level == _quality: return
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
	for holder in [_rear, _front]:
		for child in holder.get_children(): child.free()
	depth_profile = DataDB.depth_profile("machine", _machine_id) if _machine_id == "bronze" else {}
	_atlas = DataDB.depth_texture(str(depth_profile.get("atlas", ""))) if _quality > 0 else null
	_depth_active = InkSpriteStack.valid_atlas(depth_profile, _atlas)
	_metal.set_shader_parameter("depth_strength", 1.0 if _depth_active else 0.0)
	_ornament.queue_redraw()
	depth_quality_changed.emit(_quality if _depth_active else 0)
	for d in _drums:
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
		d.pin_stack.visible = d.pin > 0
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
	if d.get("active",false):
		d.angle += (position_in_slots-float(d.roll))*TAU/8.
	d.roll = position_in_slots
	d.speed = speed
	d.mat.set_shader_parameter("offset",position_in_slots-row)
	d.mat.set_shader_parameter("velocity",speed)
	d.mat.set_shader_parameter("time_sec",_clock)

func set_card_target_mode(armed: bool, legal_reels: Array = []) -> void:
	_armed = armed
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
		stagger += .101
		d.travel = n*maxi(1,ceili(float(d.brake)*15./n))+posmod(int(d.start)-d.stop,n)
	while _spinning and is_inside_tree():
		await get_tree().process_frame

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
				drum_stopped.emit(d.index)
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
		moving = moving or bool(d.active)
	_spinning = moving

func _process(dt: float) -> void:
	var previous := _clock
	var animated := _spinning or _flash > 0 or not _sparks.is_empty() or _dragging or _pull > .001
	_clock += dt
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
	g.draw_rect(r.grow(3),Color("#F8C551") if locked or hot else Color("#826442"),false,3)
	for side in [-1,1]:
		var edge := center+Vector2(side*r.size.x*.5,0)
		var tri := PackedVector2Array([edge+Vector2(0,-12),edge-Vector2(side*19,0),edge+Vector2(0,12)])
		g.draw_colored_polygon(tri,Color("#EB572E") if locked else Color("#F9C058"))
		tri.append(tri[0])
		g.draw_polyline(tri,Color("#482715"),2,true)
	if d.pin>0 and not _depth_active:
		var at := Vector2(center.x,WINDOW.position.y-19.+d.pin*35.)
		g.draw_colored_polygon(PackedVector2Array([at+Vector2(-8,0),at+Vector2(0,28),at+Vector2(8,0)]),BRASS)
		_bulb(g,at,14.,Color("#D5451F"),true)
	var key: Button = d.key
	var inset := 5. if key.button_pressed else (3. if locked else 0.)
	var rect := Rect2(key.position+Vector2(0,inset),Vector2(99,38))
	var col := Color("#DD831C") if locked else Color("#237767")
	g.draw_style_box(_socket,Rect2(key.position-Vector2(2,2),Vector2(103,49)))
	g.draw_line(rect.position+Vector2(7,39),rect.position+Vector2(92,39),col.darkened(.48),6,true)
	g.draw_style_box(_key_faces[2*int(locked)+int(key.is_hovered())],rect)
	for y in 10:
		g.draw_line(rect.position+Vector2(7,7+y),rect.position+Vector2(92,7+y),Color(1.,.98,.79,.15-.013*y),1.)
	g.draw_line(rect.position+Vector2(10,32),rect.position+Vector2(89,32),Color(col.lightened(.48),.63),2.)
	g.draw_line(rect.position+Vector2(12,6),rect.position+Vector2(87,6),Color(1,1,.8,.55),2)
	_bulb(g,rect.position+Vector2(16,20),5.5,Color("#FFF6AF") if locked else Color("#7DF4C9"),true)
	var name_zh := str(DataDB.axis_names.get(reel["axis"],"轴"))
	var key_txt := "断轴" if int(reel.get("brokenTurns",0))>0 else (name_zh+"已锁" if locked else name_zh+" · 锁")
	g.draw_string(InkTheme.font_serif_bold(),rect.position+Vector2(25,26),key_txt,HORIZONTAL_ALIGNMENT_CENTER,66,17,InkTheme.IVORY)
	var slot: Dictionary = reel["slots"][int(d.stop)]
	var p: Dictionary = DataDB.parts[slot["partId"]]
	var atk := int(p["baseAttack"])+int(slot.get("permAttackBonus",0))
	var shd := int(p["baseShield"])+int(slot.get("permShieldBonus",0))
	var text := "攻 %d   盾 %d" % [atk,shd] if d.speed < .05 else "攻 —   盾 —"
	g.draw_string(InkTheme.font_sans_bold(),Vector2(center.x-6,308),text,HORIZONTAL_ALIGNMENT_CENTER,122,18,InkTheme.IVORY)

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
	var row: int
	var w: float
	func _draw() -> void:
		var slots: Array = reel["slots"]
		for i in 5:
			var slot: Dictionary = slots[posmod(row+i-2,slots.size())]
			var id := str(slot["partId"])
			var p: Dictionary = DataDB.parts[id]
			var y := i*PITCH
			var el := str(p["element"])
			var tone: Color = InkTheme.elem_colors(el)[1]
			var name_zh := str(p["name"])
			var x := floorf(w*.44)
			var title := 24 if w>270 else 21
			draw_rect(Rect2(0,y,w,PITCH),Color("#F5EBD3"))
			draw_rect(Rect2(0,y,w,2),Color("#836744"))
			draw_rect(Rect2(0,y+4,w,1),Color("#CEAF74"))
			draw_rect(Rect2(0,y+PITCH-4,w,1),Color("#CEAF74"))
			draw_circle(Vector2(x*.56,y+55),41,Color(tone,.115))
			var tex := DataDB.part_texture(id)
			if tex:
				var dims := tex.get_size()
				dims *= minf((x-15.)/dims.x,99./dims.y)
				draw_texture_rect(tex,Rect2(Vector2(x*.555,y+55)-dims*.5,dims),false)
			var special: Array[String] = []
			if reel.get("brokenTurns",0)>0: special.append("断轴")
			if reel.get("tempWildThisTurn",false): special.append("百搭")
			if int(slot.get("tempDisabledTurns",0))>0: special.append("封")
			for enchant in DataDB.slot_enchants(slot): special.append(str(enchant.get("name","")))
			var tier := str(p.get("tier",""))
			if tier in ["rare","evolved"]: special.append("稀有" if tier=="rare" else "蜕变")
			var line := str(DataDB.element_names.get(el,el))+" · "+str(DataDB.genus_names.get(p.get("genus",""),""))
			var base := y+(43 if special.is_empty() else 36)
			draw_string(InkTheme.font_serif_bold(),Vector2(x,base),name_zh,0,w-x-10,title,Color("#141210"))
			draw_string(InkTheme.font_sans_bold(),Vector2(x+2,base+29),line,0,w-x-12,17,tone.darkened(.38))
			if not special.is_empty():
				draw_string(InkTheme.font_sans_bold(),Vector2(x+2,base+51)," · ".join(special),0,w-x-8,15,Color("#8F2F1F"))

