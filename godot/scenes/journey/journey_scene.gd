class_name JourneyScene
extends Node2D

const LANDMARKS := {"rest":"rest_pine", "event":"event_shrine", "forge":"forge_furnace", "altar":"altar_constellation", "market":"market_ghost"}
const PAGE := Color("#F2E5C8")
const INK := InkTheme.INK_CORE
const RED := InkTheme.CINNABAR_DEEP
const JADE := InkTheme.JADE_DEEP
const AXES := ["head","body","tail","wing","aura"]
const EXPANSIONS := {"wing":"第 4 轴 · 翼轴", "aura":"第 5 轴 · 象轴"}
var journey: Dictionary = {}
var stage: InkStage
var ui_root: Control
var _quality: int
var _busy := false
var _home: Button
var _info: Panel
var _inventory: ColorRect
var _deck_button: Button
var _parts_button: Button

func _ready() -> void:
	add_child(InkTheme.make_world_environment())
	var payload: Dictionary = SceneRouter.current_payload
	if payload.has("journey") and payload["journey"] is Dictionary:
		journey = payload["journey"]
	elif not SaveManager.current_run.is_empty():
		journey = SaveManager.current_run
	else:
		journey = ShanhaiJourney.create_journey({"mode": "campaign", "seed": 2026, "machineId": "bronze"})

	var act := clampi(int(journey.get("act", 1)), 1, 4)
	AudioDirector.set_music("scroll", act)

	stage = InkStage.new()
	stage.act = act
	stage.stage_width = 1920.0
	stage.stage_height = 1080.0
	add_child(stage)

	var layer := CanvasLayer.new()
	layer.layer = 15
	add_child(layer)

	ui_root = Control.new()
	ui_root.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	layer.add_child(ui_root)

	var restored := _ensure_act_reels(journey)
	_render_current()
	if restored: _show_expand_notice(ui_root,restored,true)

func _render_current() -> void:
	_busy = false
	_close_inventory()
	_hide_info()
	_quality = InkDepth.new().quality(SaveManager.prefs,true,SaveManager.test_depth_quality)
	for c in ui_root.get_children():
		c.hide()
		c.queue_free()

	var sc := str(journey.get("scene", "map"))
	var act := clampi(int(journey.get("act", 1)), 1, 4)
	stage.set_act(act)

	# Top bar
	var hdr := InkTheme.lacquer(ui_root,Rect2(22,10,1876,76),Color("#192D2BF5"))
	InkTheme.texture_at(hdr,Rect2(22,9,58,58),InkTheme.fitting(2))

	var row := HBoxContainer.new()
	row.position = Vector2(100,12)
	row.size = Vector2(1750,52)
	row.add_theme_constant_override("separation", 20)
	hdr.add_child(row)

	var vol_lbl := Label.new()
	vol_lbl.text = "卷%d · %s" % [act, str(DataDB.volume_names[mini(act - 1, DataDB.volume_names.size() - 1)])]
	InkTheme.apply_label(vol_lbl, 34, InkTheme.AMBER_HI, "brush", 3, InkTheme.INK_CORE)
	row.add_child(vol_lbl)

	var b_state: Dictionary = journey.get("battle", {})
	var stat_lbl := Label.new()
	stat_lbl.text = "气血 %d/%d   贝币 %d   胜场 %d" % [int(b_state.get("hp", 80)), int(b_state.get("maxHp", 80)), int(journey.get("gold", 50)), int(journey.get("wins", 0))]
	stat_lbl.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	InkTheme.apply_label(stat_lbl, 22, InkTheme.PAPER, "serif")
	row.add_child(stat_lbl)
	var grouped := _equipped_slots()
	var count := 0
	for slots in grouped.values(): count += slots.size()
	_deck_button = _action(row,Rect2(),"牌库 · %d" % b_state.deck.size(),_open_deck_modal,"dark",20)
	_deck_button.icon = DataDB.item_texture("scroll")
	_parts_button = _action(row,Rect2(),"兽骨 · %d" % count,_open_parts_modal,"dark",20)
	_parts_button.icon = DataDB.part_texture("bone")
	for button in [_deck_button,_parts_button]:
		button.custom_minimum_size = Vector2(168,50)
		button.add_theme_constant_override("icon_max_width",38)
		button.add_theme_color_override("font_color",InkTheme.AMBER_HI)

	_home = Button.new()
	_home.text = "返回主屏"
	InkTheme.style_button(_home, "dark", 18)
	_home.pressed.connect(func(): SceneRouter.goto_scene("res://scenes/title/title_screen.tscn"))
	row.add_child(_home)

	match sc:
		"reward": _render_reward()
		"forge": _render_forge()
		"altar": _render_altar()
		"market": _render_market()
		"event": _render_event()
		"rest": _render_rest()
		"ending": _render_ending()
		_: _render_map()

func _equipped_slots() -> Dictionary:
	var grouped := {}
	for reel in journey.battle.reels:
		if reel.unlocked:
			grouped[reel.axis] = reel.slots.filter(func(s): return s.get("tempDisabledTurns",0) <= 0)
	return grouped

func _unhandled_input(event: InputEvent) -> void:
	if _inventory and event.is_action_pressed("ui_cancel"):
		get_viewport().set_input_as_handled()
		_close_inventory()

func _close_inventory() -> void:
	if not _inventory: return
	_inventory.hide()
	_inventory.queue_free()
	_inventory = null

func _inventory_frame(title: String, extent: Vector2) -> Panel:
	_close_inventory()
	_hide_info()
	_inventory = ColorRect.new()
	_inventory.color = Color("#0D1719A8")
	_inventory.z_index = 60
	_inventory.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_inventory.gui_input.connect(func(ev):
		if ev is InputEventMouseButton and ev.pressed and ev.button_index == MOUSE_BUTTON_LEFT:
			_close_inventory())
	ui_root.add_child(_inventory)
	var frame := InkTheme.panel_at(_inventory,Rect2((Vector2(1920,1080)-extent)*.5,extent))
	frame.mouse_filter = Control.MOUSE_FILTER_STOP
	InkTheme.panel_at(frame,Rect2(9,86,extent.x-18,extent.y-95),PAGE)
	InkTheme.texture_at(frame,Rect2(24,15,56,56),InkTheme.fitting(2))
	InkTheme.label_at(frame,Rect2(93,8,396,68),title,36,InkTheme.AMBER_HI,"brush",3).horizontal_alignment = HORIZONTAL_ALIGNMENT_LEFT
	_action(frame,Rect2(extent.x-136,19,106,48),"关闭",_close_inventory,"dark",19)
	return frame

func _inventory_list(frame: Panel) -> VBoxContainer:
	var scroll := ScrollContainer.new()
	scroll.position = Vector2(30,103)
	scroll.size = frame.size-Vector2(60,133)
	scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	frame.add_child(scroll)
	var list := VBoxContainer.new()
	list.size_flags_horizontal = Control.SIZE_EXPAND | Control.SIZE_SHRINK_CENTER
	list.add_theme_constant_override("separation",12)
	scroll.add_child(list)
	return list

func _inventory_grid(list: VBoxContainer, columns: int, gap: int) -> GridContainer:
	var grid := GridContainer.new()
	grid.columns = columns
	grid.add_theme_constant_override("h_separation",gap)
	grid.add_theme_constant_override("v_separation",18)
	list.add_child(grid)
	return grid

func _open_deck_modal() -> void:
	if _busy: return
	var deck: Array = journey.battle.deck
	var frame := _inventory_frame("当前牌库 · %d 张" % deck.size(),Vector2(1420,820))
	var list := _inventory_list(frame)
	list.add_spacer(false).custom_minimum_size.y = 4
	var grid := _inventory_grid(list,5,48)
	var counts := {"starter":0,"common":0,"rare":0,"special":0}
	var upgrades := 0
	for id in deck:
		counts[DataDB.cards[id].rarity] += 1
		if DataDB.upgrade_card_id(id) != id: upgrades += 1
		var card := InkCardWidget.new()
		card.size = Vector2(185,259)
		card.setup(id,{"quality":_quality})
		grid.add_child(card)
	var summary := "初始 %d　普通 %d　稀有 %d　特殊 %d　　可淬炼 %d 张" % [counts.starter,counts.common,counts.rare,counts.special,upgrades]
	InkTheme.label_at(frame,Rect2(400,14,825,58),summary,21,InkTheme.IVORY)

func _open_parts_modal(recipes := false) -> void:
	if _busy: return
	var frame := _inventory_frame("当前异兽部位（兽骨）",Vector2(1520,860))
	_action(frame,Rect2(551,17,318,52),"已装兽骨（按轴分组）",_open_parts_modal,"dark" if recipes else "accent",21)
	_action(frame,Rect2(887,17,260,52),"真灵配方速览",_open_parts_modal.bind(true),"accent" if recipes else "dark",21)
	var list := _inventory_list(frame)
	if recipes:
		var payload := {"owned_parts":CodexScene.owned_parts(journey.battle.reels)}
		var grid := _inventory_grid(list,2,24)
		for row in CodexScene.recipe_rows(payload):
			var card := CodexScene.recipe_card(row.id,payload.owned_parts,row.focus,row.status,true)
			card.mouse_filter = Control.MOUSE_FILTER_IGNORE
			grid.add_child(card)
		return
	var grouped := _equipped_slots()
	for axis in AXES:
		var slots: Array = grouped.get(axis,[])
		var opened := grouped.has(axis)
		var label := Label.new()
		label.text = "%s轴（%d 枚）" % [DataDB.axis_names[axis],slots.size()] if opened else "%s轴 · 尚未启封　　前往造物坛或击败卷主启封" % DataDB.axis_names[axis]
		InkTheme.apply_label(label,25,JADE if opened else Color("#756E62"),"serif")
		list.add_child(label)
		if not slots: continue
		var grid := _inventory_grid(list,6,16)
		for slot in slots:
			var tile := InkPartTile.new()
			tile.setup(slot.partId,{"slot":slot,"axis":axis,"compact":true,"detail":true,"interactive":false,"quality":_quality})
			grid.add_child(tile)

func _make_scroll_panel(w: float = 1520.0, h: float = 760.0) -> VBoxContainer:
	var pc := PanelContainer.new()
	pc.position = Vector2((1920.0 - w) * 0.5, 130.0)
	pc.custom_minimum_size = Vector2(w, h)
	pc.add_theme_stylebox_override("panel", InkTheme.box(Color("#F2E5C8F7"), InkTheme.INK_CORE, 5, 18, 12, Color(0.05, 0.05, 0.08, 0.85), 40, 32))
	ui_root.add_child(pc)
	var v := VBoxContainer.new()
	v.add_theme_constant_override("separation", 20)
	pc.add_child(v)
	return v

func _moving() -> bool:
	return _quality > InkDepth.Quality.OFF and not SaveManager.prefs.simple

func _page(title: String, w := 1240., h := 908.) -> Panel:
	var at := Vector2((1920.-w)*.5, 580.-h*.5)
	var rect := Rect2(at,Vector2(w,h))
	InkTheme.panel_at(ui_root,rect.grow(9),InkTheme.LACQUER)
	var p := InkTheme.panel_at(ui_root,rect,PAGE)
	for x in [42.,w-42.]:
		InkTheme.texture_at(p,Rect2(x-25,14,50,50),InkTheme.fitting(2))
	InkTheme.label_at(p,Rect2(90,4,w-180,62),title,46,RED,"brush")
	return p

func _action(p: Control, rect: Rect2, text: String, action: Callable, style := "primary", px := 26) -> Button:
	if style == "primary":
		for i in [3,2,1]:
			InkTheme.panel_at(p,Rect2(rect.position+Vector2(i*.8,i*2.4),rect.size),[INK,InkTheme.GILT,InkTheme.BRONZE,INK][i])
	var b := Button.new()
	b.text = text
	InkTheme.style_button(b,style,px)
	b.position = rect.position
	b.size = rect.size
	b.pressed.connect(action)
	p.add_child(b)
	if style == "primary":
		for x in [27.,rect.size.x-27.]:
			InkTheme.texture_at(b,Rect2(x-17,rect.size.y*.5-17,34,34),InkTheme.fitting(2))
	return b

func _seal(p: Control, rect: Rect2, text: String, px: int) -> Panel:
	var stamp := InkTheme.panel_at(p,rect,RED)
	stamp.pivot_offset = rect.size*.5
	stamp.rotation = -.09
	InkTheme.label_at(stamp,Rect2(Vector2.ZERO,rect.size),text,px,InkTheme.IVORY,"brush")
	return stamp

static func _landmark(kind: String, layer: String) -> Texture2D:
	if not LANDMARKS.has(kind): return null
	return DataDB.depth_texture("res://assets/depth/journey/%s/%s.png" % [LANDMARKS[kind],layer])

func _mountains() -> AtlasTexture:
	var slice := AtlasTexture.new()
	slice.atlas = preload("res://assets/art/mountains.png")
	slice.region = Rect2(0,[3,316,630,943][stage.act-1],1254,307)
	slice.filter_clip = true
	return slice

# One clipped painting per page. Its moving layers never displace the hit regions.
class _Painting extends Control:
	var planes: Array[TextureRect] = []
	var origins := PackedVector2Array()
	var ratios := PackedFloat32Array()
	var pan := Vector2.ZERO

	func layer(tex: Texture2D, area: Rect2, ratio: float) -> TextureRect:
		var img := InkTheme.texture_at(self,area,tex)
		img.stretch_mode = TextureRect.STRETCH_SCALE
		planes.append(img)
		origins.append(area.position)
		ratios.append(ratio)
		return img

	func _process(dt: float) -> void:
		var target := Vector2.ZERO if get_viewport().gui_disable_input else (get_local_mouse_position()*2./size-Vector2.ONE).clamp(-Vector2.ONE,Vector2.ONE)
		pan = pan.lerp(target*Vector2(14,8),1.-exp(-dt*6.))
		for i in planes.size():
			planes[i].position = origins[i] + pan*ratios[i]

func _painting(p: Control, rect: Rect2) -> _Painting:
	InkTheme.panel_at(p,rect.grow(8))
	var view := _Painting.new()
	view.position = rect.position
	view.size = rect.size
	view.clip_contents = true
	view.mouse_filter = Control.MOUSE_FILTER_IGNORE
	p.add_child(view)
	view.set_process(_moving() and _quality>=InkDepth.Quality.MEDIUM)
	return view

func _silhouette(parent: Control, area: Rect2, kind: String) -> void:
	var back := InkTheme.texture_at(parent,area,InkTheme.fitting(0))
	back.name = "Fallback"
	back.modulate = Color("#94654a")
	InkTheme.texture_at(parent,area.grow(-5),InkTheme.fitting(1))
	InkTheme.label_at(parent,area,_node_glyph(kind),roundi(area.size.y*.32),InkTheme.IVORY,"brush",3)

func _landscape(p: Control, kind: String, h := 328.) -> _Painting:
	var view := _painting(p,Rect2(50,82,p.size.x-100,h))
	var bg := _landmark(kind,"bg")
	var fg := _landmark(kind,"fg")
	var area := Rect2(Vector2.ZERO,view.size)
	view.layer(bg if bg else _mountains(),area.grow_individual(42,24,42,24),-.36).name = "Distant"
	if fg:
		var extent := Vector2(1280,460) * ((h+34.)/460.)
		view.layer(fg,Rect2(area.get_center()-extent*.5,extent),.82).name = "Subject"
	else:
		_silhouette(view,Rect2(area.get_center()-Vector2(95,95),Vector2(190,190)),kind)
	return view

func _render_map() -> void:
	var p := _page("山海行旅图",1816,844)
	var view := _painting(p,Rect2(32,90,1752,640))
	var profile := DataDB.depth_profile("stages","act"+str(stage.act))
	var full := Rect2(-22,-17,1796,674)
	var layers: Array = profile.get("medium",[])
	var textures: Array = layers.map(func(layer): return DataDB.depth_texture(profile.folder+layer.id+".png"))
	if textures.size()==3 and not textures.has(null):
		for i in 3:
			var r: Array = layers[i].sourceRect
			var area := Rect2(full.position+Vector2(0,r[1]*full.size.y/307.),Vector2(full.size.x,r[3]*full.size.y/307.))
			view.layer(textures[i],area,1.55*float(layers[i].ratio)-.6)
	else:
		view.layer(_mountains(),full,.35)
	InkTheme.lacquer(view,Rect2(Vector2.ZERO,view.size),Color("#F5E8CF79"),false)
	for x in [19,1797]:
		InkTheme.panel_at(p,Rect2(x-11,75,22,670),InkTheme.WOOD)
		for y in [72,744]:
			InkTheme.texture_at(p,Rect2(x-19,y-19,38,38),InkTheme.fitting(0))
	var nodes: Array = journey.map
	var step := int(journey.step)
	var gap := minf(646.,1480./maxi(nodes.size()-1,1))
	var points := PackedVector2Array()
	for i in nodes.size():
		var x := view.size.x*.5 + (i-(nodes.size()-1)*.5)*gap
		points.append(Vector2(x,354.+sin(i*1.47+.28)*139.))
		if i: _road(view,points[i-1],points[i],i<=step,i==step+1)
	for i in nodes.size():
		_station(view,points[i],i,nodes[i])
	var label := str(nodes[step].get("label","")) if step<nodes.size() else "卷末"
	InkTheme.label_at(p,Rect2(70,746,1676,48),"第 %d / %d 站　·　%s" % [mini(step+1,nodes.size()),nodes.size(),label],30,JADE,"brush")
	InkTheme.label_at(p,Rect2(70,790,1676,36),"悬停查看情报　　点击八卦环标记的地点，继续行旅",19,InkTheme.WOOD)

func _road(view: Control, a: Vector2, b: Vector2, past: bool, active: bool) -> void:
	var route := Curve2D.new()
	var handle := Vector2((b.x-a.x)*.43,0)
	route.add_point(a,Vector2.ZERO,handle)
	route.add_point(b,-handle)
	var stroke := Node2D.new()
	view.add_child(stroke)
	stroke.draw.connect(func():
		var points := route.get_baked_points()
		for j in range(1,points.size()):
			if not past and j%6>3: continue
			var normal := (points[j]-points[j-1]).normalized().orthogonal()
			var w := 4.8+1.4*sin(j*.7)
			stroke.draw_line(points[j-1],points[j],Color("#A73922") if past else Color("#453D3399"),w,true)
			var offset := normal*(sin(j*.2)+1.)
			stroke.draw_line(points[j-1]+offset,points[j]+offset,InkTheme.AMBER_HI if past else Color("#F9EEDDA1"),1.1,true)
			if j%4:
				stroke.draw_line(points[j-1]-normal*4.,points[j]-normal*3.5,Color("#7B452EAB"),.9,true)
	)
	if not active or not _moving(): return
	var dot := Node2D.new()
	stroke.add_child(dot)
	dot.draw.connect(func():
		for i in 5:
			dot.draw_circle(Vector2.ZERO,13.-i*2.6,Color(1.7,1.05,.22,.08+i*.06),true,-1,true)
		dot.draw_circle(Vector2.ZERO,3,InkTheme.IVORY)
	)
	dot.create_tween().set_loops().tween_method(func(u:float): dot.position = route.sample_baked(u),0.,route.get_baked_length(),2.3)

func _station(view: Control, center: Vector2, i: int, nd: Dictionary) -> void:
	var k := str(nd.kind)
	var done := bool(nd.get("cleared",false))
	var current := i==int(journey.step) and not done
	var enemy := str(nd.get("enemyId","xingxing"))
	var tex := _landmark(k,"icon") if LANDMARKS.has(k) else DataDB.enemy_texture(enemy)
	var factor := 1.35 if k=="boss" else (1.15 if k=="elite" else 1.)
	var height := 136.*factor
	var hit := Button.new()
	hit.name = "Station"+str(i)
	hit.position = center-Vector2(78,height+10)
	hit.size = Vector2(156,height+79)
	hit.flat = true
	hit.focus_mode = Control.FOCUS_NONE
	hit.disabled = not current
	for mode in ["normal","disabled","pressed","hover","focus"]:
		hit.add_theme_stylebox_override(mode,StyleBoxEmpty.new())
	view.add_child(hit)
	var figure := Control.new()
	figure.position = Vector2(78,height+10)
	figure.mouse_filter = Control.MOUSE_FILTER_IGNORE
	hit.add_child(figure)
	var art := Rect2(-height*.5,-height+9,height,height)
	if k in ["elite","boss"] or current:
		_aura(figure,art,current,k)
	figure.draw.connect(func():
		figure.draw_set_transform(Vector2(2,12),0.,Vector2(1.,.3))
		for j in 6: figure.draw_circle(Vector2.ZERO,76.-j*4.,Color(.07,.05,.03,.09),true,-1,true)
		figure.draw_set_transform(Vector2.ZERO)
	)
	var base := Rect2(-63,-18,126,38)
	for j in [3,2,1,0]:
		var plate := InkTheme.texture_at(figure,Rect2(base.position+Vector2(0,j*3),base.size),DataDB.wheel_texture("bronze"))
		plate.stretch_mode = TextureRect.STRETCH_SCALE
		plate.modulate = [Color.WHITE,Color("#583a25"),Color("#b28952"),Color("#271d19")][j]
	if tex:
		var shadow := InkTheme.texture_at(figure,Rect2(art.position+Vector2(3,5),art.size),tex)
		shadow.modulate = Color("#15100B9A")
		var image := InkTheme.texture_at(figure,art,tex)
		image.name = "Standee"
		if done or k=="boss":
			var mat := ShaderMaterial.new()
			mat.shader = preload("res://shaders/ink_cel_character.gdshader")
			mat.set_shader_parameter("saturation_boost",.16 if done else 1.2)
			mat.set_shader_parameter("outline_width",7. if k=="boss" else 2.)
			mat.set_shader_parameter("simple_ink",true)
			image.material = mat
	else:
		_silhouette(figure,art,k)
	var label := str(nd.get("label",DataDB.enemies.get(enemy,{}).get("name",k)))
	var caption := ("卷主 · " if k=="boss" else ("精英 · " if k=="elite" else ""))+label
	var plaque := InkTheme.panel_at(figure,Rect2(-77,25,154,42),RED if current else InkTheme.LACQUER)
	InkTheme.label_at(plaque,Rect2(0,0,154,42),caption,20,InkTheme.AMBER_HI if k=="boss" else InkTheme.IVORY)
	if done:
		_seal(figure,Rect2(9,-33,66,36),"已过",22)
	elif current:
		hit.mouse_default_cursor_shape = Control.CURSOR_POINTING_HAND
		hit.pressed.connect(_enter_node.bind(i))
		if _moving():
			var tw := figure.create_tween().set_loops().set_trans(Tween.TRANS_SINE)
			tw.tween_property(figure,"position:y",height+4,.95)
			tw.tween_property(figure,"position:y",height+10,.95)
	hit.mouse_entered.connect(_show_info.bind(hit,nd,tex,label))
	hit.mouse_exited.connect(_hide_info)

func _aura(parent: Control, area: Rect2, current: bool, kind: String) -> void:
	var tone := Color("#7E328B") if kind=="elite" else Color("#DA8425")
	parent.draw.connect(func():
		for i in 9:
			parent.draw_circle(area.get_center(),area.size.x*(.59-.035*i),Color(tone,.105),true,-1,true)
	)
	if kind in ["boss","elite"]:
		var dial := InkTheme.texture_at(parent,area.grow(8),DataDB.wheel_texture("abyss" if kind=="elite" else "bronze"))
		dial.modulate = Color("#D398FFBA") if kind=="elite" else Color("#BE8D50DA")
		dial.pivot_offset = dial.size*.5
		if _moving() and kind=="boss":
			dial.create_tween().set_loops().tween_property(dial,"rotation",-TAU,38.).from(0.)
	if current:
		var ring := InkTheme.texture_at(parent,area.grow(12),InkTheme.fitting(1))
		ring.name = "CurrentRing"
		ring.pivot_offset = ring.size*.5
		if _moving(): ring.create_tween().set_loops().tween_property(ring,"rotation",TAU,19.).from(0.)

func _hide_info() -> void:
	if is_instance_valid(_info):
		_info.hide()
		_info.queue_free()
		_info = null

func _show_info(hit: Button, nd: Dictionary, tex: Texture2D, label: String) -> void:
	_hide_info()
	var pos := hit.global_position
	var x := clampf(pos.x-182,60,1340)
	var y := pos.y-284 if pos.y>380 else pos.y+hit.size.y+12
	_info = InkTheme.panel_at(ui_root,Rect2(x,y,520,270))
	_info.z_index = 30
	var desc: String
	var subtitle: String
	var k := str(nd.kind)
	if LANDMARKS.has(k):
		var hp := int(journey.battle.hp)
		var cap := int(journey.battle.maxHp)
		desc = {
			"rest":"吐纳恢复最大气血的 40%%。\n本次可恢复 %d 点气血。" % (_rest_after()-hp),
			"forge":"选择一张灵牌淬炼，预览强化后的费用与效果。也可直接离炉。",
			"altar":"提前启封翼轴、象轴，或祈灵疗愈。\n气血 %d → %d" % [hp,mini(hp+24,cap)],
			"event":"取铜符换取贝币，或饮下琥珀灵酿，提高气血上限。",
			"market":"山精灵芝 30 贝，秘传残卷 40 贝。\n持有 %d 贝币。" % journey.gold
		}[k]
		subtitle = "行旅地标"
	else:
		var e: Dictionary = DataDB.enemies.get(nd.get("enemyId","xingxing"),{})
		subtitle = _node_glyph(k)+"　·　"+str(e.get("title",""))
		desc = str(e.get("description",""))
	if tex: InkTheme.texture_at(_info,Rect2(12,38,140,164),tex)
	else: _silhouette(_info,Rect2(17,55,132,132),k)
	InkTheme.label_at(_info,Rect2(155,9,345,44),label,34,InkTheme.AMBER_HI,"brush")
	InkTheme.label_at(_info,Rect2(155,52,345,30),subtitle,19,InkTheme.JADE_HI)
	var body := InkTheme.label_at(_info,Rect2(157,84,344,170),"",17)
	body.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	body.text = desc
	body.horizontal_alignment = HORIZONTAL_ALIGNMENT_LEFT
	body.vertical_alignment = VERTICAL_ALIGNMENT_TOP

func _node_glyph(k: String) -> String:
	match k:
		"battle": return "战"
		"elite": return "精英"
		"boss": return "卷主"
		"forge": return "铸"
		"altar": return "祭"
		"market": return "市"
		"event": return "遇"
		"rest": return "休"
	return "●"

static func start_battle(run: Dictionary, eid: String) -> void:
	var prev: Dictionary = run.battle
	var config := {
		"seed": int(run.initialSeed) + int(run.step) * 77 + int(run.act) * 1009,
		"enemyId": eid, "campaign": true,
	}
	for key in ["machineId","deck","reels","relics","hp","maxHp","bonusMult"]:
		if prev.has(key): config[key] = prev[key]
	run.battle = ShanhaiSetup.create_battle(config)
	if run.has("debug_resources"):
		run.battle.merge(run.debug_resources,true)
		run.erase("debug_resources")
	run.scene = "battle"

func _enter_node(idx: int) -> void:
	if idx!=int(journey.step) or journey.scene!="map": return
	var nd: Dictionary = journey["map"][idx]
	var k := str(nd["kind"])
	if k in ["battle", "elite", "boss"]:
		start_battle(journey,str(nd.get("enemyId", "xingxing")))
		SaveManager.current_run = journey
		SaveManager.save_all()
		SceneRouter.goto_scene("res://scenes/battle/battle_scene.tscn", {"journey": journey})
	else:
		journey["scene"] = k
		SaveManager.current_run = journey
		SaveManager.save_all()
		_render_current()

func _has_axis(axis: String) -> bool:
	return journey.battle.reels.any(func(r): return r.axis == axis and r.unlocked)

static func _enable_axis(reels: Array, axis: String) -> bool:
	var index := AXES.find(axis)
	if index < 0: return false
	var changed := false
	for pos in index+1:
		var key: String = AXES[pos]
		var i := reels.find_custom(func(r): return r.axis == key)
		if i < 0:
			reels.insert(pos,ShanhaiSetup.start_reel(key,DataDB.initial_slots[key].duplicate()))
			changed = true
		elif i != pos:
			reels.insert(pos,reels.pop_at(i))
			changed = true
		if not reels[pos].get("unlocked",false):
			reels[pos].unlocked = true
			changed = true
	return changed

func _unlock_axis(axis: String) -> bool:
	if not _enable_axis(journey.battle.reels,axis): return false
	SaveManager.current_run = journey
	return true

# Continue can load a battle directly. Repair its undo snapshot too, so undo cannot remove the axes.
static func _ensure_act_reels(run: Dictionary) -> Array[String]:
	var added: Array[String] = []
	if run.get("mode") != "campaign": return added
	var battle: Dictionary = run.battle
	var repaired_undo := false
	for axis in EXPANSIONS:
		if int(run.get("act",1)) < (2 if axis=="wing" else 3): continue
		if _enable_axis(battle.reels,axis): added.append(axis)
		if battle.get("undo") is Dictionary and battle.undo.has("reels"):
			if _enable_axis(battle.undo.reels,axis): repaired_undo = true
	if added or repaired_undo:
		SaveManager.current_run = run
		SaveManager.save_all()
	return added

static func _show_expand_notice(parent: Node, axes: Array, restored := false) -> void:
	if parent.has_node("ExpandNotice"): parent.get_node("ExpandNotice").free()
	var banner := InkTheme.panel_at(parent,Rect2(514,122,892,104),JADE if restored else RED)
	banner.name = "ExpandNotice"
	banner.z_index = 42
	var labels := PackedStringArray()
	for axis in axes: labels.append(EXPANSIONS[axis])
	var title := ("已补启当前卷次的" if restored else "造化轮扩轴 · 启封") + " / ".join(labels)
	InkTheme.label_at(banner,Rect2(16,5,860,43),title,28,InkTheme.AMBER_HI,"brush",2)
	var x := 446.-axes.size()*108.
	for axis in axes:
		for pid in DataDB.initial_slots[axis]:
			InkTheme.texture_at(banner,Rect2(x,48,50,48),DataDB.part_texture(pid))
			x += 54.
	var tw := banner.create_tween()
	if InkDepth.new().quality(SaveManager.prefs,true,SaveManager.test_depth_quality) and not SaveManager.prefs.simple:
		tw.tween_property(banner,"position:y",105.,.25).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_OUT)
	tw.tween_interval(3.)
	tw.tween_property(banner,"modulate:a",0.,.25)
	tw.tween_callback(banner.queue_free)

func _finish_step(expansion := "") -> void:
	var cur := int(journey.get("step", 0))
	if cur < journey["map"].size():
		journey["map"][cur]["cleared"] = true
	journey["step"] = cur + 1
	if int(journey["step"]) >= journey["map"].size():
		var next_act := int(journey.get("act", 1)) + 1
		if next_act > 4:
			journey["scene"] = "ending"
		else:
			journey["act"] = next_act
			journey["step"] = 0
			journey["map"] = ShanhaiJourney.generate_act_map(int(journey["initialSeed"]), next_act)
			journey["scene"] = "map"
			if journey.mode == "campaign" and next_act in [2,3]:
				var axis := "wing" if next_act == 2 else "aura"
				if _unlock_axis(axis): expansion = axis
	else:
		journey["scene"] = "map"
	SaveManager.current_run = journey
	SaveManager.save_all()
	_render_current()
	if expansion: _show_expand_notice(ui_root,[expansion])

func _card(p: Control, at: Vector2, id: String, interactive := true) -> InkCardWidget:
	var card := InkCardWidget.new()
	card.setup(id,{"interactive":interactive,"quality":_quality})
	card.position = at
	p.add_child(card)
	return card

func _reel_for(pid: String) -> Dictionary:
	for reel in journey.battle.reels:
		if reel.axis == DataDB.parts[pid].axis: return reel
	return {}

func _render_reward() -> void:
	var p := _page("大捷赐礼",1220,926)
	var rew: Dictionary = journey.rewards
	InkTheme.label_at(p,Rect2(0,65,1220,40),"择一灵牌入册",25,JADE)
	InkTheme.label_at(p,Rect2(0,429,1220,40),"择一兽骨镌入转轮",25,JADE)
	var footer := InkTheme.panel_at(p,Rect2(30,812,1160,92))
	InkTheme.label_at(footer,Rect2(6,6,210,80),"贝币 +%d" % int(rew.get("gold",30)),32,InkTheme.AMBER_HI,"brush")
	var relic := str(rew.get("relic",""))
	if relic:
		var def: Dictionary = DataDB.relics.get(relic,{})
		InkTheme.texture_at(footer,Rect2(210,7,78,78),DataDB.item_texture(relic)).name = "Relic"
		InkTheme.label_at(footer,Rect2(294,4,490,30),str(def.get("name",relic)),21,InkTheme.AMBER_HI)
		var desc := InkTheme.label_at(footer,Rect2(294,31,490,55),"",17)
		desc.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		desc.text = str(def.get("description",""))
	var go := _action(footer,Rect2(812,10,330,65),"收讫 · 继续行旅",_continue_reward,"primary",28)
	go.name = "Continue"
	go.disabled = _busy
	for i in rew.cards.size():
		var card := _card(p,Vector2(505+(i-1)*326,118),rew.cards[i])
		card.card_pressed.connect(_collect_card.bind(card,go))
	for i in rew.parts.size():
		var pid := str(rew.parts[i])
		var allowed := not _reel_for(pid).is_empty()
		var tile := InkPartTile.new()
		tile.setup(pid,{"quality":_quality, "interactive":allowed, "header_text":"兽骨" if allowed else "尚无此轴 · 无法镌刻"})
		tile.position = Vector2(480+(i-1)*326,481)
		p.add_child(tile)
		if allowed: tile.pressed.connect(_collect_part.bind(tile,go))
	if rew.get("chosenCard",""):
		var id := str(rew.chosenCard)
		_card(p,Vector2(308,118),id,false)
		_seal(p,Rect2(569,218,360,82),"已入册 · "+DataDB.cards[id].name,36)
	if rew.get("chosenPart",""):
		var id := str(rew.chosenPart)
		var kept := InkPartTile.new()
		kept.setup(id,{"interactive":false})
		kept.position = Vector2(283,481)
		p.add_child(kept)
		_seal(p,Rect2(569,588,360,82),"已镌刻 · "+DataDB.parts[id].name,36)

func _lock_choice(button: Button) -> void:
	_busy = true
	button.disabled = true
	_home.disabled = true
	_deck_button.disabled = true
	_parts_button.disabled = true

func _collect_card(id: String, card: InkCardWidget, go: Button) -> void:
	if _busy or id not in journey.rewards.cards: return
	_lock_choice(go)
	await card.play_collect_fly(_deck_button.get_global_rect().get_center())
	journey.battle.deck.append(id)
	journey.rewards.cards = []
	journey.rewards.chosenCard = id
	_render_current()

func _collect_part(tile: InkPartTile, go: Button) -> void:
	var id := tile.part_id
	if _busy or id not in journey.rewards.parts: return
	var reel := _reel_for(id)
	if reel.is_empty(): return
	_lock_choice(go)
	var flash := InkTheme.texture_at(ui_root,Rect2(tile.global_position+Vector2(66,30),Vector2(128,128)),InkTheme.fitting(1))
	flash.pivot_offset = flash.size*.5
	flash.modulate = Color(1.6,1.2,.72)
	var tw := flash.create_tween().set_parallel().set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_IN)
	var duration := .34/maxf(1.,SaveManager.prefs.speed) if _moving() else .08
	tw.tween_property(flash,"position",_parts_button.get_global_rect().get_center()-flash.pivot_offset,duration)
	tw.tween_property(flash,"scale",Vector2(.4,.4),duration)
	if _moving(): tw.tween_property(flash,"rotation",PI,duration)
	await tw.finished
	reel.slots.append(ShanhaiSetup.make_slot("rew-"+str(randi()),id))
	journey.rewards.parts = []
	journey.rewards.chosenPart = id
	_render_current()

func _continue_reward() -> void:
	if _busy or journey.scene!="reward": return
	var rew: Dictionary = journey.rewards
	journey.gold = int(journey.gold) + int(rew.get("gold",30))
	var relic := str(rew.get("relic",""))
	if relic and not journey.battle.relics.has(relic):
		journey.battle.relics.append(relic)
	_finish_step()

func _render_forge() -> void:
	var p := _page("天工铸炉",1240,916)
	_landscape(p,"forge",300)
	var deck: Array = journey.battle.deck
	var selectors := ButtonGroup.new()
	var before: InkCardWidget
	var after: InkCardWidget
	var forge := _action(p,Rect2(623,805,414,65),"确认淬炼",func():
		var choice := selectors.get_pressed_button()
		if not choice: return
		var idx := int(choice.get_meta("slot"))
		deck[idx] = DataDB.upgrade_card_id(deck[idx])
		_finish_step()
	)
	forge.disabled = true
	_action(p,Rect2(64,805,384,65),"暂不淬炼 · 离炉",_finish_step,"dark",23)
	InkTheme.label_at(p,Rect2(64,405,384,43),"选择一张灵牌",24,JADE)
	for i in mini(deck.size(),12):
		var id := str(deck[i])
		var up := DataDB.upgrade_card_id(id)
		if up!=id and not before:
			before = _card(p,Vector2(536,457),id)
			after = _card(p,Vector2(916,457),up)
		var rect := Rect2(64+(i%2)*196,460+floori(i/2.)*54,188,48)
		var choice := _action(p,rect,DataDB.cards[id].name+(" · 已极" if up==id else ""),func():
			before.setup(id)
			after.setup(up)
		,"accent",18)
		choice.disabled = up==id
		choice.toggle_mode = true
		choice.button_group = selectors
		choice.set_meta("slot",i)
		if forge.disabled and not choice.disabled:
			choice.button_pressed = true
			forge.disabled = false
	if forge.disabled:
		InkTheme.label_at(p,Rect2(490,498,700,175),"灵牌均已淬炼至极",35,RED,"brush")
		return
	for widget in [before,after]:
		widget.mouse_default_cursor_shape = Control.CURSOR_ARROW
		InkTheme.label_at(p,Rect2(widget.position.x,403,210,44),"原牌" if widget==before else "淬炼后",24,JADE)
	InkTheme.label_at(p,Rect2(757,536,148,122),"→",60,RED,"bold")

func _hp_text(after: int, cap: int) -> String:
	return "气血 %d / %d → %d / %d" % [journey.battle.hp,journey.battle.maxHp,after,cap]

func _render_altar() -> void:
	var p := _page("造物坛",1240,738)
	_landscape(p,"altar",340)
	var b: Dictionary = journey.battle
	var after := mini(b.maxHp,b.hp+24)
	var axis := "wing" if not _has_axis("wing") else ("aura" if not _has_axis("aura") else "")
	InkTheme.label_at(p,Rect2(0,444,1240,50),"五轴星宿 · 选择一项赐福" if axis else "星辉入脉 · 祈灵疗愈",30,JADE,"brush")
	if axis:
		_action(p,Rect2(75,530,535,100),"启封"+EXPANSIONS[axis],func():
			if journey.scene == "altar" and _unlock_axis(axis): _finish_step(axis)
		,"accent",26)
		var benefit := "翼部" if axis == "wing" else "天象"
		InkTheme.label_at(p,Rect2(75,637,535,40),"新增独立转轴，同时获得%s加成" % benefit,19,JADE)
	var rect := Rect2(630,530,535,100) if axis else Rect2(345,530,550,100)
	_action(p,rect,"祈灵疗愈 · +%d\n%s" % [after-b.hp,_hp_text(after,b.maxHp)],func():
		b.hp = after
		_finish_step()
	,"secondary",21)

func _render_market() -> void:
	var p := _page("山海鬼市",1240,924)
	_landscape(p,"market",300)
	var b: Dictionary = journey.battle
	var after := mini(b.maxHp,b.hp+30)
	var herb := _landmark("market","fg")
	var shelf := InkTheme.panel_at(p,Rect2(216,425,248,197))
	if herb:
		var crop := AtlasTexture.new()
		crop.atlas = herb
		crop.region = Rect2(687,233,214,167)
		crop.filter_clip = true
		InkTheme.texture_at(shelf,Rect2(8,8,232,181),crop).name = "Lingzhi"
	else:
		_silhouette(shelf,Rect2(46,18,160,160),"market")
	InkTheme.label_at(p,Rect2(90,627,500,46),"山精灵芝 · +%d" % (after-b.hp),30,JADE,"brush")
	InkTheme.label_at(p,Rect2(90,673,500,39),_hp_text(after,b.maxHp),22,RED)
	var price := _action(p,Rect2(138,728,404,65),"购买灵芝 · 30 贝",func():
		journey.gold -= 30
		b.hp = after
		_render_current()
	,"secondary",23)
	price.disabled = journey.gold<30
	var buy := _action(p,Rect2(698,728,404,65),"秘传残卷 · 40 贝",func():
		journey.gold -= 40
		b.deck.append("triple")
		_render_current()
	,"accent",23)
	buy.disabled = journey.gold<40
	var card := _card(p,Vector2(795,411),"triple")
	card.mouse_default_cursor_shape = Control.CURSOR_ARROW
	_action(p,Rect2(428,823,384,62),"收市 · 续行",_finish_step)

func _render_event() -> void:
	var p := _page("山海奇遇",1240,740)
	_landscape(p,"event",340)
	var b: Dictionary = journey.battle
	var hp := int(b.hp)
	var cap := int(b.maxHp)
	var cost := maxi(1,hp-6)
	var after := mini(cap+10,hp+15)
	InkTheme.label_at(p,Rect2(50,448,1140,66),"苍崖云雾间，古巫遗下一枚星宿铜符与一盏琥珀灵酿……",25,INK)
	_action(p,Rect2(64,540,540,120),"取铜符 · 贝币 +40　气血 -%d\n%s" % [hp-cost,_hp_text(cost,cap)],func():
		journey.gold += 40
		b.hp = cost
		_finish_step()
	,"accent",22)
	_action(p,Rect2(636,540,540,120),"饮灵酿 · 上限 +10　气血 +%d\n%s" % [after-hp,_hp_text(after,cap+10)],func():
		b.maxHp = cap+10
		b.hp = after
		_finish_step()
	,"secondary",22)

class _RestAir extends Control:
	var elapsed := 0.
	var gather := 0.
	var count := 32

	func _process(delta: float) -> void:
		elapsed += delta
		queue_redraw()

	func _draw() -> void:
		var hearth := size*Vector2(.49,.65)
		for i in count:
			var phase := fposmod(elapsed*.14+i*.618,1.)
			var at := Vector2(size.x*fposmod(i*.3819+phase*.11,1.),phase*size.y)
			if i%3==0:
				draw_line(at,at+Vector2(13,0).rotated(phase*7.+i),Color("#264937BA"),1.6,true)
				draw_line(at,at+Vector2(9,0).rotated(phase*7.+i+.41),Color("#728344C9"),1.,true)
			var mote := Vector2(fposmod(i*.717,1.)*size.x,(1.-phase)*size.y)
			mote.x += 24.*sin(phase*6.+i)
			mote = mote.lerp(hearth+Vector2.from_angle(i+gather*5.)*40.*(1.-gather),gather)
			var alpha := sin(phase*PI)
			draw_circle(mote,6.+gather*5.,Color(.19,1.,.62,.23*alpha),true,-1,true)
			draw_circle(mote,2.,Color(.6,1.6,.94,alpha),true,-1,true)
		for strand in 3:
			var last := hearth
			for j in range(1,30):
				var t := j/30.
				var pos := hearth+Vector2(t*36.*sin(t*9.-elapsed*1.8+strand*.38),-150.*t)
				draw_line(last,pos,Color(.75,1.,.86,.35*(1.-t)),2.+t*5.,true)
				last = pos

func _rest_after() -> int:
	var cap := int(journey.battle.maxHp)
	return mini(cap,int(journey.battle.hp)+ceili(cap*.4))

func _render_rest() -> void:
	var p := _page("松崖歇息",1240,700)
	var view := _landscape(p,"rest",340)
	var air := _RestAir.new()
	air.size = view.size
	air.mouse_filter = Control.MOUSE_FILTER_IGNORE
	air.count = 36 if _quality>=InkDepth.Quality.MEDIUM else 15
	view.add_child(air)
	air.visible = _moving()
	air.set_process(air.visible)
	var hp := int(journey.battle.hp)
	var cap := int(journey.battle.maxHp)
	var after := _rest_after()
	var values := ["%d / %d" % [hp,cap],"+%d" % (after-hp),"%d / %d" % [after,cap]]
	var current: Label
	for i in 3:
		var block := InkTheme.panel_at(p,Rect2(50+i*384,442,372,90),Color("#F9EED5"))
		InkTheme.label_at(block,Rect2(0,5,372,32),["当前气血","吐纳恢复 · 最大气血 40%","恢复后"][i],20,INK)
		var number := InkTheme.label_at(block,Rect2(0,32,372,51),values[i],35,RED if not i else JADE,"bold")
		if not i: current = number
	var track := InkTheme.panel_at(p,Rect2(50,547,1140,34))
	var now := 1124.*hp/cap
	var goal := 1124.*after/cap
	var alive := InkTheme.lacquer(track,Rect2(8,8,now,18),Color("#982F25"),false)
	alive.name = "CurrentHP"
	var preview := InkTheme.lacquer(track,Rect2(8+now,8,goal-now,18),Color("#39CF98"),false)
	preview.name = "Recovery"
	var pulse: Tween
	if _moving() and goal>now:
		pulse = preview.create_tween().set_loops().set_trans(Tween.TRANS_SINE)
		pulse.tween_property(preview.material,"shader_parameter/base",Color("#248D79"),.62)
		pulse.tween_property(preview.material,"shader_parameter/base",Color("#62EBAB"),.62)
	var heal := _action(p,Rect2(410,601,420,65),"吐纳调息",func():
		if _busy or journey.scene!="rest": return
		_lock_choice(p.get_node("Heal"))
		if pulse: pulse.kill()
		var tw := p.create_tween().set_trans(Tween.TRANS_SINE)
		tw.tween_method(func(t:float):
			air.gather = t
			current.text = "%d / %d" % [roundi(lerpf(hp,after,t)),cap]
			alive.size.x = lerpf(now,goal,t)
			preview.position.x = 8.+alive.size.x
			preview.size.x = maxf(0.,goal-alive.size.x)
			p.modulate.a = 1.-smoothstep(.8,1.,t)
		,0.,1.,.45/maxf(1.,SaveManager.prefs.speed) if _moving() else .08)
		await tw.finished
		journey.battle.hp = after
		_finish_step()
	)
	heal.name = "Heal"

func _render_ending() -> void:
	var v := _make_scroll_panel(1120, 560)
	var t := Label.new(); t.text = "山海平定 · 纪年终卷"; t.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	InkTheme.apply_label(t, 56, InkTheme.CINNABAR, "brush"); v.add_child(t)
	var msg := Label.new(); msg.text = "共胜 %d 场 · 收集贝币 %d · 万灵归位" % [int(journey.get("wins", 0)), int(journey.get("gold", 0))]
	msg.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	InkTheme.apply_label(msg, 28, InkTheme.INK_CORE, "serif"); v.add_child(msg)
	var home := Button.new(); home.text = "凯旋归山"; InkTheme.style_button(home, "primary", 28)
	home.pressed.connect(func():
		SaveManager.current_run = {}
		SaveManager.save_all()
		SceneRouter.goto_scene("res://scenes/title/title_screen.tscn")
	); v.add_child(home)
