class_name WorldAtlasOverlay
extends WorldLedger

const POINTS := [Vector2(151,710),Vector2(337,639),Vector2(229,526),Vector2(430,445),Vector2(205,377),Vector2(387,284),Vector2(213,204)]
const COLORS := {"ice_bridge":"B9E3DC","shallow_cliff":"927E60","bridge":"F5CF83","sandbar":"CAB887","water":"39645C","red_water":"984933","forest":"708873","mountain":"645B49","hill":"A09270",
	"road":"EAC681","town":"B83423","boss_zone":"883321","hazard":"89665A","plain":"D2C09A"}
var points := []
var lookup := {}

func setup(scene: OverworldScene) -> void:
	attach(scene)
	rebuild()

func rebuild() -> void:
	points = E.waypoints(w)
	lookup.clear()
	for point in points: lookup[point.regionId] = true
	shell("山海灵枢","七域舆图　 ·　 "+view.region.name+"　 ·　 灵枢 %d 处"%points.size(),"选择已点亮的灵枢　 ·　 传送不推进日期")
	var mountains := AtlasTexture.new()
	mountains.atlas = preload("res://assets/art/mountains.png")
	mountains.region = Rect2(881,8,237,288)
	mountains.filter_clip = true
	var wash := InkTheme.texture_at(frame,Rect2(56,145,479,665),mountains)
	wash.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_COVERED
	wash.modulate = Color(1,1,1,0.39)
	var chart := Control.new()
	chart.mouse_filter = MOUSE_FILTER_IGNORE
	chart.size = frame.size
	frame.add_child(chart)
	chart.draw.connect(_draw_map.bind(chart))
	for region in DataDB.world_regions.values():
		var at: Vector2 = POINTS[int(region.order)-1]
		var active: bool = region.id==w.regionId
		var tint := RED if active else JADE if region.id in lookup else Color("6F6553")
		InkTheme.lacquer(frame,Rect2(at-Vector2(93,29),Vector2(186,58)),tint,false)
		label(Rect2(at-Vector2(90,31),Vector2(180,62)),region.name,25,PAPER,"brush")
	label(Rect2(564,143,543,65),"%s　·　已探 %d%%"%[view.region.name,roundi((2304-view.fog.mask.count(0))*100.0/2304)],30,JADE,"brush")
	label(Rect2(565,734,559,68),"白 · 所在　　金 · 灵枢　　朱 · 线索",21,INK)
	label(Rect2(1140,140,540,60),"已点亮灵枢",32,JADE,"brush")
	var list := list_at(Rect2(1156,218,512,387))
	for point in points:
		var here: bool = point.regionId==w.regionId and point.tile==view.player.tile
		var cost := E.teleport_price(w,point.regionId)
		var name_text: String = DataDB.world_region(point.regionId).name+" · "+point.name
		var text := "%s　〔%d,%d〕　%s"%[name_text,point.tile.x+1,point.tile.y+1,"所在" if here else "%d 丹"%cost]
		var b := button(list,Rect2(),text,offer.bind("teleport",{"id":point.id},name_text+"　·　0 日"),"secondary",19)
		b.custom_minimum_size.y = 57
		b.disabled = here
	label(Rect2(1150,606,516,60),"朱砂记",30,RED,"brush")
	var marks := list_at(Rect2(1142,665,550,142))
	for mark in w.markers.values():
		if not ShanhaiRegionalQuest.marker_visible(w,mark): continue
		var text := "%s　〔%d,%d〕 %s"%[DataDB.world_region(mark.regionId).name,mark.pos[0]+1,mark.pos[1]+1,mark.label]
		var l := InkTheme.label_at(marks,Rect2(),text,18,RED)
		l.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	if not marks.get_child_count(): InkTheme.label_at(marks,Rect2(),"听闻阁可揭榜、打听线索",20,INK)

func _draw_map(c: Control) -> void:
	for i in range(1,7):
		c.draw_dashed_line(POINTS[i-1],POINTS[i],Color("9E6338"),3.5,10,true,true)
	var origin := Vector2(575,212)
	c.draw_rect(Rect2(origin-Vector2.ONE*6,Vector2.ONE*540),Color("59422C"))
	for i in 2304:
		var x := i%48
		var y := i/48
		var terrain: String = view.map.terrain[y][x]
		if terrain=="sandbar" and view.ground.high_tide: terrain = "water"
		var color_at := Color(COLORS.get(terrain,"D2C09A"))
		if view.fog.mask[i]==0: color_at = Color("29332C") if (x/8+y/8)%2 else Color("2D372F")
		elif view.fog.mask[i]==128: color_at = color_at.darkened(0.23)
		c.draw_rect(Rect2(origin+Vector2(x,y)*11,Vector2.ONE*11),color_at)
	origin += Vector2.ONE*5.5
	for point in points:
		if point.regionId==w.regionId: c.draw_arc(origin+Vector2(point.tile)*11,10,0,TAU,20,Color("F5C46F"),4,true)
	for mark in w.markers.values():
		if not ShanhaiRegionalQuest.marker_visible(w,mark): continue
		if mark.regionId!=w.regionId: continue
		var center := origin+Vector2(mark.pos[0],mark.pos[1])*11
		c.draw_arc(center,9,0,TAU,20,Color("C83A25"),3,true)
		c.draw_circle(center,4,RED)
	var pos := origin+Vector2(w.pos[0],w.pos[1])*11
	c.draw_circle(pos,8,INK)
	c.draw_circle(pos,6,Color.WHITE)
