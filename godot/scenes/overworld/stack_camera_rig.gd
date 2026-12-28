class_name StackCameraRig
extends RefCounted

const GRID := 48
const TILE_SIZE := 96.0
const CHUNK := 8
const EXTENT := TILE_SIZE * GRID
var cam_pos := Vector2.ONE * EXTENT * 0.5
var cam_yaw := 0.0
var cam_pitch_rad := deg_to_rad(52.0)
var cam_zoom := 1.0:
	set(value): cam_zoom = clampf(value, 0.65, 1.6)
var viewport := Vector2(1920, 1080)
var pitch_y: float:
	get: return cos(cam_pitch_rad)
var stack_z: float:
	get: return sin(cam_pitch_rad)

func tile_to_world(tile: Vector2i) -> Vector2:
	return (Vector2(tile) + Vector2.ONE * 0.5) * TILE_SIZE

func camera_space(point: Vector2, yaw := cam_yaw) -> Vector2:
	return point.rotated(-yaw)

func project(point: Vector2, height := 0.0, yaw := cam_yaw) -> Vector2:
	var v := camera_space(point, yaw)
	return Vector2(v.x, v.y * pitch_y - height * stack_z)

func world_to_screen(world_pos: Vector2, height := 0.0) -> Vector2:
	return viewport * 0.5 + project(world_pos - cam_pos, height) * cam_zoom

func screen_to_world(screen_pos: Vector2) -> Vector2:
	var v := (screen_pos - viewport * 0.5) / cam_zoom
	v.y /= pitch_y
	return cam_pos + v.rotated(cam_yaw)

func screen_to_tile(screen_pos: Vector2) -> Vector2i:
	return Vector2i((screen_to_world(screen_pos) / TILE_SIZE).floor())

func ground_transform() -> Transform2D:
	return Transform2D(project(Vector2.RIGHT) * cam_zoom, project(Vector2.DOWN) * cam_zoom, world_to_screen(Vector2.ZERO))

func visible_world_aabb() -> Rect2:
	var bounds := Rect2(screen_to_world(Vector2.ZERO), Vector2.ZERO)
	for p in [Vector2(viewport.x, 0), Vector2(0, viewport.y), viewport]:
		bounds = bounds.expand(screen_to_world(p))
	return bounds.grow(TILE_SIZE).intersection(Rect2(0, 0, EXTENT, EXTENT))

func visible_chunks() -> Array[Vector2i]:
	var box := visible_world_aabb()
	var first := Vector2i((box.position / (TILE_SIZE * CHUNK)).floor())
	var end := Vector2i((box.end / (TILE_SIZE * CHUNK)).ceil())
	var result: Array[Vector2i] = []
	for y in range(first.y, end.y):
		for x in range(first.x, end.x):
			result.append(Vector2i(x, y))
	return result

func cardinal_step(direction: Vector2) -> Vector2i:
	var d := direction.rotated(cam_yaw)
	return Vector2i(signi(roundi(d.x)),0) if absf(d.x)>absf(d.y) else Vector2i(0,signi(roundi(d.y)))
