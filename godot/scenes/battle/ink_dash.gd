class_name InkDash
extends RefCounted

# Shared by both rigs. Scrubbing elapsed also scrubs the pose and all four samples.
const COIL := .135
const CONTACT := COIL+4./14.
const RELEASE := CONTACT+.075
const FINISH := RELEASE+.31
var elapsed := FINISH
var speed := 1.0
var distance := 0.0
var lift := 0.0
var ghosts := 0
var proxy: Texture2D
var proxy_size := Vector2.ZERO
var sources := {}
var offset := Vector2.ZERO
var stretch := Vector2.ONE
var pitch := 0.0
var depth_push := 0.
var turn_amount := 0.
var yaw_limit := deg_to_rad(10.)
var quality := 0
var _inks: Array[ShaderMaterial] = []
var _stamps: Array[Node2D] = []

func start(dx: float, height: float, rate: float) -> void:
	for stamp in _stamps:
		if is_instance_valid(stamp): stamp.free()
	_stamps.clear()
	distance = dx
	lift = height
	speed = rate
	ghosts = 0
	elapsed = 0.
	depth_push = 0.
	turn_amount = 0.

func _flight(u: float) -> Vector2:
	return Vector2(lerpf(-signf(distance)*34.,distance,u*(.7+.3*u)), -lift*4.*u*(1.-u))

func advance(dt: float, pivot: Node2D, trail: Node2D) -> void:
	if elapsed >= FINISH: return
	elapsed = minf(FINISH,elapsed+dt*speed)
	var side := signf(distance)
	if elapsed < COIL:
		var u := smoothstep(0.,COIL,elapsed)
		offset = Vector2(-side*34.*u,0)
		stretch = Vector2(1.+.12*u,1.-.24*u)
		pitch = -.055*u*side
	else:
		while ghosts < 4 and elapsed >= COIL+ghosts/14.:
			_imprint(pivot,trail,_flight(ghosts*.25))
			ghosts += 1
		if elapsed < RELEASE:
			var u := clampf((elapsed-COIL)/(CONTACT-COIL),0.,1.)
			offset = _flight(u)
			stretch = Vector2(1.08+.12*sin(u*PI),.95-.08*sin(u*PI))
			pitch = side*(.085-.15*sin(u*PI))
		else:
			var u := (elapsed-RELEASE)/(FINISH-RELEASE)
			offset = Vector2(distance*(1.-smoothstep(0.,1.,u)),-(53.+lift*.28)*4.*u*(1.-u))
			stretch = Vector2(1.-.09*sin(u*PI),1.+.06*sin(u*PI))
			pitch = -side*.11*sin(u*PI)
	var strength: float = [0.,.25,.7,1.][quality]
	var coil := smoothstep(0.,COIL,elapsed)*(1.-smoothstep(COIL,CONTACT,elapsed))
	var reach := smoothstep(COIL,CONTACT,elapsed)*(1.-smoothstep(RELEASE,FINISH,elapsed))
	depth_push = (.14*reach-.04*coil)*strength
	turn_amount = (.16*reach-.08*coil)*strength*side

func pose_scale(base: Vector2) -> Vector2:
	var pose := base*stretch
	if is_zero_approx(depth_push): return pose
	return (pose*(1.+depth_push*.34)).clamp(Vector2(-1.44,.55),Vector2(1.44,1.44))

func view(base: Vector2) -> Vector2:
	return Vector2(clampf(base.x+turn_amount,-yaw_limit,yaw_limit),base.y)

func _imprint(pivot: Node2D, trail: Node2D, at: Vector2) -> void:
	var ghost := Node2D.new()
	ghost.position = at
	ghost.scale = pivot.scale*Vector2(1.08,1.)
	ghost.rotation = pivot.rotation
	_stamps.append(ghost)
	if ghosts == _inks.size():
		var mat := ShaderMaterial.new()
		mat.shader = preload("res://shaders/ink_smear_trail.gdshader")
		mat.set_shader_parameter("streak_color",InkTheme.GILT)
		_inks.append(mat)
	var ink := _inks[ghosts]
	ink.set_shader_parameter("age",0.)
	ink.set_shader_parameter("direction",signf(distance))
	ink.set_shader_parameter("quality",quality)
	ghost.material = ink
	if proxy:
		var sprite := Sprite2D.new()
		sprite.texture = proxy
		sprite.scale = Vector2.ONE * minf(proxy_size.x/proxy.get_width(),proxy_size.y/proxy.get_height())
		sprite.position.y = -proxy_size.y*.5
		sprite.use_parent_material = true
		ghost.add_child(sprite)
	else:
		# Take the fitted quad of each main painting, not its joint mesh or live shader.
		var axes: Array = [sources.keys(),[1],[1,0],[3,2,1,0]][quality]
		var inverse := pivot.global_transform.affine_inverse()
		for axis in axes:
			var src: Polygon2D = sources.get(axis)
			if not is_instance_valid(src) or not src.is_visible_in_tree(): continue
			var rect := Rect2(src.polygon[0],src.polygon[-1]-src.polygon[0])
			var sprite := Sprite2D.new()
			sprite.texture = src.texture
			sprite.transform = inverse * src.global_transform * Transform2D(0.,rect.size/src.texture.get_size(),0.,rect.get_center())
			sprite.flip_h = src.uv[0].x > 0.
			sprite.use_parent_material = true
			ghost.add_child(sprite)
	trail.add_child(ghost)
	var tw := ghost.create_tween()
	tw.tween_property(ink,"shader_parameter/age",1.,.56/speed)
	tw.tween_callback(ghost.queue_free)
