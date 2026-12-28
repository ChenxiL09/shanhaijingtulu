class_name RegionWeather
extends Node2D

var camera: StackCameraRig
var region: Dictionary
var map: Dictionary
var fog: InkFogMap
var season := ""
var time := 0.
var count := 0
const DOT := PlayerOverworldBeast.DOT

func setup(def: Dictionary, area: Dictionary, cam: StackCameraRig, mask: InkFogMap) -> void:
	region = def
	map = area
	camera = cam
	fog = mask
	z_index = 81

func sync(t: float, quality: int, current: String) -> void:
	season = current
	count = [0,9,25,48][quality]
	visible = count>0
	if visible:
		time = t
		queue_redraw()

func _draw() -> void:
	var size := camera.viewport
	var strokes := PackedVector2Array()
	var tint := Color("e8dec689")
	var rain := season=="甘霖"
	var snow := season=="永夜"
	match region.id:
		"taishan","liubo","jiushan": _mist()
		"guishan": _gale(strokes)
		"xiongli":
			if rain:
				for i in count*4:
					var at := Vector2(fposmod(i*361.1-time*159,size.x),fposmod(i*119.35+time*876,size.y))
					strokes.append(at)
					strokes.append(at+Vector2(-5,14+i%17))
				tint = Color("dddcc799")
		"gouwu":
			for i in count/3:
				var at := Vector2(fposmod(i*217.3+time*17,size.x),fposmod(i*119.5-time*29,size.y))
				var arm := Vector2.from_angle(.63*i)*maxf(0.,sin(1.6*time+i)*7.)
				strokes.append_array(PackedVector2Array([at-arm,at+arm,at-arm.orthogonal()*.5,at+arm.orthogonal()*.5]))
			tint = Color("cae3c3ac")
	if strokes: draw_multiline(strokes,tint,1.45)
	if rain or region.id=="guishan": return
	var ink := Color({"taishan":"d8ad72","gouwu":"b4d1bd","liubo":"ece3c6","jiushan":"a7ac63",
		"xiongli":"b67337","zhangwei":"f7ebd9" if snow else "b83423"}[region.id])
	for i in count*(3 if snow else 1):
		var speed := 29+i%29 if snow else -15-i%34
		var at := Vector2(fposmod(i*237.23+sin(time+i)*13-time*19,size.x),fposmod(i*108.7+time*speed,size.y))
		ink.a = .45+.29*sin(i+time*2.)
		var radius := 2.+i%4
		draw_texture_rect(DOT,Rect2(at-Vector2.ONE*radius,Vector2.ONE*2*radius),false,ink)

func _gale(strokes: PackedVector2Array) -> void:
	var wind := Vector2(region.wind.dir[0],region.wind.dir[1]).normalized()
	var box: Array = region.wind.corridor
	var v := camera.project(wind)*camera.cam_zoom
	for i in count:
		var p := Vector2(box[0]+fposmod(i*8.33+time*wind.x*3.,box[2]),box[1]+fposmod(i*4.7+time*wind.y*3.,box[3]))
		var at := camera.world_to_screen(p*StackCameraRig.TILE_SIZE)
		var tip := at+v*95.
		strokes.append_array(PackedVector2Array([at,at+v*42.,at+v*49.,tip]))
		if i%3==0:
			var leaf := Vector2.from_angle(3*time+i)*10
			draw_colored_polygon(PackedVector2Array([tip-leaf,tip+leaf.orthogonal()*.36,tip+leaf,tip-leaf.orthogonal()*.31]),Color("ae672fc5"))

func _mist() -> void:
	var sea: bool = region.id=="liubo"
	var toxic: bool = region.id=="jiushan"
	var wisps := PackedVector2Array()
	for i in count*2:
		var at := Vector2(fposmod(i*531.9+time*22,camera.viewport.x),fposmod(i*93.7+sin(time+i)*12,camera.viewport.y))
		var tile := camera.screen_to_tile(at)
		if not ShanhaiWorldRegions.GRID.has_point(tile) or not fog.mask[tile.y*48+tile.x]: continue
		var kind: String = map.terrain[tile.y][tile.x]
		var water := kind=="water" or (kind=="sandbar" and season=="涨潮")
		if sea and not water: continue
		if not sea and not (kind=="hazard" or (toxic and water)): continue
		var phase := fposmod(time*.6+i*.37,1.)
		if toxic:
			draw_arc(at-Vector2(0,phase*14),2+6*phase,0,TAU,10,Color(.69,.72,.39,.55*sin(PI*phase)),1.7)
		for k in 3:
			var p := at+Vector2(k*16,k*6)
			wisps.append(p)
			wisps.append(p+Vector2((52+k*15)*(1.-phase*.62),sin(i+time)*3))
	if wisps: draw_multiline(wisps,Color("f8eddc7e") if sea else Color("c6b58166"),2.2)
	if region.id=="taishan":
		for site in map.sites:
			if site.kind!="spring" or not map.springZones.get(site.tile,false): continue
			var center := camera.world_to_screen(camera.tile_to_world(site.tile),17.)
			for k in 7:
				var point := center+Vector2.from_angle(k*TAU/7+time*.55)*25
				draw_texture_rect(DOT,Rect2(point-Vector2(5,5),Vector2(10,10)),false,Color("ecd7a1"))

