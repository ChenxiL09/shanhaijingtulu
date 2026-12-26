class_name SynthChoreographer
extends Node

const SPIRIT_ELEMENT := {"fuzhu":"water","yinglong":"thunder","fenghuang":"fire","bifang":"fire","qilin":"wood","fox":"rose","qiongqi":"blood","xuanwu":"jade","taotie":"void","baize":"metal"}
var stage: InkStage
var beast: BeastRig
var enemy: EnemyRig
var vfx: InkVfxCanvas
var cam: CameraRig
var hitstop: HitstopController
var get_reel_pos: Callable
var get_intent_pos: Callable
var _accel := 1.

func set_accel(value: float) -> void:
	_accel = value

func play_highlight(state: Dictionary, preview: Dictionary, items: Array, speed: float = 1.) -> void:
	var rate := speed*_accel
	var grade := ShanhaiHighlights.grade(state,preview)
	var form: Dictionary = preview.get("formation",{})
	var kind := str(form.get("kind",""))
	var rid := str(form.get("recipeId",""))
	var simple := bool(SaveManager.prefs.get("simple",false))
	var seen: Array = []
	for item in items:
		var tag := str(item.get("kind",""))
		var axes: Array = item.get("axes",[])
		var el := str(item.get("element","metal"))
		if tag=="break":
			var flag: Vector2 = get_intent_pos.call()
			vfx.spawn_stamp_banner(flag+Vector2(-60,74),"破",InkTheme.CINNABAR,71,.55/rate,InkVfxCanvas.EffectPlane.UI)
			enemy.trigger_break_shock()
			cam.add_trauma(.29)
			AudioDirector.play_sfx("impact_claw")
		for index in axes:
			if index in seen: continue
			seen.append(index)
			var p: Vector2 = get_reel_pos.call(int(index))
			vfx.spawn_star(p,el,32,true)
			if not simple:
				var socket := func(): return vfx.ui_point(beast.get_socket_world("chest"))
				vfx.fly_to(p,socket,el,.23/rate,125.)
	if grade<=1: return
	if grade==2:
		vfx.spawn_spirit_array(beast.position,kind,"jade",181.,.46/rate)
		AudioDirector.play_synth_tier(2)
		return
	var spirit := kind=="spirit"
	var title := str(form.get("name","造化"))
	var key := "spirit_"+rid if spirit else kind+"_"+title
	var full := not simple and (SaveManager.mark_fx_seen(key) or bool(SaveManager.prefs.get("full_cinematic",false)))
	var duration := (1.03 if full else .59)/rate
	var element := str(SPIRIT_ELEMENT.get(rid,form.get("element","metal")))
	AudioDirector.play_synth_tier(5 if spirit else grade)
	if full and grade>=4:
		vfx.trigger_impact_frame(vfx.to_local(beast.get_socket_world("chest")))
		hitstop.trigger(.065)
		await get_tree().create_timer(.075).timeout
	summon(title,element,duration,spirit)
	await get_tree().create_timer(duration*.83).timeout
	stage.set_dim(0.,.2/rate)

func summon(title: String, element: String, duration: float, spirit: bool) -> void:
	var palette := InkTheme.elem_colors(element)
	var at := InkDepth.between(beast,vfx,Vector2.ZERO)
	var chest := vfx.to_local(beast.get_socket_world("chest"))
	if spirit and beast._spirit_rig:
		beast.summon_spirit(duration)
		for side in [-1,1]:
			var edge := Vector2(203*side,-25)
			var arc := vfx.arc(at-edge,at+edge,at+Vector2(-62*side,side*72-81))
			var plane := InkVfxCanvas.EffectPlane.REAR if side<0 else InkVfxCanvas.EffectPlane.FRONT
			var water := vfx.spawn_ribbon(arc,25.,"water",duration*.44,duration*.25,duration*.29,false,plane)
			if not vfx.quality: water.z_index = -2 if side<0 else 2
		cam.focus_actor(chest,.62)
	cam.impact_focus(chest,.52 if spirit else .3)
	stage.set_dim(.36 if spirit else .21,duration*.12)
	stage.flash_battle_light(InkDepth.between(vfx,stage,chest),palette[2],.86,duration)
	vfx.spawn_spirit_array(at-Vector2(0,17),title,element,273. if spirit else 230.,duration)
	vfx.spawn_ink_splatter(at-Vector2(0,49),element,30,1.13,at.y+3.)
	for i in 5:
		var x := i*89.-177.
		var p := at+Vector2(x,-16)
		vfx.spawn_ribbon(vfx.arc(p,p+Vector2(73,-116.-i%2*109.),p-Vector2(85,87)),27.,element,.21*duration,.08*duration,.3*duration)
	vfx.spawn_stamp_banner(Vector2(953,206),title,palette[1],115 if spirit else 71,duration)
	vfx.trigger_shockwave(chest,318.,duration*.49)
	beast.trigger_roar()
	cam.add_trauma(.37)
	cam.punch_zoom(.024)

func play_evolve(p: Vector2, title: String, speed: float = 1.) -> void:
	var rate := speed*_accel
	vfx.spawn_ink_splatter(p,"metal",15,.84,p.y+98,InkVfxCanvas.EffectPlane.UI)
	vfx.spawn_stamp_banner(p-Vector2(0,53),"蜕 · "+title,InkTheme.AMBER,48,.56/rate,InkVfxCanvas.EffectPlane.UI)
	beast.trigger_roar()
	AudioDirector.play_sfx("evolve")
	await get_tree().create_timer(.28/rate).timeout
