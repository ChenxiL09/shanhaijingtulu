class_name WorldGround
extends MeshInstance2D

const W := StackCameraRig.GRID
const CELL := 16
var noise: Texture2D
var props := []
var _visible: Array[Vector2i] = []
var camera: StackCameraRig
var _ink := Image.create(W*CELL,W*CELL,false,Image.FORMAT_RGBA8)
var _terrain := Image.create(W,W,false,Image.FORMAT_RGBA8)
var _grove_trees := {}
var high_tide := false

func configure(map: Dictionary, region: Dictionary, cam: StackCameraRig, runtime: Dictionary) -> void:
	camera = cam
	z_index = -100
	var palette: Dictionary = region.palette
	var wash := FastNoiseLite.new()
	wash.seed = int(region.order)*151
	wash.frequency = 0.042
	wash.fractal_octaves = 5
	noise = ImageTexture.create_from_image(wash.get_seamless_image(256,256))
	var mat := ShaderMaterial.new()
	mat.shader = preload("res://shaders/overworld_water_ink.gdshader")
	var mode: int = {"liubo":1,"jiushan":2,"zhangwei":3}.get(region.id,0)
	mat.set_shader_parameter("water_mode",mode)
	mat.set_shader_parameter("wash_noise",noise)
	mat.set_shader_parameter("ground_tint",Color(palette.ground))
	mat.set_shader_parameter("forest_tint",Color("2E5955").lerp(Color(palette.tint),0.35))
	mat.set_shader_parameter("water_tint",Color(palette.water))
	mat.set_shader_parameter("hazard_tint",Color(palette.accent))
	var rng := {"seed":map.seed}
	var reserved := {}
	for site in map.sites:
		reserved[site.tile] = true
		if site.kind.begins_with("town"):
			for d in [Vector2i.UP,Vector2i(-1,-1),Vector2i(1,-1)]: reserved[site.tile+d] = true
	for y in W:
		for x in W:
			var p := Vector2i(x,y)
			var kind: String = map.terrain[y][x]
			var sea := kind in ["water","red_water","bridge","ice_bridge"]
			_terrain.set_pixel(x,y,Color(float(sea),float(kind=="forest"),float(kind=="hazard"),clampf(map.elevation[y][x]+0.25,0.0,1.0)))
			if kind == "road" or p in reserved:
				for dir in [Vector2i.RIGHT,Vector2i.DOWN]:
					var q: Vector2i = p+dir
					if q.x<W and q.y<W and map.terrain[q.y][q.x] in ["road","town","boss_zone"] and (kind=="road" or map.terrain[q.y][q.x]=="road"):
						_paint_road(p,dir)
			if p in reserved or sea or kind in ["road","sandbar"]: continue
			if kind=="shallow_cliff":
				props.append({"type":"peak_b","id":"ledge_%d_%d"%[x,y],"point":cam.tile_to_world(p),"scale":0.55})
				continue
			var chance := ShanhaiRng.next_float(rng)
			var peak := kind=="mountain" or (kind=="hill" and chance<0.39)
			var tree := (kind=="forest" and chance<0.68) or chance<0.055
			if not peak and not tree: continue
			var key := ("peak_" if peak else "tree_")+("a" if ShanhaiRng.rand_int(rng,3) else "b")
			var center := cam.tile_to_world(p)+Vector2(ShanhaiRng.rand_int(rng,39)-19,ShanhaiRng.rand_int(rng,39)-19)
			var size := (1.1 if peak else 0.64) + 0.48*ShanhaiRng.next_float(rng)
			props.append({"type":key,"id":"%02d_%02d" % [x,y],"point":center,"scale":size,"rot":ShanhaiRng.next_float(rng)*TAU})
			if not peak and p in map.get("springZones",{}): _grove_trees[p] = props.back()
			_paint_shadow(center, size*(8.0 if peak else 6.0))
	for p in map.get("springGroves",{}):
		if p in _grove_trees: continue
		var tree := {"type":map.springGroves[p],"id":"grove_%d_%d"%[p.x,p.y],"point":cam.tile_to_world(p),"scale":0.87,"rot":p.x+2*p.y}
		_grove_trees[p] = tree
		props.append(tree)
		_paint_shadow(tree.point,5.4)
	mat.set_shader_parameter("terrain_map", ImageTexture.create_from_image(_terrain))
	mat.set_shader_parameter("brush_map", ImageTexture.create_from_image(_ink))
	material = mat
	refresh_springs(map,map.get("springZones",{}).keys())

func season(region: Dictionary, name: String) -> void:
	if region.id not in ["zhangwei","xiongli"]: return
	var colors := {"大旱":"d3a875","甘霖":"9cae93","炎夏":"c19172","永夜":"82979e"}
	material.set_shader_parameter("ground_tint",Color(colors[name]))
	material.set_shader_parameter("forest_tint",Color("325954" if name=="甘霖" else "273e48" if name=="永夜" else "704231"))
	if region.id=="zhangwei": material.set_shader_parameter("water_mode",4 if name=="永夜" else 3)

func sync_tide(map: Dictionary, high: bool) -> void:
	if map.regionId!="liubo" or high_tide==high: return
	high_tide = high
	for p in map.sandbars: _terrain.set_pixelv(p,Color(float(high),0,0,0.72))
	material.get_shader_parameter("terrain_map").update(_terrain)

func refresh_springs(map: Dictionary, tiles: Array) -> Array:
	var trees := []
	if not tiles: return trees
	for p in tiles:
		var clean: bool = map.springZones[p]
		var pixel := _terrain.get_pixelv(p)
		pixel.b = float(map.terrain[p.y][p.x]=="hazard")
		if clean: pixel.g = 1.0
		_terrain.set_pixelv(p,pixel)
		if p in _grove_trees:
			_grove_trees[p].type = "tree_a" if clean else "tree_b"
			trees.append(_grove_trees[p])
	material.get_shader_parameter("terrain_map").update(_terrain)
	return trees

func _paint_road(p: Vector2i, dir: Vector2i) -> void:
	for i in CELL+1:
		var center := p*CELL+Vector2i(8,8)+dir*i
		center += Vector2i(dir.y,dir.x)*roundi(1.6*sin(PI*i/CELL)*sin(p.x+p.y))
		_ink.fill_rect(Rect2i(center-Vector2i.ONE,Vector2i(3,3)),Color.RED)

func _paint_shadow(center: Vector2, radius: float) -> void:
	var c := center/StackCameraRig.TILE_SIZE*CELL+Vector2(1.8,0.8)
	for y in range(maxi(0,int(c.y-radius)),mini(W*CELL,ceili(c.y+radius))):
		for x in range(maxi(0,int(c.x-radius)),mini(W*CELL,ceili(c.x+radius))):
			var v := 1.0-Vector2(x,y).distance_squared_to(c)/(radius*radius)
			if v<=0: continue
			var col := _ink.get_pixel(x,y)
			col.g = maxf(col.g,v)
			_ink.set_pixel(x,y,col)

# One surface for the current set of chunks, with continuous world UVs.
func sync(visible_chunks: Array[Vector2i]) -> void:
	transform = camera.ground_transform()
	if _visible == visible_chunks: return
	_visible = visible_chunks
	var verts := PackedVector2Array()
	var uv := PackedVector2Array()
	for chunk in _visible:
		for delta in [Vector2.ZERO,Vector2.RIGHT,Vector2.ONE,Vector2.ZERO,Vector2.ONE,Vector2.DOWN]:
			var pos: Vector2 = (Vector2(chunk)+delta)*StackCameraRig.CHUNK*StackCameraRig.TILE_SIZE
			verts.append(pos)
			uv.append(pos/StackCameraRig.EXTENT)
	var arrays := []
	arrays.resize(Mesh.ARRAY_MAX)
	arrays[Mesh.ARRAY_VERTEX] = verts
	arrays[Mesh.ARRAY_TEX_UV] = uv
	var surface := ArrayMesh.new()
	if not verts.is_empty(): surface.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arrays)
	mesh = surface
