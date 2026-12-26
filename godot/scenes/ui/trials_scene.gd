class_name TrialsScene
extends Node2D

## 问道三十六关 chapter / level selector!

var stage: InkStage

func _ready() -> void:
	add_child(InkTheme.make_world_environment())
	stage = InkStage.new()
	stage.act = 4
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
	var ttl := Label.new(); ttl.text = DataDB.challenge_title
	ttl.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	InkTheme.apply_label(ttl, 42, InkTheme.PAPER, "brush", 4, InkTheme.INK_CORE)
	hrow.add_child(ttl)
	var back := Button.new(); back.text = "返回主屏"; InkTheme.style_button(back, "primary", 20)
	back.pressed.connect(func(): SceneRouter.goto_scene("res://scenes/title/title_screen.tscn"))
	hrow.add_child(back)

	var sc := ScrollContainer.new()
	sc.position = Vector2(96, 108)
	sc.size = Vector2(1728, 920)
	ui.add_child(sc)

	var grid := GridContainer.new()
	grid.columns = 4
	grid.add_theme_constant_override("h_separation",18)
	grid.add_theme_constant_override("v_separation", 20)
	sc.add_child(grid)

	for i in range(DataDB.challenges.size()):
		var ch: Dictionary = DataDB.challenges[i]
		var lvl := i + 1
		var b := Button.new()
		var stars := int(SaveManager.archive.get("stars", {}).get(str(lvl), 0))
		b.text = "第 %d 关 · %s\n%s\n%s" % [lvl, str(ch.get("title", "")), str(DataDB.enemies.get(str(ch.get("enemyId", "")), {}).get("name", "")), "★".repeat(stars) + "☆".repeat(maxi(0, 3 - stars))]
		b.custom_minimum_size = Vector2(400, 140)
		InkTheme.style_button(b, "accent" if stars >= 3 else ("secondary" if stars > 0 else "dark"), 21)
		var l_val := lvl
		b.pressed.connect(func():
			var j := ShanhaiJourney.create_journey({"mode": "challenge", "seed": 1000 + l_val * 37, "level": l_val})
			SceneRouter.goto_scene("res://scenes/battle/battle_scene.tscn", {"journey": j})
		)
		grid.add_child(b)
