class_name ShanhaiWorldNpc
extends RefCounted

const E := preload("res://core/world_economy.gd")
const Sim := preload("res://core/world_sim.gd")
const STAT_NAMES := {"heal":"气运","shield":"护盾","energy":"灵气","attack":"首回攻击","spinsLeft":"转动","freeLocks":"锁魂钉"}

static func interact(w: Dictionary, action: String, a: Dictionary) -> Dictionary:
	var id := str(a.get("id",""))
	var npc := DataDB.world_npc(id)
	if not npc or npc.originRegion!=w.regionId: return E._no("异兽不在本域")
	var s: Dictionary = Sim.ensure(w).npcStates[id]
	var local := E._pos(w).distance_squared_to(Sim.tile(s.currentPos))<=2
	if not local and E._pos(w)!=Sim.tile(DataDB.world_town(npc.townId).springPos): return E._no("请靠近异兽或到驻地听闻阁")
	var month: Dictionary = s.month
	var affinity := int(w.affinity.get(id,0))
	match action:
		"talk":
			if month.get("talk",false): return E._no("本月已听闻 · "+npc.dialogue)
			var site := _tip(w)
			if site: E._mark(w,site,"tip_"+id,npc.name+" · "+site.label)
			month.talk = true
			return _gain(w,id,5,"朱砂已记 · "+site.label if site else npc.dialogue)
		"gift": return _trade(w,npc,month,a)
		"lesson":
			if month.get("lesson",false): return E._no("本月已请教")
			month.lesson = true
			if a.has("uid"):
				for reel in w.reels:
					if not reel.unlocked: continue
					for slot in reel.slots:
						if slot.uid!=a.uid or not ShanhaiProgression.nearest_branch(w,slot): continue
						var evolved := ShanhaiProgression.advance_evolution(w,slot,1)
						return _gain(w,id,3,"蜕变为"+DataDB.parts[evolved].name if evolved else "蜕变进度 +1")
				return E._no("此槽无法参悟")
			w.insight += 1
			return _gain(w,id,3,"参悟 · 悟点 +1")
		"bond":
			if s.bonded: return E._no("已结金兰")
			if affinity<60: return E._no("好感达到 60 可结义")
			s.bonded = true
			return E._ok("缔结誓约 · "+blessing(w,id).text)
		"spar":
			var result := E._ok("友好切磋 · 气运与妖丹无损")
			result.encounter = {"kind":"spar","npc_id":id,"entity_id":id}
			return result
	return E._no("无此交互")

static func _tip(w: Dictionary) -> Dictionary:
	var rt: Dictionary = w.regions.get(w.regionId,{})
	for site in E._map(w).sites:
		if site.id in rt.get("clearedEntities",{}): continue
		if site.kind in ["chest_plain","stele","boss_altar"] and not w.get("markers",{}).values().any(func(m):return m.site==site.id):
			site.label = {"chest_plain":"宝箱","stele":"古碑","boss_altar":"镇域祭坛"}[site.kind]
			return site
	return {}

static func _gain(w: Dictionary, id: String, base: int, text: String) -> Dictionary:
	var gain := mini(100-int(w.affinity.get(id,0)),base+int(ShanhaiRoots.travel_bonuses(w).affinityBonus))
	w.affinity[id] = mini(100,int(w.affinity.get(id,0))+gain)
	return E._ok(text+"　·　好感 +%d"%gain)

static func _trade(w: Dictionary, npc: Dictionary, month: Dictionary, a: Dictionary) -> Dictionary:
	var count := int(month.get("gifts",0))
	if count>=3: return E._no("本月已赠礼三次")
	var kind := str(a.get("kind",""))
	var item := str(a.get("item",""))
	if kind not in ["parts","cards","materials"] or item not in w.bag[kind] or E.item_price(kind,item)<=0: return E._no("请从行囊选择一件可赠之物")
	var liked: bool = item in npc.preferences
	var exchange := ""
	if a.get("exchange",false):
		if not liked: return E._no("易物须用所好之物")
		var gift: Dictionary = npc.gifts[count%npc.gifts.size()]
		E._give(w,gift)
		exchange = "换得"+E.item_name(gift.kind,gift.id)
	w.bag[kind].erase(item)
	month.gifts = count+1
	return _gain(w,npc.id,10 if liked else 4,exchange if exchange else "赠予"+E.item_name(kind,item))

static func spar_result(w: Dictionary, id: String, won: bool) -> Dictionary:
	if id not in DataDB.world_npcs: return {}
	var month: Dictionary = Sim.ensure(w).npcStates[id].month
	var gain := mini(100-int(w.affinity.get(id,0)),(3 if won else 1)+int(ShanhaiRoots.travel_bonuses(w).affinityBonus))
	w.affinity[id] = mini(100,int(w.affinity.get(id,0))+gain)
	var drops := []
	if won and not month.get("won",false):
		month.won = true
		var gift: Dictionary = ShanhaiRng.pick(Sim.stream(w,"spar_"+id),DataDB.world_npcs[id].gifts)
		E._give(w,gift)
		drops.append(gift.duplicate())
	for m in w.simulation.letters:
		if m.npc==id and m.type=="invite" and not m.claimed:
			m.claimed = true
			m.read = true
	Sim.trim_letters(w.simulation)
	return {"npc_id":id,"affinity":gain,"drops":drops}

static func blessing(w: Dictionary, id: String) -> Dictionary:
	var s: Dictionary = w.get("simulation",{}).get("npcStates",{}).get(id,{})
	if not s.get("bonded",false): return {}
	var b: Dictionary = DataDB.world_npc(id).blessing
	var enhanced: bool = w.affinity.get(id,0)>=90
	var value := int(b.value)*(2 if enhanced else 1)
	return {"id":id,"stat":b.stat,"value":value,"left":2-int(s.month.get("assists",0)),
		"text":("%s%s · %s +%d"%[b.name," · 进境" if enhanced else "",STAT_NAMES[b.stat],value])}

static func assist(w: Dictionary, battle: Dictionary, id: String) -> void:
	var b := blessing(w,id)
	if not b or b.left<=0: return
	match b.stat:
		"heal": battle.hp = mini(battle.maxHp,battle.hp+b.value)
		"attack": battle.spell.attack += b.value
		_: battle[b.stat] += b.value
	battle.blessing = b
	battle.log.push_front(DataDB.world_npcs[id].name+"助战 · "+b.text)

static func consume(w: Dictionary, battle: Dictionary, ctx: Dictionary) -> bool:
	if not battle.has("blessing"): return true
	var id := str(ctx.get("ally_npc_id",""))
	var b := blessing(w,id)
	if not b or b!=battle.blessing or b.left<=0 or battle.battleNumber!=w.battles: return false
	w.simulation.npcStates[id].month.assists = 3-b.left
	return true
