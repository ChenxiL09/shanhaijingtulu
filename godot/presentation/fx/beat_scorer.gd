class_name BeatScorer
extends Node

var vfx: InkVfxCanvas
var cam: CameraRig
var atk_badge: Control
var shd_badge: Control
var mult_badge: Control
var get_reel_pos: Callable
var get_relic_pos: Callable
var beast_origin: Callable
var _accel := 1.
var _pops := {}

func set_accel(value: float) -> void:
	_accel = value

func _stamp(badge: Control, tone: String, rate: float) -> void:
	if _pops.has(badge): _pops[badge].kill()
	badge.pivot_offset = badge.size*.5
	var tw := badge.create_tween()
	_pops[badge] = tw
	tw.tween_property(badge,"scale",Vector2(1.045,1.14),.06/rate)
	tw.tween_property(badge,"scale",Vector2.ONE,.13/rate)
	vfx.spawn_star(InkDepth.between(badge,vfx._ui,Vector2(badge.size.x-12,7)),tone,24,true)

func play_steps(result: Dictionary, speed: float = 1.) -> void:
	var steps: Array = result.get("steps",[])
	var simple := bool(SaveManager.prefs.get("simple",false))
	var i := 0
	for step in steps:
		var kind := str(step["kind"])
		if i>=10 or kind=="strike": break
		var rate := speed*_accel
		var from: Vector2 = beast_origin.call()
		if int(step.get("reel",-1))>=0: from = get_reel_pos.call(int(step["reel"]))
		elif kind=="relic" and get_relic_pos.is_valid(): from = get_relic_pos.call(str(step["relic"]))
		var mult := kind in ["seal","sky","relic","counter"] or absf(float(step.get("mult",0)))>.001
		var shield := int(step.get("shield",0))>0
		var badge := mult_badge if mult else (shd_badge if shield and int(step.get("attack",0))==0 else atk_badge)
		var tone := "metal" if mult else ("jade" if badge==shd_badge else "fire")
		var dur := (.055 if simple else .17)/rate
		if not simple:
			vfx.fly_to(from,vfx.ui_center.bind(badge),tone,dur,78.)
		var hit := create_tween()
		hit.tween_interval(dur)
		hit.tween_callback(_stamp.bind(badge,tone,rate))
		if shield and badge!=shd_badge: hit.tween_callback(_stamp.bind(shd_badge,"jade",rate))
		AudioDirector.play_beat(kind,i)
		i += 1
		await get_tree().create_timer(dur*.54).timeout
	if float(result.get("mult",1))*float(result.get("xMult",1))>=4.:
		cam.add_trauma(.14)
		_stamp(mult_badge,"fire",speed*_accel)
		AudioDirector.play_sfx("beat_seal")
	await get_tree().create_timer(.15/(speed*_accel)).timeout
