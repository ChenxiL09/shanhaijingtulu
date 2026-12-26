class_name InkStage
extends Node2D

signal depth_changed(active: bool)

@export var act: int = 1
@export var stage_width: float = 1920.0
@export var stage_height: float = 464.0

var _time := 0.0
var _paint: ShaderMaterial
var _grain: ShaderMaterial
var _fog: ShaderMaterial
var _dim: ColorRect
var _key: PointLight2D
var _bounce: PointLight2D
var _spirit: PointLight2D
var _flash: Tween
var _shade: Tween
var _eclipse: Tween
var _motes: _Drift
var _art: TextureRect
var _dust: ColorRect
var _rear_fog: ColorRect
var _front_fog: ColorRect
var _depth_layers: Array[Dictionary] = []
# Keep only the last scroll alive in ResourceLoader's cache between battles.
static var _warm_scroll: Array[Texture2D] = []
var _quality := 0
var _pan := Vector2.ZERO

func _ready() -> void:
	var frame := Vector2(stage_width + 72.0, stage_height + 36.0)
	var art := TextureRect.new()
	art.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	art.texture = preload("res://assets/art/mountains.png")
	art.position = Vector2(-36,-30)
	art.size = frame
	art.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_paint = ShaderMaterial.new()
	_paint.shader = preload("res://shaders/xuan_paper_grain.gdshader")
	_paint.set_shader_parameter("landscape", true)
	_paint.set_shader_parameter("aspect", frame.x / frame.y)
	art.material = _paint
	add_child(art)
	_art = art
	var fog := _layer(Vector2(-32,stage_height*.31), Vector2(frame.x,stage_height*.56))
	_fog = ShaderMaterial.new()
	_fog.shader = preload("res://shaders/ink_fog_layer.gdshader")
	_fog.set_shader_parameter("density", .34)
	fog.material = _fog
	_rear_fog = fog
	_front_fog = _layer(Vector2.ZERO,Vector2.ZERO)
	_front_fog.z_index = 40
	var veil := _fog.duplicate() as ShaderMaterial
	veil.set_shader_parameter("noise_octaves",2)
	veil.set_shader_parameter("depth_factor",1.7)
	veil.set_shader_parameter("wind_direction",-1.)
	veil.set_shader_parameter("layer_opacity",.37)
	_front_fog.material = veil
	_front_fog.hide()
	_motes = _Drift.new()
	_motes.extent = frame
	add_child(_motes)
	_dim = _layer(art.position,frame)
	_dim.color = Color("#14132300")
	var dust := _layer(art.position,frame)
	dust.z_index = 70
	_dust = dust
	_grain = ShaderMaterial.new()
	_grain.shader = _paint.shader
	dust.material = _grain
	var lamp := GradientTexture2D.new()
	lamp.width = 256
	lamp.height = 256
	lamp.fill = GradientTexture2D.FILL_RADIAL
	lamp.fill_from = Vector2(.5,.5)
	lamp.fill_to = Vector2(1,.5)
	lamp.gradient = Gradient.new()
	lamp.gradient.offsets = PackedFloat32Array([0,.38,1])
	lamp.gradient.colors = PackedColorArray([Color.WHITE,Color(1,1,1,.37),Color(1,1,1,0)])
	_key = _lamp(lamp, 2.8)
	_bounce = _lamp(lamp, 3.0)
	_spirit = _lamp(lamp, 2.25)
	get_viewport().size_changed.connect(_layout_depth)
	set_act(act)

func _layer(at: Vector2, extent: Vector2) -> ColorRect:
	var layer := ColorRect.new()
	layer.position = at
	layer.size = extent
	layer.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(layer)
	return layer

func _lamp(tex: Texture2D, radius: float) -> PointLight2D:
	var lamp := PointLight2D.new()
	lamp.texture = tex
	lamp.texture_scale = radius
	lamp.energy = 0
	lamp.height = 120
	add_child(lamp)
	return lamp

func set_depth_quality(level: int) -> void:
	if level < InkDepth.Quality.MEDIUM: _warm_scroll.clear()
	if _quality == level: return
	_quality = level
	_rebuild_depth()

func _rebuild_depth() -> void:
	_build_scroll()
	depth_changed.emit(not _depth_layers.is_empty())

func _build_scroll() -> void:
	for entry in _depth_layers: entry.node.free()
	_depth_layers.clear()
	_art.show()
	_front_fog.hide()
	_rear_fog.position = Vector2(-32,stage_height*.31)
	_rear_fog.size = Vector2(stage_width+72,stage_height*.56)
	_fog.set_shader_parameter("noise_octaves",4)
	_motes.foreground = false
	_motes.z_index = 0
	_motes.position = Vector2.ZERO
	_dim.position = _art.position
	_dim.size = _art.size
	_dust.position = _art.position
	_dust.size = _art.size
	if _quality < InkDepth.Quality.MEDIUM: return
	var profile := DataDB.depth_profile("stages","act"+str(act))
	var high := _quality == InkDepth.Quality.HIGH
	var layers = profile.get("high" if high else "medium")
	if not layers is Array or layers.size() != (6 if high else 3) or not profile.get("folder") is String: return
	if not InkDepth.numeric_array(profile.get("sourceSize"),2): return
	var src := Vector2(profile.sourceSize[0],profile.sourceSize[1])
	if src.x<=0 or src.y<=0: return
	var images: Array[Texture2D] = []
	var ratio := -1.
	for spec in layers:
		if not spec is Dictionary or not spec.get("id") is String or not InkDepth.numeric_array(spec.get("sourceRect"),4): return
		var r: Array = spec.sourceRect
		if not InkDepth.numeric_array([spec.get("ratio")],1) or r[0]!=0 or r[1]<0 or r[2]!=src.x or r[1]+r[3]>src.y: return
		if spec.ratio<=ratio or spec.ratio>1.2 or r[3]<=0: return
		if images.is_empty() and (r[1]!=0 or r[3]!=src.y): return
		ratio = spec.ratio
		var path: String = profile.folder+spec.id+".png"
		if not path.begins_with("res://assets/depth/stage/") or path!=path.simplify_path() or not ResourceLoader.exists(path): return
		var tex := load(path) as Texture2D
		if not tex or tex.get_size() != Vector2(r[2],r[3]): return
		images.append(tex)
	_warm_scroll = images
	_art.hide()
	for i in layers.size():
		var node := TextureRect.new()
		node.name = layers[i].id
		node.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
		node.mouse_filter = Control.MOUSE_FILTER_IGNORE
		node.texture = images[i]
		node.z_index = 40 if layers[i].id=="foreground" else -100+i*10
		var mat := _paint.duplicate() as ShaderMaterial
		mat.set_shader_parameter("depth_layer",true)
		var rect: Array = layers[i].sourceRect
		var vertical := Vector2(rect[1],rect[3])/src.y
		mat.set_shader_parameter("vertical_range",vertical)
		node.material = mat
		add_child(node)
		_depth_layers.append({"node":node,"ratio":layers[i].ratio,"range":vertical,"base":Vector2.ZERO})
	_fog.set_shader_parameter("noise_octaves",3 if high else 2)
	_front_fog.visible = high
	_motes.foreground = high
	_motes.z_index = 41 if high else 0
	_layout_depth()

func _layout_depth(visible_width := 0.) -> void:
	if not _depth_layers: return
	# Preserve the old 1992 x 500 painting in the centre. Extra canvas covers the worst
	# roll, push, zoom and widescreen expand without stretching the authored landscape.
	var width := maxf(stage_width,visible_width if visible_width>0 else get_viewport_rect().size.x)+384.
	for item in _depth_layers:
		var node: TextureRect = item.node
		var v: Vector2 = item.range
		var top := 96. if is_zero_approx(v.x) else 0.
		var bottom := 110. if is_equal_approx(v.x+v.y,1.) else 0.
		var h := _art.size.y*v.y
		item.base = Vector2(-192,-30+v.x*_art.size.y-top)
		node.size = Vector2(width,h+top+bottom)
		node.material.set_shader_parameter("sample_rect",Vector4(-156./_art.size.x,-top/h,width/_art.size.x,node.size.y/h))
	_rear_fog.size.x = width
	_front_fog.size = Vector2(width,86)
	_dim.position = Vector2(-192,-126)
	_dim.size = Vector2(width,706)
	_dust.position = _dim.position
	_dust.size = _dim.size
	set_depth_pan(_pan)

func set_depth_pan(pan: Vector2) -> void:
	_pan = pan
	if not _depth_layers: return
	var local := global_transform.affine_inverse().basis_xform(pan)
	for item in _depth_layers:
		item.node.position = item.base + local*(float(item.ratio)-1.)
	_rear_fog.position = Vector2(-192,stage_height*.31)-local*.48
	_front_fog.position = Vector2(-192,356)+local*.15
	_motes.position = local*(.15 if _motes.foreground else -.35)

func set_act(volume: int) -> void:
	var changed := act != clampi(volume,1,4)
	act = clampi(volume, 1, 4)
	var pal: Dictionary = InkTheme.ACT_PALETTES[act-1]
	_paint.set_shader_parameter("chapter", float(act-1))
	for key in ["sky_top","sky_mid","sky_low"]:
		_paint.set_shader_parameter(key, pal[key])
	_fog.set_shader_parameter("mist_color", pal["mist"])
	_front_fog.material.set_shader_parameter("mist_color",pal["mist"])
	_motes.volume = act
	if changed: _rebuild_depth()

func set_eclipse(zhuyin: bool, daylight: bool, duration := 0.) -> void:
	if _eclipse: _eclipse.kill()
	var value := 1.0 if zhuyin and not daylight else 0.0
	if duration > 0.:
		_eclipse = create_tween()
		_eclipse.tween_method(_tint_sky,float(_paint.get_shader_parameter("eclipse")),value,duration).set_trans(Tween.TRANS_SINE)
	else: _tint_sky(value)

func _tint_sky(value: float) -> void:
	_paint.set_shader_parameter("eclipse",value)
	for layer in _depth_layers: layer.node.material.set_shader_parameter("eclipse",value)

func set_spirit(at: Vector2, element: String) -> void:
	_spirit.visible = not element.is_empty()
	_spirit.position = at - Vector2(0,125)
	_spirit.color = InkTheme.elem_colors(element)[2]

func set_dim(amount: float, dur: float = .22) -> void:
	if _shade: _shade.kill()
	_shade = create_tween()
	_shade.tween_property(_dim, "color:a", clampf(amount,0,.48), dur)

func flash_battle_light(at: Vector2, col: Color, strength: float = 1.0, dur: float = .45) -> void:
	if _flash: _flash.kill()
	_flash = create_tween().set_parallel().set_ease(Tween.EASE_OUT).set_trans(Tween.TRANS_QUAD)
	_key.position = at + Vector2(-48,-35)
	_bounce.position = Vector2(485 if at.x > 960 else 1430,325)
	for light: PointLight2D in [_key,_bounce]:
		light.color = col.clamp()
		light.energy = minf(strength,.86) * (1.0 if light == _key else .42)
		_flash.tween_property(light,"energy",0.0,dur)

func set_parallax(offset_x: float) -> void:
	_paint.set_shader_parameter("scroll",clampf(offset_x/stage_width,-.012,.012))

func _process(delta: float) -> void:
	_time += delta
	if _depth_layers:
		for layer in _depth_layers: layer.node.material.set_shader_parameter("time_sec",_time)
		if _front_fog.visible: _front_fog.material.set_shader_parameter("time_sec",_time)
	else: _paint.set_shader_parameter("time_sec",_time)
	_fog.set_shader_parameter("time_sec",_time)
	_spirit.energy = .19 + .08 * sin(_time * 2.4)
	_motes.t = _time
	_motes.queue_redraw()

class _Drift extends Node2D:
	var extent: Vector2
	var volume: int
	var foreground := false
	var t: float
	func _draw() -> void:
		var hue: Color = [Color("#3C5743"),Color("#AD371C"),Color.WHITE,Color("#E09FCB")][volume-1]
		for i in (95 if volume == 3 else 22):
			var x := fposmod(i*175.9+t*(28+i%5*12),extent.x)
			var y := fposmod(i*92.4+t*(18+i%6*3)+sin(t+i)*12,extent.y)
			if foreground and i%4==0:
				y = 390.+fposmod(y,51.)
				draw_set_transform(Vector2(x,y),t+i)
				draw_colored_polygon(PackedVector2Array([Vector2(-8,-2),Vector2(-3,-5),Vector2(5,1),Vector2(1,3)]),Color("#27232DAD"))
				draw_line(Vector2(-10,-3),Vector2(-29,-7),Color("#241B1C87"),1.2)
			elif foreground and (x<657. or x>1230.) and y<350.: continue
			draw_set_transform(Vector2(x,y), t*.95+i,Vector2(1,sin(t*2.3+i)*.6))
			if volume == 3:
				draw_circle(Vector2.ZERO,1.9,Color(hue,.8))
			else:
				draw_colored_polygon(PackedVector2Array([Vector2(-9,2),Vector2(0,-4),Vector2(8,-3),Vector2(2,1)]),Color(hue,.78))


# Broken, layered contact shadow bound to the stone under the feet of either rig.
class Footing extends Node2D:
	func _draw() -> void:
		for ring in 5:
			var edge := PackedVector2Array()
			for i in 72:
				var angle := i*TAU/72.
				var r := 1.+.035*sin(i*14.32)+.083*cos(i*5.122+ring*.31)
				edge.append(Vector2.from_angle(angle)*r*Vector2(217-ring*25,34-ring*5))
			draw_colored_polygon(edge,Color(.038,.044,.055,.13+ring*.047))
		for i in 45:
			var p := Vector2(217*sin(i*6.91),21*cos(i*12.98))
			draw_line(p,p+Vector2(-22+17*sin(i*1.31),1.7),Color(.04,.032,.031,.39),1+i%3,true)
