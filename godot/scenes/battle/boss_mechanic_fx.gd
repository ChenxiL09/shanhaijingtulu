class_name BossMechanicFx
extends Node2D

## One interruptible clock for the actor, projected cabinet and ink strokes.
signal finished

const CONTACT := .48
const RAISE := .30
const SEVER := "断首 · 首轴停算（躯轴攻防×2）"
const INK := InkTheme.INK_CORE
const GOLD := InkTheme.AMBER_HI
const BRIGHT_BRONZE := Color("#F9B955")
const PAPER := InkTheme.PAPER_WARM
const RED := InkTheme.CINNABAR
var actor: EnemyRig
var machine: SlotMachine
var cam: CameraRig
var vfx: InkVfxCanvas
var _skipped := false
var _quick := false
var _hit := false
var _enemy := ""
var _cue := ""
var _caption := ""
var _state: Dictionary
var _time := 0.
var _duration := 1.
var _rate := 1.
var _axis := 0
var _target := Vector2.ZERO
var _impact := ColorRect.new()
var _impact_frames := 0
var _seal_skin := InkTheme.box(InkTheme.CINNABAR_DEEP,InkTheme.GILT,3,9,5)

func _ready() -> void:
	_impact.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_impact.size = Vector2(1920,1080)
	_impact.material = ShaderMaterial.new()
	_impact.material.shader = preload("res://shaders/ink_impact_frame.gdshader")
	add_child(_impact)
	_impact.hide()
	hide()
	set_process(false)
	set_process_input(false)

func is_quick(speed: float) -> bool:
	return SaveManager.prefs.simple or speed >= 3. or not vfx.quality or not actor._quality

func play_intro(enemy_id: String, state: Dictionary, instant := false) -> void:
	if enemy_id not in BossDrama.BOSS_RULE_TAGS: return
	await play_cue(enemy_id,state,"intro",float(SaveManager.prefs.speed),-1,instant)

# These changes do not all have a seal event. Only react to the reducer's actual result.
func play_turn(before: Dictionary, after: Dictionary, rate: float) -> void:
	var id: String = after.enemyId
	match id:
		"xingtian":
			var was: bool = before.reels[0].brokenTurns > 0
			if was != (after.reels[0].brokenTurns > 0):
				await play_cue(id,after,"repair" if was else "sever",rate)
		"dijiang":
			if not before.reels[0].blinded and after.reels[0].blinded:
				await play_cue(id,after,"blind",rate)
		"gudiao","gudiaoElite","fei":
			var slots: Array = after.reels[1].slots
			if slots.size() > before.reels[1].slots.size() and slots[-1].partId == "rot":
				await play_cue(id,after,"rot",rate)

func play_cue(enemy_id: String, state: Dictionary, cue: String, rate: float, axis := -1, instant := false) -> void:
	if visible: skip()
	_enemy = enemy_id
	_cue = cue
	_state = state
	_skipped = instant
	_quick = is_quick(rate)
	_rate = 1. if _quick else maxf(.5,rate)
	_hit = false
	_time = 0.
	if instant:
		_finish()
		return
	var config: Dictionary = DataDB.depth_visuals.get("bossIntro",{})
	_duration = config.get("turn",.66)
	if cue == "intro":
		_duration = config.get("sever",1.58) if enemy_id == "xingtian" else config.get("action",1.32)
		if vfx.quality == InkDepth.Quality.LOW: _duration *= .7
	elif cue == "armor": _duration = 1.02
	if _quick: _duration = minf(.5,config.get("quick",.42)) if cue == "intro" else .15
	_axis = maxi(0,axis)
	if enemy_id == "fox" and axis < 0: _axis = ShanhaiClash.fox_move(state).reel
	if enemy_id in ["gudiao","gudiaoElite","fei"]: _axis = 1
	_target = vfx.ui_point(machine.get_reel_window_center_world(_axis))
	if cue == "armor": _target = InkDepth.between(actor,self,Vector2(-145,-5))
	_caption = _title()
	show()
	set_process(true)
	set_process_input(true)
	if not _quick:
		if enemy_id == "xingtian" and cue == "intro": machine.set_axis_damaged(0,false,false)
		if enemy_id == "dijiang": machine.sweep_veil(0.,false)
		AudioDirector.play_sfx("wind" if enemy_id in ["xingtian","dijiang","gudiao","gudiaoElite"] else "cast_"+_element(),1.,.02,-3.)
	_process(0.)
	await finished

func _title() -> String:
	match _cue:
		"armor": return "干戚震地 · 披甲八十"
		"repair": return "断链崩解 · 首轴重铸"
		"reverse": return "逆序结算（象→首）"
		"law": return "奉律 · 陆吾眩晕，承伤翻倍"
		"mirror": return "双镜 · 择强而映" if _state.stage == 3 else "七窍开 · 古镜照形"
		"charm": return "魅惑 · 拨%s轴一格" % DataDB.axis_names[_state.reels[_axis].axis]
		"rot": return "腐骨入躯 · " + ("克制可阻" if _enemy == "fei" else "双土可阻")
		"verdict": return "惩善 · 敌盾+40%" if machine._verdict == "善" else "扬恶 · 承伤×1.8"
	if _enemy == "xingtian": return SEVER
	return BossDrama.BOSS_RULE_TAGS.get(_enemy,"")

func _element() -> String:
	match _enemy:
		"taotie","chaos": return "taotie"
		"fox": return "fox"
		"gonggong","dijiang": return "water"
		"zhuyin","fei": return "fire"
	return "metal"

func _input(ev: InputEvent) -> void:
	if not visible: return
	get_viewport().set_input_as_handled()
	if BossDrama.is_skip(ev): skip()

func skip() -> void:
	if not visible: return
	_skipped = true
	_finish()

func _finish() -> void:
	set_process(false)
	set_process_input(false)
	hide()
	_impact.hide()
	_impact_frames = 0
	actor.set_mechanic_pose()
	if _cue == "charm":
		machine.show_landing(_axis,int(_state.reels[_axis].currentIndex))
	if _enemy == "taotie":
		actor.set_jaw_open(0.)
		machine._alarm = 0.
	if _cue == "armor":
		if actor.shield_amount() != _state.enemyShield: actor.set_shield(_state.enemyShield)
	elif _enemy == "xingtian":
		machine.set_axis_damaged(0,_state.reels[0].brokenTurns > 0,false)
	if _enemy == "dijiang":
		machine.sweep_veil(-1.,false,_state.reels)
	machine._front.queue_redraw()
	if _skipped or _cue == "intro": cam.settle()
	_state = {}
	finished.emit()

func _process(dt: float) -> void:
	if not visible: return
	if _impact_frames > 0:
		_impact_frames -= 1
		_impact.visible = _impact_frames > 0
		_impact.material.set_shader_parameter("frame",1.)
	_time = minf(1.,_time+dt*_rate/_duration)
	if not _quick:
		_pose()
		if _time >= (.26 if _cue == "repair" else CONTACT) and not _hit: _contact()
	if _time >= 1. and not _impact_frames: _finish()
	else:
		self_modulate.a = 1.-smoothstep(.84,1.,_time)
		queue_redraw()

func _pose() -> void:
	var t := _time
	var drive := smoothstep(0.,.35,t)*(1.-smoothstep(.55,1.,t))
	var leap := sin(PI*t)
	var low := vfx.quality == InkDepth.Quality.LOW
	if _cue == "repair": return
	if _enemy == "xingtian":
		var back := smoothstep(.60,.98,t)
		var aim := _target+Vector2(126,-177) if _cue != "armor" else InkDepth.between(actor,self,Vector2.ZERO)
		var offset := InkDepth.between(self,actor,aim)*smoothstep(.015,.31,t)*(1.-back)
		var height := 92.*sin(PI*minf(1.,t/.34))+78.*sin(back*PI)
		var wind := smoothstep(RAISE,.40,t)-smoothstep(.40,CONTACT,t)
		var pitch := .20*wind-.19*smoothstep(.4,CONTACT,t)*(1.-back)
		var flip := TAU*back if not low and _cue != "armor" else 0.
		actor.set_mechanic_pose(offset,height,1.+(.14 if low else .32)*drive,pitch,flip)
		return
	var move := Vector2.ZERO
	var lift := 0.
	var lean := 0.
	match _enemy:
		"dijiang":
			move = Vector2(-200,0)*drive
			lift = leap*(76.+12.*sin(t*TAU*4.))
			var sweep := smoothstep(.16,.59,t)
			machine.sweep_veil(0. if t > .68 and not _state.reels[0].blinded else sweep)
		"taotie":
			actor.set_jaw_open(drive)
			move = Vector2(-280,15)*drive
			machine._alarm = drive
		"qiongqi": move = Vector2(-534,28)*drive; lift = sin(t*TAU)*60.; lean = -.24*leap
		"luwu":
			lift = 44.*leap
			if _cue == "law": lean = .22*sin(t*31.)*leap
		"gonggong": move = Vector2(-230,0)*drive; lean = -.3*drive
		"zhuyin": lift = 48.*leap; lean = .09*sin(t*TAU)
		"chaos": move = Vector2(-178,0)*drive; lean = .18*sin(t*TAU)
		"fox":
			move = Vector2(-220,0)*drive
			lift = 87.*leap
			lean = -.16*leap
			if _cue == "charm":
				var dir := 1. if int(machine._state.turn)%2 else -1.
				for d in machine._drums:
					if d.index == _axis: machine._scroll(d,d.stop+dir*smoothstep(.25,.88,t),0.)
		"gudiao","gudiaoElite": move = Vector2(-265,42)*drive; lift = 63.*sin(t*TAU); lean = -.27*drive
		"fei": lean = .13*sin(t*TAU)
	var gain := .48 if low else 1.
	actor.set_mechanic_pose(move*gain,lift*gain,1.+.18*drive*gain,lean*gain)

func _contact() -> void:
	_hit = true
	match _enemy:
		"xingtian":
			if _cue == "repair":
				machine.set_axis_damaged(0,false,true)
				return
			if _cue == "armor": actor.set_shield(_state.enemyShield)
			else: machine.set_axis_damaged(0,true,true)
			if vfx.quality >= InkDepth.Quality.MEDIUM:
				_impact_frames = 2
				_impact.material.set_shader_parameter("frame",0.)
				_impact.material.set_shader_parameter("center",get_global_transform_with_canvas()*_target/get_viewport_rect().size)
				_impact.material.set_shader_parameter("canvas_size",get_viewport_rect().size)
				_impact.show()
				cam.add_trauma(.94,Vector2.DOWN)
				cam.punch_zoom(.045)
			if ResourceLoader.exists("res://assets/audio/sfx/impact_heavy.wav"):
				AudioDirector.play_sfx("impact_heavy")
			else:
				AudioDirector.play_sfx("land_heavy",.78,.01)
				AudioDirector.play_sfx("impact_metal",.92,.02,-1.)
		"luwu":
			if _cue == "law": AudioDirector.play_sfx("repel")
		"taotie": AudioDirector.play_sfx("devour",.89)
		"gonggong","chaos","qiongqi":
			if cam.effects_enabled: cam.add_trauma(.29)
			AudioDirector.play_sfx("impact_"+_element())
		"gudiao","gudiaoElite","fei":
			if _cue == "rot": AudioDirector.play_sfx("impact_earth")

func _draw() -> void:
	if not visible: return
	var t := _time
	var hit := clampf((t-CONTACT)/.48,0.,1.)
	var center := vfx.ui_point(actor.get_hit_center_world())
	if not _quick:
		match _enemy:
			"xingtian":
				if _cue != "repair": _axe(hit)
				if _hit: _shards(_target,hit,GOLD)
				if _cue == "armor" and _hit:
					for i in 3: draw_arc(center,116.+i*16.,-PI*.5-t,TAU*.7-t,60,Color(GOLD,1.-hit),7.-i*2.,true)
			"dijiang": _sweep(center,t)
			"gonggong": _flood(t)
			"taotie":
				var mouth := vfx.ui_point(actor.get_socket_world("mouth"))
				_vortex(mouth,leap_radius(t,145.),Color("#A563B5"))
				for d in machine._drums:
					var pin := _reel(d.index)+Vector2(0,135)
					_thread(pin,mouth,Color("#D14944"),t,9.)
					draw_arc(pin,58.+5.*sin(36.*t),0,TAU,36,Color(RED,.85),4.,true)
			"qiongqi": _judgement(t)
			"luwu": _decree(center,t,hit)
			"zhuyin": _eye(t)
			"chaos": _mirror(t,hit)
			"fox":
				_thread(center,_target,Color("#FA80B5"),t,16.)
			"gudiao","gudiaoElite","fei": _blight(center,t,hit)
	draw_set_transform(Vector2.ZERO)
	var reveal := 1. if _quick else smoothstep(.50,.60,t)
	if reveal > 0.:
		var scale_in := .8+.2*reveal+.09*sin(reveal*PI)
		var height := 236. if _enemy in ["xingtian","dijiang"] else 342.
		draw_set_transform(Vector2(960,height),-.035,Vector2(reveal*scale_in,scale_in))
		var width := maxf(420.,_caption.length()*29.+84.)
		draw_style_box(_seal_skin,Rect2(-width*.5,-35,width,70))
		draw_rect(Rect2(-width*.5+7,-28,width-14,56),Color(PAPER,.44),false,1.5)
		draw_string(InkTheme.font_serif_bold(),Vector2(-width*.5,10),_caption,HORIZONTAL_ALIGNMENT_CENTER,width,28,InkTheme.IVORY)

func _reel(axis: int) -> Vector2:
	return vfx.ui_point(machine.get_reel_window_center_world(axis))

func _axe(hit: float) -> void:
	var t := _time
	if t >= .76: return
	var hand := vfx.ui_point(actor.get_socket_world("weapon"))
	var wind := smoothstep(RAISE,.40,t)
	var slam := pow(smoothstep(.40,CONTACT,t),2.)
	var angle := lerpf(-2.18+.58*wind,hand.direction_to(_target).angle()-TAU,slam)
	var reach := lerpf(164.,hand.distance_to(_target)-42.,slam)
	var size := smoothstep(.06,.27,t)*(1.-smoothstep(.59,.76,t))
	if size <= .001: return
	if slam > .01:
		for k in 6:
			var radius := reach+22.-k*12.
			draw_arc(hand,radius,angle,angle+1.9*slam,36,Color(GOLD if k%3 else INK,(1.-hit)*.56),13.-k*1.8,true)
	draw_set_transform(hand,angle,Vector2.ONE*size)
	for k in 3:
		draw_line(Vector2(-78,-k*2),Vector2(reach+17.,-k*2),[INK,Color("#794526"),GOLD][k],[24.,15.,3.][k],true)
	for i in 9:
		var x := -55.+i*10.
		draw_line(Vector2(x,8),Vector2(x+9,-10),InkTheme.GILT,4.,true)
	draw_set_transform(hand+Vector2.from_angle(angle)*reach*size,angle,Vector2.ONE*size)
	var blade := PackedVector2Array([Vector2(-32,-98),Vector2(18,-76),Vector2(56,-90),Vector2(44,-41),
		Vector2(54,0),Vector2(43,42),Vector2(58,103),Vector2(12,90),Vector2(-39,65),Vector2(-67,23),
		Vector2(-18,33),Vector2(-7,4),Vector2(-25,-19),Vector2(-61,-7)])
	draw_colored_polygon(blade,Color("#473429"))
	blade.append(blade[0])
	draw_polyline(blade,INK,12.,true)
	draw_polyline(blade,InkTheme.GILT,5.,true)
	draw_polyline(blade.slice(2,8),PAPER,7.,true)
	draw_arc(Vector2(12,0),24,0,TAU,24,BRIGHT_BRONZE,5.,true)
	draw_circle(Vector2(12,0),12,RED)
	draw_set_transform(Vector2.ZERO)

func _shards(at: Vector2, p: float, hue: Color) -> void:
	var count := 30 if vfx.quality > 1 else 9
	for i in count:
		var v := Vector2.from_angle(i*2.4)*Vector2(1.,.76)
		var a := at+v*p*(144.+float(i%7)*38.)+Vector2(0,p*(220.*p-174.))
		var line := v*(12.+(i%4)*10.)
		var tip := line.orthogonal()*.115
		draw_colored_polygon(PackedVector2Array([a+tip,a+line,a-tip]),Color(hue if i%3 else INK,1.-p))
		draw_line(a,a+line*.75,Color(PAPER,1.-p),1.5,true)
	draw_arc(at,16.+210.*p,0,TAU,64,Color(hue,.77*(1.-p)),9.-8.*p,true)

func _thread(a: Vector2, b: Vector2, hue: Color, t: float, width: float) -> void:
	for i in 3:
		var bend := Vector2(96.*sin(t*9.+i),-123.+74.*i)
		var path := InkVfxCanvas.arc(a,b,a.lerp(b,.55)+bend)
		var cut := path.slice(0,maxi(2,ceili(smoothstep(.04,.49,t)*path.size())))
		draw_polyline(cut,Color(INK,.52),width+3.,true)
		draw_polyline(cut,Color(hue,.73),width,true)
		draw_polyline(cut,Color(PAPER,.8),1.5,true)

func _sweep(center: Vector2, t: float) -> void:
	var edge := lerpf(240.,1730.,smoothstep(.14,.64,t))
	for side in [-1.,1.]:
		for k in 4:
			var tip := center+Vector2(side*(153.+k*29.),-70.+85.*sin(25.*t+k*.23))
			draw_polyline(InkVfxCanvas.arc(center,tip,tip+Vector2(0,-80)),Color(GOLD,.65),6.-k,true)
	if t < .65:
		for k in 4:
			var path := InkVfxCanvas.arc(center,Vector2(edge,555.+k*36.),Vector2(edge-255.,142.+85.*k))
			draw_polyline(path,Color("#17232C",.78),69.-k*13.,true)
			draw_polyline(path,Color("#ADB9A3",.51),2.+k,true)
		for i in 24:
			var p := Vector2(edge-13.*i,606.+sin(i*1.71+t*15.)*56.)
			draw_circle(p,49.-i*1.8,Color("#16202A",.66))

func _flood(t: float) -> void:
	var crest := lerpf(1800.,135.,smoothstep(.08,.78,t))
	for k in 6:
		var wave := PackedVector2Array()
		for i in 40:
			var x := crest+36.*i
			var y := 473.+k*31.+sin(i*.6+t*17.+k*.75)*27.-exp(-i*.36)*174.
			wave.append(Vector2(x,y))
		draw_polyline(wave,Color("#102332",.83),53.,true)
		draw_polyline(wave,Color("#246579",.8),27.,true)
		draw_polyline(wave,Color("#C0E4DA",.82),5.,true)
		draw_arc(wave[0]+Vector2(24,34),42.+k*3.,-3.8,.6,32,Color(PAPER,.74),5.,true)
	for i in range(1,machine._drums.size()):
		var at := (_reel(i-1)+_reel(i))*.5
		var f := smoothstep(.31,.55,t)
		draw_set_transform(at,0.,Vector2(cos(PI*f),1.))
		var tip := PackedVector2Array([Vector2(-31,-23),Vector2(24,0),Vector2(-31,23)])
		draw_polyline(tip,INK,16.,true)
		draw_polyline(tip,GOLD,8.,true)
		draw_set_transform(Vector2.ZERO)
		if f > .28 and f < 1.: _shards(at,f,GOLD)

func _vortex(at: Vector2, radius: float, color: Color) -> void:
	draw_circle(at,radius*.61,Color("#191222",.88))
	for i in 9:
		var a := _time*9.+i*1.83
		var r := radius*(.28+i*.088)
		draw_arc(at,r,a,a+3.8,32,Color(INK,.83),radius*.14+1.,true)
		draw_arc(at,r+2.,a,a+2.8,28,Color(color,.82),4.,true)

func _judgement(t: float) -> void:
	var spread := smoothstep(.34,.68,t)
	for i in 2:
		var dir := i*2.-1.
		var at := Vector2(960+dir*(64.+spread*146.),212.-dir*spread*48.)
		var hue := PAPER if i else INK
		draw_circle(at,87.,hue)
		draw_arc(at,78.,.1,6.1,44,InkTheme.GILT,5.,true)
		draw_string(InkTheme.font_brush(),at+Vector2(-60,29),"恶" if i else "善",1,120,80,INK if i else PAPER)
	draw_line(Vector2(845,355),Vector2(1075,78),RED,13.*(1.-spread)+1.,true)
	draw_line(Vector2(827,385),Vector2(1084,57),GOLD,4.,true)

func _decree(center: Vector2, t: float, hit: float) -> void:
	var at := Vector2(913,lerpf(76.,230.,smoothstep(.0,.38,t)))
	for i in 9:
		var end := at+Vector2.from_angle(-PI*.93+i*.34+t*.7)*237.
		var path := InkVfxCanvas.arc(center,end,at+Vector2(0,130.*sin(i+t*6.)))
		draw_polyline(path,Color("#56381F",.79),19.,true)
		draw_polyline(path,Color(GOLD,.88),7.,true)
	if _cue == "law" and _hit:
		_shards(at,hit,GOLD)
		for i in 4:
			var p := center+Vector2(77.*sin(t*13.+i*PI*.5),-152.+14.*cos(t*13.+i*PI*.5))
			draw_line(p-Vector2(10,0),p+Vector2(10,0),GOLD,4.,true)
			draw_line(p-Vector2(0,12),p+Vector2(0,12),GOLD,4.,true)
		return
	draw_set_transform(at,-.11,Vector2(1.,.08+.92*smoothstep(.06,.42,t)))
	draw_style_box(_seal_skin,Rect2(-48,-102,96,204))
	draw_rect(Rect2(-39,-92,78,184),GOLD,false,2.)
	for i in 2: draw_string(InkTheme.font_brush(),Vector2(-40,-9+i*70),"天律"[i],1,80,61,PAPER)
	draw_set_transform(Vector2.ZERO)

func _eye(t: float) -> void:
	for i in 2:
		var hue := Color("#193351") if i else GOLD
		var x := 960.*i
		draw_rect(Rect2(x,0,960,444),Color(hue,.35))
		for k in 9:
			draw_line(Vector2(960,210),Vector2(x+115.*k,0 if i else 444),Color(hue,.44),6.+k,true)
	draw_set_transform(Vector2(960,203),-.07,Vector2(1.,.07+.93*absf(cos(PI*t))))
	var eye := PackedVector2Array([Vector2(-300,0),Vector2(-164,-76),Vector2(0,-94),Vector2(164,-76),Vector2(300,0),Vector2(156,80),Vector2(0,96),Vector2(-156,80)])
	draw_colored_polygon(eye,PAPER)
	eye.append(eye[0])
	draw_polyline(eye,INK,15.,true)
	draw_circle(Vector2.ZERO,91.,Color("#923528"))
	draw_arc(Vector2.ZERO,80.,0,TAU,64,GOLD,6.,true)
	draw_set_transform(Vector2(960,203),-.07,Vector2(.31,.07+.93*absf(cos(PI*t))))
	draw_circle(Vector2.ZERO,78.,INK)

func _mirror(t: float, hit: float) -> void:
	var at := Vector2(941,200)
	var radius := leap_radius(t,148.)
	var split := sin(PI*smoothstep(.21,.80,t)) if _cue == "mirror" else 0.
	_vortex(at,radius,InkTheme.GILT)
	if _cue == "mirror" and _hit: _shards(at,hit,InkTheme.JADE_HI)
	for i in 12:
		var angle := i*TAU/12.
		var shard := at+Vector2.from_angle(angle+.26)*split*(51.+i%3*27.)
		for k in 4:
			draw_arc(shard,radius-k*4.,angle,angle+.516,8,[INK,InkTheme.WOOD,GOLD,InkTheme.BRONZE][k],5.,true)
		if split > 0.:
			draw_line(shard+Vector2.from_angle(angle)*radius,at+Vector2.from_angle(angle+.28)*76.,Color(PAPER,split),2.,true)
	var reels: Array = _state.get("shadow",[])
	if reels.is_empty(): reels = _state.reels
	for i in 3:
		var p := at+Vector2((1-i)*(radius*.49+69.*split),(-47. if i==1 else 49.)*split)
		draw_set_transform(p,(.6-i*.47)*split)
		var cell := Rect2(-Vector2(.22,.36)*radius,Vector2(.44,.72)*radius)
		draw_rect(cell,Color("#345056",.91))
		draw_rect(cell,BRIGHT_BRONZE,false,2.)
		draw_texture_rect(DataDB.part_texture(ShanhaiEvaluator.current_part(reels[i]).id),cell.grow(-4.),false,Color("#B0E3DC",.8))
	draw_set_transform(Vector2.ZERO)
	draw_line(at+Vector2(-.6,.42)*radius,at+Vector2(.6,-.54)*radius,Color(PAPER,.57),4.,true)

static func leap_radius(t: float, max_radius: float) -> float:
	return lerpf(26.,max_radius,smoothstep(0.,.36,t))

func _blight(center: Vector2, t: float, hit: float) -> void:
	var p := smoothstep(.03,CONTACT,t)
	var orb := center.lerp(_target,p)-Vector2(0,sin(p*PI)*177.)
	var hue := Color("#DD503D") if _enemy == "fei" else Color("#AE65D4")
	if _enemy == "fei":
		for i in 24: draw_circle(center+Vector2.from_angle(i*2.4+t)*float(i*9),31.+i,Color(hue,.18))
	else:
		for i in 3: draw_arc(center,85.+fposmod(t*260.+i*41.,125.),1.7,3.3,30,Color(PAPER,.74),5.,true)
	if not _hit:
		_vortex(orb,45.,hue)
	else:
		draw_arc(_target,76.+hit*69.,0,TAU,42,Color(RED,1.-hit),9.,true)
		if _cue == "rot": _shards(_target,hit,hue)
