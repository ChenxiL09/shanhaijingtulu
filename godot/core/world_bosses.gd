class_name ShanhaiWorldBosses
extends RefCounted

const IDS := ["xiangliu_boss","yinglong_boss","zhulong_boss"]
const E := preload("res://core/evaluator.gd")
const POSES := ["毒","洪","啮"]

static func initialize(s: Dictionary) -> void:
	var env: Dictionary = s.get("env_mods",{})
	match s.enemyId:
		"xiangliu_boss":
			s.pose = "毒"
			s.severedHeads = 0
			s.poisonStacks = clampi(env.get("poison_stacks",9),0,9)
		"yinglong_boss":
			s.weather = env.get("weather","drought")
			s.rainForcedTurn = 0
		"zhulong_boss":
			s.daylight = env.get("daylight",true)
			s.frozenAxis = -1

static func stage_name(s: Dictionary, stage: int) -> String:
	var def: Dictionary = DataDB.enemies[s.enemyId]
	return def[["title","shiftTitle","finalTitle"][stage-1]]

static func intent(s: Dictionary) -> void:
	var def: Dictionary = DataDB.enemies[s.enemyId]
	s.intent.description = def[["description","shiftDescription","finalDescription"][s.stage-1]]
	match s.enemyId:
		"xiangliu_boss":
			s.intent.name = "%s · %d首 / 毒%d"%[s.pose,9-s.severedHeads,s.poisonStacks]
		"yinglong_boss":
			s.intent.name = "霆雨" if s.weather=="rain" else "大旱"
			if s.get("env_mods",{}).get("weather_seal",false) and s.turn==1: s.intent.name = "控天符印"
		"zhulong_boss":
			s.intent.name = stage_name(s,s.stage)

static func eye_active(s: Dictionary) -> bool:
	return s.get("overworld",false) and s.reels.size()>4 and E.is_valid(s.reels[4]) and E.current_part(s.reels[4]).id=="zhulongEye"

static func matches(reels: Array, id: String) -> bool:
	if not E.matches_recipe(reels,id): return false
	var req: Dictionary = DataDB.recipes[id].requiredPartIds
	if req.size()>reels.size(): return false
	for i in range(3,req.size()):
		var r: Dictionary = reels[i]
		if not E.is_valid(r) or E.current_part(r).id not in req.get(r.axis,[]): return false
	return true

# Re-price only the normal part of a hit. Preserve true damage and the actual
# armour carried forward, including pierce, shatter and existing guard effects.
static func _scale_hit(s: Dictionary, p: Dictionary, factor: float) -> void:
	if p.flow.hold: return
	var old: int = p.damage-p.trueDamage
	var blocked: int = maxi(0,p.damage-p.hpDamage)
	# Protected HP floors are not armour. Only the consumed guard carries into a repriced hit.
	if ShanhaiResolution.phase_floor(s)>0 or p.clash.ward>0:
		blocked = clampi(s.enemyShield-p.devoured-p.enemyShieldAfter,0,mini(old,blocked))
	var normal := roundi(old*factor)
	p.xMult *= factor
	p.damage = normal+p.trueDamage
	var cover := blocked
	if old>0 and blocked==old:
		cover += int(p.enemyShieldAfter)
		if "metal" in p.formation.get("pure",[]): cover /= 2
	var absorbed := mini(normal,cover)
	p.enemyShieldAfter += blocked-absorbed
	p.hpDamage = p.damage-absorbed

static func project_parts(s: Dictionary, p: Dictionary) -> bool:
	if not eye_active(s): return false
	for id in s.get("worldRecipes",[]):
		if not matches(s.reels,id): continue
		var def: Dictionary = DataDB.recipes[id]
		var level := int(s.spirits.get(id,{}).get("level",1))
		var base := E.spirit_multiplier(def,level)
		if s.enemyId=="chaos" and s.stage==1: base *= 0.5
		var old: float = p.mult
		p.mult += base-p.formation.baseMult
		var cap := float(p.clash.shieldCap) if p.clash.shieldCap!=null else INF
		p.shield += floori(p.baseShield*minf(p.mult,cap))-floori(p.baseShield*minf(old,cap))
		var factor := ShanhaiRoots.root_factor(s,{"kind":"spirit"})/ShanhaiRoots.root_factor(s,p.formation)
		if p.clash.guarded:
			factor /= p.clash.factor
			p.clash.guarded = false
			p.clash.factor = 1.
		if p.formation.kind not in ["spirit","custom"]:
			for relic in ["scroll","xuanyuan"]:
				if relic in s.relics: factor *= float(DataDB.relics[relic].xMult)
		if s.enemyId=="chaos" and s.stage>1 and id in s.get("memorized",[]) and not p.clash.interrupted:
			factor *= 0.2
			p.reflected = true
			p.selfDamage += 12
		p.formation = {"kind":"spirit","recipeId":id,"name":def.name,"description":def.description,"baseMult":base,"matched":[0,1,2,3,4]}
		_scale_hit(s,p,factor*p.mult/maxf(old,0.01))
		p.xMult *= old/maxf(p.mult,0.01)
		if not p.flow.hold: ShanhaiBosses._pierce(p,4,"烛照九阴",p.baseAttack*2)
		break
	if s.get("eyeDay",true): _scale_hit(s,p,1.3)
	else: p.shield = floori(p.shield*1.6)
	p.steps.append({"kind":"seal","label":"纵目 · 昼攻" if s.get("eyeDay",true) else "纵目 · 夜守","value":1.3 if s.get("eyeDay",true) else 1.6})
	return true

static func _water_wood(s: Dictionary) -> bool:
	for i in range(1,s.reels.size()):
		var prev: Dictionary = s.reels[i-1]
		var cur: Dictionary = s.reels[i]
		if E.is_valid(prev) and E.is_valid(cur) and E.has_element(prev,"water") and E.has_element(cur,"wood"): return true
	return false

static func _rain(s: Dictionary, p: Dictionary, terrain: Dictionary) -> void:
	var seal: bool = s.turn==1 and s.get("env_mods",{}).get("weather_seal",false)
	p.forceRain = seal or p.clash.auraGuard or _water_wood(s)
	if p.forceRain:
		var counter := float(DataDB.tactics.get("counter",1.4))
		_scale_hit(s,p,counter/p.clash.factor)
		p.clash.merge({"guarded":false,"factor":counter,"interrupted":true},true)
		p.stunned = true
		p.regionalCue = "霆雨破绽 · 双克破招"
	elif s.stage==2:
		terrain.merge({"volleys":1,"volleyDamage":32})
		p.regionalCue = "霆雨重击 · 追雷三十二" if s.weather=="rain" else "旱雷迸发 · 追雷三十二"

static func phase_floor(s: Dictionary) -> int:
	var parts := 2 if s.enemyId=="yinglong_boss" else 3
	return ceili(float(s.enemyMaxHp)*(parts-s.stage)/parts)

static func project(s: Dictionary, p: Dictionary, terrain: Dictionary) -> void:
	match s.enemyId:
		"yinglong_boss": _rain(s,p,terrain)
		"zhulong_boss":
			_scale_hit(s,p,1.5 if s.daylight else 0.5)
			p.shield *= 0 if s.daylight else 2
			p.regionalCue = "昼 · 炎夏无盾" if s.daylight else "夜 · 玄冬双盾"
			if s.frozenAxis>=0: p.regionalCue = "冬冻%s轴 · 锁轴或施符解冻"%DataDB.axis_names[s.reels[s.frozenAxis].axis]
			if s.stage==3: terrain.merge({"volleys":1,"volleyDamage":36})
	var limit := phase_floor(s)
	p.transition = limit>0 and s.enemyHp-p.hpDamage<=limit
	if p.transition: p.hpDamage = maxi(0,s.enemyHp-limit)
	if s.enemyId=="xiangliu_boss":
		var poison := int(s.poisonStacks) if s.pose=="毒" or s.stage==3 else 0
		var recoil := (6 if p.clash.auraGuard else 12) if p.transition else 0
		p.selfDamage += poison+recoil
		terrain.recoil = poison+recoil
		p.regionalCue = "沸泽断首 · 反伤 %d"%recoil if recoil else "%s · 毒伤 %d"%[s.pose,poison]
		if s.pose=="洪": terrain.merge({"volleys":1,"volleyDamage":24})

static func finish(s: Dictionary, events: Array) -> void:
	var p := {}
	for ev in events:
		if ev.type=="strike": p = ev.result
	if not p: return
	s.regionalCue = p.get("regionalCue","")
	if p.transition:
		s.stage += 1
		s.shiftTurn = s.turn
		events.append({"type":"stage","stage":s.stage})
		s.log.push_front(stage_name(s,s.stage))
	match s.enemyId:
		"xiangliu_boss":
			if p.transition: s.severedHeads += 3
			s.pose = POSES[int(s.turn)%3]
		"yinglong_boss":
			if p.forceRain: s.rainForcedTurn = s.turn
			s.weather = "rain" if p.forceRain or s.weather=="drought" else "drought"
			s.climate = "water" if s.weather=="rain" else "fire"
		"zhulong_boss": _thaw(s)
	if s.regionalCue: s.log.push_front(s.regionalCue)

static func _thaw(s: Dictionary) -> void:
	if s.frozenAxis<0: return
	var r: Dictionary = s.reels[s.frozenAxis]
	for slot in r.slots:
		if slot.uid==s.frozenUid: slot.erase("tempDisabledTurns")
	s.frozenAxis = -1
	s.erase("frozenUid")

static func _winter(s: Dictionary) -> void:
	if s.stage<2 or s.daylight: return
	for i in s.reels.size():
		var r: Dictionary = s.reels[i]
		if r.locked or not E.is_valid(r): continue
		s.frozenAxis = i
		var slot: Dictionary = r.slots[r.currentIndex]
		slot.tempDisabledTurns = 1
		s.frozenUid = slot.uid
		return

# Only the battle controller submits commands here. Simulations and hover previews
# use the pure reducer and never tick the polar clock.
static func commit_polar(state: Dictionary, action: Dictionary) -> Dictionary:
	var input := state
	var thaw: bool = state.frozenAxis>=0 and (action.type=="card" or (action.type=="lock" and action.get("reel")==state.frozenAxis))
	var hot: bool = action.type=="spin" and not state.daylight and state.stage>=2 and state.rerollsThisTurn==1
	if thaw or hot:
		input = state.duplicate(true)
		if thaw: _thaw(input)
		# Bring the existing overload and slip check forward on a summer re-spin.
		if hot: input.rerollsThisTurn += 1
	var result := ShanhaiCombatReducer.reduce(input,action)
	if not result.changed:
		result.state = state
		return result
	var s: Dictionary = result.state
	if thaw and s.get("undo")!=null: s.undo = state.duplicate(true)
	for ev in result.events:
		if ev.type!="spin": continue
		_thaw(s)
		s.daylight = not s.daylight
		if s.stage>=2 and s.daylight and s.rerollsThisTurn>=3: s.overloadMult += 0.4
		if hot: s.rerollsThisTurn -= 1
		_winter(s)
	# Ice may invalidate the formation the reducer highlighted before the clock tick.
	if s.phase=="modify" and s.daylight!=state.daylight:
		var lands := []
		for ev in result.events:
			if ev.type=="land": lands.append(ev.reel)
		result.events = result.events.filter(func(ev): return ev.type!="highlight")
		var items := ShanhaiHighlights.spin_highlights(s,ShanhaiResolution.preview(s),lands)
		if items: result.events.append({"type":"highlight","items":items})
	return result
