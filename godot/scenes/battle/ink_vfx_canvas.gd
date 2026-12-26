class_name InkVfxCanvas
extends Node2D

enum EffectPlane { REAR, MAIN, FRONT, UI }
var quality := 0
var _rear := Node2D.new()
var _main := Node2D.new()
var _front := Node2D.new()
var _flights := Node2D.new()
var _impact_at := Vector2.ZERO
var _shock_at := Vector2.ZERO
static var _white: ImageTexture
var _impact: ColorRect
var _shock: ColorRect
var _ui: Node2D
var _rng := RandomNumberGenerator.new()
var _serial := 0
var _distortion: Tween

func _ready() -> void:
	if not _white:
		var pixel := Image.create(1,1,false,Image.FORMAT_RGBA8)
		pixel.fill(Color.WHITE)
		_white = ImageTexture.create_from_image(pixel)
	for node in [_rear,_main,_front]: add_child(node)
	_main.z_index = 2
	_front.z_index = 45
	# The opaque cabinet is on canvas 10. Bridge the front effects over it, below scoring (12).
	var bridge := CanvasLayer.new()
	bridge.layer = 11
	_front.add_child(bridge)
	bridge.add_child(_flights)
	_rng.seed = 829
	var layer := CanvasLayer.new()
	layer.layer = 5
	add_child(layer)
	_shock = _screen_pass(layer,preload("res://shaders/shockwave_distort.gdshader"))
	_impact = _screen_pass(layer,preload("res://shaders/ink_impact_frame.gdshader"))
	var scoring := CanvasLayer.new()
	scoring.layer = 12
	scoring.process_mode = Node.PROCESS_MODE_PAUSABLE
	add_child(scoring)
	_ui = Node2D.new()
	scoring.add_child(_ui)
	RenderingServer.frame_pre_draw.connect(_sync_screen)

func effect_parent(plane: int) -> Node2D:
	if plane == EffectPlane.UI: return _ui
	if not quality: return self
	if plane == EffectPlane.REAR: return _rear
	if plane == EffectPlane.FRONT: return _front
	return _main

func ui_point(world: Vector2) -> Vector2:
	return InkDepth.between(self,_ui,to_local(world))

func ui_center(control: Control) -> Vector2:
	return InkDepth.between(control,_ui,control.size*.5)

func from_viewport(point: Vector2) -> Vector2:
	return _ui.get_global_transform_with_canvas().affine_inverse()*point

func _screen_uv(at: Vector2) -> Vector2:
	var rect := get_viewport_rect()
	return (get_global_transform_with_canvas()*at-rect.position)/rect.size

# The two passes share Godot's screen copy. The opaque impact covers refraction for two frames.
func _sync_screen() -> void:
	if _shock.visible: _aim(_shock,_shock_at)
	if _impact.visible: _aim(_impact,_impact_at)

func _aim(rect: ColorRect, at: Vector2) -> void:
	rect.material.set_shader_parameter("center",_screen_uv(at))
	rect.material.set_shader_parameter("canvas_size",get_viewport_rect().size)

func _screen_pass(parent: CanvasLayer, shader: Shader) -> ColorRect:
	var r := ColorRect.new()
	r.size = Vector2(1920,448)
	r.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var mat := ShaderMaterial.new()
	mat.shader = shader
	r.material = mat
	r.visible = false
	parent.add_child(r)
	return r

func trigger_impact_frame(at: Vector2) -> void:
	if SaveManager.prefs.get("simple",false): return
	_serial += 1
	var ticket := _serial
	_impact_at = at
	_aim(_impact,at)
	_impact.visible = true
	for frame in 2:
		_impact.material.set_shader_parameter("frame",float(frame))
		if DisplayServer.get_name() == "headless": await get_tree().process_frame
		else: await RenderingServer.frame_post_draw
		if ticket != _serial: return
	_impact.hide()

func trigger_shockwave(at: Vector2, reach: float = 340., duration: float = .31) -> void:
	if SaveManager.prefs.get("simple",false): return
	if _distortion: _distortion.kill()
	_shock_at = at
	_aim(_shock,at)
	_shock.material.set_shader_parameter("reach",reach)
	_shock.material.set_shader_parameter("phase",0.)
	_shock.show()
	_distortion = create_tween()
	_distortion.tween_property(_shock.material,"shader_parameter/phase",1.,duration).set_ease(Tween.EASE_OUT).set_trans(Tween.TRANS_QUAD)
	_distortion.tween_callback(_shock.hide)

static func arc(a: Vector2, b: Vector2, control: Vector2, n: int = 25) -> PackedVector2Array:
	var path := PackedVector2Array()
	for i in n:
		var u := float(i)/(n-1)
		path.append(a.lerp(control,u).lerp(control.lerp(b,u),u))
	return path

func spawn_ribbon(path: PackedVector2Array, width: float, element: String, sweep: float = .13, hold: float = .085, fade: float = .24, on_ui: bool = false,
		plane := EffectPlane.MAIN, follow := {}) -> Polygon2D:
	if path.size()<2: return null
	if path.size()==2: path = arc(path[0],path[1],path[0].lerp(path[1],.5),10)
	var verts := PackedVector2Array()
	var uv := PackedVector2Array()
	var quads: Array = []
	for i in path.size():
		var tangent := (path[mini(path.size()-1,i+1)]-path[maxi(0,i-1)]).normalized()
		var u := float(i)/(path.size()-1)
		var thickness := width*(.012+.54*pow(maxf(0.,sin(u*PI)),.68))
		var n := tangent.orthogonal()*thickness
		verts.append(path[i]+n)
		verts.append(path[i]-n)
		uv.append(Vector2(u,0))
		uv.append(Vector2(u,1))
		if i>0:
			var k := i*2
			quads.append(PackedInt32Array([k-2,k,k+1,k-1]))
	var mesh := Polygon2D.new()
	mesh.texture = _white
	mesh.polygon = verts
	mesh.uv = uv
	mesh.polygons = quads
	var mat := ShaderMaterial.new()
	mat.shader = preload("res://shaders/ink_ribbon.gdshader")
	var palette := InkTheme.elem_colors(element)
	mat.set_shader_parameter("col_base",palette[1])
	mat.set_shader_parameter("col_bright",palette[2])
	mat.set_shader_parameter("col_core",palette[3])
	mesh.material = mat
	effect_parent(EffectPlane.UI if on_ui else plane).add_child(mesh)
	var start := path[0]
	var end := path[-1]
	var tw := mesh.create_tween()
	tw.tween_method(func(t: float):
		if follow.has("start"): mat.set_shader_parameter("start_shift",follow.start.call()-start)
		if follow.has("end"): mat.set_shader_parameter("end_shift",follow.end.call()-end)
		mat.set_shader_parameter("progress",minf(1.07,t/maxf(.001,sweep)*1.07))
		mat.set_shader_parameter("fade_out",maxf(0.,(t-sweep-hold)/fade))
		mat.set_shader_parameter("time_sec",t)
	,0.,sweep+hold+fade,sweep+hold+fade)
	tw.tween_callback(mesh.queue_free)
	return mesh

func spawn_ink_splatter(center: Vector2, element: String, count: int = 17, power: float = 1., floor_y: float = 413., plane := EffectPlane.FRONT) -> void:
	var palette := InkTheme.elem_colors(element)
	var parent := effect_parent(plane)
	if quality == InkDepth.Quality.LOW: count = mini(count,9)
	elif quality == InkDepth.Quality.MEDIUM: count = mini(count,21)
	for i in (mini(7,count) if SaveManager.prefs.get("simple",false) else count):
		var piece := _BrushDrop.new()
		piece.position = center + Vector2.from_angle(i*2.4)*_rng.randf_range(2,32)
		piece.floor_y = floor_y
		var angle := _rng.randf_range(-PI*1.06,.19) if center.y>floor_y-42 else _rng.randf_range(0,TAU)
		piece.velocity = Vector2.from_angle(angle)*power*_rng.randf_range(244,895)
		piece.velocity.y = piece.velocity.y*.72-92
		piece.hue = palette[0 if i%4==0 else (3 if i%5==0 else 1+i%2)]
		piece.length_px = _rng.randf_range(7.,29.)*power
		piece.spin = _rng.randf_range(-8.,8.)
		piece.kind = 1 if element in ["wood","rose"] else (0 if element=="water" else (2 if i%3 else 3))
		parent.add_child(piece)

func spawn_shield_shatter(center: Vector2, floor_y: float) -> void:
	spawn_ink_splatter(center,"jade",19,1.12,floor_y)
	spawn_star(center,"metal",61)

func spawn_star(p: Vector2, el: String, radius: float = 55., on_ui: bool = false, plane := EffectPlane.FRONT) -> void:
	var star := _Star.new()
	star.hue = InkTheme.elem_colors(el)[2]
	star.position = p
	star.radius = radius
	effect_parent(EffectPlane.UI if on_ui else plane).add_child(star)
	var tw := star.create_tween()
	tw.tween_property(star,"scale",Vector2(1.18,1.18),.046)
	tw.tween_property(star,"scale",Vector2(.02,.02),.146)
	tw.tween_callback(star.queue_free)

func spawn_spirit_array(at: Vector2, motif: String, element: String, radius: float = 228., dur: float = .86, plane := EffectPlane.MAIN) -> void:
	if quality and plane == EffectPlane.MAIN:
		_array_half(at,motif,element,radius,dur,EffectPlane.REAR,-1)
		_array_half(at,motif,element,radius,dur,EffectPlane.FRONT,1)
	else:
		_array_half(at,motif,element,radius,dur,plane,0)

func _array_half(at: Vector2, motif: String, element: String, radius: float, dur: float, plane: int, half: int) -> void:
	var seal := InkArray.new()
	seal.position = at
	seal.radius = radius
	seal.angle = float(motif.length())*.57
	seal.accent = InkTheme.elem_colors(element)[2]
	seal.scale = Vector2(.08,.08)
	seal.half = half
	effect_parent(plane).add_child(seal)
	var tw := seal.create_tween()
	tw.tween_property(seal,"scale",Vector2.ONE,dur*.26).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_OUT)
	tw.tween_interval(dur*.5)
	tw.tween_property(seal,"modulate:a",0.,dur*.24)
	tw.tween_callback(seal.queue_free)

func spawn_stamp_banner(pos: Vector2, text: String, col: Color, size_px: int = 58, dur: float = .75, plane := EffectPlane.FRONT, trace_text := "") -> void:
	var banner := _Scroll.new()
	banner.position = pos
	banner.word = text
	banner.trace = trace_text
	banner.ink = col
	banner.px = mini(size_px,floori(660./maxi(1,text.length())))
	banner.rotation = -.052
	banner.scale = Vector2(.02,1.)
	effect_parent(plane).add_child(banner)
	var tw := banner.create_tween()
	tw.tween_property(banner,"scale:x",1.,dur*.19).set_ease(Tween.EASE_OUT).set_trans(Tween.TRANS_CUBIC)
	tw.tween_interval(dur*.54)
	tw.tween_property(banner,"modulate:a",0.,dur*.27)
	tw.parallel().tween_property(banner,"position:y",pos.y-18.,dur*.27)
	tw.tween_callback(banner.queue_free)

func spawn_part_flight(part_id: String, reel_world: Vector2, socket_world: Vector2, element: String,
		duration: float, on_arrive: Callable, follow_socket := Callable()) -> Tween:
	var start := InkDepth.between(self,_flights,to_local(reel_world))
	var end := InkDepth.between(self,_flights,to_local(socket_world))
	var lite: bool = duration <= .081 or quality == InkDepth.Quality.OFF or SaveManager.prefs.simple
	var lift := 24. if lite else (78. if quality == InkDepth.Quality.LOW else clampf(absf(end.x-start.x)*.15,110.,170.))
	var flight := Sprite2D.new()
	flight.texture = DataDB.part_texture(part_id)
	flight.position = start
	var unit := 1.
	if flight.texture:
		var dims := flight.texture.get_size()
		unit = minf(194./dims.x,166./dims.y)
		var shade := Sprite2D.new()
		shade.texture = flight.texture
		shade.position = Vector2(5,8)/unit
		shade.modulate = Color(.04,.023,.01,.65)
		shade.show_behind_parent = true
		flight.add_child(shade)
	var target := func() -> Vector2:
		if follow_socket.is_valid(): return InkDepth.between(self,_flights,to_local(follow_socket.call()))
		return end
	var ribbon: Polygon2D
	if not lite:
		var path := arc(start,end,(start+end)*.5-Vector2(0,lift*2.))
		ribbon = spawn_ribbon(path,23.,element,duration,0.,.08,false,EffectPlane.FRONT,{"end":target})
		ribbon.reparent(_flights,false)
	_flights.add_child(flight)
	flight.scale = Vector2.ONE*unit*.52
	var tw := flight.create_tween()
	tw.tween_method(func(u: float):
		var rise := sin(PI*u)
		flight.position = start.lerp(target.call(),u) - Vector2(0,4.*lift*u*(1.-u))
		flight.rotation = signf(end.x-start.x)*.28*rise
		flight.scale = Vector2.ONE*unit*(lerpf(.52,.70,u)+.34*rise)
	,0.,1.,duration)
	tw.tween_callback(func():
		flight.queue_free()
		if is_instance_valid(ribbon) and ribbon.material.get_shader_parameter("progress") < 1.: ribbon.queue_free()
		if on_arrive.is_valid(): on_arrive.call())
	return tw

func spawn_orb_arc(start: Vector2, end: Vector2, el: String, dur: float = .26, lift: float = 105.,
		plane := EffectPlane.UI, follow := {}) -> void:
	var bend := start.lerp(end,.5)-Vector2(0,lift)
	spawn_ribbon(arc(start,end,bend),19,el,dur,.012,.12,false,plane,follow)
	var tip := _Star.new()
	tip.hue = InkTheme.elem_colors(el)[2]
	tip.radius = 17
	tip.position = start
	effect_parent(plane).add_child(tip)
	var tw := tip.create_tween()
	tw.tween_method(func(u: float):
		var a: Vector2 = follow.start.call() if follow.has("start") else start
		var b: Vector2 = follow.end.call() if follow.has("end") else end
		tip.position = a.lerp(b,u)-Vector2(0,2.*lift*u*(1.-u))
	,0.,1.,dur)
	tw.tween_callback(tip.queue_free)

func fly_to(start: Vector2, target: Callable, el: String, dur: float, lift: float) -> void:
	spawn_orb_arc(start,target.call(),el,dur,lift,EffectPlane.UI,{"end":target})

func spawn_damage_number(pos: Vector2, text: String, element: String = "fire", px: int = 94) -> void:
	var palette := InkTheme.elem_colors(element)
	var width := maxf(280,InkTheme.font_num_heavy().get_string_size(text,0,-1,px).x+22)
	var digit := InkTheme.label_at(effect_parent(EffectPlane.FRONT),Rect2(-width*.5,-px*.75,width,px*1.5),text,px,(palette[3] as Color).lerp(palette[2],.46),"heavy",10)
	digit.add_theme_color_override("font_shadow_color",palette[1])
	digit.add_theme_constant_override("shadow_offset_y",5)
	digit.add_theme_constant_override("shadow_offset_x",2)
	digit.add_theme_constant_override("shadow_outline_size",10)
	digit.pivot_offset = digit.size*.5
	digit.position = pos-digit.pivot_offset
	digit.rotation = -.075
	digit.scale = Vector2.ONE*.32
	digit.z_index = 10 if quality else 35
	var tw := digit.create_tween()
	tw.tween_property(digit,"scale",Vector2.ONE*1.1,.095).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_OUT)
	tw.parallel().tween_property(digit,"position:y",digit.position.y-33.,.14)
	tw.tween_property(digit,"scale",Vector2.ONE,.09)
	tw.tween_interval(.24)
	tw.tween_property(digit,"modulate:a",0.,.24)
	tw.parallel().tween_property(digit,"position:y",digit.position.y-98.,.24)
	tw.tween_callback(digit.queue_free)

func spawn_breaker(start: Vector2, end: Vector2, fire: bool, rate: float, plane := EffectPlane.MAIN) -> void:
	var sheet := preload("res://assets/art/breakers.png")
	var sprites := [Rect2(0,0,1254,309),Rect2(0,315,1254,292),Rect2(0,616,1254,259),Rect2(0,875,1254,379)]
	var first := 2 if fire else 0
	var travel := signf(end.x-start.x)
	var at := Vector2(minf(start.x,end.x)-86,end.y)
	var base_w := absf(end.x-start.x)+275.
	for k in 2:
		var crest := Sprite2D.new()
		crest.texture = sheet
		crest.region_enabled = true
		crest.region_filter_clip_enabled = true
		crest.region_rect = sprites[first+k]
		crest.centered = false
		crest.flip_h = end.x<start.x
		var h := (286. if k==0 else 224.) if not fire else (209. if k==0 else 304.)
		crest.scale = Vector2(base_w,h)/crest.region_rect.size
		crest.position = at-Vector2(45. if k==0 else -36.,h)
		var mat := ShaderMaterial.new()
		mat.shader = preload("res://shaders/ink_wave_cel.gdshader")
		mat.set_shader_parameter("fire",fire)
		crest.material = mat
		var depth := (EffectPlane.REAR if k==0 else EffectPlane.FRONT) if plane==EffectPlane.MAIN else plane
		effect_parent(depth).add_child(crest)
		var tw := crest.create_tween()
		tw.tween_interval((.0 if k==0 else .209)/rate)
		tw.tween_method(func(t: float):
			var frame := floorf(t*14.)/14.
			crest.position.x = at.x-62.+(frame*223.+k*26.)*travel
			mat.set_shader_parameter("progress",minf(1.08,t*4.75))
			mat.set_shader_parameter("decay",smoothstep(.24,.55,t))
			mat.set_shader_parameter("time_sec",t)
		,0.,.55,.55/rate)
		tw.tween_callback(crest.queue_free)

func spawn_lightning_bolt(start: Vector2, end: Vector2, rate: float = 1.) -> void:
	var delta := end-start
	var bolt := _Bolt.new()
	bolt.position = start
	bolt.span = delta
	effect_parent(EffectPlane.MAIN).add_child(bolt)
	var tw := bolt.create_tween()
	tw.tween_method(func(t: float): bolt.tick = t; bolt.queue_redraw(),0.,.49,.49/rate)
	tw.tween_callback(bolt.queue_free)

class _Star extends Node2D:
	var radius: float
	var hue: Color
	func _draw() -> void:
		for k in 3:
			var pts := PackedVector2Array()
			for i in 16:
				var length := .072 if i%2 else (1. if i%4==0 else .42)
				var v := Vector2.from_angle(i*PI/8.-.24)*radius*length
				pts.append(v*Vector2(1.48,.82)*(1.-k*.23))
			draw_colored_polygon(pts,[InkTheme.INK_CORE,hue,Color("#FFFBE2")][k])

class _Scroll extends Node2D:
	var word: String
	var trace: String
	var px: int
	var ink: Color
	func _draw() -> void:
		var width := InkTheme.font_brush().get_string_size(word,0,-1,px).x
		var w := width*.5+px*.92
		var h := px*.71
		if not trace.is_empty():
			var f := InkTheme.font_serif_bold()
			var font_px := mini(22, floori(754./trace.length()))
			var span := f.get_string_size(trace, 0, -1, font_px).x
			var rect := Rect2(-span*.5-22,h+12,span+44,40)
			draw_style_box(InkTheme.box(Color("#182522"),InkTheme.GILT,2,8),rect)
			draw_string(f,rect.position+Vector2(0,28),trace,HORIZONTAL_ALIGNMENT_CENTER,rect.size.x,font_px,InkTheme.AMBER_HI)
		for side in [-1.,1.]:
			for i in 32:
				var y: float = side*h*i/32.
				var fray := 8.*sin(i*31.7)+17.*cos(i*12.3)
				draw_line(Vector2(-w+fray,y),Vector2(w-fray*.4,y-2.),Color("#F7EBD1D6"),h/31.+1.)
			draw_line(Vector2(-w-14,side*h),Vector2(w+12,side*h),Color("#211714"),4,true)
			draw_line(Vector2(-w,side*(h-6.)),Vector2(w,side*(h-6.)),Color("#A57339"),2,true)
			draw_line(Vector2(side*w,-h-10),Vector2(side*w,h+10),Color("#342518"),11,true)
			draw_line(Vector2(side*w-2,-h-6),Vector2(side*w-2,h+6),InkTheme.GILT,3,true)
		for i in 46:
			var p := Vector2(cos(i*2.4)*(w+33.),sin(i*9.7)*h*.88)
			if absf(p.x)>width*.5+17.: draw_circle(p,1.+i%4,Color("#191418"))
		var pos := Vector2(-width*.5,px*.37)
		draw_string(InkTheme.font_brush(),pos+Vector2(2,2),word,0,-1,px,Color(ink,.56))
		draw_string(InkTheme.font_brush(),pos,word,0,-1,px,InkTheme.INK_CORE)
		draw_rect(Rect2(width*.5+9,-px*.41,px*.32,px*.42),InkTheme.CINNABAR_DEEP)
		draw_string(InkTheme.font_brush(),Vector2(width*.5+11,-px*.08),"印",0,-1,int(px*.27),InkTheme.PAPER)
		for i in 8:
			var p := Vector2(sin(i*9.82)*width*.42,cos(i*8.51)*px*.31)
			draw_line(p,p+Vector2(px*.14,-1),Color("#FBF3D988"),1.)

class _BrushDrop extends Node2D:
	var velocity: Vector2
	var hue: Color
	var length_px: float
	var kind: int
	var spin: float
	var floor_y: float
	var age := 0.
	var wet := false
	func _process(dt: float) -> void:
		age += dt
		if wet:
			scale += Vector2(1.,.12)*dt
			modulate.a = maxf(0.,.74-age*.69)
			if age>1.1: queue_free()
			return
		velocity.y += dt*1180.
		position += velocity*dt
		rotation = velocity.angle()+(.12 if kind!=1 else spin*age)
		if position.y>floor_y:
			wet = true
			age = 0.
			position.y = floor_y
			rotation = 0.
			hue = InkTheme.INK_CORE
			scale = Vector2(.62,.22)
			queue_redraw()
		elif age>.64:
			queue_free()
		elif age>.41: modulate.a = maxf(0.,(.64-age)/.23)
	func _draw() -> void:
		var pts := PackedVector2Array()
		match kind:
			0: pts = PackedVector2Array([Vector2(-1.6,0),Vector2(.06,-.28),Vector2(.39,-.16),Vector2(.48,.08),Vector2(.26,.24),Vector2(-.12,.18)])
			1: pts = PackedVector2Array([Vector2(-1.,.14),Vector2(-.47,-.25),Vector2(.38,-.27),Vector2(1.,-.1),Vector2(.18,.29),Vector2(-.55,.24)])
			2: pts = PackedVector2Array([Vector2(-1.65,.15),Vector2(.14,-.14),Vector2(.53,.04),Vector2(.1,.13)])
			_: pts = PackedVector2Array([Vector2(-1.,-.48),Vector2(-.2,-.23),Vector2(.7,.32),Vector2(-.34,.03)])
		for i in pts.size(): pts[i] *= length_px
		draw_colored_polygon(pts,hue)
		pts.append(pts[0])
		draw_polyline(pts,Color("#0D0B10"),1.85,true)
		if kind==1: draw_line(pts[0],pts[3],InkTheme.INK_CORE,1.)

class _Bolt extends Node2D:
	var span: Vector2
	var tick := 0.
	func _draw() -> void:
		var k := floorf(tick*14.)
		var end := span
		var j := sin(k*17.)*24.
		var path := PackedVector2Array([Vector2.ZERO,Vector2(56+j,span.y*.23),Vector2(-36+j,span.y*.41),Vector2(17+j,span.y*.39),Vector2(-60-j,span.y*.68),Vector2(4-j,span.y*.65),end])
		for i in path.size()-1: path[i].x += span.x*float(i)/6.
		for i in 14:
			var p := Vector2((i-7)*39.,14.*sin(i*4.+k*.42))
			var r := 39.+sin(i*6.7)*14.
			var edge := PackedVector2Array()
			var curl := PackedVector2Array()
			for n in 34:
				var a := TAU*n/34.
				var cloud := Vector2.from_angle(a)*Vector2(1.63,.84)
				edge.append(p+cloud*(r+4.*sin(a*5.+i)+3.*cos(n*7.4+k*.27)))
				curl.append(p+cloud.rotated(.62)*r*(.97-n/39.))
			draw_colored_polygon(edge,Color("#102128"))
			draw_polyline(curl,Color("#345056"),5.,true)
			draw_polyline(curl.slice(0,9),Color("#678181"),2.,true)
			if i%2: draw_line(p+Vector2(12,20),p+Vector2(-89,46),InkTheme.INK_CORE,3.,true)
		for i in 9:
			var a := i*.7
			var r := Vector2.from_angle(a)*Vector2(220.,37.)
			var q := end+r*.44+Vector2(0,9*sin(i*21.))
			_stroke(PackedVector2Array([end,q,q+Vector2(-14,6),end+r]),4.5)
		for i in [1,2,4,5]:
			var dir := 1. if i%2==0 else -1.
			var p := path[i]
			_stroke(PackedVector2Array([p,p+Vector2(77*dir,25),p+Vector2(65*dir,48),p+Vector2(152*dir,87),p+Vector2(142*dir,98),p+Vector2(207*dir,151)]),7.)
		_stroke(path,26.-k*1.5)
		modulate.a = 1.-smoothstep(.32,.49,tick)
	func _stroke(path: PackedVector2Array,w: float) -> void:
		for k in 3:
			var out := path.duplicate()
			for i in out.size(): out[i] += Vector2(4.-k*2.,0)
			draw_polyline(out,[Color("#090A0E"),Color("#EB9F28"),Color("#FFF8C2")][k],w*[1.24,.72,.31][k],true)

