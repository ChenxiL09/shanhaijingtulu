class_name CardChoreographer
extends Node

var beast: BeastRig
var enemy: EnemyRig
var vfx: InkVfxCanvas
var cam: CameraRig
var stage: InkStage
var get_reel_pos: Callable
var get_intent_pos: Callable
var get_card_origin: Callable
var _accel := 1.
var gather_kind := ""
var prior_gather := ""

func set_accel(value: float) -> void:
	_accel = value

func play_card(ev: Dictionary, speed: float = 1.) -> void:
	var rate := speed*_accel
	var id := DataDB.base_card_id(str(ev["cardId"]))
	var def: Dictionary = DataDB.cards[id]
	prior_gather = gather_kind
	if id=="gather": gather_kind = str(ev["choice"])
	var start: Vector2 = get_card_origin.call()
	var destination := func(): return vfx.ui_point(beast.get_socket_world("chest"))
	var tone := "jade"
	if ev.has("reel"):
		destination = get_reel_pos.bind(int(ev["reel"]))
		tone = "metal" if id in ["lock","bellCast","etch"] else ("wild" if id=="wild" else "jade")
	elif def["targetType"]=="enemy":
		destination = get_intent_pos
		tone = "void" if id=="eclipse" else "blood"
	elif id in ["graft","triple","repair"]: tone = "metal"
	elif id in ["furnace","blood","tempest"] or ev.get("choice","")=="attack": tone = "fire"
	elif id in ["hibernate","unseal"]: tone = "water"
	var dur := .218/rate
	AudioDirector.play_sfx("card")
	vfx.fly_to(start,destination,tone,dur,139.)
	await get_tree().create_timer(dur).timeout
	var target: Vector2 = destination.call()
	vfx.spawn_star(target,tone,41.,true)
	if id=="graft":
		var head := vfx.to_local(beast.get_socket_world("head"))
		var tail := vfx.to_local(beast.get_socket_world("tail"))
		var follow := {"start":func(): return vfx.to_local(beast.get_socket_world("head")),
			"end":func(): return vfx.to_local(beast.get_socket_world("tail"))}
		vfx.spawn_ribbon(vfx.arc(head,tail,(head+tail)*.5-Vector2(0,144)),31.,"metal",.16/rate,.14/rate,.27/rate,
			false,InkVfxCanvas.EffectPlane.MAIN,follow)
	elif id=="ransom":
		var chest := func(): return vfx.ui_point(beast.get_socket_world("chest"))
		vfx.fly_to(vfx.ui_point(enemy.get_hit_center_world()),chest,"jade",dur,118.)
	elif id in ["triple","gather","hibernate"]:
		beast.trigger_roar()
		vfx.spawn_spirit_array(beast.position,id,tone,226.,.68/rate)
	elif id in ["tempest","gamble"]:
		vfx.spawn_lightning_bolt(Vector2(843,0),Vector2(960,407),rate)
		cam.add_trauma(.25)
	elif ev.has("reel"):
		vfx.spawn_ink_splatter(target,tone,10,.72,target.y+98,InkVfxCanvas.EffectPlane.UI)
	var at := InkDepth.between(vfx._ui,stage,target)
	if not ev.has("reel"): cam.impact_focus(at,.24)
	stage.flash_battle_light(at,InkTheme.elem_colors(tone)[2],.51,.4/rate)
	vfx.spawn_stamp_banner(Vector2(940,210),str(def["name"]),InkTheme.elem_colors(tone)[1],56,.48/rate)
	await get_tree().create_timer(.086/rate).timeout
