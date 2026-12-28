class_name BossMechanicFx
extends Node2D

## One interruptible clock for the actor, projected cabinet and ink strokes.
signal finished

const CONTACT := .48
const RAISE := .32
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
var _proxy: Texture2D
var _squash := 0.
var _pin_burst := false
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
	if enemy_id not in DataDB.enemies: return
	await play_cue(enemy_id,state,"intro",float(SaveManager.prefs.speed),-1,instant)

# These changes do not all have a seal event. Only react to the reducer's actual result.
func play_turn(before: Dictionary, after: Dictionary, rate: float) -> void:
	var id: String = after.enemyId
	match id:
		"kuiniu_boss","qiongqi_boss","taotie_boss","xiangliu_boss","zhulong_boss","yinglong_boss":
			if after.get("regionalCue","") and after.turn > before.turn:
				await play_cue(id,after,"regional",rate)
		"fei_boss":
			for i in after.reels.size():
				if after.reels[i].slots.size() > before.reels[i].slots.size() and after.reels[i].slots[-1].partId == "rot":
					await play_cue(id,after,"rot",rate,i)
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
	if cue == "intro": rate = clampf(rate,1.,1.6)
	_quick = (SaveManager.prefs.simple or not vfx.quality) if cue == "intro" else is_quick(rate)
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
	elif enemy_id == "kuiniu_boss" and cue == "mirror": _duration = 1.45
	elif cue == "armor": _duration = 1.02
	if _quick: _duration = minf(.5,config.get("quick",.42)) if cue == "intro" else .15
	_axis = maxi(0,axis)
	if enemy_id == "fox" and axis < 0: _axis = ShanhaiClash.fox_move(state).reel
	if enemy_id in ["gudiao","gudiaoElite","fei"] or (enemy_id == "fei_boss" and axis < 0): _axis = 1
	_target = _reel(_axis)
	if cue == "armor": _target = InkDepth.between(actor,self,Vector2(-145,-5))
	_caption = _title()
	show()
	set_process(true)
	set_process_input(true)
	if not _quick:
		_proxy = DataDB.enemy_texture(_enemy)
		if _proxy: actor.hide()
		if enemy_id == "xingtian" and cue == "intro": machine.set_axis_damaged(0,false,false)
		if enemy_id == "dijiang": machine.sweep_veil(0.,false)
		AudioDirector.play_sfx("wind" if enemy_id in ["xingtian","dijiang","gudiao","gudiaoElite"] else "cast_"+_element(),1.,.02,-3.)
	_process(0.)
	await finished

func _title() -> String:
	if _enemy in ShanhaiBosses.REGIONAL:
		if _cue == "regional": return _state.regionalCue
		if _state.stage == 3: return DataDB.enemies[_enemy].finalTitle + "　·　" + DataDB.enemies[_enemy].name
		if _state.stage == 2: return DataDB.enemies[_enemy].shiftTitle + "　·　" + DataDB.enemies[_enemy].name
		return BossDrama.BOSS_RULE_TAGS[_enemy]
	if _enemy == "fei_boss":
		if _cue == "rot": return "赤瘴 · 腐骨染%s轴" % DataDB.axis_names[_state.reels[_axis].axis]
		return "天下大疫 · 每 %d 回合施疫" % _state.plagueInterval if _state.stage == 2 else "行水则竭 · 水克免疫"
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
	return BossDrama.BOSS_RULE_TAGS.get(_enemy,DataDB.enemies[_enemy].name+" · "+_state.intent.name)

func _element() -> String:
	match _enemy:
		"taotie","taotie_boss","chaos": return "taotie"
		"fox": return "fox"
		"gonggong","dijiang","kuiniu_boss","xiangliu_boss","yinglong_boss": return "water"
		"zhuyin","zhulong_boss","fei","fei_boss": return "fire"
	return "metal"

func _input(ev: InputEvent) -> void:
	if not visible or SceneRouter.debug_panel.captures(ev): return
	get_viewport().set_input_as_handled()
	if BossDrama.is_skip(ev): skip()

func skip() -> void:
	if not visible: return
	_skipped = true
	_finish()

func _release_actor() -> void:
	_proxy = null
	_squash = 0.
	_pin_burst = false
	if is_instance_valid(actor):
		actor.visible = true
		actor.set_mechanic_pose()
		if _enemy in ["taotie","taotie_boss"]: actor.set_jaw_open(0.)
	if is_instance_valid(machine): machine.set_impact_drop(0.)

func _exit_tree() -> void:
	if _proxy: _release_actor()

func _finish() -> void:
	set_process(false)
	set_process_input(false)
	_release_actor()
	_impact.hide()
	_impact_frames = 0
	hide()
	if not is_instance_valid(machine) or not is_instance_valid(actor):
		_state = {}
		finished.emit()
		return
	if _cue == "charm":
		machine.show_landing(_axis,int(_state.reels[_axis].currentIndex))
	if _enemy in ["taotie","taotie_boss"]:
		machine._alarm = 0.
	if _cue == "armor":
		if actor.shield_amount() != _state.enemyShield: actor.set_shield(_state.enemyShield)
	elif _enemy == "xingtian":
		machine.set_axis_damaged(0,_state.reels[0].brokenTurns > 0,false)
	if _enemy == "dijiang":
		machine.sweep_veil(-1.,false,_state.reels)
	machine._front.queue_redraw()
	if (_skipped or _cue == "intro") and is_instance_valid(cam): cam.settle()
	_state = {}
	finished.emit()

func _process(dt: float) -> void:
	if not visible: return
	if not is_instance_valid(actor) or not is_instance_valid(machine) or not is_instance_valid(cam) or not is_instance_valid(vfx):
		_finish()
		return
	if _impact_frames > 0:
		_impact_frames -= 1
		_impact.visible = _impact_frames > 0
		_impact.material.set_shader_parameter("frame",1.)
	_time = minf(1.,_time+dt*_rate/_duration)
	if not _quick:
		if _cue != "armor":
			if _hit and _enemy == "xingtian" and _cue != "repair":
				var age := (_time-CONTACT)*_duration
				machine.set_impact_drop(12.*cos(age*45.)*exp(-age*10.))
			_target = _reel(_axis)
		_pose()
		if _time >= (.26 if _cue == "repair" else CONTACT) and not _hit: _contact()
	if _time >= 1. and not _impact_frames: _finish()
	else:
		queue_redraw()

func _pose() -> void:
	var t := _time
	var drive := smoothstep(0.,.35,t)*(1.-smoothstep(.55,1.,t))
	var leap := sin(PI*t)
	var low := vfx.quality == InkDepth.Quality.LOW
	if _cue == "repair": return
	if _enemy == "xingtian":
		var back := smoothstep(.60,.98,t)
		var land := smoothstep(.025,RAISE,t)
		var travel := land*(1.-back)
		var aim := _target+Vector2(160,-109)
		var offset := InkDepth.between(self,actor,aim)*travel if _cue != "armor" else Vector2.ZERO
		var height := 105.*sin(PI*land)+100.*sin(back*PI)
		var wind := smoothstep(RAISE,.41,t)-smoothstep(.41,CONTACT,t)
		var strike := smoothstep(.41,CONTACT,t)*(1.-smoothstep(.55,.66,t))
		var pitch := -.14*sin(land*PI)+.21*wind-.20*strike
		var flip := TAU*back if _cue != "armor" else 0.
		_squash = .10*sin(PI*smoothstep(.24,.40,t))+.18*strike-.075*sin(land*PI)-.06*sin(back*PI)
		actor.set_mechanic_pose(offset,height,1.+(.48 if _cue != "armor" else .16)*travel,pitch,flip)
		return
	var move := Vector2.ZERO
	var lift := 0.
	var lean := 0.
	match _enemy:
		"dijiang":
			move = Vector2(-495,87)*drive
			lift = leap*(76.+12.*sin(t*TAU*4.))
			var sweep := smoothstep(.16,.59,t)
			machine.sweep_veil(0. if t > .68 and not _state.reels[0].blinded else sweep)
		"taotie","taotie_boss":
			actor.set_jaw_open(drive)
			move = Vector2(-320,238)*drive
			lift = 84.*sin(PI*drive)
			lean = -.23*drive
			machine._alarm = drive
		"qiongqi","qiongqi_boss": move = Vector2(-534,102)*drive; lift = sin(t*TAU)*60.; lean = -.24*leap
		"luwu":
			lift = 44.*leap
			if _cue == "law": lean = .22*sin(t*31.)*leap
		"gonggong": move = Vector2(-230,0)*drive; lean = -.3*drive
		"yinglong_boss": move = Vector2(-173,120)*drive; lift = 70.*leap; lean = -.15*drive
		"xiangliu_boss": move = Vector2(-212,64)*drive; lean = .16*sin(t*TAU)
		"zhuyin","zhulong_boss": lift = 48.*leap; lean = .09*sin(t*TAU)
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
		"fei_boss":
			move = Vector2(-335,48)*drive
			lift = sin(t*PI)*80.
			lean = -.18*leap
		_:
			move = Vector2(-415,162)*drive
			lift = 116.*sin(PI*drive)
			lean = -.22*leap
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
			else:
				_pin_burst = _state.reels[0].locked or machine._drums[0].pin > 0.
				machine.set_axis_damaged(0,true,true)
				machine.set_impact_drop(12.)
				_target = _reel(0)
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
		"kuiniu_boss":
			if cam.effects_enabled: cam.add_trauma(.30,Vector2.DOWN)
			AudioDirector.play_sfx("land_heavy",.85)
		"taotie","taotie_boss": AudioDirector.play_sfx("devour",.89)
		"gonggong","chaos","qiongqi","qiongqi_boss":
			if cam.effects_enabled: cam.add_trauma(.29)
			AudioDirector.play_sfx("impact_"+_element())
		"gudiao","gudiaoElite","fei","fei_boss":
			if _cue == "rot": AudioDirector.play_sfx("impact_earth")

func _draw() -> void:
	if not visible: return
	var t := _time
	var hit := clampf((t-CONTACT)/.48,0.,1.)
	var center := InkDepth.between(actor,self,actor.to_local(actor.get_hit_center_world()))
	if not _quick:
		if _proxy: _draw_proxy(hit)
		match _enemy:
			"xingtian":
				if _pin_burst: _shards(_target-Vector2(0,89),minf(1.,hit*1.55),RED)
				if _hit: _shards(_target,hit,GOLD)
				if _cue == "armor" and _hit:
					for i in 3: draw_arc(center,116.+i*16.,-PI*.5-t,TAU*.7-t,60,Color(GOLD,1.-hit),7.-i*2.,true)
			"dijiang": _sweep(center,t)
			"gonggong": _flood(t)
			"kuiniu_boss": _thunder_drum(center,t,hit)
			"taotie","taotie_boss":
				var mouth := InkDepth.between(actor,self,actor.to_local(actor.get_socket_world("mouth")))
				var gape := sin(PI*smoothstep(.07,.82,t))
				var radius := 19.+gape*102.
				_vortex(mouth,radius,Color("#A563B5"))
				for i in 16:
					var n := Vector2.from_angle(TAU*i/16.)
					var base := mouth+n*radius*.87
					var tooth := n.orthogonal()*radius*.09
					draw_colored_polygon(PackedVector2Array([base-tooth,base+tooth,base-n*radius*.28]),Color(PAPER,gape))
				for d in machine._drums:
					var pin := _reel(d.index)+Vector2(0,135)
					_thread(pin,mouth,Color("#D14944"),t,9.)
					draw_arc(pin,58.+5.*sin(36.*t),0,TAU,36,Color(RED,.85),4.,true)
			"qiongqi","qiongqi_boss": _judgement(t)
			"luwu": _decree(center,t,hit)
			"zhuyin": _eye(t)
			"zhulong_boss":
				if _state.stage==3:
					for i in 9:
						var angle := i*TAU/9.+t
						var at := Vector2(960,238)+Vector2(410*cos(angle),153*sin(angle))
						draw_circle(at,29.,INK)
						draw_arc(at,24.,0.,TAU,40,GOLD,3.,true)
						draw_circle(at,14.,RED)
				_eye(t)
			"xiangliu_boss":
				for i in 9:
					var at := center+Vector2.from_angle(i*TAU/9.+t*.7)*(160.+23.*sin(i+t*8.))
					_thread(center,at,Color("52674b"),t,14.)
					draw_circle(at,15.,INK)
					draw_circle(at,10.,RED if i<_state.severedHeads else GOLD)
				if _hit: _shards(center,hit,Color("859052"))
			"yinglong_boss": _rain_arc(center,t,hit)
			"chaos": _mirror(t,hit)
			"fox":
				_thread(center,_target,Color("#FA80B5"),t,16.)
			"gudiao","gudiaoElite","fei","fei_boss": _blight(center,t,hit)
	draw_set_transform(Vector2.ZERO)
	var reveal := (1. if _quick else smoothstep(.50,.60,t))*(1.-smoothstep(.84,1.,t))
	if reveal > 0.:
		var scale_in := .8+.2*reveal+.09*sin(reveal*PI)
		var height := 374. if _enemy=="zhulong_boss" else 154. if _enemy in ["kuiniu_boss","yinglong_boss","xiangliu_boss"] else 236. if _enemy in ["xingtian","dijiang"] else 342.
		draw_set_transform(Vector2(960,height),-.035,Vector2(reveal*scale_in,scale_in))
		var width := maxf(420.,_caption.length()*29.+84.)
		draw_style_box(_seal_skin,Rect2(-width*.5,-35,width,70))
		draw_rect(Rect2(-width*.5+7,-28,width-14,56),Color(PAPER,.44),false,1.5)
		draw_string(InkTheme.font_serif_bold(),Vector2(-width*.5,10),_caption,HORIZONTAL_ALIGNMENT_CENTER,width,28,InkTheme.IVORY)

func _reel(axis: int) -> Vector2:
	return get_global_transform_with_canvas().affine_inverse()*machine.get_reel_window_center_viewport(axis)

# The hidden rig keeps driving its sockets. Project the same 440 × 340 fit onto the HUD.
func _draw_proxy(hit: float) -> void:
	var pose := get_global_transform_with_canvas().affine_inverse()*actor._pivot.get_global_transform_with_canvas()
	var lift := clampf(actor._flight_height/120.,0.,1.)
	var ground := InkDepth.between(actor,self,actor._ground)
	var depth := pose.x.length()
	draw_set_transform(ground-Vector2(0,19.*depth),0.,Vector2(1.,.15)*depth*(1.-.34*lift))
	for i in 6:
		draw_circle(Vector2.ZERO,193.-i*19.,Color(INK,(.09+i*.019)*(1.-.78*lift)),true,-1,true)
	pose = pose.scaled_local(Vector2(1.+_squash*.74,1.-_squash))
	var dims := _proxy.get_size()
	dims *= minf(440./dims.x,340./dims.y)
	var rect := Rect2(Vector2(0,-170)-dims*.5,dims)
	if _enemy == "xingtian" and _cue != "repair":
		_axe(pose.translated_local(rect.position).scaled_local(dims/512.),hit)
	else:
		draw_set_transform_matrix(pose)
		draw_texture_rect(_proxy,rect,false)
	draw_set_transform(Vector2.ZERO)

# Trace the transparent gap down to the gripping hand in the 512px original.
# The blade and torso meet at rest, so the painting never carries a second axe.
const EDGE := [Vector2(166,0),Vector2(162,81),Vector2(134,106),Vector2(123,181),
	Vector2(94,196),Vector2(86,233),Vector2(0,233)]
const GRIP := Vector2(120,210)
const BLADE := Vector2(8,113)

func _paint_piece(pose: Transform2D, corners: Array) -> void:
	var points := PackedVector2Array(EDGE+corners)
	var uv := PackedVector2Array()
	for p in points: uv.append(p/512.)
	draw_set_transform_matrix(pose)
	draw_colored_polygon(points,Color.WHITE,uv,_proxy)
	draw_set_transform(Vector2.ZERO)

func _axe(body: Transform2D, hit: float) -> void:
	var wind := smoothstep(RAISE,.41,_time)
	var recover := 1.-smoothstep(.57,.71,_time)
	var slam := pow(smoothstep(.41,CONTACT,_time),2.)*recover
	var hand := body*GRIP
	var axe := body.translated_local(GRIP).rotated_local(.75*wind*recover-3.15*slam)
	axe = axe.scaled_local(Vector2.ONE*(1.+.62*wind*recover)).translated_local(-GRIP)
	axe.origin += (_target-axe*BLADE)*slam
	var edge := axe*BLADE
	var angle := hand.direction_to(edge).angle()
	var reach := hand.distance_to(edge)
	if wind*recover > 0.:
		for k in 6:
			var radius := reach+20.-k*10.
			var hue := GOLD if k%3 else INK
			draw_arc(hand,radius,angle-.29,angle+.43+1.95*slam,36,Color(hue,wind*recover*(1.-hit)*.73),13.-k*1.8,true)
	if slam > 0.:
		for k in 3:
			var offset := Vector2(0,-k*2)
			draw_line(hand+offset,axe*GRIP+offset,[INK,Color("#794526"),GOLD][k],[22.,15.,3.][k],true)
	_paint_piece(body,[Vector2(0,512),Vector2(512,512),Vector2(512,0)])
	_paint_piece(axe,[Vector2.ZERO])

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
	if _enemy == "fei_boss":
		hue = RED
		var spread := 1. if _state.stage == 2 else .55
		for i in 72:
			var angle := i*2.4+.48*t
			var smoke := center+Vector2.from_angle(angle)*Vector2(1.7,.71)*spread*(i%17+2)*34.*p
			var tint := Color("843525") if i%3==0 else Color("26352E")
			draw_circle(smoke,spread*(48.+i%11*8.),Color(tint,.15*sin(PI*t)))
			draw_arc(smoke,spread*(39.+i%11*8.),angle,angle+.9,12,Color(GOLD,.31*sin(PI*t)),1.8,true)
	elif _enemy == "fei":
		for i in 24: draw_circle(center+Vector2.from_angle(i*2.4+t)*float(i*9),31.+i,Color(hue,.18))
	else:
		for i in 3: draw_arc(center,85.+fposmod(t*260.+i*41.,125.),1.7,3.3,30,Color(PAPER,.74),5.,true)
	if not _hit:
		_vortex(orb,45.,hue)
	else:
		draw_arc(_target,76.+hit*69.,0,TAU,42,Color(RED,1.-hit),9.,true)
		if _cue == "rot": _shards(_target,hit,hue)

func _thunder_drum(center: Vector2, t: float, hit: float) -> void:
	var at := center+Vector2(-256,8)
	var radius := 106.+sin(t*PI*6.)*8.
	var storm := Color("#406765")
	for i in 5:
		var wave := fmod(t*1.9+i*.2,1.)
		draw_arc(at,radius+245.*wave,i+t,i+t+5.,74,Color(storm,.84-wave*.8),12.-wave*10.,true)
	draw_circle(at,radius,INK)
	draw_circle(at,radius-8.,storm)
	draw_arc(at,radius-14.,0,TAU,80,GOLD,3.,true)
	draw_circle(at,radius-34.,PAPER)
	for i in 24:
		draw_circle(at+Vector2.from_angle(i*TAU/24.+t*.28)*(radius-24.),4.,GOLD)
	draw_string(InkTheme.font_brush(),at+Vector2(-72,32),"雷",1,144,100,RED)
	for i in 3:
		var start := at+Vector2.from_angle(PI*.24+i*.26*PI)*radius
		var target := _reel(3) if i == 0 and machine._drums.size() >= 4 else _reel(2-i)
		var arc := PackedVector2Array([start])
		for k in range(1,13):
			var side := 1. if k%2 else -1.
			var bend := Vector2(side*(14.+sin(k*4.7+i+t*26.)*10.),cos(k*2.9+i)*18.)
			arc.append(start.lerp(target,k/12.)+bend)
		arc.append(target)
		draw_polyline(arc,Color(storm,.75),13.,true)
		draw_polyline(arc,Color(GOLD,.36),10.,true)
		draw_polyline(arc,GOLD,5.,true)
		draw_polyline(arc,PAPER,2.5,true)
		if _hit: _shards(target,hit,GOLD)

func _rain_arc(center: Vector2, t: float, hit: float) -> void:
	var wet: bool = _state.weather=="rain" or _state.stage==2
	var hue := Color("2e5955") if wet else Color("a4512b")
	var sun := Vector2(952,274)
	for i in 4:
		var a := t*2.8+i*PI*.5
		draw_arc(sun,136.+i*9.,a,a+4.,75,Color(hue,.73),11.-2.*i,true)
	draw_circle(sun,112.,hue)
	draw_circle(sun,99.,PAPER)
	draw_arc(sun,94.,0.,TAU,60,GOLD,3.,true)
	draw_string(InkTheme.font_brush(),sun+Vector2(-80,34),"雨" if wet else "旱",1,160,110,RED)
	if wet:
		for i in 94:
			var at := Vector2(fposmod(233.*i-300.*t,1920.),124.+fposmod(i*128.7+1350.*t,298.))
			draw_line(at,at+Vector2(-7,28),Color(PAPER,.53),2.,true)
	for i in 3:
		var start := center+Vector2(70*i,-90)
		var dest := _reel(mini(i+2,machine._drums.size()-1))
		var line := PackedVector2Array([start])
		for j in range(1,14):
			line.append(start.lerp(dest,j/14.)+Vector2(24.*sin(j*7.9+t*21.+i),11.*cos(j*2.+t*9.)))
		line.append(dest)
		draw_polyline(line,Color(hue,.72),11.,true)
		draw_polyline(line,GOLD,5.,true)
		draw_polyline(line,PAPER,2.,true)
		if _hit: _shards(dest,hit,GOLD)
