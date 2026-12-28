class_name OverworldHUD
extends CanvasLayer

signal action(key: String)
const PAPER := Color("E8DEC6")
const GOLD := Color("D6AD67")
const INK := Color("171914")
var settings := SettingsPanel.new()
var modal: ColorRect
var date: Label
var stats: Label
var hp: Label
var health: ColorRect
var hint: Label
var interact: Button
var quality: Button
var unread: Label
var compass := Node2D.new()
var _timer := 0.0
var _world: Dictionary

func _button(parent: Node, rect: Rect2, title: String, key: String, style := "dark") -> Button:
	var b := Button.new()
	b.position = rect.position
	b.size = rect.size
	b.text = title
	InkTheme.style_button(b,style,20)
	if style == "dark":
		b.add_theme_stylebox_override("normal",StyleBoxEmpty.new())
		b.add_theme_constant_override("outline_size",0)
		b.add_theme_color_override("font_color",PAPER)
	b.pressed.connect(func(): action.emit(key))
	parent.add_child(b)
	return b

func setup(world: Dictionary, region: Dictionary) -> void:
	_world = world
	layer = 10
	add_child(settings)
	settings.graphics_changed.connect(func(): action.emit("graphics"))
	var top := InkTheme.lacquer(self,Rect2(-5,-5,1930,104),Color("181913f5"))
	InkTheme.label_at(top,Rect2(18,3,235,94),region.name,46,PAPER,"brush")
	date = InkTheme.label_at(top,Rect2(253,10,255,80),"",23,GOLD)
	InkTheme.lacquer(top,Rect2(520,37,260,35),Color("382c20"))
	health = ColorRect.new()
	health.color = Color("8F3A26")
	health.position = Vector2(525,41)
	health.mouse_filter = Control.MOUSE_FILTER_IGNORE
	top.add_child(health)
	hp = InkTheme.label_at(top,Rect2(521,26,259,54),"",20,PAPER,"serif",3)
	stats = InkTheme.label_at(top,Rect2(794,10,345,80),"",23,PAPER)
	var x := 1158
	for entry in [["堪舆  K","scan",130],["全图  M","map",136],["配装  B","build",133],["山海志  J","journal",157],["设置  Esc","settings",161]]:
		_button(top,Rect2(x,24,entry[2],58),entry[0],entry[1],"primary" if entry[1]=="scan" else "dark")
		x += int(entry[2])+8
	InkTheme.lacquer(self,Rect2(-6,1003,1932,84),Color("191812f5"))
	hint = InkTheme.label_at(self,Rect2(24,1011,765,60),"",21,PAPER)
	hint.horizontal_alignment = HORIZONTAL_ALIGNMENT_LEFT
	_button(self,Rect2(788,1013,154,54),"传书  L","mail")
	unread = InkTheme.label_at(self,Rect2(907,1009,32,32),"●",21,Color("F15B3B"))
	quality = _button(self,Rect2(952,1013,168,54),"画质 · 中","quality")
	var drill := OS.is_debug_build() and SaveManager.test_no_save
	_button(self,Rect2(1135,1013,253,54),"进入 M0 开放世界测试战" if drill else "造化轮 · 试阵","battle" if drill else "practice","secondary")
	_button(self,Rect2(1402,1013,171,54),"与夫诸切磋","spar")
	_button(self,Rect2(1587,1013,150,54),"归位  R","reset")
	_button(self,Rect2(1751,1013,150,54),"存档归卷","leave")
	interact = _button(self,Rect2(807,848,306,60),"","interact","primary")
	compass.position = Vector2(1818,209)
	add_child(compass)
	compass.draw.connect(_draw_compass)
	compass.queue_redraw()
	refresh()

func _draw_compass() -> void:
	var c := compass
	c.draw_texture_rect(PlayerOverworldBeast.HALO, Rect2(-71,-71,142,142),false)
	c.draw_colored_polygon(PackedVector2Array([Vector2(-9,3),Vector2(0,-31),Vector2(9,3)]),Color("B83423"))
	c.draw_colored_polygon(PackedVector2Array([Vector2(-9,3),Vector2(0,31),Vector2(9,3)]),PAPER)
	c.draw_rect(Rect2(-3,-3,6,6),GOLD)
	for i in 4:
		c.draw_string(InkTheme.font_serif_bold(),Vector2.UP.rotated(i*PI/2)*43+Vector2(-10,7),"北东南西"[i],HORIZONTAL_ALIGNMENT_LEFT,-1,19,PAPER)

func refresh() -> void:
	var w := _world
	unread.visible = w.has("simulation") and ShanhaiWorldSim.unread(w)
	var index := (int(w.month)-1)*2+int(w.day>=16)
	date.text = "%d年 %d月%d日  ·  %s" % [w.year,w.month,w.day,ShanhaiWorldState.TERMS[index]]
	var info := ShanhaiWorldRegions.season(w)
	if info:
		date.text = "%d月%d日 · %s · %s"%[w.month,w.day,ShanhaiWorldState.TERMS[index],info]
		date.add_theme_font_size_override("font_size",20)
	var cap := ShanhaiWorldState.effective_max_hp(w)
	health.size = Vector2(250.0*float(w.hp)/cap,27)
	hp.text = "气运 %d / %d" % [w.hp,cap]
	if w.injuryDaysLeft: hp.text += "  伤 %d日" % w.injuryDaysLeft
	stats.text = "兽阶 %d    妖丹 %d    悟点 %d" % [w.realmTier,w.gold,w.insight]

func message(text: String, duration := 2.6) -> void:
	hint.text = text
	_timer = duration

func update_hint(delta: float, text: String) -> void:
	_timer -= delta
	if _timer > 0: return
	hint.text = text if text else "点击寻路  ·  WASD 移动  ·  Q / E 或右键旋转  ·  滚轮缩放  ·  中键平移"

func close() -> void:
	if modal:
		modal.hide()
		modal.queue_free()
		modal = null
