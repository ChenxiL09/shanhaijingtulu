class_name BossDrama
extends CanvasLayer

signal finished

const BOSS_RULE_TAGS := {
	"xingtian":"开局断首两回合 · 躯轴基础攻防×2",
	"taotie":"连锁同槽两回被吞 · 累计250伤夺回",
	"qiongqi":"纯血祥瑞添敌盾40% · 杂交诡异伤×1.8",
	"luwu":"奉律眩晕敌方 · 游历第三张牌起敌盾+18",
	"gonggong":"第二回合起逆序结算 · 象→首",
	"zhuyin":"转轮换昼夜 · 昼伤×1.5无盾，夜伤减半双盾",
	"chaos":"闭窍古方减半 · 开镜记旧方，双克破镜",
	"dijiang":"偶数回合妖雾遮轮 · 可辨五行微光",
	"fox":"魅惑拨动一格 · 锁住标记轴可免",
	"gudiao":"偶数回合腐骨入躯 · 双土可阻",
	"gudiaoElite":"偶数回合腐骨入躯 · 双土可阻",
	"fei":"未克制则腐骨入躯 · 水克赤瘴，木克疫土",
	"qiongqi_boss":"纯血添敌盾 · 杂交伤 ×1.8 · 锁轴定风",
	"taotie_boss":"同槽连锁两回被吞 · 累伤 250 夺回",
	"kuiniu_boss":"锁翼御雷 · 相生消鼓 · 真灵破阵",
	"xiangliu_boss":"九台镇毒 · 断首反伤 · 锁象护身",
	"yinglong_boss":"旱霆交替 · 水木相生或锁象破招",
	"zhulong_boss":"转轮易昼夜 · 冬冻施符或锁轴可解",
	"fei_boss":"水克止竭 · 半血施疫，净泉缓其势",
}

var _root: Control
var _dim: ColorRect
var _slash_bar: ColorRect
var _portrait: TextureRect
var _title_lbl: Label
var _verse_lbl: Label
var _tag_lbl: Label
var _rule_badge: Label
var _timeline: Tween
var skipped := false
var _actor: EnemyRig

func _ready() -> void:
	layer = 95
	visible = false
	set_process_input(false)

func _build() -> void:
	_root = Control.new()
	_root.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_root.mouse_filter = Control.MOUSE_FILTER_STOP
	add_child(_root)

	_dim = ColorRect.new()
	_dim.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_dim.color = Color(0.03, 0.035, 0.05, 0.72)
	_dim.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_root.add_child(_dim)

	_slash_bar = ColorRect.new()
	_slash_bar.position = Vector2(-100, 310)
	_slash_bar.size = Vector2(2120, 390)
	_slash_bar.rotation = -0.045
	var lacquer := ShaderMaterial.new()
	lacquer.shader = preload("res://shaders/ink_panel.gdshader")
	lacquer.set_shader_parameter("extent",_slash_bar.size)
	lacquer.set_shader_parameter("base",Color("#302122F7"))
	_slash_bar.material = lacquer
	_slash_bar.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_root.add_child(_slash_bar)

	var top_rule := ColorRect.new()
	top_rule.position = Vector2(0, 0)
	top_rule.size = Vector2(2120, 8)
	top_rule.color = InkTheme.CINNABAR
	_slash_bar.add_child(top_rule)

	var bot_rule := ColorRect.new()
	bot_rule.position = Vector2(0, 382)
	bot_rule.size = Vector2(2120, 8)
	bot_rule.color = InkTheme.AMBER
	_slash_bar.add_child(bot_rule)

	_portrait = TextureRect.new()
	_portrait.position = Vector2(1140, 220)
	_portrait.size = Vector2(560, 520)
	_portrait.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	_portrait.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	_portrait.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_root.add_child(_portrait)

	_tag_lbl = InkTheme.label_at(_slash_bar,Rect2(334,31,820,44),"",26,InkTheme.AMBER_HI,"serif",4)
	_title_lbl = InkTheme.label_at(_slash_bar,Rect2(330,74,820,132),"",104,InkTheme.IVORY,"brush",9)
	_verse_lbl = InkTheme.label_at(_slash_bar,Rect2(335,211,888,70),"",28,InkTheme.PAPER_WARM,"serif",3)
	_verse_lbl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	for line in [_title_lbl,_tag_lbl,_verse_lbl]: line.horizontal_alignment = HORIZONTAL_ALIGNMENT_LEFT
	_rule_badge = InkTheme.label_at(_slash_bar,Rect2(334,299,770,60),"",25,InkTheme.IVORY,"bold",3)
	_rule_badge.add_theme_stylebox_override("normal",InkTheme.box(InkTheme.CINNABAR_DEEP,InkTheme.GILT,3,9,4))
	InkTheme.label_at(_root,Rect2(1380,744,390,42),"点击 / 空格 / Esc 跳过",19,InkTheme.PAPER_WARM,"serif",3)

static func verse(enemy_id: String, cue: String) -> String:
	var entry = DataDB.boss_verses.get(enemy_id)
	if entry is Dictionary:
		for key in [cue, "phase2" if cue == "shift" else "intro", "open"]:
			if entry.get(key): return str(entry[key])
	elif entry is Array and not entry.is_empty():
		return str(entry[mini(["enter","shift","fall"].find(cue),entry.size()-1)])
	elif entry is String and entry != "": return entry
	return str(DataDB.enemies.get(enemy_id,{}).get("description",""))

static func is_skip(ev: InputEvent) -> bool:
	return (ev is InputEventMouseButton and ev.pressed and ev.button_index in [MOUSE_BUTTON_LEFT,MOUSE_BUTTON_RIGHT]) \
		or (ev is InputEventScreenTouch and ev.pressed) \
		or (ev is InputEventKey and ev.pressed and not ev.echo and ev.keycode in [KEY_ESCAPE,KEY_SPACE])

func show_boss(enemy_id: String, phase_two: bool = false, auto_dur: float = 2.0, actor: EnemyRig = null, final_phase := false) -> void:
	var edef: Dictionary = DataDB.enemies.get(enemy_id, {})
	if edef.is_empty():
		finished.emit()
		return
	if not _root: _build()
	if _timeline: _timeline.kill()
	_actor = actor
	skipped = false
	_portrait.texture = DataDB.enemy_texture(enemy_id)
	_title_lbl.text = str(edef.get("name", enemy_id))
	_tag_lbl.text = "二阶苏醒 · 禁忌显形" if phase_two else ("大荒巨凶 · 卷终强敌" if str(edef.get("rank", "")) == "boss" else "山海异兽 · 拦路强敌")
	if enemy_id == "fei_boss":
		_tag_lbl.text = "太山疫主　·　二阶苏醒" if phase_two else "东山经　·　太山疫主"
		_title_lbl.text = "天下大疫" if phase_two else "蜚 · 行水则竭"
	if enemy_id in ShanhaiBosses.REGIONAL:
		_tag_lbl.text = edef.name + "　·　二阶苏醒" if phase_two else "镇域巨凶　·　" + edef.title
		_title_lbl.text = edef.shiftTitle if phase_two else edef.name
	if final_phase and edef.has("finalTitle"):
		_tag_lbl.text = edef.name + "　·　三阶显圣"
		_title_lbl.text = edef.finalTitle
	_verse_lbl.text = verse(enemy_id,"final" if final_phase else "shift" if phase_two else "enter")
	_rule_badge.text = BOSS_RULE_TAGS.get(enemy_id,"")
	_rule_badge.visible = not _rule_badge.text.is_empty()

	visible = true
	set_process_input(true)
	_root.modulate.a = 0.0
	_slash_bar.position.x = -380.0 if auto_dur > .6 else -100.
	_portrait.position.x = 1480.0
	_portrait.scale = Vector2.ONE
	var tw := create_tween()
	_timeline = tw
	tw.set_speed_scale(maxf(1.,.65/maxf(.05,auto_dur)))
	tw.set_parallel(true)
	if actor and actor._layered:
		_portrait.pivot_offset = _portrait.size*.5
		_portrait.scale = Vector2.ONE*.78
		tw.tween_property(_portrait,"scale",Vector2.ONE,.38).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	tw.tween_property(_root, "modulate:a", 1.0, 0.16)
	tw.tween_property(_slash_bar, "position:x", -100.0, 0.24).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_OUT)
	tw.tween_property(_portrait, "position:x", 1140.0, 0.28).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)

	tw.tween_interval(maxf(.45,auto_dur-.16))
	tw.chain().tween_property(_root,"modulate:a",0.,.16)
	tw.chain().tween_callback(_dismiss)

func _input(ev: InputEvent) -> void:
	if not visible or SceneRouter.debug_panel.captures(ev): return
	get_viewport().set_input_as_handled()
	if is_skip(ev): _dismiss(true)

func _dismiss(by_input := false) -> void:
	if not visible: return
	skipped = by_input
	if _timeline: _timeline.kill()
	visible = false
	set_process_input(false)
	if not skipped and is_instance_valid(_actor): _actor.trigger_roar()
	finished.emit()
