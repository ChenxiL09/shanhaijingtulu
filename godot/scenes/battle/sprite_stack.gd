class_name InkSpriteStack
extends Node2D

# One draw list per fitting. The four atlas columns are wall, shoulder, engraved face and low-LOD bake.
var atlas: Texture2D
var slices: Array[Dictionary] = []
var view := Vector2.ZERO
var spin_angle := 0.0
var _back_z: float
var _front_z: float
var _relief: float
var _size: Vector2
var _pivot: Vector2
var _tiles: int
var _max_gap: float
var _max_shift: float

static func valid_atlas(profile: Dictionary, tex: Texture2D) -> bool:
	if not tex or not profile.get("pieces") is Dictionary or int(profile.get("padding", 0)) < 4:
		return false
	if not profile.has_all(["yawDeg","pitchDeg","maxYawDeg","maxPitchDeg","cylinderDepth","glassZ",
		"ballZ","ballScale","flashSeconds","rails","cornerX","cornerY","maskX","gearY","pinionSpacing",
		"gearRatio","recoilPx","capKickPx","pinScale","sealZ","sealLift","sealTravel","maxSliceGap","maxFaceShift"]):
		return false
	for key in ["strength","blurSamples","recess","wallTint"]:
		if not profile.get(key) is Array or profile[key].size() != (2 if key == "wallTint" else 3): return false
	var lengths := {"region":4, "size":2, "z":2, "layers":3}
	for id in ["rail","corner","mask","gear","pinion","cap","pin","bearing","seal"]:
		var spec = profile.pieces.get(id)
		if not spec is Dictionary or not spec.has("relief"): return false
		for key in lengths:
			if not spec.get(key) is Array or spec[key].size() != lengths[key]: return false
		if spec.layers[0] != 1 or spec.layers.min() < 1 or spec.layers.max() > 12: return false
		var r: Array = spec.region
		var pad := int(profile.padding)
		if r[0] < pad or r[1] < pad or r[2] <= 0 or r[3] <= 0: return false
		if r[0]+4*r[2]+7*pad > tex.get_width() or r[1]+r[3]+pad > tex.get_height(): return false
	return true

func configure(tex: Texture2D, profile: Dictionary, id: String, level: int, tiles := 1) -> void:
	atlas = tex
	texture_filter = TEXTURE_FILTER_LINEAR
	var spec: Dictionary = profile.pieces[id]
	var r: Array = spec.region
	var region := Rect2(r[0], r[1], r[2], r[3])
	_size = Vector2(spec.size[0], spec.size[1])
	_pivot = Vector2(spec.pivot[0], spec.pivot[1]) if spec.has("pivot") else _size * .5
	_tiles = tiles
	_max_gap = profile.maxSliceGap
	_max_shift = profile.maxFaceShift
	_back_z = spec.z[0]
	_front_z = spec.z[1]
	_relief = spec.relief
	var dark := Color(profile.wallTint[0])
	var light := Color(profile.wallTint[1])
	var count := int(spec.layers[level-1])
	slices.clear()
	for i in count:
		var t := float(i) / (count-1) if count > 1 else 1.0
		var column := 3 if count == 1 else (2 if i == count-1 else int(t >= .65))
		var src := region
		src.position.x += column * (region.size.x + 2.0 * profile.padding)
		slices.append({"region":src, "t":t, "tint":Color.WHITE if column >= 2 else dark.lerp(light, t)})
	queue_redraw()

func set_view_angles(yaw: float, pitch: float) -> void:
	set_projection(InkDepth.project(1, yaw, pitch))

func set_projection(next: Vector2) -> void:
	if view.distance_squared_to(next) < .00000001: return
	view = next
	queue_redraw()

func set_spin_angle(angle: float) -> void:
	if is_equal_approx(angle, spin_angle): return
	spin_angle = angle
	queue_redraw()

func reset_depth_pose() -> void:
	set_projection(Vector2.ZERO)
	set_spin_angle(0)

func projected_span() -> Vector2:
	# A slight vertical bevel keeps the side wall visible even head-on.
	return (view * (_back_z - _front_z) + Vector2(0, _relief)).limit_length((slices.size()-1) * _max_gap)

func _draw() -> void:
	if not atlas or slices.is_empty(): return
	var front := (view * _front_z).limit_length(_max_shift)
	var span := projected_span()
	for layer in slices:
		draw_set_transform(front + span * (1.0 - layer.t), spin_angle)
		var dest := Rect2(-_pivot, _size)
		for tile in _tiles:
			draw_texture_rect_region(atlas, dest, layer.region, layer.tint, false, true)
			dest.position.x += _size.x
	draw_set_transform(Vector2.ZERO)
