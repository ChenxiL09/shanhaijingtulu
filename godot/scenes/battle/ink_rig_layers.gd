class_name InkRigLayers
extends RefCounted

# Share only immutable geometry, never live nodes, textures or animated uniforms.
static var _grids := {}

# A socket needs a real vertex so the rasterized surface and its CPU position agree.
static func _axis(count: int, pin: float) -> PackedFloat64Array:
	var axis := PackedFloat64Array()
	for i in count + 1:
		axis.append(float(i) / count)
	if pin > 0.0 and pin < 1.0 and not is_equal_approx(pin * count, roundf(pin * count)):
		axis.insert(axis.bsearch(pin), pin)
	return axis

static func make_mesh(tex: Texture2D, target_size: Vector2, center_offset: Vector2,
		mat: ShaderMaterial, cols: int, rows: int, pin := Vector2.INF, mirror_x := false) -> Polygon2D:
	var mesh := Polygon2D.new()
	mesh.texture = tex
	mesh.material = mat
	var ts := tex.get_size()
	var key := [ts, target_size, center_offset, cols, rows, pin, mirror_x]
	if _grids.has(key):
		var grid: Array = _grids[key]
		mesh.polygon = grid[0]
		mesh.uv = grid[1]
		mesh.polygons = grid[2]
		return mesh
	# Keep the old fit in scalar precision until the final Vector2 conversion.
	var fit := minf(target_size.x / ts.x, target_size.y / ts.y)
	var w := ts.x * fit
	var h := ts.y * fit
	var pin_uv := (pin - center_offset) / Vector2(w, h) + Vector2(.5, .5)
	var xs := _axis(cols, pin_uv.x)
	var ys := _axis(rows, pin_uv.y)
	var vertices := PackedVector2Array()
	var uvs := PackedVector2Array()
	var polygons: Array = []
	for v in ys:
		for u in xs:
			vertices.append(center_offset + Vector2((u - .5) * w, (v - .5) * h))
			uvs.append(Vector2((1.0 - u if mirror_x else u) * ts.x, v * ts.y))
	var stride := xs.size()
	for y in ys.size() - 1:
		for x in stride - 1:
			var i := y * stride + x
			if pin.is_finite():
				# Use the same diagonal as the offline barycentric sampler.
				polygons.append(PackedInt32Array([i, i+1, i+stride+1]))
				polygons.append(PackedInt32Array([i, i+stride+1, i+stride]))
			else:
				polygons.append(PackedInt32Array([i, i+1, i+stride+1, i+stride]))
	mesh.polygon = vertices
	mesh.uv = uvs
	mesh.polygons = polygons
	if _grids.size() >= 96: _grids.erase(_grids.keys()[0])
	_grids[key] = [vertices, uvs, polygons]
	return mesh

# Parent links drive the pose. The draw list is flat so a far horn can follow a near head.
static func _point(a: Array) -> Vector2:
	return Vector2(a[0], a[1])

static func _textures(profile: Dictionary, high: bool) -> Dictionary:
	if not (profile.get("folder") is String and profile.get("layers") is Array and profile.get("sockets") is Dictionary): return {}
	for key in ["sourceSize", "targetSize", "basePivot"]:
		if not InkDepth.numeric_array(profile.get(key), 2): return {}
	var source := _point(profile.sourceSize)
	var target := _point(profile.targetSize)
	if minf(minf(source.x, source.y), minf(target.x, target.y)) <= 0: return {}
	if not profile.get("stacked",[]) is Array: return {}
	var textures := {}
	var ids := {"root":true}
	var orders := {}
	for spec in profile.layers:
		if not spec is Dictionary or not spec.get("id") is String or ids.has(spec.id) or not ids.has(spec.get("parent")): return {}
		if not InkDepth.numeric_array(spec.get("sourceRect"),4) or not InkDepth.numeric_array(spec.get("grid"),2) or not InkDepth.numeric_array(spec.get("pivot"),2) or not InkDepth.numeric_array(spec.get("tip"),2): return {}
		if not InkDepth.numeric_array([spec.get("depthZ"),spec.get("order"),spec.get("outlineMode")],3) or orders.has(spec.order): return {}
		var r: Array = spec.sourceRect
		if spec.outlineMode < 0 or spec.outlineMode > 2 or spec.outlineMode != floorf(spec.outlineMode) or r[2]<=0 or r[3]<=0: return {}
		if r[0] < -8 or r[1] < -8 or r[0]+r[2] > source.x+8 or r[1]+r[3] > source.y+8: return {}
		for n in spec.grid:
			if n < 1 or n > 32 or floorf(n) != n: return {}
		ids[spec.id] = true
		orders[spec.order] = true
		var slices = spec.get("slices", [])
		if not slices is Array or slices.size() > 6: return {}
		if high and spec.id in profile.get("stacked",[]) and slices.size()<3: return {}
		for face in ([spec] + slices if high else [spec]):
			if not face is Dictionary or not face.get("texture") is String or not InkDepth.numeric_array([face.get("depthZ")],1): return {}
			if face.texture.get_file()!=face.texture or textures.has(face.texture): return {}
			var tex := DataDB.depth_texture(profile.folder + face.texture)
			if not tex or tex.get_size() != Vector2(r[2], r[3]): return {}
			textures[face.texture] = tex
	for socket in profile.sockets.values():
		if not socket is Array or socket.size() != 3 or socket[0] == "root" or not ids.has(socket[0]) or not InkDepth.numeric_array(socket.slice(1),2): return {}
	return textures

static func build(parent: Node2D, profile: Dictionary, material_factory: Callable, quality := InkDepth.Quality.HIGH, required := [], markers := []) -> Dictionary:
	if quality < InkDepth.Quality.MEDIUM: return {}
	var high := quality == InkDepth.Quality.HIGH
	if not high:
		profile = profile.duplicate()
		profile.layers = profile.get("medium")
	var textures := _textures(profile, high)
	if textures.is_empty() or not profile.sockets.has_all(markers): return {}
	for id in required:
		if not profile.layers.any(func(layer): return layer.id == id): return {}
	var source := _point(profile.sourceSize)
	var fit := _point(profile.targetSize) / source
	var unit := minf(fit.x, fit.y)
	var root := Node2D.new()
	var layers := {}
	var meshes: Array[Polygon2D] = []
	var materials: Array[ShaderMaterial] = []
	var sockets := {}
	var draw_list: Array = profile.layers.duplicate()
	draw_list.sort_custom(func(a,b): return a.order < b.order)
	for spec in draw_list:
		var pivot := _point(spec.pivot)
		var r: Array = spec.sourceRect
		var size := Vector2(r[2],r[3])
		var center := (_point(r) + size*.5 - pivot) * unit
		var axis := (_point(spec.tip)-pivot)*unit
		var item := {"pivot":pivot, "depth":spec.depthZ, "angle":0., "scale":Vector2.ONE,
			"axis":axis/maxf(1.,axis.length_squared()), "walls":[]}
		layers[spec.id] = item
		var faces: Array = spec.get("slices", []).duplicate() if high else []
		faces.append(spec)
		for face in faces:
			var wall: bool = face != spec
			var mat: ShaderMaterial = material_factory.call()
			mat.set_shader_parameter("depth_mode", 4)
			mat.set_shader_parameter("parent_uv_rect", Vector4(r[0]/source.x, r[1]/source.y, size.x/source.x, size.y/source.y))
			mat.set_shader_parameter("depth_tone", -.12 if wall else clampf(float(spec.depthZ)*.0016,-.08,.05))
			mat.set_shader_parameter("outline_mode", 2 if wall else int(spec.outlineMode))
			mat.set_shader_parameter("outline_samples", 8 if high else 4)
			mat.set_shader_parameter("simple_ink", wall or not high)
			mat.set_shader_parameter("rim_strength", .0 if wall else .17)
			var mesh := make_mesh(textures[face.texture],size*unit,center,mat,1 if wall else int(spec.grid[0]),1 if wall else int(spec.grid[1]))
			mesh.name = face.texture.get_basename()
			root.add_child(mesh)
			meshes.append(mesh)
			materials.append(mat)
			if wall: item.walls.append({"mesh":mesh, "dz":face.depthZ-spec.depthZ})
			else: item.mesh = mesh
	var chain: Array[Dictionary] = []
	for spec in profile.layers:
		var item: Dictionary = layers[spec.id]
		var up: Dictionary = layers.get(spec.parent,{})
		item.parent = up.get("mesh")
		item.rest = (item.pivot - up.get("pivot",_point(profile.basePivot))) * unit
		item.dz = item.depth - up.get("depth",0.)
		# Grounded hooves are posed explicitly, never displaced by the view.
		if spec.id.begins_with("leg_"): item.dz = 0.
		chain.append(item)
	for key in profile.sockets:
		var s: Array = profile.sockets[key]
		var layer: Dictionary = layers[s[0]]
		var marker := Marker2D.new()
		marker.position = (Vector2(s[1],s[2])-layer.pivot)*unit
		layer.mesh.add_child(marker)
		sockets[key] = marker
	parent.add_child(root)
	var rig := {"root":root,"layers":layers,"chain":chain,"meshes":meshes,"materials":materials,"sockets":sockets,
		"strength":1.0 if high else .7}
	project(rig,Vector2.ZERO)
	return rig

# A shear about the pinned joint gives zero displacement at the parent and the full
# projected depth at the free tip. Child joints and markers inherit that same basis.
static func project(rig: Dictionary, view: Vector2, stage: CanvasItem = null) -> void:
	var root: Node2D = rig.root
	var delta := InkDepth.project(1.,view.x,view.y,rig.strength)
	if stage and not delta.is_zero_approx(): delta = InkDepth.local_delta(root,stage,delta)
	for item in rig.chain:
		var xf := Transform2D(item.angle,item.scale,0.,item.rest)
		if item.parent: xf = item.parent.transform * xf
		var shift: Vector2 = delta * float(item.dz)
		xf.x += shift * item.axis.x
		xf.y += shift * item.axis.y
		item.mesh.transform = xf
		for side in item.walls:
			side.mesh.transform = xf.translated(delta * float(side.dz))

static func valid(rig: Dictionary) -> bool:
	if rig.is_empty() or not is_instance_valid(rig.root) or not rig.root.is_visible_in_tree(): return false
	for mesh: Polygon2D in rig.meshes:
		if not is_instance_valid(mesh) or not mesh.is_visible_in_tree() or not mesh.texture or not mesh.material is ShaderMaterial or not mesh.material.shader: return false
	return true
