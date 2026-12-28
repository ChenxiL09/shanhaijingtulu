class_name EnemyRig
extends Node2D

## Living Expressive Enemy Rig sharing《雾山五行》ink_cel_character.gdshader,
## ground-locked soft-body physics, unique temperament idle per enemy, trigram shield, and scroll-capture dissolve!

@export var rig_scale: float = 0.76

var _cel_shader: Shader
var dash := InkDash.new()
var _shield_shader: Shader

var _shadow: InkStage.Footing
var _flight := Node2D.new()
var _ground := Vector2.ZERO
var _flight_height := 0.
var _pivot: Node2D
var _mesh: Polygon2D
var _captured := false
var _quality := 0
var _built_level := -1
var _element := "fire"
var _layered := false
var _rig := {}
var _view := Vector2.ZERO
var _materials: Array[ShaderMaterial] = []
var _flash: Tween
var _capture: Tween
var _jaw_open := 0.
var _claw_reach := 0.
var _action := ""
var _duration := 1.
var _progress := 1.
var _recoil := 0.
var _strike_target: BeastRig
var _striking := false
var _mat: ShaderMaterial
var _shield_rect: ColorRect
var _smear_layer: Node2D

var _enemy_id: String = "xingxing"
var _time: float = 0.0
var _x: float = 0.0
var _vx: float = 0.0
var _y: float = 0.0
var _vy: float = 0.0
var _sx: float = 1.0
var _vsx: float = 0.0
var _sy: float = 1.0
var _vsy: float = 0.0
var _lean: float = 0.0
var _vlean: float = 0.0
var _shield_val: int = 0
var _cracked: bool = false
var _quirk_timer: float = 2.1
var _rng := RandomNumberGenerator.new()

func _ready() -> void:
	_rng.randomize()
	_cel_shader = preload("res://shaders/ink_cel_character.gdshader")
	_shield_shader = preload("res://shaders/shield_hex.gdshader")

	_smear_layer = Node2D.new()
	add_child(_smear_layer)

	_shadow = InkStage.Footing.new()
	_shadow.position = Vector2(0, 8)
	add_child(_shadow)

	add_child(_flight)
	_pivot = Node2D.new()
	_pivot.scale = Vector2(rig_scale, rig_scale)
	_flight.add_child(_pivot)

	_shield_rect = ColorRect.new()
	_shield_rect.position = Vector2(-215, -345)
	_shield_rect.size = Vector2(430, 365)
	_shield_rect.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var shmat := ShaderMaterial.new()
	shmat.shader = _shield_shader
	shmat.set_shader_parameter("shield_alpha", 0.0)
	_shield_rect.material = shmat
	_flight.add_child(_shield_rect)

# Layer a ballistic pose outside the live hit springs, jaw rig and dissolve pivot.
func set_mechanic_pose(ground := Vector2.ZERO, lift := 0., depth := 1., pitch := 0., flip := 0.) -> void:
	if _captured: return
	_ground = ground
	var center := Vector2(0,-170*rig_scale*depth)
	_flight.transform = Transform2D(pitch+flip,Vector2.ONE*depth,0.,ground-Vector2(0,lift)+center-center.rotated(flip))
	_flight_height = lift
	_update_shadow()

func _update_shadow() -> void:
	var lift := clampf((_flight_height-_pivot.position.y)/120.,0.,.8)
	_shadow.position = _ground+Vector2(_pivot.position.x,8.)
	_shadow.scale = rig_scale*_flight.scale.x*Vector2(1.-lift*.4,1.-lift*.3)
	_shadow.modulate.a = 1.-lift*.58

func set_depth_quality(level: int) -> void:
	if level == _quality: return
	_quality = level
	reset_depth_pose()
	if _enemy_id in ["taotie","taotie_boss"] and not _captured:
		set_enemy(_enemy_id,_shield_val,_element,_cracked)

func set_view_angles(yaw: float, pitch: float) -> void:
	if _captured or _view.is_equal_approx(Vector2(yaw,pitch)): return
	_view = Vector2(yaw,pitch)
	if _layered: InkRigLayers.project(_rig,dash.view(_view),get_parent())

func reset_depth_pose() -> void:
	set_view_angles(0,0)

func set_enemy(enemy_id: String, shield_amt: int = 0, element: String = "fire", cracked: bool = false) -> void:
	if _captured and enemy_id == _enemy_id: return
	_cracked = cracked
	_element = element
	var level := _quality if enemy_id in ["taotie","taotie_boss"] and _quality >= InkDepth.Quality.MEDIUM else 0
	if enemy_id == _enemy_id and _built_level == level and has_valid_visual():
		for mat in _materials: mat.set_shader_parameter("aura_color",InkTheme.elem_colors(element)[2])
		if shield_amt != _shield_val: set_shield(shield_amt)
		return
	if _capture: _capture.kill()
	if _flash: _flash.kill()
	_captured = false
	set_mechanic_pose()
	_enemy_id = enemy_id
	_built_level = level
	_pivot.show()
	_shadow.show()
	_smear_layer.show()
	_shield_rect.show()
	_pivot.transform = Transform2D(0.,Vector2.ONE*rig_scale,0.,Vector2.ZERO)
	for c in _pivot.get_children(): c.free()
	_rig = {}
	_layered = false
	_mat = null
	_mesh = null
	_materials.clear()
	_action = ""
	_striking = false
	_strike_target = null
	_jaw_open = 0.
	_claw_reach = 0.
	_recoil = 0.
	dash.proxy = null
	dash.sources.clear()
	var tex := DataDB.enemy_texture(enemy_id)
	if not tex: return
	if level:
		_rig = InkRigLayers.build(_pivot,DataDB.depth_profile("foes",DataDB.enemies[enemy_id].assetKey if enemy_id in ShanhaiBosses.REGIONAL else enemy_id),_make_material,level,
			["head","body","mane","claw_far","claw_near","horn_far","horn_near","armor","mouth","jaw_lower","jaw_upper","ornament"]
			+ (["bronze","fang_upper","fang_lower"] if level==3 else []),
			["mouth","muzzle","head","hit","chest","claw"])
	_layered = not _rig.is_empty()
	if _layered:
		_materials.append_array(_rig.materials)
		dash.proxy = tex
		dash.proxy_size = Vector2(440,340)
		_pose_boss()
	else:
		_mat = _make_material()
		_mesh = InkRigLayers.make_mesh(tex,Vector2(440,340),Vector2(0,-170),_mat,10,8)
		_pivot.add_child(_mesh)
		dash.sources[1] = _mesh
		_materials.append(_mat)
	set_shield(shield_amt)

func _make_material() -> ShaderMaterial:
	var mat := ShaderMaterial.new()
	mat.shader = _cel_shader
	mat.set_shader_parameter("dissolve_amount",0.)
	mat.set_shader_parameter("breath_amp",.042)
	mat.set_shader_parameter("facing",-1.)
	mat.set_shader_parameter("outline_width",3.6)
	mat.set_shader_parameter("aura_color",InkTheme.elem_colors(_element)[2])
	mat.set_shader_parameter("spirit_glow",.35 if DataDB.enemies.get(_enemy_id,{}).get("rank","normal") == "boss" else 0.)
	if _enemy_id in ["chaos","xiangliu","dijiang","gonggong"]:
		mat.set_shader_parameter("sway_amp",.42)
		mat.set_shader_parameter("sway_freq",3.4)
		if _enemy_id == "chaos": mat.set_shader_parameter("ink_wobble",.55)
	elif _enemy_id in ["zhuyin","qitu","cangfeng","gudiao","gudiaoElite"]:
		mat.set_shader_parameter("flutter_amp",.38)
	return mat

func has_valid_visual() -> bool:
	if _captured: return false
	if _layered: return InkRigLayers.valid(_rig)
	return is_instance_valid(_mesh) and not _mesh.is_queued_for_deletion() and _mesh.is_visible_in_tree() \
		and _mesh.texture != null and _mesh.texture == DataDB.enemy_texture(_enemy_id) \
		and _mesh.material == _mat and _mat != null and _mat.shader != null

func shield_amount() -> int:
	return _shield_val

func set_shield(amount: int) -> void:
	_shield_val = amount
	if _shield_rect and _shield_rect.material is ShaderMaterial:
		var tw := create_tween()
		tw.tween_property(_shield_rect.material, "shader_parameter/shield_alpha", 0.48 if amount > 0 else 0.0, 0.2)

func pulse_shield_block() -> void:
	if _shield_rect and _shield_rect.material is ShaderMaterial:
		var sm := _shield_rect.material as ShaderMaterial
		sm.set_shader_parameter("hit_pulse", 1.0)
		var tw := create_tween()
		tw.tween_property(sm, "shader_parameter/hit_pulse", 0.0, 0.28)
	_vx += 180.0
	_vsx -= 2.0
	_vsy += 1.6

func trigger_windup() -> void:
	if _layered: set_jaw_open(.34)
	_vx += 340.0
	_vlean += 2.8
	_vsx += 2.8
	_vsy -= 2.4

func perform_dash_strike(target_local_x: float, lift: float, speed: float = 1., target: BeastRig = null) -> void:
	if _layered:
		_strike_target = target
		_striking = true
	dash.start(target_local_x-position.x,lift,speed)

func trigger_hit(heavy: bool = false, elem_col: Color = Color(1.0, 0.98, 0.90)) -> void:
	var k := 1.5 if heavy else 1.0
	_vx += 520.0 * k
	_vlean += 4.6 * k
	_vsx -= 5.2 * k
	_vsy += 4.6 * k
	_recoil = .65*k
	_flash_all(elem_col,1.,.11 if heavy else .07)

func trigger_break_shock() -> void:
	_vx += 680.0
	_vy -= 260.0
	_vlean += 6.0
	_vsx -= 4.2
	_vsy += 4.8
	_recoil = 1.
	_flash_all(Color(1.,.45,.32),.85,.14)

func _flash_all(col: Color, amount: float, duration: float) -> void:
	if _flash: _flash.kill()
	_flash = create_tween().set_parallel()
	for mat in _materials:
		mat.set_shader_parameter("flash_color",col)
		mat.set_shader_parameter("flash_amount",amount)
		_flash.tween_property(mat,"shader_parameter/flash_amount",0.,duration)

func play_capture_dissolve(dur: float = 0.55) -> void:
	if _captured: return
	set_mechanic_pose()
	_captured = true
	_shield_rect.hide()
	_shadow.hide()
	_smear_layer.hide()
	_capture = create_tween().set_parallel()
	for mat in _materials:
		mat.set_shader_parameter("dissolve_edge",Color(2.4,.72,.32,1.))
		_capture.tween_property(mat,"shader_parameter/dissolve_amount",1.05,dur).set_trans(Tween.TRANS_CUBIC)
	_capture.tween_property(_pivot,"scale",Vector2(.08,.08),dur)
	_capture.tween_property(_pivot,"rotation",TAU*1.15,dur)
	_capture.chain().tween_callback(_pivot.hide)

func get_socket_world(kind: String) -> Vector2:
	if _layered and _rig.sockets.has(kind): return _rig.sockets[kind].global_position
	if kind == "weapon": return _pivot.to_global(Vector2(-84,-197))
	return _pivot.to_global(Vector2(-130,-168) if kind in ["mouth","muzzle"] else Vector2(0,-140))

func get_hit_center_world() -> Vector2:
	return get_socket_world("hit")

func trigger_roar(power := 1.) -> void:
	if not _layered or _captured: return
	_vy -= 170.*power
	_vsx += 1.5*power
	_begin_action("roar",.52)

func trigger_swallow(rate := 1.) -> void:
	if not _layered or _captured: return
	_begin_action("swallow",.32/rate)

func trigger_release(rate := 1.) -> void:
	if not _layered or _captured: return
	_begin_action("release",.28/rate)

func _begin_action(pose: String, duration: float, progress := 0.) -> void:
	_duration = duration
	_action = pose
	_progress = progress
	_sample_action()
	_pose_boss()

func set_jaw_open(value: float) -> void:
	_jaw_open = clampf(value,0,1)
	if _layered: _pose_boss()

func set_claw_reach(value: float) -> void:
	_claw_reach = clampf(value,0,1)
	if _layered: _pose_boss()

func set_test_pose(pose: String, progress: float) -> void:
	if not _layered or _captured: return
	_claw_reach = 0.
	_jaw_open = 0.
	_begin_action(pose,1.,clampf(progress,0.,1.))

func _sample_action() -> void:
	var p := _progress
	match _action:
		"swallow","roar": _jaw_open = smoothstep(.05,.36,p)*(1.-smoothstep(.52,.93,p))
		"release": _jaw_open = (1.-smoothstep(.23,.88,p))
		"claw": _claw_reach = sin(p*PI)
	if p >= 1.: _action = ""

func _pose_boss() -> void:
	var l: Dictionary = _rig.layers
	var t := _time*(3.6 if _cracked else 2.1)
	var jaw := _jaw_open
	var paw := _claw_reach
	var coil := smoothstep(0.,InkDash.COIL,dash.elapsed)*(1.-smoothstep(InkDash.COIL,InkDash.CONTACT,dash.elapsed))
	l.body.scale = Vector2(1.+.034*jaw,1.+.018*sin(t)-.067*coil)
	l.head.angle = .012*sin(t-.54) + .068*_recoil-.046*coil+(.093 if _action=="roar" else -.062)*jaw
	l.head.scale = Vector2.ONE*(1.+.075*jaw+.05*paw)
	l.mane.angle = .022*sin(t*1.18)-.067*_recoil-.035*jaw
	l.armor.angle = .016*sin(t-.64)+.079*_recoil-.072*paw
	l.horn_near.angle = .011*sin(t+.24)+.026*_recoil
	l.horn_far.angle = -.013*sin(t-.44)
	l.ornament.angle = .065*sin(t-.86)+.16*paw-.13*_recoil
	l.jaw_upper.angle = .062*jaw
	l.jaw_lower.angle = -.16*jaw
	l.mouth.scale = Vector2(1.+.08*jaw,1.+.30*jaw)
	l.claw_far.angle = -.012*sin(t)+.08*coil
	l.claw_near.angle = .012*sin(t-.82)+.46*paw-.09*coil
	l.claw_near.scale = Vector2.ONE*(1.+.32*paw+.46*dash.depth_push)
	_rig.root.scale = Vector2.ONE*(1.+.12*paw+.055*jaw)
	InkRigLayers.project(_rig,dash.view(_view),get_parent())

func _animate_boss(delta: float) -> void:
	_recoil = maxf(0.,_recoil-4.*delta)
	if _action:
		_progress = minf(1.,_progress+delta/_duration)
		_sample_action()
	if dash.elapsed < InkDash.FINISH:
		var t := dash.elapsed
		_claw_reach = smoothstep(.07,InkDash.CONTACT-.05,t)*(1.-smoothstep(InkDash.RELEASE,InkDash.FINISH,t))
		_jaw_open = (.28+.42*_claw_reach)*(1.-smoothstep(InkDash.RELEASE,InkDash.FINISH,t))
	elif _striking:
		_striking = false
		_strike_target = null
		_claw_reach = 0.
		_jaw_open = 0.
	_pose_boss()
	if is_instance_valid(_strike_target):
		var aim := _strike_target.get_socket_world("chest")
		var correction := to_local(aim)-to_local(get_socket_world("claw"))
		var contact := smoothstep(InkDash.COIL,InkDash.CONTACT,dash.elapsed)*(1.-smoothstep(InkDash.RELEASE,InkDash.FINISH,dash.elapsed))
		_pivot.position += correction*contact

func _process(delta: float) -> void:
	if _captured: return
	var dt := minf(0.05, delta)
	_time += dt
	_quirk_timer -= dt
	if _quirk_timer <= 0.0:
		_quirk_timer = _rng.randf_range(2.2, 4.4)
		if ["cangfeng", "gudiao", "gudiaoElite", "qitu", "zhuyin"].has(_enemy_id):
			_vy -= 210.0
		elif _enemy_id == "chaos":
			_vlean += _rng.randf_range(-2.2, 2.2)
		else:
			_vy -= 140.0
			_vx -= 95.0

	var target_y := 0.0
	if ["zhuyin", "chaos", "dijiang"].has(_enemy_id):
		target_y = -24.0 + sin(_time * 2.1) * 14.0
	elif ["cangfeng", "gudiao", "gudiaoElite", "qitu"].has(_enemy_id):
		target_y = -18.0 + sin(_time * 2.8) * 10.0

	# Spring integration
	var h := dt
	_vx += (-_x * 380.0 - _vx * 24.0) * h
	_x += _vx * h
	_vy += ((target_y - _y) * 340.0 - _vy * 22.0) * h
	_y += _vy * h
	_vsx += ((1.0 - _sx) * 420.0 - _vsx * 22.0) * h
	_sx = clampf(_sx + _vsx * h, 0.72, 1.32)
	_vsy += ((1.0 - _sy) * 420.0 - _vsy * 22.0) * h
	_sy = clampf(_sy + _vsy * h, 0.72, 1.32)
	_vlean += (-_lean * 280.0 - _vlean * 18.0) * h
	_lean += _vlean * h

	dash.advance(delta,_pivot,_smear_layer)
	_pivot.position = Vector2(_x, _y)+dash.offset
	_shield_rect.position = _pivot.position+Vector2(-215,-345)
	_shield_rect.visible = dash.elapsed >= InkDash.FINISH
	_pivot.scale = rig_scale*dash.pose_scale(Vector2(_sx,_sy+.03*sin(2.1*_time)))
	_pivot.rotation = _lean * 0.075+dash.pitch

	if _layered: _animate_boss(delta)
	_update_shadow()

	for mat in _materials: mat.set_shader_parameter("time_sec", _time)
	if _mat != null:
		_mat.set_shader_parameter("breath_speed", 3.6 if _cracked else 2.1)
		_mat.set_shader_parameter("lean_x", _lean * 0.22)
	if _shield_rect and _shield_rect.material is ShaderMaterial:
		(_shield_rect.material as ShaderMaterial).set_shader_parameter("time_sec", _time)
