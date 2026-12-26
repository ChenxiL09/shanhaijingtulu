class_name EventDirector
extends Node

## Consumes the VisualEvent[] queue returned by ShanhaiCombatReducer.reduce()
## and drives SlotMachine, BeastRig, EnemyRig, InkStage, InkVfxCanvas, CameraRig, Hitstop & AudioDirector!
## Supports speed multiplier (1.0/1.5/2.0/4.0) and click-to-accelerate x3 without desyncing state.

signal playback_started
signal playback_finished(final_state: Dictionary)
signal ui_refresh_requested(state: Dictionary)

var stage: InkStage
var beast: BeastRig
var enemy: EnemyRig
var vfx: InkVfxCanvas
var cam: CameraRig
var hitstop: HitstopController
var slot_machine: SlotMachine

var beat_scorer: BeatScorer
var synth_fx: SynthChoreographer
var attack_fx: AttackChoreographer
var card_fx: CardChoreographer

var busy: bool = false
var _accel: float = 1.0

func _ready() -> void:
	beat_scorer = BeatScorer.new()
	synth_fx = SynthChoreographer.new()
	attack_fx = AttackChoreographer.new()
	card_fx = CardChoreographer.new()
	add_child(beat_scorer)
	add_child(synth_fx)
	add_child(attack_fx)
	add_child(card_fx)

func bind_refs(p_stage: InkStage, p_beast: BeastRig, p_enemy: EnemyRig, p_vfx: InkVfxCanvas, p_cam: CameraRig, p_hitstop: HitstopController, p_slot: SlotMachine, get_reel_pos: Callable, get_intent_pos: Callable, get_card_origin: Callable, get_codex_pos: Callable, atk_badge: Control, shd_badge: Control, mult_badge: Control) -> void:
	stage = p_stage
	beast = p_beast
	enemy = p_enemy
	vfx = p_vfx
	cam = p_cam
	hitstop = p_hitstop
	slot_machine = p_slot
	slot_machine.drum_stopped.connect(beast.trigger_assemble)

	beat_scorer.vfx = vfx
	beat_scorer.cam = cam
	beat_scorer.atk_badge = atk_badge
	beat_scorer.shd_badge = shd_badge
	beat_scorer.mult_badge = mult_badge
	beat_scorer.get_reel_pos = get_reel_pos
	beat_scorer.beast_origin = func(): return vfx.ui_point(beast.get_socket_world("chest"))

	synth_fx.stage = stage
	synth_fx.beast = beast
	synth_fx.enemy = enemy
	synth_fx.vfx = vfx
	synth_fx.cam = cam
	synth_fx.hitstop = hitstop
	synth_fx.get_reel_pos = get_reel_pos
	synth_fx.get_intent_pos = get_intent_pos

	attack_fx.stage = stage
	attack_fx.beast = beast
	attack_fx.enemy = enemy
	attack_fx.vfx = vfx
	attack_fx.cam = cam
	attack_fx.hitstop = hitstop
	attack_fx.get_codex_pos = get_codex_pos

	card_fx.beast = beast
	card_fx.enemy = enemy
	card_fx.vfx = vfx
	card_fx.cam = cam
	card_fx.stage = stage
	card_fx.get_reel_pos = get_reel_pos
	card_fx.get_intent_pos = get_intent_pos
	card_fx.get_card_origin = get_card_origin

func accelerate() -> void:
	_accel = 3.0
	slot_machine.accelerate_spin()
	beat_scorer.set_accel(_accel)
	synth_fx.set_accel(_accel)
	attack_fx.set_accel(_accel)
	card_fx.set_accel(_accel)

func _reset_accel() -> void:
	_accel = 1.0
	beat_scorer.set_accel(1.0)
	synth_fx.set_accel(1.0)
	attack_fx.set_accel(1.0)
	card_fx.set_accel(1.0)

func play_events(final_state: Dictionary, events: Array) -> void:
	if busy:
		ui_refresh_requested.emit(final_state)
		return
	busy = true
	_reset_accel()
	playback_started.emit()
	var spd := maxf(0.5, float(SaveManager.prefs.get("speed", 1.0)))

	# A single play can contain several spins. Each one has its own land events.
	var before: Dictionary = slot_machine._state.get("captive",{})
	var spinning_axes: Array = []
	var refreshed := false
	var i := 0
	while i < events.size():
		var ev: Dictionary = events[i]
		var etype := str(ev.get("type", ""))
		var eff_spd := maxf(0.5, spd * _accel)
		match etype:
			"spin":
				cam.push_depth(6.,Vector2.DOWN)
				var suspense := -1 if ev.get("suspense") == null else int(ev["suspense"])
				if suspense >= 0:
					AudioDirector.set_suspense_duck(true)
					if cam.depth_enabled: cam.punch_zoom(.01)
					AudioDirector.play_sfx("suspense", 1.0, 0.02, 1.0)
					if beast != null: beast.set_mood(false, true)
					if stage != null: stage.set_dim(0.22, 0.16 / eff_spd)
				spinning_axes = ev["reels"].duplicate()
				var stops := _stops(events,i,final_state["reels"])
				await slot_machine.play_spin_anim(spinning_axes,suspense,eff_spd,stops)
				if suspense >= 0:
					AudioDirector.set_suspense_duck(false)
					if beast != null: beast.set_mood(false, false)
					if stage != null: stage.set_dim(0.0, 0.22 / eff_spd)
			"land":
				var r_idx := int(ev.get("reel", 0))
				if spinning_axes.has(r_idx):
					spinning_axes.erase(r_idx)
				else:
					AudioDirector.play_sfx("land",.94+r_idx*.06,.02)
					beast.trigger_assemble(r_idx)
				if int(ev.get("slip",0)) != 0:
					slot_machine.trigger_slip_sparks(r_idx)
			"lock":
				var locked := bool(ev.get("locked", false))
				AudioDirector.play_sfx("lock" if locked else "unlock", 1.0, 0.03, 0.5)
				if slot_machine != null and slot_machine.has_method("pulse_lock"):
					slot_machine.pulse_lock(int(ev.get("reel", 0)), locked)
					await get_tree().create_timer(.14).timeout
			"card":
				await card_fx.play_card(ev, spd)
			"highlight":
				var items: Array = ev.get("items", [])
				var prev := ShanhaiResolution.preview(final_state) if str(final_state.get("phase", "")) == "modify" else {}
				if not refreshed: ui_refresh_requested.emit(final_state)
				refreshed = true
				await synth_fx.play_highlight(final_state, prev, items, spd)
			"seal":
				var txt := str(ev.get("text", ""))
				if final_state.get("enemyId") == "taotie" and enemy._layered and txt in ["吞槽","归还"]:
					var axis := _captive_axis(before,final_state,events,txt)
					play_seal(txt,axis,eff_spd)
				if txt != "" and vfx != null:
					vfx.spawn_stamp_banner(Vector2(960, 200), txt, InkTheme.CINNABAR, 48, 0.62 / eff_spd)
					AudioDirector.play_sfx("seal", 1.0, 0.03, 1.0)
				await get_tree().create_timer(0.14 / eff_spd).timeout
			"devour":
				if beast != null and vfx != null:
					vfx.spawn_damage_number(vfx.to_local(beast.get_socket_world("chest"))-Vector2(0,92), "吞盾 +" + str(int(ev.get("amount", 0))), "void", 40)
			"evolve":
				var rp: Vector2 = synth_fx.get_reel_pos.call(int(ev.get("reel", 0)))
				await synth_fx.play_evolve(rp, str(DataDB.parts.get(ev.get("partId",""),{}).get("name","蜕变")), spd)
			"strike":
				var res: Dictionary = ev.get("result", {})
				var lineup: Dictionary = ev.get("lineup", {})
				await beat_scorer.play_steps(res, spd)
				await attack_fx.play_player_strike(final_state, res, lineup, spd)
			"enemy":
				await attack_fx.play_enemy_hit(str(final_state.get("enemyId", "")), int(ev.get("damage", 0)), int(ev.get("blocked", 0)), str(ev.get("name", "")), spd)
			"stage":
				if vfx != null:
					vfx.trigger_impact_frame(vfx.to_local(enemy.get_hit_center_world()))
					vfx.spawn_stamp_banner(Vector2(960, 250), "二阶显现", InkTheme.CINNABAR, 62, 0.9 / eff_spd)
				if cam != null:
					cam.add_trauma(0.55)
				AudioDirector.play_sfx("stage", 1.0, 0.01, 2.5)
				await get_tree().create_timer(0.42 / eff_spd).timeout
			"revive":
				if vfx != null and beast != null:
					vfx.spawn_spirit_array(beast.position, "baize", "metal", 230.0, 0.85 / eff_spd)
					vfx.spawn_stamp_banner(vfx.to_local(beast.get_socket_world("chest"))-Vector2(0,110), "补天复生", InkTheme.AMBER, 58, 0.9 / eff_spd)
					beast.flash(Color(1.0, 0.95, 0.72), 0.25)
				AudioDirector.play_sfx("revive", 1.0, 0.01, 2.5)
				await get_tree().create_timer(0.45 / eff_spd).timeout
			"won":
				await attack_fx.play_victory_capture(spd)
			"lost":
				AudioDirector.play_sfx("lost", 1.0, 0.01, 2.0)
				if beast != null:
					beast.dissolve_to(0.95, 0.65 / eff_spd, Color(1.8, 0.35, 0.25, 1.0))
				await get_tree().create_timer(0.55 / eff_spd).timeout
			"undo":
				card_fx.gather_kind = card_fx.prior_gather
				AudioDirector.play_sfx("select", 0.85, 0.02, 0.5)
				await get_tree().create_timer(0.10 / eff_spd).timeout
			"turn":
				card_fx.gather_kind = ""
				if not refreshed: ui_refresh_requested.emit(final_state)
				refreshed = true
				await get_tree().create_timer(0.08 / eff_spd).timeout
		i += 1

	cam.settle()
	busy = false
	_reset_accel()
	if not refreshed: ui_refresh_requested.emit(final_state)
	playback_finished.emit(final_state)

func _stops(events: Array, start: int, reels: Array) -> Dictionary:
	var stops := {}
	for j in range(start+1,events.size()):
		var event: Dictionary = events[j]
		if event["type"] == "spin": break
		if event["type"] != "land": continue
		var index := int(event["reel"])
		var r: Dictionary = reels[index]
		var slots: Array = r["slots"]
		var stop := int(r["currentIndex"])
		if slots[stop]["partId"] != event["partId"]:
			for k in slots.size():
				if slots[k]["partId"] == event["partId"]:
					stop = k
					break
		stops[index] = stop
	return stops

# A seal has no axis. Do not guess the order of several changes in one resolution.
static func _captive_axis(before: Dictionary, after: Dictionary, events: Array, text: String) -> int:
	var changes := 0
	for event in events:
		if event.type == "seal" and event.get("text") in ["吞槽","归还"]: changes += 1
	if changes != 1: return -1
	var current: Dictionary = after.get("captive",{})
	var added := current.keys().filter(func(uid): return not before.has(uid))
	var removed := before.keys().filter(func(uid): return not current.has(uid))
	if added.size()+removed.size()!=1: return -1
	var diff := added if text=="吞槽" else removed
	if diff.is_empty(): return -1
	var axis := -1
	for i in after.reels.size():
		for slot in after.reels[i].slots:
			if str(slot.uid) != str(diff[0]): continue
			if axis!=-1: return -1
			axis = i
	return axis

func play_seal(text: String, axis: int, rate: float) -> void:
	if not enemy._layered or text not in ["吞槽","归还"]: return
	var swallowing := text=="吞槽"
	if swallowing: enemy.trigger_swallow(rate)
	else: enemy.trigger_release(rate)
	cam.focus_actor(vfx.to_local(enemy.get_socket_world("mouth")),.6)
	var track := func(): return vfx.ui_point(enemy.get_socket_world("mouth"))
	var mouth: Vector2 = track.call()
	var source := mouth+Vector2(-145,72)
	if axis>=0:
		source = synth_fx.get_reel_pos.call(axis)
	var ribbon := vfx.arc(source,mouth,source.lerp(mouth,.58)-Vector2(110,72))
	if not swallowing: ribbon.reverse()
	var follow := {"end" if swallowing else "start":track} if vfx.quality else {}
	vfx.spawn_ribbon(ribbon,38.,"void",.116/rate,.01/rate,.105/rate,true,InkVfxCanvas.EffectPlane.UI,follow)
