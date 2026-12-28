class_name InkFogMap
extends Node2D

const W := StackCameraRig.GRID
var mask := PackedByteArray()
var revealed := {}
var _texture: ImageTexture
var _wave := Node2D.new()
var _ring := 0.0
var _origin := Vector2.ZERO
var _radius := 0.0

func _init() -> void:
	mask.resize(W*W)
	z_index = 80
	add_child(_wave)
	_wave.draw.connect(_draw_wave)
	scale = Vector2.ONE * StackCameraRig.TILE_SIZE
	_update_mask()

func _draw() -> void:
	draw_rect(Rect2(-W,-W,W*3,W*3),Color.WHITE)

func setup(runtime: Dictionary, noise: Texture2D, tint: Color) -> void:
	if runtime.get("fogRle") is Array: restore(runtime.fogRle)
	revealed = runtime.get_or_add("revealedHidden", runtime.get("revealed", {}))
	runtime.erase("revealed")
	var mat := ShaderMaterial.new()
	mat.shader = preload("res://shaders/overworld_fog_mask.gdshader")
	mat.set_shader_parameter("fog_mask", _texture)
	mat.set_shader_parameter("wash_noise", noise)
	mat.set_shader_parameter("fog_tint", tint)
	material = mat

func _update_mask() -> void:
	var img := Image.create_from_data(W,W,false,Image.FORMAT_L8,mask)
	if _texture: _texture.update(img)
	else: _texture = ImageTexture.create_from_image(img)

func reveal(center: Vector2i, radius: int) -> void:
	for i in mask.size():
		if mask[i] == 255: mask[i] = 128
	for y in range(maxi(0,center.y-radius),mini(W,center.y+radius+1)):
		for x in range(maxi(0,center.x-radius),mini(W,center.x+radius+1)):
			if Vector2i(x,y).distance_squared_to(center) <= radius*radius: mask[y*W+x] = 255
	_update_mask()

func mark_known(tile: Vector2i) -> void:
	var index := tile.y*W+tile.x
	if mask[index]: return
	mask[index] = 128
	_update_mask()

func scan(center: Vector2i, radius: int, sites: Array) -> Array:
	var found := []
	for site in sites:
		if not site.hidden or revealed.has(site.id) or center.distance_squared_to(site.tile) > radius*radius: continue
		revealed[site.id] = true
		found.append(site.id)
		var index: int = site.tile.y*W+site.tile.x
		mask[index] = maxi(mask[index],128)
	_update_mask()
	pulse(center,radius)
	return found

func pulse(center: Vector2i, radius: int) -> void:
	_origin = Vector2(center)+Vector2.ONE*0.5
	_radius = float(radius)
	_ring = 1.0

func _process(delta: float) -> void:
	if _ring <= 0: return
	_ring = maxf(0.0,_ring-delta*0.82)
	_wave.queue_redraw()

func _draw_wave() -> void:
	if _ring <= 0: return
	var radius := (1.0-_ring*_ring)*_radius
	for offset in [0.0,0.14]:
		_wave.draw_arc(_origin,radius+offset,0,TAU,96,Color(0.97,0.81,0.5,_ring),0.035,true)
	for i in 24:
		var axis := Vector2.from_angle(i*TAU/24)
		_wave.draw_line(_origin+axis*radius,_origin+axis*(radius+0.28),Color(0.93,0.86,0.68,_ring),0.035)

func rle() -> Array:
	var pairs := []
	for value in mask:
		if pairs.is_empty() or pairs[-2] != value:
			pairs.append_array([value,1])
		else:
			pairs[-1] += 1
	return pairs

func restore(pairs: Array) -> bool:
	if pairs.size()%2 or pairs.size()>2*W*W: return false
	var result := PackedByteArray()
	for i in range(0,pairs.size(),2):
		if not (pairs[i] is int or pairs[i] is float) or not (pairs[i+1] is int or pairs[i+1] is float): return false
		if int(pairs[i]) not in [0,128,255] or pairs[i] != int(pairs[i]): return false
		var count := int(pairs[i+1])
		if count <= 0 or count != pairs[i+1] or result.size()+count>W*W: return false
		for n in count: result.append(int(pairs[i]))
	if result.size() != W*W: return false
	mask = result
	_update_mask()
	return true
