class_name RootsScene
extends Node2D

## 命星工坊: All 5 mechanical slot machines (bronze/kunlun/chiyou/jiutian/xuanming) & Trials!

var stage: InkStage

func _ready() -> void:
	add_child(InkTheme.make_world_environment())
	stage = InkStage.new()
	stage.act = 2
	stage.stage_width = 1920.0
	stage.stage_height = 1080.0
	add_child(stage)

	var ui := CanvasLayer.new()
	ui.layer = 15
	add_child(ui)

	var hdr := InkTheme.lacquer(ui,Rect2(22,10,1876,76),Color("#192D2BF5"))
	InkTheme.texture_at(hdr,Rect2(22,9,58,58),InkTheme.fitting(2))

	var hrow := HBoxContainer.new()
	hrow.position = Vector2(100,12)
	hrow.size = Vector2(1750,52)
	hdr.add_child(hrow)
	var ttl := Label.new(); ttl.text = "命星工坊 · 五大机关匣"
	ttl.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	InkTheme.apply_label(ttl, 42, InkTheme.PAPER, "brush", 4, InkTheme.INK_CORE)
	hrow.add_child(ttl)
	var back := Button.new(); back.text = "返回主屏"; InkTheme.style_button(back, "primary", 20)
	back.pressed.connect(func(): SceneRouter.goto_scene("res://scenes/title/title_screen.tscn"))
	hrow.add_child(back)

	var grid := GridContainer.new()
	grid.position = Vector2(110, 130)
	grid.columns = 3
	grid.add_theme_constant_override("h_separation", 34)
	grid.add_theme_constant_override("v_separation", 34)
	ui.add_child(grid)

	for mid in DataDB.machine_order:
		var m: Dictionary = DataDB.machines[mid]
		var card := PanelContainer.new()
		card.custom_minimum_size = Vector2(540, 426)
		card.add_theme_stylebox_override("panel", InkTheme.box(Color("#F2E5C8F7"), InkTheme.INK_CORE, 4, 16, 8, InkTheme.INK_CORE, 24, 20))
		var v := VBoxContainer.new(); v.add_theme_constant_override("separation", 8)
		var tex := TextureRect.new()
		tex.texture = machine_art(str(mid))
		tex.custom_minimum_size = Vector2(138, 138)
		tex.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
		tex.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
		v.add_child(tex)
		var nm := Label.new(); nm.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER; nm.text = str(m.get("name", mid))
		InkTheme.apply_label(nm, 34, InkTheme.INK_CORE, "brush"); v.add_child(nm)
		var desc := Label.new(); desc.text = str(m.get("description", m.get("tagline", "")))
		desc.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		desc.size_flags_vertical = Control.SIZE_EXPAND_FILL
		InkTheme.apply_label(desc, 19, Color("#3A3127"), "serif"); v.add_child(desc)
		var go := Button.new(); go.text = "携此匣启程游历"
		InkTheme.style_button(go, "primary", 20)
		var m_key := str(mid)
		go.pressed.connect(func():
			var j := ShanhaiJourney.create_journey({"mode": "campaign", "seed": randi() % 999999, "machineId": m_key})
			SceneRouter.goto_scene("res://scenes/journey/journey_scene.tscn", {"journey": j})
		)
		v.add_child(go)
		card.add_child(v)
		grid.add_child(card)

# Shared workshop art and the four meridians of the world observatory.
static func machine_art(mid: String) -> Texture2D:
	return DataDB.wheel_texture(mid)

static func draw_constellation(parent: Control, origin: Vector2, world: Dictionary, select: Callable) -> void:
	for i in ShanhaiRoots.LINES.size():
		var start := origin+Vector2(0,i*116)
		InkTheme.label_at(parent,Rect2(start,Vector2(102,76)),ShanhaiRoots.LINES[i],34,Color("23453E"),"brush")
		InkTheme.lacquer(parent,Rect2(start+Vector2(116,38),Vector2(731,3)),Color("9E6338"),false)
		for j in 5:
			var node: Array = ShanhaiRoots.NODES[i*5+j]
			var level := ShanhaiRoots.level(world,node[0])
			var b := Button.new()
			b.text = node[1]+"\n"+"◆".repeat(level)+"◇".repeat(3-level)
			b.tooltip_text = node[2]
			InkTheme.style_button(b,"primary" if level else "dark",20)
			b.position = start+Vector2(113+j*149,0)
			b.size = Vector2(139,78)
			b.pressed.connect(select.bind(node))
			parent.add_child(b)
