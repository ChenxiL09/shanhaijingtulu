class_name BeastRig
extends Node2D

## Living Expressive《雾山五行》Beast Rig
## - Subdivided Polygon2D meshes bound to ink_cel_character.gdshader (ground-locked paws!)
## - Second-order damped springs for Root / Chest / Neck / Tail / Wing / Aura
## - Personality Idle per Genus (beast/scale/bird/deity/eldritch) + Element ambiance + HP-danger / Suspense!
## - Smear ghost trail on dashes & dives + persistent card-buff rig attachments (triple/graft/hibernate/gather/wild)

signal landed
var dash := InkDash.new()
static var _spirits: Dictionary = {}

static func spirit_art(id: String) -> Texture2D:
	var direct := DataDB.spirit_texture(id)
	if direct: return direct
	if _spirits.is_empty():
		var atlas := preload("res://assets/art/spirits/six.png").get_image()
		var pieces := {"fenghuang":Rect2i(0,0,540,505),"bifang":Rect2i(547,0,465,502),"xuanwu":Rect2i(998,69,538,411),
			"qiongqi":Rect2i(0,525,525,440),"baize":Rect2i(525,525,470,440),"qilin":Rect2i(1008,518,528,447)}
		for key in pieces:
			var sprite := atlas.get_region(pieces[key])
			# The crane's beak sits just above the tortoise's leftmost cloud.
			if key == "xuanwu": sprite.fill_rect(Rect2i(0,0,17,144),Color.TRANSPARENT)
			if key == "bifang": sprite.fill_rect(Rect2i(452,241,13,150),Color.TRANSPARENT)
			_spirits[key] = ImageTexture.create_from_image(sprite)
	return _spirits.get(id)

class Spring1D:
	var pos: float = 0.0
	var vel: float = 0.0
	var stiffness: float = 340.0
	var damping: float = 22.0
	func _init(stiff: float = 340.0, damp: float = 22.0) -> void:
		stiffness = stiff
		damping = damp
	func step(dt: float, target: float) -> float:
		var rem := dt
		while rem > 0.0:
			var h := minf(0.008, rem)
			vel += ((target - pos) * stiffness - vel * damping) * h
			pos += vel * h
			rem -= h
		return pos
	func impulse(v: float) -> void:
		vel += v

@export var facing: float = 1.0 # 1 = right (player), -1 = left (enemy)
@export var rig_scale: float = 0.72

var _cel_shader: Shader
var _shield_shader: Shader

var _shadow: InkStage.Footing
const ORIGIN := Vector2(300,348)
const MUZZLE := Vector2(72,-12)
const CHEST := Vector2(0,-140)
const LONG_NECKS := ["deer","snake","marsh","fuzhuHead","dragonHead","xiangliuHead","moonFox"]
var _overworld := false
var _battle_quality := Vector2i.ZERO
var _depth_quality: int = InkDepth.Quality.OFF
var _spirit_quality := 0
var _spirit_rig := {}
var _summon := 1.
var _summon_duration := 1.
var _strike := 1.
var _strike_duration := 1.
var _depth_active := false
var _depth_view := Vector2.ZERO
var _depth_meshes: Array[Dictionary] = []
var _lineup_key := ""
var _wild_flags: Array = []
var _broken_axes := 0
var _part_hide_mask := 0
var _part_snap_t: Array[float] = [0.,0.,0.,0.,0.]
var _tail_limit := .32
var _aura_mat: ShaderMaterial
var _phantom_mats: Array[ShaderMaterial] = []
var _assembly_root: Node2D
var _foot_inlay_holder: Node2D
var _pivot: Node2D
var _aura_holder: Node2D
var _wing_holder: Node2D
var _tail_holder: Node2D
var _body_holder: Node2D
var _head_holder: Node2D
var _spirit_holder: Node2D
var _buff_layer: Node2D
var _shield_rect: ColorRect
var _smear_layer: Node2D

var _mats: Array = []
var _body_mat: ShaderMaterial
var _head_mat: ShaderMaterial
var _tail_mat: ShaderMaterial
var _wing_mat: ShaderMaterial
var _spirit_mat: ShaderMaterial

var _x := Spring1D.new(380.0, 24.0)
var _y := Spring1D.new(420.0, 22.0)
var _lean := Spring1D.new(300.0, 18.0)
var _sx := Spring1D.new(420.0, 22.0)
var _sy := Spring1D.new(420.0, 22.0)
var _head_rot := Spring1D.new(260.0, 16.0)
var _tail_rot := Spring1D.new(200.0, 12.0)
var _wing_rot := Spring1D.new(240.0, 15.0)
var _assemble_pulse: Array = [Spring1D.new(600.0, 18.0), Spring1D.new(600.0, 18.0), Spring1D.new(600.0, 18.0), Spring1D.new(600.0, 18.0), Spring1D.new(600.0, 18.0)]

var _time: float = 0.0
var _lead_genus: String = "beast"
var _lead_element: String = "metal"
var _spirit_id: String = ""
var _whole_spirit: bool = false
var _broken_head: bool = false
var _blinded: bool = false
var _danger_mode: bool = false
var _suspense_mode: bool = false
var _part_ids: Array = ["tiger", "sheep", "claw"]
var _shield_val: int = 0
var _buff_triple: bool = false
var _buff_graft: bool = false
var _buff_hold: bool = false
var _buff_gather: String = "" # "", "attack", "shield"
var _personality_timer: float = 2.4
var _quirk_active: float = 0.0
var _quirk_kind: int = 0
var _base_head_scale: float = 1.0
var _base_tail_scale: float = 1.0
var _base_wing_scale: float = 1.0
var _rng := RandomNumberGenerator.new()

func _ready() -> void:
	_rng.randomize()
	_sx.pos = 1.0
	_sy.pos = 1.0
	for s in _assemble_pulse:
		s.pos = 1.0
	_cel_shader = preload("res://shaders/ink_cel_character.gdshader")
	_shield_shader = preload("res://shaders/shield_hex.gdshader")

	_smear_layer = Node2D.new()
	add_child(_smear_layer)

	_shadow = InkStage.Footing.new()
	_shadow.position = Vector2(0, 8)
	add_child(_shadow)

	_pivot = Node2D.new()
	_pivot.scale = Vector2(rig_scale * facing, rig_scale)
	add_child(_pivot)

	_assembly_root = Node2D.new()
	_foot_inlay_holder = Node2D.new()
	_aura_holder = Node2D.new()
	_wing_holder = Node2D.new()
	_tail_holder = Node2D.new()
	_body_holder = Node2D.new()
	_head_holder = Node2D.new()
	_spirit_holder = Node2D.new()
	_buff_layer = Node2D.new()

	_pivot.add_child(_aura_holder)
	_pivot.add_child(_assembly_root)
	for holder in [_wing_holder, _tail_holder, _body_holder, _foot_inlay_holder, _head_holder]:
		_assembly_root.add_child(holder)
	_pivot.add_child(_spirit_holder)
	_pivot.add_child(_buff_layer)

	# Jade and bronze trigram rim
	_shield_rect = ColorRect.new()
	_shield_rect.position = Vector2(-210, -340)
	_shield_rect.size = Vector2(420, 360)
	_shield_rect.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var shmat := ShaderMaterial.new()
	shmat.shader = _shield_shader
	shmat.set_shader_parameter("shield_alpha", 0.0)
	_shield_rect.material = shmat
	add_child(_shield_rect)
	if _overworld:
		for layer in [_smear_layer, _shadow, _shield_rect, _buff_layer]: layer.hide()
		set_lineup(_part_ids,_spirit_id)

func set_overworld_mode(enabled: bool) -> void:
	if enabled == _overworld: return
	_overworld = enabled
	if enabled:
		_battle_quality = Vector2i(_depth_quality, _spirit_quality)
		_depth_quality = InkDepth.Quality.OFF
		_spirit_quality = InkDepth.Quality.OFF
	else:
		_depth_quality = _battle_quality.x
		_spirit_quality = _battle_quality.y
	if not is_node_ready(): return
	for layer in [_smear_layer, _shadow, _shield_rect, _buff_layer]: layer.visible = not enabled
	_pivot.position = Vector2.ZERO
	_pivot.rotation = 0.0
	for holder in [_head_holder, _wing_holder, _tail_holder]: holder.rotation = 0.0
	if _lineup_key:
		_lineup_key = ""
		set_lineup(_part_ids, _spirit_id, _broken_head, _blinded, _wild_flags, _shield_val, _broken_axes)

func set_overworld_lineup(part_ids: Array, spirit_id: String) -> void:
	set_overworld_mode(true)
	if not is_node_ready():
		_part_ids = part_ids.duplicate()
		_spirit_id = spirit_id
		return
	set_lineup(part_ids, spirit_id)

func _map_sprite(holder: Node2D, tex: Texture2D, extent: Vector2, center: Vector2, mirror := false) -> void:
	var sprite := Sprite2D.new()
	var img := tex.get_image()
	img.generate_mipmaps()
	sprite.texture = ImageTexture.create_from_image(img)
	sprite.texture_filter = CanvasItem.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS
	sprite.position = center
	sprite.scale = Vector2.ONE * minf(extent.x/tex.get_width(), extent.y/tex.get_height())
	sprite.flip_h = mirror
	holder.add_child(sprite)

func set_depth_quality(level: int, spirit_level := -1) -> void:
	if _overworld: return
	if spirit_level < 0: spirit_level = _spirit_quality
	for kind in ["head", "longNeck", "body", "tail", "wing", "aura"]:
		var profile := DataDB.depth_profile("parts", kind)
		if not profile.has("depthZ") or (kind not in ["body", "aura"] and not profile.has_all(["fixedRadius", "freeRadius"])):
			level = InkDepth.Quality.OFF
	if (not DataDB.depth_profile("parts", "body").has("footRadii")
			or not DataDB.depth_profile("attachmentOverrides", "rock").has("offsetXByBody")
			or not DataDB.depth_profile("attachmentOverrides", "forepaw").has_all(["size","center","baseTail"])):
		level = InkDepth.Quality.OFF
	if _depth_quality == level and _spirit_quality == spirit_level: return
	_spirit_quality = spirit_level
	_depth_quality = level
	reset_depth_pose()
	if not _lineup_key.is_empty():
		set_lineup(_part_ids, _spirit_id, _broken_head, _blinded, _wild_flags, _shield_val, _broken_axes)

func set_view_angles(yaw: float, pitch: float) -> void:
	if not _depth_quality and _spirit_rig.is_empty(): return
	var view := Vector2(yaw, pitch)
	if _depth_view.is_equal_approx(view): return
	_depth_view = view
	_update_depth()
	if _depth_active: _animate_buffs()

func reset_depth_pose() -> void:
	_depth_view = Vector2.ZERO
	_update_depth()

func _update_depth() -> void:
	if _spirit_rig:
		InkRigLayers.project(_spirit_rig,dash.view(_depth_view),get_parent())
		return
	if _depth_meshes.is_empty(): return
	var stage := get_parent() as CanvasItem
	if not stage: stage = self
	var view := dash.view(_depth_view)
	var direction := InkDepth.project(1.0,view.x,view.y)
	for item in _depth_meshes:
		var mesh: Polygon2D = item.mesh
		var mat: ShaderMaterial = item.material
		var delta := direction * float(item.depth)
		var shift := InkDepth.local_delta(mesh, stage, delta) if not delta.is_zero_approx() else Vector2.ZERO
		if not shift.is_equal_approx(item.shift):
			mat.set_shader_parameter("depth_shift_local", shift)
			item.shift = shift
		if item.mode == 1:
			var holder := mesh.get_parent() as Node2D
			var inverse := Vector2.from_angle(-holder.rotation) * (float(item.base) / holder.scale.x)
			if not inverse.is_equal_approx(item.inverse):
				mat.set_shader_parameter("joint_inverse", inverse)
				item.inverse = inverse

func get_socket_world(kind: String) -> Vector2:
	if _spirit_rig:
		if kind == "body": kind = "chest"
		if _spirit_rig.sockets.has(kind): return _spirit_rig.sockets[kind].global_position
	match kind:
		"neck": return _head_holder.global_position
		"head":
			if _depth_active and not _broken_head:
				return _head_holder.global_position.lerp(get_muzzle_world(), .4)
			return _head_holder.global_position
		"muzzle": return get_muzzle_world()
		"tail": return _tail_holder.global_position
		"wing": return _wing_holder.global_position
		"aura":
			if _depth_active and _aura_mat:
				return _aura_holder.to_global(_shift(_aura_mat))
			return _aura_holder.global_position
		"chest", "body":
			if _depth_active: return _body_holder.to_global(CHEST)
			return _pivot.to_global(CHEST)
	return global_position + Vector2(0, -120 * rig_scale)

func _shift(mat: ShaderMaterial) -> Vector2:
	return mat.get_shader_parameter("depth_shift_local") * float(mat.get_shader_parameter("depth_strength"))

func get_muzzle_world() -> Vector2:
	if _spirit_rig: return get_socket_world("muzzle")
	if not _depth_active:
		if not dash.quality: return _head_holder.global_position + Vector2(72.0 * facing * rig_scale, -12.0 * rig_scale)
		return _head_holder.to_global(MUZZLE) if not _broken_head else get_socket_world("chest")
	if _broken_head or not _head_mat: return get_socket_world("chest")
	var w := InkDepth.joint_weight(MUZZLE.length() * rig_scale * _base_head_scale,
		_head_mat.get_shader_parameter("joint_fixed_radius"), _head_mat.get_shader_parameter("joint_free_radius"))
	var locked := _assembly_root.to_global(_head_holder.position + MUZZLE * _base_head_scale)
	return locked.lerp(_head_holder.to_global(MUZZLE + _shift(_head_mat)), w)

func set_lineup(part_ids: Array, spirit_id: String = "", broken: bool = false, blinded: bool = false,
		wild_flags: Array = [], shield_amt: int = 0, broken_axes := 0) -> void:
	var key := JSON.stringify([part_ids, spirit_id, broken, _spirit_quality if spirit_id == "fuzhu" else _depth_quality])
	_blinded = blinded
	_wild_flags = wild_flags.duplicate()
	_broken_axes = broken_axes
	if _shield_val != shield_amt: set_shield(shield_amt)
	if key != _lineup_key:
		_lineup_key = key
		_part_ids = part_ids.duplicate()
		_spirit_id = spirit_id
		_broken_head = broken
		_rebuild_lineup()
		_update_depth()
		_rebuild_buff_visuals()
	else:
		_update_status()

func _update_status() -> void:
	for mat in _mats:
		var axis := int(mat.get_meta("axis", -1))
		var sealed := _depth_active and axis >= 0 and (_broken_axes & (1 << axis)) != 0
		var wild := axis >= 0 and axis < _wild_flags.size() and bool(_wild_flags[axis])
		mat.set_shader_parameter("is_blinded", 1.0 if _blinded else (.62 if sealed else 0.0))
		mat.set_shader_parameter("wild_iridescence", 1.0 if wild and (axis != 4 or _depth_active) else 0.0)
		if _whole_spirit: mat.set_shader_parameter("spirit_glow", 0.0 if _blinded else .42)
	for mat in _phantom_mats:
		mat.set_shader_parameter("is_blinded", 1.0 if _blinded and _depth_active else 0.0)
		mat.set_shader_parameter("wild_iridescence", 1.0 if _depth_active and _wild_flags and _wild_flags[0] else 0.0)

func _rebuild_lineup() -> void:
	_mats.clear()
	_depth_meshes.clear()
	_head_mat = null
	_body_mat = null
	_tail_mat = null
	_wing_mat = null
	_aura_mat = null
	_spirit_mat = null
	_spirit_rig = {}
	_strike = 1.
	_summon = 1.
	dash.proxy = null
	dash.sources.clear()
	for holder in [_aura_holder, _wing_holder, _tail_holder, _body_holder, _foot_inlay_holder, _head_holder, _spirit_holder]:
		for c in holder.get_children(): c.free()
	_assembly_root.scale = Vector2.ONE
	_body_holder.scale = Vector2.ONE
	var sp_tex := spirit_art(_spirit_id) if _spirit_id != "" else null
	_whole_spirit = sp_tex != null
	_depth_active = _depth_quality > 0 and not _whole_spirit
	var head_id := str(_part_ids[0]) if _part_ids.size() > 0 else "tiger"
	var body_id := str(_part_ids[1]) if _part_ids.size() > 1 else "sheep"
	var tail_id := str(_part_ids[2]) if _part_ids.size() > 2 else "claw"
	var head: Dictionary = DataDB.parts.get(head_id, {})
	var body: Dictionary = DataDB.parts.get(body_id, {})
	_lead_genus = str(head.get("genus", "beast"))
	_lead_element = str(head.get("element", "metal"))
	if _lead_element == "wild": _lead_element = str(body.get("element", "fire"))
	if _whole_spirit and _overworld:
		_map_sprite(_spirit_holder, sp_tex, Vector2(560,360), Vector2(0,-180))
		return
	if _whole_spirit:
		_lead_genus = str({"fenghuang":"bird","bifang":"bird","yinglong":"scale","xuanwu":"scale","baize":"deity","taotie":"eldritch"}.get(_spirit_id,"beast"))
		_lead_element = str(SynthChoreographer.SPIRIT_ELEMENT.get(_spirit_id,_lead_element))
		var make_material := _make_cel_mat.bind(0.,InkTheme.elem_colors(_lead_element)[2],.42)
		if _spirit_quality >= InkDepth.Quality.MEDIUM and _spirit_id == "fuzhu":
			_spirit_rig = InkRigLayers.build(_spirit_holder,DataDB.depth_profile("spirits",_spirit_id),make_material,_spirit_quality,
				["body","neck","head","tail_far","tail_near","leg_front","leg_back","leg_back_far","horn_near","horn_far","ornament"]
				+ (["leg_front_far","tassels"] if _spirit_quality==3 else []),
				["head","neck","muzzle","chest","tail","hoof"])
		if _spirit_rig:
			_mats.append_array(_spirit_rig.materials)
			dash.proxy = sp_tex
			dash.proxy_size = Vector2(560,360)
		else:
			_spirit_mat = make_material.call()
			_spirit_mat.set_shader_parameter("flutter_amp", .62 if _lead_genus == "bird" else .12)
			dash.sources[1] = InkRigLayers.make_mesh(sp_tex, Vector2(560,360), Vector2(0,-180), _spirit_mat, 10, 6)
			_spirit_holder.add_child(dash.sources[1])
			_mats.append(_spirit_mat)
		_head_holder.position = Vector2(150, -210)
		_tail_holder.position = Vector2(-150, -160)
		_wing_holder.position = Vector2(-10, -220)
		_aura_holder.position = Vector2(0, -240)
		return

	var torso := str(body.get("parentId", ""))
	if not DataDB.skeletons.has(torso): torso = str(body.get("assetKey", "sheep"))
	if not DataDB.skeletons.has(torso): torso = "sheep"
	var skel: Dictionary = DataDB.skeletons[torso]
	_base_head_scale = _attach(_head_holder, skel.headAnchor)
	_base_tail_scale = _attach(_tail_holder, skel.tailAnchor)
	_base_wing_scale = _attach(_wing_holder, skel.wingAnchor)
	_aura_holder.position = Vector2(-36, -240)
	var feet: Array = DataDB.feet.get(torso, DataDB.feet.sheep)
	var rear := Vector2(feet[0], feet[1]) - ORIGIN
	var front := Vector2(feet[2], feet[3]) - ORIGIN
	var long_neck := str(head.get("parentId", head_id)) in LONG_NECKS
	var neck := "longNeck" if long_neck else "head"
	var glow := not _spirit_id.is_empty()

	if _part_ids.size() > 4 and _part_ids[4] != "":
		_aura_mat = _part(4, "aura", _aura_holder, DataDB.part_texture(_part_ids[4]), Vector2(235,235), Vector2.ZERO, .55)
		if _aura_mat: _aura_mat.set_shader_parameter("sway_amp", .3)
	if _part_ids.size() > 3 and _part_ids[3] != "":
		var wing_id: String = _part_ids[3]
		var cfg := DataDB.depth_profile("attachmentOverrides", "wing") if _depth_active else {}
		var center: Array = cfg.get("center", {}).get(wing_id, [-110,-82])
		_wing_mat = _part(3, "wing", _wing_holder, DataDB.part_texture(wing_id), Vector2(280,210),
			Vector2(center[0], center[1]), .25 if glow else 0.0, wing_id in cfg.get("mirrorX", []))
		if _wing_mat: _wing_mat.set_shader_parameter("flutter_amp", .45)
	_build_tail(body_id, tail_id, rear, front, glow)
	_body_mat = _part(1, "body", _body_holder, DataDB.part_texture(body_id), Vector2(390,250), Vector2(0,-125), .22 if glow else 0.0)
	if _depth_active and _body_mat:
		_body_mat.set_shader_parameter("neck_joint", _joint(_head_holder, neck))
		_body_mat.set_shader_parameter("tail_joint", _joint(_tail_holder, "tail"))
		_body_mat.set_shader_parameter("wing_joint", _joint(_wing_holder, "wing"))
		_body_mat.set_shader_parameter("feet_local", Vector4(rear.x, rear.y, front.x, front.y))
		var radii: Array = DataDB.depth_profile("parts", "body").footRadii
		_body_mat.set_shader_parameter("foot_radii", Vector2(radii[0], radii[1]))
	if not _broken_head:
		var cols := InkTheme.elem_colors(_lead_element)
		var ruff := _InkManeRuff.new()
		ruff.base_col = Color(str(skel.get("ink", "#a69076"))).lerp(cols[1], .28)
		ruff.accent_col = cols[2]
		ruff.position = Vector2(-12, 8)
		_head_holder.add_child(ruff)
		ruff.visible = not _overworld
		_head_mat = _part(0, neck, _head_holder, DataDB.part_texture(head_id),
			Vector2(236,236) if long_neck else Vector2(224,212), Vector2(18,-32) if long_neck else Vector2(14,-18), .25 if glow else 0.0)

func _attach(holder: Node2D, anchor: Dictionary) -> float:
	holder.position = Vector2(anchor.x, anchor.y) - ORIGIN
	holder.scale = Vector2.ONE * float(anchor.scale)
	return anchor.scale

func _joint(holder: Node2D, kind: String) -> Vector4:
	var profile := DataDB.depth_profile("parts", kind)
	return Vector4(holder.position.x, holder.position.y, profile.fixedRadius, profile.freeRadius)

func _build_tail(body: String, id: String, rear: Vector2, front: Vector2, glow: bool) -> void:
	var tex := DataDB.part_texture(id)
	var rock := DataDB.depth_profile("attachmentOverrides", "rock") if _depth_active and id == "rock" else {}
	var center := Vector2(-72 + float(rock.get("offsetXByBody", {}).get(body, 0)), -62)
	_tail_limit = float(rock.get("maxRotation", DataDB.depth_profile("parts", "tail").get("maxRotation", .32)))
	if _depth_active: _tail_holder.rotation = clampf(_tail_holder.rotation, -_tail_limit, _tail_limit)
	if _depth_active and DataDB.is_foot_inlay(id):
		var foot := DataDB.depth_profile("attachmentOverrides", "forepaw")
		var base := DataDB.base_part_texture(str(foot.get("baseTail", {}).get(id, id)))
		if base and tex and foot.has("size") and foot.has("center"):
			var mat := _make_cel_mat(1, InkTheme.elem_colors(_lead_element)[2], 0)
			mat.set_meta("axis", 2)
			mat.set_shader_parameter("depth_mode", 4)
			mat.set_shader_parameter("outline_mode", 2)
			_mats.append(mat)
			for at in [rear, front]:
				var mesh := InkRigLayers.make_mesh(tex, Vector2(foot.size[0], foot.size[1]), Vector2(foot.center[0], foot.center[1]), mat, 1, 1)
				mesh.position = at
				dash.sources[5+_foot_inlay_holder.get_child_count()] = mesh
				_foot_inlay_holder.add_child(mesh)
			tex = base
	_tail_mat = _part(2, "tail", _tail_holder, tex, Vector2(216,198), center, .2 if glow else 0.0, false, rock)
	if _tail_mat:
		_tail_mat.set_shader_parameter("sway_amp", .03 if rock else .32)
		_tail_mat.set_shader_parameter("flutter_amp", .02 if rock else .28)

func _part(axis: int, kind: String, holder: Node2D, tex: Texture2D, size: Vector2,
		center: Vector2, glow: float, mirror := false, override := {}) -> ShaderMaterial:
	if not tex: return null
	if _overworld:
		_map_sprite(holder, tex, size, center, mirror)
		return null
	var mat := _make_cel_mat(0.0 if axis == 1 else 1.0, InkTheme.elem_colors(_lead_element)[2], glow)
	mat.set_meta("axis", axis)
	_mats.append(mat)
	var grid: Vector2i = [Vector2i(6,6), Vector2i(10,6), Vector2i(8,6), Vector2i(8,6), Vector2i(6,6)][axis]
	var pin := Vector2.INF
	if _depth_active:
		grid = [Vector2i(8,8), Vector2i(12,8), Vector2i(12,8), Vector2i(12,8), Vector2i(6,6)][axis]
		pin = MUZZLE if axis == 0 else (CHEST if axis == 1 else Vector2.ZERO)
	var mesh := InkRigLayers.make_mesh(tex, size, center, mat, grid.x, grid.y, pin, mirror)
	dash.sources[axis] = mesh
	if axis == 4: mesh.modulate.a = .72
	holder.add_child(mesh)
	if _depth_active:
		var profile := DataDB.depth_profile("parts", kind)
		var mode := 2 if axis == 1 else (3 if axis == 4 else 1)
		var base := holder.scale.x if mode == 1 else 1.0
		mat.set_shader_parameter("depth_mode", mode)
		mat.set_shader_parameter("depth_strength", [0.0, .15, .75, 1.0][_depth_quality])
		mat.set_shader_parameter("depth_shift_local", Vector2.ZERO)
		mat.set_shader_parameter("rest_scale", Vector2.ONE * (rig_scale * base))
		mat.set_shader_parameter("joint_local", Vector2.ZERO)
		mat.set_shader_parameter("joint_inverse", Vector2.RIGHT)
		mat.set_shader_parameter("joint_fixed_radius", float(profile.get("fixedRadius", 40)))
		mat.set_shader_parameter("joint_free_radius", float(profile.get("freeRadius", 120)))
		mat.set_shader_parameter("motion_pin", pin)
		mat.set_shader_parameter("depth_tone", float(profile.get("tone", 0)))
		mat.set_shader_parameter("outline_mode", 0 if mode == 3 else 1)
		mat.set_shader_parameter("outline_strength", .35 if mode == 3 else 1.0)
		mat.set_shader_parameter("seam_fade_px", 48.0)
		mat.set_shader_parameter("outline_samples", 8 if _depth_quality == InkDepth.Quality.HIGH else 4)
		mat.set_shader_parameter("simple_ink", _depth_quality == InkDepth.Quality.LOW)
		_depth_meshes.append({"mesh":mesh, "material":mat, "depth":override.get("depthZ", profile.depthZ),
			"mode":mode, "base":base, "shift":Vector2.ZERO, "inverse":Vector2.RIGHT})
	return mat

func set_mood(danger: bool, suspense: bool) -> void:
	_danger_mode = danger
	_suspense_mode = suspense

func set_card_buffs(triple: bool, graft: bool, hold: bool, gather_kind: String) -> void:
	if triple == _buff_triple and graft == _buff_graft and hold == _buff_hold and gather_kind == _buff_gather:
		return
	_buff_triple = triple
	_buff_graft = graft
	_buff_hold = hold
	_buff_gather = gather_kind
	_rebuild_buff_visuals()

func _rebuild_buff_visuals() -> void:
	_phantom_mats.clear()
	dash.sources.erase(7)
	dash.sources.erase(8)
	for c in _buff_layer.get_children(): c.free()
	if _buff_triple and not _broken_head:
		var hid := str(_part_ids[0]) if _part_ids.size() > 0 else "tiger"
		var htex := DataDB.part_texture(hid)
		if htex != null:
			for side in [-1.0,1.0]:
				var smoke := _Smoke.new()
				smoke.set_meta("phantom_head",side)
				_buff_layer.add_child(smoke)
				var pm := _make_cel_mat(1.0, InkTheme.AMBER_HI, 0.78)
				if _depth_active:
					pm.set_shader_parameter("depth_mode", 4)
					pm.set_shader_parameter("outline_strength", .68)
					pm.set_shader_parameter("outline_samples", 8 if _depth_quality == 3 else 4)
					pm.set_shader_parameter("simple_ink", _depth_quality == 1)
					_phantom_mats.append(pm)
				var phantom := InkRigLayers.make_mesh(htex, Vector2(168, 168), Vector2(0, 0), pm, 4, 4)
				phantom.position = _head_holder.position + Vector2(side * 105.0 - 20.0, -78.0 + absf(side) * 8.0)
				phantom.rotation = side * 0.22
				phantom.modulate.a = .95
				phantom.set_meta("phantom_head", side)
				dash.sources[7 if side<0 else 8] = phantom
				_buff_layer.add_child(phantom)
	if _buff_graft and not (_depth_active and _broken_head):
		var vein := _Vein.new()
		vein.head = _head_holder.position+Vector2(0,18)
		vein.tail = _tail_holder.position
		_buff_layer.add_child(vein)
	if _buff_hold:
		var orb := _SealedOrb.new()
		orb.position = Vector2(0,-320)
		orb.set_meta("hold_orb",true)
		_buff_layer.add_child(orb)
	if _buff_gather != "" or _lead_genus == "deity":
		var seal := InkArray.new()
		seal.accent = InkTheme.CINNABAR_HI if _buff_gather == "attack" else InkTheme.JADE_HI
		seal.radius = 282 if _buff_gather != "" else 189
		seal.position.y = -6.
		_buff_layer.add_child(seal)
	_update_status()
	_animate_buffs()

func set_shield(amount: int) -> void:
	_shield_val = amount
	_update_shield_visual()

func _update_shield_visual() -> void:
	if _shield_rect == null or not (_shield_rect.material is ShaderMaterial):
		return
	var mat := _shield_rect.material as ShaderMaterial
	var target := 0.54 if _shield_val > 0 else 0.0
	var tw := create_tween()
	tw.tween_property(mat, "shader_parameter/shield_alpha", target, 0.2)

func pulse_shield_block() -> void:
	if _shield_rect == null or not (_shield_rect.material is ShaderMaterial):
		return
	var mat := _shield_rect.material as ShaderMaterial
	mat.set_shader_parameter("hit_pulse", 1.0)
	var tw := create_tween()
	tw.tween_property(mat, "shader_parameter/hit_pulse", 0.0, 0.28)
	_x.impulse(-160.0 * facing)
	_sx.impulse(2.8)
	_sy.impulse(-2.2)

func get_part_socket_world(axis_idx: int) -> Vector2:
	var socket: String = ["neck","chest","tail","wing","aura"][axis_idx]
	return get_socket_world(socket)

func set_part_assembling(axis_idx: int, hidden: bool) -> void:
	var holder: Node2D = [_head_holder,_body_holder,_tail_holder,_wing_holder,_aura_holder][axis_idx]
	var bit := 1 << axis_idx
	_part_hide_mask = (_part_hide_mask | bit) if hidden else (_part_hide_mask & ~bit)
	holder.visible = not hidden
	if hidden: _part_snap_t[axis_idx] = 0.
	if axis_idx == 2: _foot_inlay_holder.visible = not hidden
	_buff_layer.visible = _part_hide_mask == 0
	_spirit_holder.visible = _part_hide_mask == 0

func snap_part_in(axis_idx: int) -> void:
	set_part_assembling(axis_idx,false)
	_part_snap_t[axis_idx] = .16
	_y.impulse(38.)
	if axis_idx == 0: _head_rot.impulse(-1.5)
	if axis_idx == 2: _tail_rot.impulse(2.)

func _snap_scale(axis: int, dt: float) -> float:
	var remaining := _part_snap_t[axis]
	if remaining <= 0.: return 1.
	_part_snap_t[axis] = maxf(0.,remaining-dt)
	var u := 1.-remaining/.16
	return lerpf(1.28,.94,smoothstep(0.,.58,u)) if u < .58 else lerpf(.94,1.,smoothstep(.58,1.,u))

func trigger_assemble(axis_idx: int) -> void:
	var idx := clampi(axis_idx, 0, 4)
	_assemble_pulse[idx].pos = 0.56
	_assemble_pulse[idx].impulse(11.0)
	# Weight reaction on body when a new part locks onto the creature!
	_y.impulse(190.0)
	_sx.impulse(3.2)
	_sy.impulse(-2.6)
	if idx == 0: _head_rot.impulse(-6.5)
	elif idx == 2: _tail_rot.impulse(8.5)
	elif idx == 3: _wing_rot.impulse(-7.5)

func trigger_windup(power: float = 1.0) -> void:
	_x.impulse(-420.0 * facing * power)
	_lean.impulse(-3.2 * power)
	_sx.impulse(3.8 * power)
	_sy.impulse(-3.4 * power)
	_head_rot.impulse(-5.0 * power)
	_tail_rot.impulse(6.0 * power)

func perform_dash_strike(target_local_x: float, lift: float, speed: float = 1.0) -> void:
	dash.start(target_local_x-position.x,lift,speed)
	_head_rot.impulse(-5.)
	_tail_rot.impulse(8.)
	_wing_rot.impulse(-8.)

func trigger_hit(heavy: bool = false) -> void:
	flash(Color(1.0, 0.98, 0.92), 0.09 if heavy else 0.065)
	var k := 1.45 if heavy else 1.0
	_x.impulse(-460.0 * facing * k)
	_lean.impulse(-4.5 * k)
	_sx.impulse(-4.8 * k)
	_sy.impulse(4.2 * k)
	_head_rot.impulse(-8.0 * k)

func trigger_roar() -> void:
	_y.impulse(-480.0)
	_sx.impulse(-2.8)
	_sy.impulse(4.2)
	_head_rot.impulse(4.5)
	_wing_rot.impulse(-9.5)
	_tail_rot.impulse(7.5)

func flash(col: Color = Color.WHITE, dur: float = 0.08) -> void:
	if not _mats and not _phantom_mats: return
	var tw := create_tween().set_parallel()
	for m in _mats + _phantom_mats:
		var sm := m as ShaderMaterial
		sm.set_shader_parameter("flash_color", col)
		sm.set_shader_parameter("flash_amount", 1.0)
		tw.tween_property(sm, "shader_parameter/flash_amount", 0.0, dur).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_OUT)

func dissolve_to(target: float, dur: float = 0.45, edge_col: Color = Color(2.4, 0.9, 0.35, 1.0)) -> void:
	if not _mats and not _phantom_mats: return
	var tw := create_tween().set_parallel()
	for m in _mats + _phantom_mats:
		var sm := m as ShaderMaterial
		sm.set_shader_parameter("dissolve_edge", edge_col)
		tw.tween_property(sm, "shader_parameter/dissolve_amount", target, dur).set_trans(Tween.TRANS_CUBIC)

func _make_cel_mat(part_mode: float, aura_col: Color, glow: float) -> ShaderMaterial:
	var sm := ShaderMaterial.new()
	sm.shader = _cel_shader
	sm.set_shader_parameter("dissolve_amount",0.)
	sm.set_shader_parameter("part_mode", part_mode)
	sm.set_shader_parameter("facing", facing)
	sm.set_shader_parameter("aura_color", aura_col)
	sm.set_shader_parameter("spirit_glow", glow)
	sm.set_shader_parameter("outline_width", 3.4)
	if _lead_genus == "eldritch":
		sm.set_shader_parameter("ink_wobble", 0.45)
	elif _lead_genus == "scale":
		sm.set_shader_parameter("sway_amp", 0.35)
		sm.set_shader_parameter("sway_freq", 3.8)
	return sm

func _process(delta: float) -> void:
	var dt := minf(0.05, delta)
	_time += dt
	if _overworld:
		var breath := sin(_time * 2.6)
		_pivot.scale = Vector2(facing, 1.0 + breath * 0.023) * rig_scale
		_head_holder.rotation = breath * 0.03
		_wing_holder.rotation = cos(_time * 2.6) * 0.06
		_tail_holder.rotation = sin(_time * 3.0) * 0.08
		return

	# Personality micro-quirks unique to each Genus!
	_personality_timer -= dt
	if _personality_timer <= 0.0:
		_personality_timer = _rng.randf_range(2.6, 5.2)
		_quirk_active = 0.72
		_quirk_kind = _rng.randi_range(0, 1)
		match _lead_genus:
			"beast":
				# Prowl snarl head-shake & weight stomp!
				_head_rot.impulse(4.8 if _quirk_kind == 0 else -5.2)
				if not _spirit_rig:
					_y.impulse(120.0)
					_sx.impulse(1.8)
			"bird":
				# Short playful wing-flutter hop with shrinking shadow!
				_y.impulse(-290.0)
				_wing_rot.impulse(-12.0)
				_head_rot.impulse(3.5)
			"scale":
				# Sinuous coil snap!
				_lean.impulse(1.6 if _quirk_kind == 0 else -1.6)
				_tail_rot.impulse(9.5)
			"deity":
				# Calm hovering pulse & slow head tilt
				_y.impulse(-110.0)
				_head_rot.impulse(-2.2)
			"eldritch":
				# Unsettling quick shudder
				_x.impulse(_rng.randf_range(-180.0, 180.0))
				_lean.impulse(_rng.randf_range(-2.5, 2.5))
	if _quirk_active > 0.0:
		_quirk_active = maxf(0.0, _quirk_active - dt)

	# Continuous ambient posture targets by Genus + Mood
	var b_speed := 4.4 if _danger_mode else (2.9 if _suspense_mode else 2.2)
	var target_y := 0.0
	var target_lean := 0.0
	var target_head := .052*sin(_time*b_speed)
	var target_tail := sin(_time * 2.4 - 0.5) * 0.10
	var target_wing := sin(_time * 2.6 - 0.2) * 0.07

	if _lead_genus == "bird":
		target_wing = sin(_time * 5.8) * 0.29
		target_y = -22.*pow(maxf(0., sin(_time*3.1)),4.)
	elif _lead_genus == "deity":
		target_y = -18.0 + sin(_time * 1.9) * 10.0
	elif _lead_genus == "eldritch":
		target_y = -12.0 + sin(_time * 3.1) * 8.0
		target_lean = sin(floorf(_time*14.)*17.)*.12
		target_tail = sin(_time * 4.2) * 0.16
	elif _lead_genus == "scale":
		target_head = sin(_time * 2.5) * 0.06
		target_tail = sin(_time * 3.6) * 0.28
		if not _depth_active: target_lean = sin(_time*2.7)*.18
	if _suspense_mode:
		target_y += 10.0
		target_lean += 0.10
		target_head += 0.11

	var px := _x.step(dt, 0.0)
	var py := _y.step(dt, target_y)
	var pl := _lean.step(dt, target_lean)
	var psx := clampf(_sx.step(dt, 1.0), 0.72, 1.32)
	var psy := clampf(_sy.step(dt, 1.0), 0.72, 1.32)

	var moving := dash.elapsed < InkDash.FINISH
	dash.advance(delta,_pivot,_smear_layer)
	if moving and dash.elapsed >= InkDash.FINISH:
		_sy.impulse(-4.)
		_sx.impulse(3.)
		landed.emit()
	px += dash.offset.x
	py += dash.offset.y
	_pivot.position = Vector2(px,py)
	_shield_rect.position = _pivot.position + Vector2(-210,-340)
	_shield_rect.visible = not moving
	_aura_holder.rotation = .11*sin(_time*.84)
	if _lead_genus == "beast" and not _depth_active and not _spirit_rig:
		psy += .025*sin(_time*b_speed)
		psx -= .016*sin(_time*b_speed)
	_pivot.scale = rig_scale*dash.pose_scale(Vector2(facing*psx,psy))
	_pivot.rotation = pl * 0.08 * facing + dash.pitch

	_head_holder.rotation = _head_rot.step(dt, target_head + sin(_time * b_speed - 0.35) * 0.045)
	_tail_holder.rotation = _tail_rot.step(dt, target_tail)
	_wing_holder.rotation = _wing_rot.step(dt, target_wing)
	if _depth_active:
		_tail_holder.rotation = clampf(_tail_holder.rotation, -_tail_limit, _tail_limit)

	# Grounded shadow shrinks when airborne — NEVER floats off the stone!
	var lift_ratio := clampf(-py / 120.0, 0.0, 0.65)
	_shadow.position = Vector2(px, 8.0)
	_shadow.scale = Vector2(rig_scale * (1.0 - lift_ratio * 0.45), rig_scale * (1.0 - lift_ratio * 0.35))
	_shadow.modulate.a = 1.0 - lift_ratio * 0.55

	# Per-axis assemble pop-in springs
	var p_head: float = _assemble_pulse[0].step(dt, 1.0)*_snap_scale(0, delta)*(1.+dash.depth_push*.62)
	var p_body: float = _assemble_pulse[1].step(dt, 1.0)*_snap_scale(1, delta)
	var p_tail: float = _assemble_pulse[2].step(dt, 1.0)*_snap_scale(2, delta)
	var p_wing: float = _assemble_pulse[3].step(dt, 1.0)*_snap_scale(3, delta)
	var p_aura: float = _assemble_pulse[4].step(dt, 1.0)*_snap_scale(4, delta)
	if not _whole_spirit:
		if _depth_active:
			_assembly_root.scale = Vector2.ONE * p_body
			# The fixed zone cannot shrink. Limit compression to avoid folding its transition.
			p_head = maxf(.8, p_head)
			p_wing = maxf(.78, p_wing)
			p_tail = lerpf(1.0, maxf(.78, p_tail), .25 if _tail_limit <= .05 else 1.0)
		else:
			_body_holder.scale = Vector2(p_body, p_body)
		_tail_holder.scale = Vector2(_base_tail_scale * p_tail, _base_tail_scale * p_tail)
		_wing_holder.scale = Vector2(_base_wing_scale * p_wing, _base_wing_scale * p_wing)
		_aura_holder.scale = Vector2(p_aura, p_aura)
		_head_holder.scale = Vector2(_base_head_scale * p_head, _base_head_scale * p_head)
	else:
		_spirit_holder.scale = Vector2(p_body, p_body)

	if _spirit_rig:
		_summon = minf(1.,_summon+delta/_summon_duration)
		_strike = minf(1.,_strike+delta/_strike_duration)
		_pose_spirit()
	_update_depth()
	# Update shader uniforms
	for m in _mats:
		var sm := m as ShaderMaterial
		sm.set_shader_parameter("time_sec", _time)
		if _spirit_rig: continue
		sm.set_shader_parameter("breath_speed", b_speed)
		sm.set_shader_parameter("breath_amp", 0.055 if _danger_mode else 0.033)
		sm.set_shader_parameter("lean_x", pl * 0.25)

	for mat in _phantom_mats:
		mat.set_shader_parameter("time_sec", _time)
	if _shield_rect and _shield_rect.material is ShaderMaterial:
		(_shield_rect.material as ShaderMaterial).set_shader_parameter("time_sec", _time)

	_animate_buffs()

func summon_spirit(duration: float) -> void:
	if not _spirit_rig: return
	_summon_duration = maxf(.001,duration)
	_summon = 0.
	_pose_spirit()
	_update_depth()

func start_spirit_strike(rate: float) -> void:
	if not _spirit_rig: return
	_strike_duration = .54 / rate
	_strike = 0.

func set_test_pose(pose: String, progress: float) -> void:
	if not _spirit_rig: return
	_summon = clampf(progress,0,1) if pose == "summon" else 1.
	_strike = clampf(progress,0,1) if pose == "strike" else 1.
	_pose_spirit()
	_update_depth()

func _pose_spirit() -> void:
	var l: Dictionary = _spirit_rig.layers
	var t := _time*1.86
	var wind := smoothstep(0.,.18,_strike)*(1.-smoothstep(.18,.29,_strike))
	var step := smoothstep(.16,.26,_strike)*(1.-smoothstep(.29,.72,_strike))
	var fan := 1.-smoothstep(.48,.83,_summon)
	var wave := sin(PI*smoothstep(.23,.98,_strike))
	var bounce := sin(PI*smoothstep(.86,1.,_summon))
	l.body.scale = Vector2(1.+.025*step,1.+.014*sin(t)-.034*wind-.05*bounce)
	l.neck.angle = .014*sin(t-.56)+.082*wind+.038*step-.062*fan
	l.head.scale = Vector2.ONE*(1.+dash.depth_push*.6)
	l.head.angle = .28*_head_holder.rotation+.057*wind-.053*step
	l.leg_front.angle = .26*wind-.026*bounce
	l.horn_far.angle = .011*sin(t-.24)+.07*fan-.023*step
	l.horn_near.angle = -.009*sin(t)+.042*wind+.032*step-.105*fan
	l.tail_far.angle = .026*sin(t-.87)-.039*wave+.032*fan
	l.tail_near.angle = .024*sin(t*1.17-.34)+.041*wave-.034*fan
	l.ornament.angle = .043*sin(t-1.23)+.084*wave-.085*wind
	if l.has("tassels"): l.tassels.angle = .027*sin(t-1.02)-.033*wave
	for id in l:
		var begin := .15
		if id in ["tail_near","tail_far","neck","head"]: begin = .35
		elif id in ["horn_near","horn_far"]: begin = .55 if id=="horn_far" else .59
		elif id in ["ornament","tassels"]: begin = .72
		l[id].mesh.modulate.a = smoothstep(begin,begin+.15,_summon)

func _animate_buffs() -> void:
	if not _buff_layer.get_child_count(): return
	var attached := _depth_active or not _spirit_rig.is_empty()
	var face := get_socket_world("head") if attached and (_buff_triple or _buff_graft) else Vector2.ZERO
	for c in _buff_layer.get_children():
		if c.has_meta("phantom_head"):
			var side := float(c.get_meta("phantom_head"))
			var offset := Vector2(-32.+side*118.,-92.+side*26.+sin(_time*3.1+side)*8.)
			c.position = _head_holder.position + offset
			if attached:
				c.position = _buff_layer.to_local(face) + offset.rotated(_head_holder.rotation) * _assembly_root.scale
				c.rotation = side * .22 + _head_holder.rotation
				c.scale = _assembly_root.scale
		elif c is _Vein and attached:
			c.head = c.to_local(face)
			c.tail = c.to_local(get_socket_world("tail"))
		elif c.has_meta("hold_orb"):
			c.position = Vector2(sin(_time * 1.9) * 95.0, -320.0 + cos(_time * 2.4) * 18.0)

class _InkManeRuff extends Node2D:
	var base_col: Color = Color("#9A8468")
	var accent_col: Color = Color("#FFD466")
	func _draw() -> void:
		for i in range(7):
			var ang := -0.85 + float(i) * 0.28
			var len := 54.0 + float((i * 17) % 18)
			var dir := Vector2(-cos(ang), sin(ang))
			var nrm := Vector2(-dir.y, dir.x)
			var pts := PackedVector2Array([
				nrm * 11.0, dir * len, -nrm * 10.0,
			])
			draw_colored_polygon(pts, base_col)
			draw_polyline(PackedVector2Array([nrm * 11.0, dir * len, -nrm * 10.0]), InkTheme.INK_CORE, 3.0, true)
			if i % 2 == 0:
				draw_line(nrm * 4.0, dir * len * 0.65, accent_col, 2.2)

class _SealedOrb extends Node2D:
	func _draw() -> void:
		draw_texture_rect(InkTheme.fitting(1),Rect2(-36,-36,72,72),false)
		draw_circle(Vector2.ZERO,23,InkTheme.INK_CORE)
		draw_circle(Vector2.ZERO,20,InkTheme.JADE_DEEP)
		draw_string(InkTheme.font_brush(),Vector2(-17,10),"藏",HORIZONTAL_ALIGNMENT_CENTER,34,30,InkTheme.IVORY)

class _Smoke extends Node2D:
	func _draw() -> void:
		for i in 16:
			var q := Vector2(sin(i*2.4)*41-i*3,25.+i*5.)
			draw_circle(q,37-i*1.8,Color("#110F16D9"))
			draw_arc(q,30-i*1.6,i*.7,i*.7+1.45,9,Color("#A47B40"),2.,true)

class _Vein extends Node2D:
	var head: Vector2
	var tail: Vector2
	var t := 0.
	func _process(dt: float) -> void:
		t += dt
		queue_redraw()
	func _draw() -> void:
		for w in [10.,4.]:
			for strand in [-1,1]:
				var last := tail
				for i in range(1,45):
					var u := i/44.
					var at := tail.lerp(head,u)+Vector2(0,sin(PI*u)*(24.+strand*19.*sin(u*16.+t*3.)))
					var light := pow(maxf(0.,cos(u*18.-t*5.)),5.)
					draw_line(last,at,InkTheme.INK_CORE if w>5 else InkTheme.GILT.lerp(InkTheme.IVORY,light),w,true)
					if w<5 and i%7==0:
						draw_line(at,at+Vector2(-11,14*strand),InkTheme.GILT,2.)
						draw_circle(at,3.+light*3.,InkTheme.IVORY)
					last = at
