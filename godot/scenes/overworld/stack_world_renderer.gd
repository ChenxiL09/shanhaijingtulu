class_name StackWorldRenderer
extends Node2D

const BAND_H := 64.0
const SORT_EPS := 0.008
var camera: StackCameraRig
var chunks := {}
var bands := {}
var active := {}
var pool: Array[Node2D] = []
var full_sorts := 0
var uploads := 0
var _last_sorted_yaw := INF
var _last_pitch := 0.0
var _visible: Array[Vector2i] = []
var _player_band := -9999
var _split := -1
var _dirty := {}
var _quad := QuadMesh.new()
var _atlas: Texture2D
var _material: ShaderMaterial
var _frames := {}
var _quality := -1

func _init() -> void:
	name = "WorldSortRoot"
	y_sort_enabled = true
	_quad.size = Vector2(128, 128)

func configure(rig: StackCameraRig, props: Array, frames: Dictionary, atlas: Texture2D, mat: ShaderMaterial) -> void:
	camera = rig
	_frames = frames
	_atlas = atlas
	_material = mat
	chunks.clear()
	for prop in props:
		var chunk := Vector2i((prop.point / (StackCameraRig.TILE_SIZE * StackCameraRig.CHUNK)).floor())
		chunks.get_or_add(chunk, []).append(prop)
	_last_sorted_yaw = INF

func highlight(prop: Dictionary, enabled: bool) -> void:
	if prop.is_empty() or prop.get("highlight", false) == enabled: return
	prop.highlight = enabled
	invalidate(prop)

func invalidate(prop: Dictionary) -> void:
	if prop.has("band"): _dirty[prop.band] = true

# Bands use a fixed origin on the rotated axis. Panning shifts the common parent only.
func sync(player_pos: Vector2, quality: int) -> void:
	position = camera.world_to_screen(Vector2.ZERO)
	scale = Vector2.ONE * camera.cam_zoom
	var visible_chunks := camera.visible_chunks()
	var rotated := is_inf(_last_sorted_yaw) or absf(angle_difference(_last_sorted_yaw, camera.cam_yaw)) >= SORT_EPS
	if rotated or quality != _quality or _last_pitch != camera.cam_pitch_rad:
		_last_sorted_yaw = camera.cam_yaw
		_last_pitch = camera.cam_pitch_rad
		_quality = quality
		_visible = []
		bands.clear()
		_dirty.clear()
		full_sorts += 1
	if visible_chunks != _visible:
		_update_chunks(visible_chunks)
	# Keep the footprint at the player's feet fixed between adjacent sort angles.
	if camera.cam_yaw != _last_sorted_yaw:
		var delta := camera.camera_space(player_pos) - camera.camera_space(player_pos, _last_sorted_yaw)
		position += delta * Vector2(1.0, camera.pitch_y) * camera.cam_zoom
	var py := camera.camera_space(player_pos, _last_sorted_yaw).y
	var band := floori(py / BAND_H)
	var row: Array = bands.get(band, [])
	var split := 0
	while split < row.size() and row[split].depth <= py: split += 1
	if band != _player_band or split != _split:
		_dirty[_player_band] = true
		_dirty[band] = true
		_player_band = band
		_split = split
	_show_bands(py)

func _update_chunks(next: Array[Vector2i]) -> void:
	for key in _visible:
		if key in next: continue
		for prop in chunks.get(key, []):
			bands[prop.band].erase(prop)
			_dirty[prop.band] = true
	for key in next:
		if key in _visible: continue
		for prop in chunks.get(key, []):
			prop.depth = camera.camera_space(prop.point, _last_sorted_yaw).y
			prop.band = floori(prop.depth / BAND_H)
			bands.get_or_add(prop.band, []).append(prop)
			_dirty[prop.band] = true
	for band in _dirty:
		if bands.has(band):
			bands[band].sort_custom(func(a, b): return a.depth < b.depth if a.depth != b.depth else a.id < b.id)
	_visible = next

func _show_bands(py: float) -> void:
	var center := camera.camera_space(camera.cam_pos, _last_sorted_yaw).y
	var radius := minf(28.0 * BAND_H, (camera.viewport.y * 0.5 / camera.cam_zoom + 140.0) / camera.pitch_y)
	var first := floori((center - radius) / BAND_H)
	var last := floori((center + radius) / BAND_H)
	for key in active.keys():
		var n := int(active[key].get_meta("band"))
		if n < first or n > last or not bands.get(n, []) or (key is String) != (n == _player_band):
			active[key].hide()
			pool.append(active[key])
			active.erase(key)
	for n in range(first, last + 1):
		var row: Array = bands.get(n, [])
		if row.is_empty(): continue
		if n == _player_band:
			_place("player_band_back", n, row, 0, _split, py * camera.pitch_y - 0.5 / camera.cam_zoom)
			_place("player_band_front", n, row, _split, row.size(), py * camera.pitch_y + 0.5 / camera.cam_zoom)
		else:
			_place(n, n, row, 0, row.size(), (n + 0.5) * BAND_H * camera.pitch_y)
	_dirty.clear()

func _new_band() -> Node2D:
	var holder := Node2D.new()
	var node := MultiMeshInstance2D.new()
	var mesh := MultiMesh.new()
	mesh.transform_format = MultiMesh.TRANSFORM_2D
	mesh.use_custom_data = true
	mesh.mesh = _quad
	node.multimesh = mesh
	node.texture_filter = CanvasItem.TEXTURE_FILTER_LINEAR
	holder.add_child(node)
	add_child(holder)
	return holder

func _place(key: Variant, n: int, row: Array, start: int, end: int, y: float) -> void:
	var rebuild := not active.has(key) or _dirty.has(n)
	if not active.has(key):
		active[key] = _new_band() if pool.is_empty() else pool.pop_back()
	var holder: Node2D = active[key]
	var node := holder.get_child(0) as MultiMeshInstance2D
	holder.position.y = y
	node.position.y = -y
	holder.visible = end > start
	if not rebuild: return
	holder.set_meta("band", n)
	node.texture = _atlas
	node.material = _material
	_upload(node.multimesh, row, start, end)

func _upload(mesh: MultiMesh, row: Array, start: int, end: int) -> void:
	var stride := [1, 4, 2, 1][_quality] as int
	var count := 0
	for i in range(start, end):
		var spec: Dictionary = _frames[row[i].type]
		count += 1 if _quality == 0 else ceili(float(spec.sliceCount) / stride)
	if mesh.instance_count < count:
		mesh.instance_count = maxi(16, nearest_po2(count))
	mesh.visible_instance_count = count
	var idx := 0
	for i in range(start, end):
		var prop: Dictionary = row[i]
		var spec: Dictionary = _frames[prop.type]
		var steps := 1 if _quality == 0 else ceili(float(spec.sliceCount) / stride)
		var size := float(prop.get("scale", 1.0))
		var angle := float(prop.get("rot", 0.0))
		var base := camera.project(prop.point, prop.get("base_h", 0.0), _last_sorted_yaw)
		var axis := Vector2.from_angle(angle) * size
		var tr := Transform2D(camera.project(axis,0.0,_last_sorted_yaw), camera.project(axis.rotated(PI * 0.5),0.0,_last_sorted_yaw), base)
		if _quality == 0: tr = Transform2D(0.0, Vector2.ONE * size, 0.0, base + Vector2(0, -22 * size))
		var wind := clampf(float(spec.windAmp), 0.0, 1.0) if _quality >= 2 else 0.0
		var flags := wind * 0.49 + (0.5 if prop.get("highlight", false) else 0.0)
		for k in steps:
			var t := float(k) / (steps - 1) if steps > 1 else 1.0
			var frame := roundi(t * (spec.sliceCount - 1))
			var cell: Array = spec.baked if _quality == 0 else spec.slices[frame]
			if _quality > 0: tr.origin.y = base.y - frame * spec.stepPx * camera.stack_z * size
			mesh.set_instance_transform_2d(idx, tr)
			mesh.set_instance_custom_data(idx, Color(cell[0] / 16.0, cell[1] / 16.0, t, flags))
			idx += 1
	uploads += 1
