class_name AttackChoreographer
extends Node

var stage: InkStage
var beast: BeastRig
var enemy: EnemyRig
var vfx: InkVfxCanvas
var cam: CameraRig
var hitstop: HitstopController
var get_codex_pos: Callable
var _accel := 1.

func set_accel(value: float) -> void:
	_accel = value
	for motion: InkDash in [beast.dash,enemy.dash]:
		if motion.elapsed < InkDash.FINISH: motion.speed = maxf(motion.speed,value)

func play_player_strike(_state: Dictionary, result: Dictionary, lineup: Dictionary, speed: float = 1.) -> void:
	var rate := maxf(.5,speed*_accel)
	var form: Dictionary = result["formation"]
	var id := str(form.get("recipeId",""))
	var kind := str(form["kind"])
	var ids: Array = lineup["ids"]
	var head: Dictionary = DataDB.parts.get(ids[0],{})
	var genus := str(head.get("genus","beast"))
	var element := str(SynthChoreographer.SPIRIT_ELEMENT.get(id,head.get("element","metal")))
	var amount := int(result["hpDamage"])
	var guard := int(result["shield"])
	var heavy := kind in ["spirit","custom","pure"] or amount>=60
	var origin := vfx.to_local(beast.get_muzzle_world())
	var target: Vector2
	var melee := id in ["qiongqi","xuanwu"] or (id=="" and genus in ["beast","bird"])
	if int(result["damage"])==0 and guard>0:
		beast.set_shield(guard)
		beast.trigger_roar()
		AudioDirector.play_sfx("harmony")
		vfx.spawn_spirit_array(beast.position,"xuanwu","jade",226,.65/rate)
		vfx.spawn_damage_number(vfx.to_local(beast.get_socket_world("chest"))-Vector2(0,90),"护 +"+str(guard),"jade",54)
		await get_tree().create_timer(.31/rate).timeout
		return
	for mark in lineup.get("marks",[]):
		if mark == "crimson_gold": vfx.spawn_star(origin,"fire",73.)
		if mark == "thunder_seal": vfx.spawn_lightning_bolt(beast.position-Vector2(0,360),beast.position,rate*1.6)
		if mark == "taichu_ink": vfx.spawn_spirit_array(beast.position,"baize","void",186,.46/rate)
	stage.set_dim(.26 if heavy else .13,.12/rate)
	cam.push_depth(12. if heavy else 6.,Vector2.RIGHT)
	if cam.depth_enabled and not heavy: cam.punch_zoom(.014)
	vfx.spawn_star(origin-Vector2(27,13),element,39)
	AudioDirector.play_sfx("cast_"+(element if element in ["metal","wood","water","earth","fire"] else "metal"))
	if melee:
		beast.perform_dash_strike(enemy.position.x-264.,88. if genus=="bird" else 29.,rate)
		while beast.dash.elapsed < InkDash.CONTACT:
			await get_tree().process_frame
		origin = vfx.to_local(beast.get_muzzle_world())
		target = vfx.to_local(enemy.get_hit_center_world())
		cast(id,element,origin,target,rate,true)
	else:
		if id == "fuzhu": beast.start_spirit_strike(rate)
		beast.trigger_windup(1.23)
		await get_tree().create_timer(.135/rate).timeout
		beast.trigger_roar()
		origin = vfx.to_local(beast.get_muzzle_world())
		if id == "fuzhu" and beast._spirit_rig:
			origin = vfx.to_local(beast.get_socket_world("hoof"))
			vfx.spawn_ink_splatter(origin,element,18,1.15,beast.position.y)
		target = vfx.to_local(enemy.get_hit_center_world())
		cast(id,element,origin,target,rate,false)
		await get_tree().create_timer((.11 if element=="thunder" else .188)/rate).timeout
	rate = maxf(.5,speed*_accel)
	target = vfx.to_local(enemy.get_hit_center_world())
	if kind == "cycle":
		for i in 5:
			_slash(target+Vector2(i*19-60,0),["wood","fire","earth","metal","water"][i],rate,37.,i*.11)
	elif kind in ["pair","mixed"]:
		var tail: String = str(DataDB.parts.get(ids[2],{}).get("element",element))
		_slash(target+Vector2(21,34),tail,rate,39.,-.21)
	elif kind=="custom":
		vfx.spawn_stamp_banner(Vector2(903,162),str(form.get("name","新种")),InkTheme.GILT,52,.58/rate)
	impact(target,element,amount,rate,heavy)
	if heavy: vfx.trigger_impact_frame(target)
	var remaining := int(result["enemyShieldAfter"])
	if enemy.shield_amount()>remaining:
		if remaining==0: vfx.spawn_shield_shatter(target,enemy.position.y)
		else: enemy.pulse_shield_block()
	enemy.set_shield(remaining)
	beast.set_shield(guard)
	var cue := id if id in ["fox","fuzhu","yinglong","taotie"] else (element if element in ["metal","fire","water","wood","earth"] else "claw")
	AudioDirector.play_sfx("impact_"+cue)
	hitstop.trigger(.07 if heavy or melee else .036)
	if int(result.get("healing",0))>0:
		vfx.spawn_damage_number(vfx.to_local(beast.get_socket_world("chest"))-Vector2(0,105),"疗 +"+str(result["healing"]),"wood",42)
	await get_tree().create_timer(.07+.39/rate).timeout
	while beast.dash.elapsed < InkDash.FINISH:
		await get_tree().process_frame
	stage.set_dim(0.,.21/rate)

func impact(at: Vector2, element: String, damage: int, rate: float, heavy: bool) -> void:
	var palette := InkTheme.elem_colors(element)
	cam.impact_focus(at,.68 if heavy else .35)
	stage.flash_battle_light(InkDepth.between(vfx,stage,at),palette[2],.84 if heavy else .5,.47/rate)
	vfx.trigger_shockwave(at,355 if heavy else 235,.36/rate)
	vfx.spawn_star(at,element,84 if heavy else 49)
	vfx.spawn_ink_splatter(at,element,34 if heavy else 16,1.42 if heavy else .95,enemy.position.y)
	enemy.trigger_hit(heavy,palette[3])
	cam.add_trauma(.47 if heavy else .26,Vector2.RIGHT)
	if heavy: cam.punch_zoom(.034)
	vfx.spawn_damage_number(at-Vector2(185,69),"-"+str(damage) if damage>0 else "抵挡",element,98 if heavy else 84)

func cast(id: String, element: String, start: Vector2, hit: Vector2, rate: float, melee: bool) -> void:
	var floor_at := Vector2(hit.x,enemy.position.y)
	match id:
		"fox":
			for i in 9:
				var s := (i-4)*48.
				var p := start+Vector2(-108,s*.38)
				var c := Vector2(938,210+s*1.22)
				var tail := vfx.arc(p,hit+Vector2(142,-47+s*.31),c)
				for j in tail.size(): tail[j].y += sin(j*.30+i*.39)*38.
				vfx.spawn_ribbon(tail,49.,"rose",(.12+i*.015)/rate,.12/rate,.32/rate)
			vfx.spawn_ink_splatter(hit,"rose",29,1.44,floor_at.y)
		"taotie":
			for i in 6:
				var pts := PackedVector2Array()
				for j in 42:
					var u := float(j)/41.
					var dir := Vector2.from_angle(i*TAU/6.+5.6*u)
					pts.append(hit-Vector2(0,57)+dir*Vector2(307,181)*(1.-u))
				vfx.spawn_ribbon(pts,76.,"void",.22/rate,.11/rate,.34/rate)
			vfx.spawn_orb_arc(hit,start,"void",.37/rate,81.,InkVfxCanvas.EffectPlane.MAIN)
		"qiongqi":
			for i in 3: _slash(hit+Vector2(i*58-72,i*6),"blood",rate,68.,-.13+i*.106)
		"xuanwu":
			for i in 3:
				var p := hit+Vector2(-185+i*71,-30.)
				var shell := PackedVector2Array()
				for j in 7: shell.append(p+Vector2.from_angle(j*PI/3.)*Vector2(58,92))
				vfx.spawn_ribbon(shell,37.,"jade",.115/rate,.115/rate,.27/rate)
			_slash(hit,"jade",rate,114.,.2)
		"baize":
			vfx.spawn_spirit_array(floor_at,id,"metal",269,.72/rate)
			for i in 7:
				var p := floor_at+Vector2((i-3)*42,0)
				vfx.spawn_ribbon(PackedVector2Array([p-Vector2(155,421),p]),53. if i==3 else 18.,"metal",.145/rate,.155/rate,.25/rate)
		"yinglong":
			vfx.spawn_lightning_bolt(Vector2(hit.x-93,86),floor_at-Vector2(33,0),rate)
			vfx.spawn_lightning_bolt(Vector2(hit.x+145,48),floor_at+Vector2(52,0),rate*1.16)
			vfx.spawn_ink_splatter(floor_at,"thunder",25,1.43,floor_at.y+5)
		"fenghuang","bifang":
			vfx.spawn_breaker(start,floor_at,true,rate)
			for i in (7 if id=="fenghuang" else 3):
				var p := floor_at+Vector2(-310+i*71,0)
				var tip := p+Vector2(138,-137-sin(i*.63)*111)
				vfx.spawn_ribbon(vfx.arc(p,tip,p-Vector2(57,159)),47.,"fire",.22/rate,.12/rate,.28/rate,false,InkVfxCanvas.EffectPlane.REAR)
			if id=="bifang": _slash(hit,"fire",rate,59.,-.47)
			vfx.spawn_ink_splatter(floor_at,"fire",44,1.65,floor_at.y+6.)
		_:
			if melee: _slash(hit,element,rate,105.,.03)
			if element in ["water","fire"]:
				vfx.spawn_breaker(start,floor_at,element=="fire",rate)
				for i in 4:
					var p := floor_at-Vector2(64.+i*108.,25.+i*6.)
					vfx.spawn_ink_splatter(p,element,13,1.35,floor_at.y+5)
					if element=="water":
						vfx.spawn_ribbon(vfx.arc(p-Vector2(156,0),p+Vector2(156,0),p+Vector2(0,36)),12.,element,.2/rate,.14/rate,.36/rate)
			elif element=="wood":
				_thorns(floor_at,rate)
			elif element=="earth":
				for i in 6:
					var p := floor_at+Vector2(i*67-205.,9.)
					vfx.spawn_ribbon(PackedVector2Array([p,p+Vector2(24,-108),p+Vector2(42,-182-82*sin(i))]),102.,"earth",.16/rate,.14/rate,.28/rate)
			elif not melee:
				vfx.spawn_ribbon(vfx.arc(start,hit,Vector2(997,-35)),78.,element,.18/rate,.09/rate,.25/rate)
				_slash(hit,element,rate,86.,0.)

func _slash(hit: Vector2, element: String, rate: float, width: float, angle: float) -> void:
	for j in 3:
		var path := PackedVector2Array()
		for i in 38:
			var u := float(i)/37.
			var p := Vector2.from_angle(-2.88+u*3.64)*Vector2(290.-j*21.,159.-j*18.)
			path.append(hit+Vector2(-33,-52)+p.rotated(.29+angle))
		vfx.spawn_ribbon(path,width if j==0 else width*.13,element,.082/rate,.127/rate,.289/rate)

func _thorns(at: Vector2,rate: float) -> void:
	for i in 5:
		var path := PackedVector2Array()
		var base := at+Vector2(i*91-221,0)
		for j in 26:
			var p := base+Vector2(sin(j*.26+i)*61+j*1.7,-j*(8.+i%3*1.65))
			path.append(p)
			if j%5==3:
				var tip := p+Vector2(48 if j%2 else -45,-51)
				vfx.spawn_ribbon(vfx.arc(p,tip,p+Vector2(6,-32)),18.,"wood",.18/rate,.17/rate,.26/rate)
		vfx.spawn_ribbon(path,63.,"wood",.23/rate,.13/rate,.24/rate)
		vfx.spawn_ink_splatter(path[16],"wood",8,1.16,at.y)

func play_enemy_hit(eid: String, damage: int, blocked: int, _attack_name: String, speed: float = 1.) -> void:
	var rate := speed*_accel
	var hit: Vector2
	var el := "blood"
	if eid in ["gonggong","xiangliu","qitu"]: el="water"
	elif eid in ["zhuyin","chaos","dijiang"]: el="void"
	elif eid in ["xingtian","zheng","zhuyan"]: el="fire"
	elif eid in ["gudiao","gudiaoElite","cangfeng"]: el="metal"
	elif eid in ["luwu","xuanwu"]: el="earth"
	enemy.trigger_windup()
	stage.set_dim(.17,.095/rate)
	if el in ["water","void","fire"]:
		await get_tree().create_timer(.105/rate).timeout
		hit = vfx.to_local(beast.get_socket_world("chest"))
		var origin := vfx.to_local(enemy.get_socket_world("muzzle"))
		if el=="void": vfx.spawn_lightning_bolt(hit-Vector2(75,206),hit,rate)
		else: vfx.spawn_breaker(origin,Vector2(hit.x,beast.position.y),el=="fire",rate)
		await get_tree().create_timer(.18/rate).timeout
		hit = vfx.to_local(beast.get_socket_world("chest"))
	else:
		enemy.perform_dash_strike(beast.position.x+(115 if enemy._layered else 268),86 if el=="metal" else 25,rate,beast)
		while enemy.dash.elapsed < InkDash.CONTACT: await get_tree().process_frame
		hit = vfx.to_local(beast.get_socket_world("chest"))
		if enemy._layered:
			hit = vfx.to_local(enemy.get_socket_world("claw"))
			cam.push_depth(15.,Vector2.LEFT)
			if cam.depth_enabled: cam.punch_zoom(.043)
		_slash(hit,el,rate,77.,-.47)
	cam.impact_focus(hit,.56)
	stage.flash_battle_light(InkDepth.between(vfx,stage,hit),InkTheme.elem_colors(el)[2],.65,.42/rate)
	vfx.spawn_star(hit,el,56.)
	if damage<=0 and blocked>0:
		beast.pulse_shield_block()
		AudioDirector.play_sfx("repel")
		vfx.spawn_damage_number(hit-Vector2(0,78),"挡 "+str(blocked),"jade",51)
	else:
		beast.trigger_hit(damage>=20)
		AudioDirector.play_sfx("impact_claw")
		if blocked>0: vfx.spawn_shield_shatter(hit,beast.position.y)
		cam.add_trauma(.32,Vector2.LEFT)
		vfx.spawn_ink_splatter(hit,el,19,1.,beast.position.y)
		vfx.spawn_damage_number(hit-Vector2(22,78),"-"+str(damage),"blood",84)
	hitstop.trigger(.07)
	await get_tree().create_timer(.07+.29/rate).timeout
	while enemy.dash.elapsed < InkDash.FINISH: await get_tree().process_frame
	stage.set_dim(0.,.18/rate)

func play_victory_capture(speed: float = 1.) -> void:
	var rate := speed*_accel
	var hit := vfx.to_local(enemy.get_hit_center_world())
	cam.focus_actor(hit,.8)
	cam.impact_focus(hit,.8)
	if cam.depth_enabled: cam.punch_zoom(.032)
	AudioDirector.play_sfx("won")
	vfx.trigger_shockwave(hit,380.,.38/rate)
	vfx.spawn_stamp_banner(hit-Vector2(0,87),"收",InkTheme.CINNABAR,81,.77/rate)
	enemy.play_capture_dissolve(.54/rate)
	await get_tree().create_timer(.28/rate).timeout
	vfx.fly_to(vfx.ui_point(enemy.get_hit_center_world()),get_codex_pos,"metal",.39/rate,120.)
	await get_tree().create_timer(.4/rate).timeout

