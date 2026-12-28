class_name DebugPanel
extends CanvasLayer

const ENABLED := true
const PAGES := {"reward":"大捷赐礼","altar":"造物坛","forge":"天工铸炉","market":"山海鬼市","rest":"松崖歇息","event":"山海奇遇"}
const RESOURCES := ["energy","spinsLeft","freeLocks"]
const BATTLE_ONLY := ["shield","attack","reset","enemyHp","half","enemyShield","win","restart","intro"]

var _panel: Panel
var _column: VBoxContainer
var _status: Label
var _enemy_status: Label
var _hp: SpinBox
var _cap: SpinBox
var _last_hp := Vector2i.ZERO
var _recipe: OptionButton
var _enemy: OptionButton
var _values := {}
var _edits: Array[Button] = []
var _nav: Array[Button] = []

func _ready() -> void:
	layer = 120
	process_mode = Node.PROCESS_MODE_ALWAYS
	hide()
	set_process(false)
	set_process_input(ENABLED and not SaveManager.test_no_save)

# The verse and leap handle input before GUI dispatch. Leave panel clicks and F12 to this layer.
func captures(event: InputEvent) -> bool:
	if event is InputEventKey and event.keycode == KEY_F12: return is_processing_input()
	if not visible: return false
	if event is InputEventMouse or event is InputEventScreenTouch:
		return _panel.get_global_rect().has_point(event.position)
	return _hp.get_line_edit().has_focus() or _cap.get_line_edit().has_focus()

func _input(event: InputEvent) -> void:
	if ENABLED and event is InputEventKey and event.keycode == KEY_F12 and event.pressed and not event.echo:
		get_viewport().set_input_as_handled()
		toggle()

func toggle() -> void:
	if not ENABLED: return
	if not _panel: _build()
	if visible:
		for field in [_hp,_cap]: field.get_line_edit().release_focus()
		for selector in [_recipe,_enemy]: selector.get_popup().hide()
		hide()
	else:
		show()
		_sync(true)
	set_process(visible)

func _row() -> HBoxContainer:
	var row := HBoxContainer.new()
	row.custom_minimum_size.y = 36
	row.add_theme_constant_override("separation",7)
	_column.add_child(row)
	return row

func _heading(title: String) -> Label:
	var label := Label.new()
	label.text = title
	InkTheme.apply_label(label,18,InkTheme.AMBER_HI,"bold")
	label.add_theme_stylebox_override("normal",InkTheme.box(Color("#463727"),InkTheme.BRONZE,1,6,0,InkTheme.INK_CORE,10,3))
	_column.add_child(label)
	return label

func _button(row: Control, title: String, action: Callable, style := "dark") -> Button:
	var button := Button.new()
	button.text = title
	button.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	InkTheme.style_button(button,style,16)
	button.pressed.connect(action)
	row.add_child(button)
	return button

func _edit(row: Control, title: String, key: String, amount := 0, style := "dark") -> void:
	var button := _button(row,title,_change.bind(key,amount),style)
	button.set_meta("field",key)
	_edits.append(button)

func _field(row: HBoxContainer, title: String, key: String, amounts: Array) -> void:
	var label := Label.new()
	label.custom_minimum_size.x = 100 if key in RESOURCES or key=="gold" else 148
	label.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	InkTheme.apply_label(label,17,InkTheme.PAPER_WARM,"bold")
	row.add_child(label)
	_values[key] = [label,title]
	for n in amounts:
		_edit(row,"+%d" % n if n else "清零",key,n)
	if key in RESOURCES: _edit(row,"设为 99",key,99,"secondary")

func _spin(row: HBoxContainer) -> SpinBox:
	var field := SpinBox.new()
	field.min_value = 1
	field.max_value = 99999
	field.custom_minimum_size.x = 112
	var line := field.get_line_edit()
	line.add_theme_font_override("font",InkTheme.font_sans_bold())
	line.add_theme_font_size_override("font_size",18)
	line.add_theme_color_override("font_color",InkTheme.IVORY)
	line.add_theme_stylebox_override("normal",InkTheme.box(InkTheme.INK_CORE,InkTheme.BRONZE,2,6,0,InkTheme.INK_CORE,9,3))
	row.add_child(field)
	return field

func _selector(row: HBoxContainer, recipes: bool) -> OptionButton:
	var select := OptionButton.new()
	InkTheme.style_button(select,"dark",17)
	select.custom_minimum_size.x = 283
	var popup := select.get_popup()
	popup.add_theme_font_override("font",InkTheme.font_sans_bold())
	popup.add_theme_font_size_override("font_size",18)
	popup.add_theme_stylebox_override("panel",InkTheme.box(InkTheme.LACQUER,InkTheme.GILT))
	popup.max_size.y = 620
	popup.window_input.connect(_input)
	row.add_child(select)
	if recipes:
		for id in DataDB.recipe_order:
			select.add_item(DataDB.recipes[id].name)
			select.set_item_metadata(select.item_count-1,id)
	else:
		for rank in ["boss","elite","normal"]:
			for id in DataDB.enemy_order:
				var foe: Dictionary = DataDB.enemies[id]
				if foe.rank != rank: continue
				select.add_item({"boss":"[Boss] ","elite":"[精英] ","normal":""}[rank]+foe.name)
				select.set_item_metadata(select.item_count-1,id)
	return select

func _build() -> void:
	_panel = InkTheme.panel_at(self,Rect2(1276,42,616,996),Color("#132524FC"))
	_panel.mouse_filter = Control.MOUSE_FILTER_STOP
	InkTheme.lacquer(_panel,Rect2(9,9,598,60),Color("#493020"))
	InkTheme.label_at(_panel,Rect2(14,10,521,55),"【F12】山海调试台（测试用）",31,InkTheme.AMBER_HI,"brush",3)
	var close := _button(_panel,"×",toggle,"primary")
	close.position = Vector2(543,17)
	close.size = Vector2(50,42)
	close.add_theme_font_size_override("font_size",22)
	_status = InkTheme.label_at(_panel,Rect2(16,70,584,35),"",17,InkTheme.JADE_HI,"bold")
	_column = VBoxContainer.new()
	_column.position = Vector2(22,111)
	_column.size.x = 572
	_column.add_theme_constant_override("separation",4)
	_panel.add_child(_column)
	_build_stats()
	_build_travel()

func _build_stats() -> void:
	_heading("气血与攻防")
	var row := _row()
	var label := Label.new()
	label.text = "生命 / 上限"
	InkTheme.apply_label(label,17,InkTheme.PAPER_WARM,"bold")
	row.add_child(label)
	_hp = _spin(row)
	_cap = _spin(row)
	_edit(row,"应用","apply",0,"accent")
	_edit(row,"回满","heal")
	row = _row()
	_edit(row,"+50 HP","heal",50)
	_edit(row,"+500 HP","heal",500)
	_edit(row,"9999 血","max")
	_field(_row(),"护盾","shield",[50,200,0])
	_field(_row(),"本回加攻","attack",[50,200,1000])
	row = _row()
	_field(row,"全身永久攻","permAttackBonus",[20,100])
	_edit(row,"重置调试加攻","reset")
	_field(_row(),"常驻倍率","bonusMult",[1,5,20])
	_heading("行旅资源　·　局外调整灵气、余转与锁魂钉，下一战生效")
	row = _row()
	_field(row,"灵气","energy",[3])
	_field(row,"余转","spinsLeft",[5])
	row = _row()
	_field(row,"锁魂钉","freeLocks",[5])
	_field(row,"贝币","gold",[200,1000])

func _build_travel() -> void:
	_enemy_status = _heading("敌方与战斗")
	var row := _row()
	_edit(row,"设为 1（秒杀）","enemyHp")
	_edit(row,"扣至 50%（测二阶）","half")
	_edit(row,"清零敌盾","enemyShield")
	row = _row()
	_edit(row,"直接获胜（进大捷赐礼）","win",0,"primary")
	_edit(row,"重置本回合","restart")
	_heading("转轮与机制")
	row = _row()
	_edit(row,"启封第 4 轴（翼轴）","wing")
	_edit(row,"启封第 5 轴（象轴）","aura")
	_edit(row,"全开 5 轴","aura",0,"secondary")
	row = _row()
	_recipe = _selector(row,true)
	_edit(row,"立即装填","recipe",0,"accent")
	row = _row()
	_edit(row,"重播当前 Boss 开场动画","intro")
	_edit(row,"触发/解除刑天断首","sever")
	_edit(row,"切换帝江盲转","blind")
	_heading("跳卷与直达")
	row = _row()
	var acts := ["卷1·南山","卷2·西山","卷3·北冥","卷4·大荒"]
	for i in acts.size():
		_nav.append(_button(row,acts[i],_jump.bind("map",i+1),"secondary"))
	row = _row()
	_enemy = _selector(row,false)
	_nav.append(_button(row,"开战（播完整开场）",_jump.bind("battle"),"primary"))
	for i in PAGES.size():
		if i%3 == 0: row = _row()
		var page: String = PAGES.keys()[i]
		_nav.append(_button(row,PAGES[page],_jump.bind(page)))

func _run() -> Dictionary:
	var scene := get_tree().current_scene
	if scene is OverworldScene: return {}
	if scene is BattleScene or scene is JourneyScene: return scene.journey
	return SaveManager.current_run

func _busy() -> bool:
	var scene := get_tree().current_scene
	return SceneRouter._busy or scene is OverworldScene or (scene is BattleScene and scene.director.busy) or (scene is JourneyScene and scene._busy)

func _process(_delta: float) -> void:
	_sync()

func _sync(force := false) -> void:
	var scene := get_tree().current_scene
	var battle := scene as BattleScene
	var run := _run()
	var state: Dictionary = battle.state if battle else run.get("battle",{})
	var busy := _busy()
	var active: bool = battle and state.get("phase") in ["initial","modify"]
	var place := "主屏"
	if battle: place = "战斗 · %s　　第 %d 回合" % [DataDB.enemies[state.enemyId].name,state.turn]
	elif scene is OverworldScene: place = "大荒游历"
	elif scene is JourneyScene: place = PAGES.get(run.scene,"纪年终卷" if run.scene=="ending" else "山海行旅图")
	elif scene is CodexScene: place = "山海图鉴"
	elif scene is TrialsScene: place = "问道试炼"
	elif scene is RootsScene: place = "命星工坊"
	_status.text = place+("　·　结算中" if busy else ("　·　可跳卷或选择敌人" if state.is_empty() else "　·　卷 %d" % run.get("act",1)))
	if scene is OverworldScene: _status.text = "大荒游历　·　请由地图进入测试战"
	_enemy_status.text = "敌方与战斗　　气血 %d / %d　　护盾 %d" % [state.enemyHp,state.enemyMaxHp,state.enemyShield] if battle else "敌方与战斗　·　开战后可用"
	var overworld := bool(state.get("overworld", false))
	for button in _nav: button.disabled = busy or overworld
	for button in _edits:
		var key: String = button.get_meta("field")
		button.disabled = busy or state.is_empty() or (key in BATTLE_ONLY and not active) \
			or (overworld and (not active or key in ["wing", "aura", "gold"]))
	_hp.editable = not state.is_empty() and not busy
	_cap.editable = _hp.editable
	var health := Vector2i(state.get("hp",1),state.get("maxHp",1))
	if force or health != _last_hp:
		_hp.value = health.x
		_cap.value = health.y
		_last_hp = health
	for key in _values:
		var field: Array = _values[key]
		var value = state.get(key,"—")
		if key == "gold": value = run.get("gold",0)
		if key == "attack": value = state.get("spell",{}).get("attack",0)
		field[0].text = field[1] if key=="permAttackBonus" else "%s  %s" % [field[1],value]

func _change(key: String, amount: int) -> void:
	if _busy(): return
	var scene := get_tree().current_scene
	var battle := scene as BattleScene
	if not battle and key in BATTLE_ONLY: return
	var run := _run()
	if battle and run.is_empty():
		run = _campaign()
		run.battle = battle.state
		run.scene = "battle"
		battle.journey = run
	if not run.has("battle"): return
	var enter := not battle and key in ["recipe","sever","blind"]
	var opening := {}
	if enter:
		run = _campaign()
		var foe: String = {"sever":"xingtian","blind":"dijiang"}.get(key,run.battle.enemyId)
		JourneyScene.start_battle(run,foe)
		opening = run.battle.duplicate(true)
	var state: Dictionary = battle.state if battle else run.battle
	if battle and (battle.boss_drama.visible or battle.boss_fx.visible):
		battle.boss_drama._dismiss(true)
		battle.boss_fx.skip()
	if key == "intro":
		toggle()
		if battle.settings_panel.visible: battle.settings_panel._close()
		battle._close_modal()
		battle.boss_fx.play_intro(state.enemyId,state)
		return
	if key == "restart":
		state = battle.turn_start.duplicate(true)
		battle.director.card_fx.gather_kind = ""
		battle._close_modal()
	elif key == "win":
		if not state.get("overworld", false):
			run = _campaign()
			battle.journey = run
		state.enemyHp = 0
		state.phase = "won"
		state.captive = {}
		state.swallowed = 0
		ShanhaiSetup.clear_reels(state.reels)
	else:
		_adjust(run,state,key,amount,battle!=null)
	run.battle = state
	if enter:
		_go(run,false,opening)
		return
	if battle:
		battle.journey["battle"] = state
		battle._lethal_confirmed = false
		battle._refresh_all(state)
		if state.get("overworld", false):
			if key == "win":
				toggle()
				battle._on_playback_finished(state)
			return
		if key=="win":
			toggle()
			SaveManager.record_strike(0,"",state.enemyId,true)
			battle.claim_rewards()
			return
	elif scene is JourneyScene:
		scene._render_current()
	SaveManager.current_run = run
	SaveManager.save_all()
	_sync(true)

func _adjust(run: Dictionary, state: Dictionary, key: String, amount: int, in_battle: bool) -> void:
	match key:
		"apply":
			for field in [_hp,_cap]:
				if field.get_line_edit().has_focus():
					field.apply()
					field.get_line_edit().release_focus()
			state.maxHp = int(_cap.value)
			state.hp = mini(int(_hp.value),state.maxHp)
		"heal":
			state.hp = mini(state.hp+amount,state.maxHp) if amount else state.maxHp
		"max":
			state.maxHp = 9999
			state.hp = 9999
		"shield": state.shield = state.shield+amount if amount else 0
		"attack": state.spell.attack += amount
		"permAttackBonus":
			for reel in state.reels:
				if reel.unlocked:
					for slot in reel.slots: slot.permAttackBonus = slot.get("permAttackBonus",0)+amount
		"bonusMult": state.bonusMult += amount
		"reset":
			state.spell.attack = 0
			state.bonusMult = 0.
		"energy","spinsLeft","freeLocks":
			state[key] = 99 if amount==99 else state[key]+amount
			if not in_battle:
				if not run.has("debug_resources"): run.debug_resources = {}
				run.debug_resources[key] = state[key]
		"gold": run.gold += amount
		"enemyHp": _one_hit(state)
		"half": state.enemyHp = roundi(state.enemyMaxHp*.5)
		"enemyShield": state.enemyShield = 0
		"wing","aura": JourneyScene._enable_axis(state.reels,key)
		"recipe": _equip(state,_recipe.get_selected_metadata())
		"sever": state.reels[0].brokenTurns = 2 if not in_battle or not state.reels[0].brokenTurns else 0
		"blind":
			var blind := not bool(state.reels[0].blinded)
			for reel in state.reels: reel.blinded = blind

# Crossing a scripted health floor without advancing its phase would leave a 1 HP foe invulnerable.
func _one_hit(state: Dictionary) -> void:
	state.enemyHp = 1
	state.enemyShield = 0
	if state.enemyId == "xingtian": state.stage = 2
	if state.enemyId == "chaos":
		while ShanhaiResolution.phase_floor(state) > 0: state.stage += 1
		if not state.shadow: state.shadow = state.reels.duplicate(true)
	if state.get("campaign",false) and state.enemyId=="gonggong" and state.turn==1:
		state.turn = 2
		state.reversed = true
	ShanhaiSetup.set_intent(state)

func _equip(state: Dictionary, id: String) -> void:
	JourneyScene._enable_axis(state.reels,"tail")
	for reel in state.reels:
		reel.blinded = false
		if reel.axis not in ShanhaiEvaluator.CORE_AXES: continue
		var accepted: Array = DataDB.recipes[id].requiredPartIds[reel.axis]
		var index: int = reel.slots.find_custom(func(slot):
			return not slot.get("tempDisabledTurns",0) and (slot.partId in accepted or DataDB.parts[slot.partId].get("parentId","") in accepted))
		if index < 0:
			index = reel.slots.size()
			reel.slots.append(ShanhaiSetup.make_slot("debug-%s-%d" % [reel.axis,index],accepted[0]))
		reel.currentIndex = index
		reel.brokenTurns = 0
		reel.tempWildThisTurn = false
	# Preview also resolves the fox's pending charm. Pin its target so the selected recipe survives.
	if state.enemyId=="fox": state.reels[ShanhaiClash.fox_move(state).reel].locked = true
	state.phase = "modify"

func _campaign() -> Dictionary:
	var run := _run()
	if run.get("mode")=="campaign": return run
	var fresh := ShanhaiJourney.create_journey({"mode":"campaign","seed":2026})
	for key in ["battle","gold","wins"]:
		if run.has(key): fresh[key] = run[key]
	return fresh

func _jump(page: String, act := 0) -> void:
	if _busy(): return
	var run := _campaign()
	run.scene = page
	if page=="map":
		run.act = act
		run.step = 0
		run.map = ShanhaiJourney.generate_act_map(run.initialSeed,act)
		JourneyScene._ensure_act_reels(run)
	elif page=="battle":
		JourneyScene.start_battle(run,_enemy.get_selected_metadata())
	elif page=="reward":
		run.rewards = ShanhaiJourney.roll_rewards(run)
	_go(run,page=="battle")

func _go(run: Dictionary, intro: bool, opening := {}) -> void:
	toggle()
	SaveManager.current_run = run
	SaveManager.save_all()
	var path := "res://scenes/battle/battle_scene.tscn" if run.scene=="battle" else "res://scenes/journey/journey_scene.tscn"
	var payload := {"journey":run,"skip_intro":not intro,"debug_intro":intro}
	if opening: payload.turn_start = opening
	SceneRouter.goto_scene(path,payload)
