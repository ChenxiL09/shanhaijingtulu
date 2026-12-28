class_name PlayerOverworldBeast
extends Node2D

signal stepped(tile: Vector2i, days: int)
signal blocked(reason: String)
const W := StackCameraRig.GRID
var world: Dictionary
var terrain: Array
var runtime: Dictionary
var camera: StackCameraRig
var rig := BeastRig.new()
class TravelGrid extends AStarGrid2D:
	var state: Dictionary
	var context: Dictionary

	func _compute_cost(from: Vector2i, to: Vector2i) -> float:
		# Keep non-windy grids on native point weights (also used by the spring overlay).
		if state.regionId!="guishan": return 1.0
		return ShanhaiWorldState.edge_cost(from,to,state,context)

var grid := TravelGrid.new()
var tile: Vector2i
var point: Vector2
var route: Array[Vector2i] = []
var preview: Array[Vector2i] = []
var days := 0
var _cost := {}
var _map: Dictionary
var _target := Vector2i(-1,-1)

func configure(data: Dictionary, map: Dictionary, cam: StackCameraRig) -> void:
	world = data
	terrain = map.terrain
	_map = map
	ShanhaiWorldRegions.sync_ice(map,world)
	camera = cam
	runtime = world.regions.get_or_add(world.regionId,{})
	tile = Vector2i(world.pos[0],world.pos[1])
	if not Rect2i(0,0,W,W).has_point(tile): tile = map.spawn
	point = cam.tile_to_world(tile)
	rig.rig_scale = 0.245
	add_child(rig)
	refresh_lineup()
	grid.state = world
	grid.context = {"terrain":terrain,"access":_cost}
	grid.region = Rect2i(0,0,W,W)
	grid.diagonal_mode = AStarGrid2D.DIAGONAL_MODE_NEVER
	grid.default_compute_heuristic = AStarGrid2D.HEURISTIC_MANHATTAN
	grid.default_estimate_heuristic = AStarGrid2D.HEURISTIC_MANHATTAN
	grid.update()
	refresh_access()

func refresh_lineup() -> void:
	var parts := []
	for reel in world.reels:
		if reel.unlocked: parts.append(reel.slots[int(reel.currentIndex)].partId)
	rig.set_overworld_lineup(parts,world.get("activeSpirit",""))

func refresh_access() -> void:
	_cost.clear()
	_target = Vector2i(-1,-1)
	preview.clear()
	for y in W:
		for x in W:
			var kind: String = terrain[y][x]
			if not _cost.has(kind): _cost[kind] = ShanhaiWorldState.can_traverse_tile(world,kind,runtime)
			grid.set_point_solid(Vector2i(x,y), not _cost[kind].ok)
			grid.set_point_weight_scale(Vector2i(x,y), 1 if world.regionId=="guishan" else maxf(1,_cost[kind].days))

func path_days(path: Array) -> int:
	var total := 0
	var from := tile
	for p in path:
		total += ShanhaiWorldState.edge_cost(from,p,world,grid.context)
		from = p
	return total

func plan(dest: Vector2i) -> int:
	if dest == _target or route: return days
	_target = dest
	days = 0
	preview.clear()
	if not grid.is_in_boundsv(dest) or grid.is_point_solid(dest) or tile == dest: return 0
	preview = grid.get_id_path(tile,dest)
	if preview: preview.pop_front()
	days = path_days(preview)
	return days

func walk_to(dest: Vector2i) -> bool:
	if route:
		if not grid.is_in_boundsv(dest) or grid.is_point_solid(dest): return false
		var revised := grid.get_id_path(route[0],dest)
		if revised.is_empty(): return false
		route = revised
		days = path_days(route)
		return true
	if plan(dest) <= 0:
		if grid.is_in_boundsv(dest) and dest != tile:
			var reason: String = _cost[terrain[dest.y][dest.x]].reason
			blocked.emit(reason if reason else "此处暂无通路")
		return false
	route = preview.duplicate()
	preview.clear()
	return true

func advance(delta: float, direction := Vector2.ZERO) -> void:
	if direction != Vector2.ZERO and route.size()>1:
		route.resize(1)
		days = path_days(route)
	if direction != Vector2.ZERO and not route:
		var next := tile + camera.cardinal_step(direction)
		if grid.is_in_boundsv(next): walk_to(next)
	if not route: return
	var next := route[0]
	var access := ShanhaiWorldState.can_traverse_tile(world,terrain[next.y][next.x],runtime)
	if not access.ok:
		route.clear()
		days = 0
		point = camera.tile_to_world(tile)
		refresh_access()
		blocked.emit(access.reason)
		return
	var target := camera.tile_to_world(next)
	var dx := camera.project(target-point).x
	if absf(dx) > 0.01: rig.facing = signf(dx)
	point = point.move_toward(target,delta*StackCameraRig.TILE_SIZE*4.5)
	if point != target: return
	var before := ShanhaiWorldRegions.season(world)
	access.days = ShanhaiWorldState.edge_cost(tile,next,world,{"terrain":terrain})
	var previous := tile
	tile = route.pop_front()
	world.pos = [tile.x,tile.y]
	days -= int(access.days)
	var used_ward: bool = terrain[tile.y][tile.x]=="hazard" and world.get("ward",0)>0
	if used_ward:
		world.ward -= 1
		if not world.ward: refresh_access()
	var events := ShanhaiWorldState.advance_days(world,access.days)
	if events and events[0].type=="save_failed":
		if used_ward: world.ward += 1
		tile = previous
		world.pos = [tile.x,tile.y]
		route.clear()
		days = 0
		point = camera.tile_to_world(tile)
		refresh_access()
		blocked.emit("跨季结算未能存档，请检查存储空间后重试")
		return
	_target = Vector2i(-1,-1)
	if world.regionId in ["liubo","zhangwei"] and before!=ShanhaiWorldRegions.season(world):
		ShanhaiWorldRegions.sync_ice(_map,world)
		refresh_access()
		if tile!=ShanhaiWorldSim.tile(world.pos):
			tile = ShanhaiWorldSim.tile(world.pos)
			point = camera.tile_to_world(tile)
			route.clear()
			days = 0
			blocked.emit("天明冰消 · 御气遁岸，气运 −5，保底 1" if world.regionId=="zhangwei" else "海潮骤起 · 御气遁岸，不耗时日")
		elif route.any(grid.is_point_solid):
			route.clear()
			days = 0
			blocked.emit("水路已封，请另择渡口")
	stepped.emit(tile, access.days)

const HALO := preload("res://assets/overworld/bronze_halo.png")
const DOT := preload("res://assets/overworld/ink_dot.png")

func sync_deck() -> void:
	# Lift only the art. The foot position used by the depth bands stays on the ground plane.
	var h := 0.0
	if terrain[tile.y][tile.x] in ["bridge","ice_bridge"]: h = 21.
	if route:
		var to := route[0]
		var progress := point.distance_to(camera.tile_to_world(tile))/StackCameraRig.TILE_SIZE
		h = lerpf(h,21. if terrain[to.y][to.x] in ["bridge","ice_bridge"] else 0.,progress)
	var y := camera.project(Vector2.ZERO,h).y
	if rig.position.y!=y:
		rig.position.y = y
		queue_redraw()

func _draw() -> void:
	draw_set_transform(rig.position)
	draw_base(self)

static func draw_base(canvas: Node2D) -> void:
	canvas.draw_texture_rect(DOT,Rect2(-83,-26,166,68),false,Color(0.06,0.05,0.04,0.67))
	for i in 3:
		var r := 54-i*2
		canvas.draw_texture_rect(HALO,Rect2(-r,-21-3*i,r*2,50),false,[Color("534433"),Color("D6AD67"),Color.WHITE][i])
