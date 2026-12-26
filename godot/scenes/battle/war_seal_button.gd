class_name WarSealButton
extends Button

var caption := "出击"
var empowered := false
var _angle := 0.0
var _lift := 0.0
var _burst := 1.0
var _seal := InkTheme.fitting(0)
var _ring := InkTheme.fitting(1)
var _base: InkSpriteStack
var _view := Vector2.ZERO
var _strength := 0.0
var _profile: Dictionary

func set_depth_quality(level: int) -> void:
	reset_depth_pose()
	if level == InkDepth.Quality.OFF:
		if _base: _base.free()
		_base = null
		return
	_profile = DataDB.depth_profile("machine", "bronze")
	if not _base:
		_base = InkSpriteStack.new()
		_base.show_behind_parent = true
		add_child(_base)
	_strength = _profile.strength[level-1]
	_base.configure(DataDB.depth_texture(_profile.atlas), _profile, "seal", level)
	_base.position = size * .5 + Vector2(0, _profile.sealLift)

func set_view_angles(yaw: float, pitch: float) -> void:
	if not _base: return
	_view = InkDepth.project(1, yaw, pitch, _strength)
	_base.set_projection(_view)

func reset_depth_pose() -> void:
	_view = Vector2.ZERO
	if _base: _base.reset_depth_pose()

func _ready() -> void:
	focus_mode = FOCUS_NONE
	mouse_default_cursor_shape = CURSOR_POINTING_HAND
	for mode in ["normal","hover","pressed","disabled","focus","hover_pressed"]:
		add_theme_stylebox_override(mode,StyleBoxEmpty.new())
	button_down.connect(func(): _burst = 0.0)

func _has_point(point: Vector2) -> bool:
	return point.distance_to(size*.5) < 109

func _process(delta: float) -> void:
	if not disabled: _angle += delta * (.24 if empowered else .085)
	_lift = lerpf(_lift,6.0 if button_pressed else (-5.0 if is_hovered() and not disabled else 0.0),minf(1.0,delta*32.0))
	if _base:
		_base.position.y = size.y * .5 + _profile.sealLift + _lift * _profile.sealTravel
		_base.modulate = Color("#807B6D") if disabled else Color.WHITE
	_burst += delta
	queue_redraw()

func _draw() -> void:
	var o := size*.5
	var gold := Color("#FFBF60") if empowered else InkTheme.GILT
	var hue := Color("#807B6D") if disabled else Color.WHITE
	draw_circle(o+Vector2(3,7),104,Color("#0C0C0DCC"),true,-1,true)
	o.y += _lift
	if _base: o += _view * (_profile.sealZ - _lift)
	for k in 5:
		draw_arc(o,103+k*2+maxf(0,5+_lift),0,TAU,96,Color(gold,.12-k*.021 if not disabled else 0.0),2,true)
	draw_set_transform(o,_angle)
	draw_texture_rect(_ring,Rect2(-106,-106,212,212),false,hue)
	if empowered and not disabled:
		for k in 4:
			var a := k*PI*.5+_angle*4
			for j in 14:
				draw_arc(Vector2.ZERO,103,a-j*.045,a-j*.045+.05,3,Color(gold,1.-j*.07),2.8,true)
			draw_circle(Vector2.from_angle(a)*103,3.1,InkTheme.IVORY)
	draw_set_transform(o,0)
	draw_texture_rect(_seal,Rect2(-82,-78,164,164),false,Color("#472615"))
	draw_texture_rect(_seal,Rect2(-82,-82,164,164),false,hue)
	var font := InkTheme.font_brush()
	var pos := Vector2(-62,18)
	draw_string_outline(font,pos+Vector2(1,3),caption,HORIZONTAL_ALIGNMENT_CENTER,124,54,8,Color("#48180F"))
	draw_string(font,pos,caption,HORIZONTAL_ALIGNMENT_CENTER,124,54,InkTheme.IVORY*hue)
	if _burst < .38:
		var u := _burst/.38
		for k in 22:
			var dir := Vector2.from_angle(k*2.4)
			var at := dir*(68+u*(50+k%6*9))+Vector2(0,u*u*22)
			draw_colored_polygon(PackedVector2Array([at,at-dir*18+dir.orthogonal()*3,at-dir*13]),Color(gold if k%3 else InkTheme.CINNABAR,1.-u))
