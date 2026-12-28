class_name ShanhaiWorldEvent
extends RefCounted

const E := preload("res://core/world_economy.gd")
const S := preload("res://core/world_sim.gd")
const W := preload("res://core/world_state.gd")
const R := preload("res://core/rng.gd")

static func available(w: Dictionary, def: Dictionary) -> bool:
	if def.id in w.get("eventHistory",{}): return false
	if def.has("trade"): return true
	if def.regionId!=w.regionId: return false
	if not def.has("requires"): return true
	return w.get("causality",{}).get(def.id,{}).get("status")=="pending" and w.eventHistory.get(def.requires,{}).get("choice")==0

static func positions(w: Dictionary) -> Dictionary:
	var map := E._map(w)
	ShanhaiWorldQuest.apply_region_mutations(map,{})
	return S.layout(w,map).stories

static func nearby(w: Dictionary, id: String) -> Dictionary:
	var ev: Dictionary = w.get("simulation",{}).get("activeEvents",{}).get(id,{})
	if not ev or ev.regionId!=w.regionId or ev.expires<=S.month_key(w): return {}
	return ev if E._pos(w).distance_squared_to(S.tile(ev.pos))<=2 else {}

static func at_stall(w: Dictionary, night: String) -> bool:
	if night: return nearby(w,night).get("type")=="night"
	if not w.features.get("ghost_market",false): return false
	for entry in DataDB.world_region(w.regionId).towns:
		var town := DataDB.world_town(entry.id)
		if "market" in town.facilities and E._pos(w)==S.tile(town.springPos): return true
	return false

static func choose(w: Dictionary, a: Dictionary) -> Dictionary:
	var id := str(a.get("id",""))
	var def: Dictionary = DataDB.world_events.get(id,{})
	var index := int(a.get("choice",-1))
	if not def or index<0 or index>1 or not available(w,def): return E._no("此缘未至或已经了结")
	var story: Dictionary = DataDB.stories[int(def.story)]
	var choice: Dictionary = story.choices[index]
	var night := str(a.get("night",""))
	if def.has("trade"):
		if not at_stall(w,night): return E._no("请在鬼市暗摊立契")
	else:
		var at: Vector2i = positions(w).get(id,Vector2i(-9,-9))
		if night or at.distance_squared_to(E._pos(w))>2: return E._no("请前往奇遇所在之地")
	var rng := {"seed":int(w.seed)^id.hash()}
	var out := _contract(w,story.trade,a,rng) if story.has("trade") and index==0 else _resolve(w,choice,rng)
	if not out.ok: return out
	w.get_or_add("eventHistory",{})[id] = {"choice":index,"monthKey":S.month_key(w),"regionId":w.regionId}
	if def.has("requires"): w.causality[id].status = "completed"
	if id=="east_ridge":
		E._give(w,{"kind":"materials","id":"sea_gem"})
		out.message += "　·　得东海灵石，循五色石可架桥"
	if index==0:
		for next in DataDB.world_events.values():
			if next.get("requires")==id:
				w.get_or_add("causality",{})[next.id] = {"source":id,"targetRegion":next.regionId,"status":"pending"}
				out.message += "　·　缘续"+DataDB.world_region(next.regionId).name
	if night: finish(w,night)
	E.clear_markers(w,id)
	return out

static func finish(w: Dictionary, id: String) -> void:
	w.simulation.activeEvents.erase(id)
	E.clear_markers(w,id)

static func timed(w: Dictionary, id: String) -> Dictionary:
	var ev := nearby(w,id)
	if not ev: return E._no("时机已过或尚未抵达")
	var rng := S.stream(w,id)
	var out: Dictionary
	match ev.type:
		"meteor":
			w.insight += 2
			out = E._ok("天降灵石 · 悟点 +2")
		"treasure":
			var item := E._loot(DataDB.world_economy.regions[w.regionId].elite,rng)
			E._give(w,item)
			out = E._ok("异宝现世 · "+E.item_name(item.kind,item.id))
		_: return E._no("尚需赴战或缔契")
	finish(w,id)
	return out

static func _rewrite(slot: Dictionary, id: String) -> void:
	slot.partId = id
	slot.evolutionProgress = {}

static func _life(w: Dictionary, amount: int) -> void:
	w.lifeDelta = int(w.get("lifeDelta",0))+amount
	w.maxHp += amount
	w.hp = mini(W.effective_max_hp(w),int(w.hp)+maxi(0,amount))

static func _rare(w: Dictionary, rng: Dictionary) -> String:
	var pool := DataDB.relic_order.filter(func(k): return DataDB.relics[k].rarity in ["elite","boss"] and k not in w.relics and k not in w.bag.relics)
	if not pool: return ""
	var id: String = R.pick(rng,pool)
	w.bag.relics.append(id)
	return DataDB.relics[id].name

static func _resolve(w: Dictionary, c: Dictionary, rng: Dictionary) -> Dictionary:
	match c.id:
		"coin": return E._ok(c.name,-int(c.amount))
		"rest": w.hp = mini(W.effective_max_hp(w),w.hp+c.amount)
		"life": _life(w,c.amount)
		"stone","card":
			if w.hp<=c.get("amount",0): return E._no("气运不足")
			w.hp -= c.get("amount",0)
			w.deck.append(c.cardId)
		"staff":
			var removed := 0
			for r in w.reels:
				if not r.unlocked: continue
				for slot in r.slots.duplicate():
					if DataDB.parts[slot.partId].element!="water": continue
					removed += 1
					if r.slots.size()>3: r.slots.erase(slot)
					else: _rewrite(slot,DataDB.initial_slots[r.axis].filter(func(k):return DataDB.parts[k].element!="water")[0])
				r.currentIndex = mini(r.currentIndex,r.slots.size()-1)
			if not removed or "staff" in w.relics or "staff" in w.bag.relics: return E._no("需有水系部位且未持手杖")
			w.bag.relics.append("staff")
		"omen": return _omen(w,c.effect,rng)
		_: return E._no("未识别的奇遇")
	return E._ok(c.name+" · "+c.description)

static func _usable(slot: Dictionary) -> bool:
	return DataDB.parts[slot.partId].tier!="junk"

static func _omen(w: Dictionary, effect: String, rng: Dictionary) -> Dictionary:
	var head: Array = w.reels[0].slots
	var body: Array = w.reels[1].slots
	var tail: Array = w.reels[2].slots
	var active: Array = w.reels.filter(func(r):return r.unlocked)
	match effect:
		"patch":
			if w.hp<=6: return E._no("气运不足")
			w.hp -= 6
			var repaired := 0
			for r in active:
				for slot in r.slots:
					if _usable(slot): continue
					_rewrite(slot,DataDB.initial_slots[r.axis][0])
					repaired += 1
			if not repaired: body[0].enchant = "omni_pattern"
			return E._ok("补缺 · 修复 %d 槽"%repaired if repaired else "躯轴首槽 · 万象纹")
		"copy":
			if not _usable(head[0]): return E._no("首槽已废")
			_rewrite(head[-1],head[0].partId)
			for stat in ["permAttackBonus","permShieldBonus"]: head[-1][stat] = max(head[-1][stat],head[0][stat])
			return E._ok("借影 · "+DataDB.parts[head[0].partId].name)
		"curse":
			var slots := body.filter(_usable)
			if slots.size()<2: return E._no("躯槽不足")
			var prize := _rare(w,rng)
			if not prize: return E._no("法宝已齐")
			_rewrite(slots[-1],"rock")
			return E._ok("典骨 · "+prize)
		"melt":
			active.sort_custom(func(a,b):return a.slots.size()>b.slots.size())
			var target: Dictionary = active[0]
			if target.slots.size()<=3: return E._no("已至三槽下限")
			for r in active:
				if r.slots.size()>3 and not r.slots.all(_usable):
					target = r
					break
			var idx: int = target.slots.find_custom(func(s):return not _usable(s))
			target.slots.remove_at(idx if idx>=0 else target.slots.size()-1)
			target.currentIndex = mini(target.currentIndex,target.slots.size()-1)
			w.eventMult = float(w.get("eventMult",0))+0.35
			w.severed = int(w.get("severed",0))+1
			return E._ok("弃骨 · 倍率 +0.35")
		"vow":
			if w.maxHp<40: return E._no("气运上限须保留 30")
			_life(w,-10)
			w.insight += 2
			return E._ok("背碑 · 悟点 +2")
		"cleanse":
			var total := 0
			for r in active:
				for s in r.slots:
					var branches: Array = DataDB.parts[s.partId].get("evolutions",[])
					if not branches: continue
					var first: Dictionary = branches[0]
					var key: String = first.targetPartId
					s.evolutionProgress[key] = int(s.evolutionProgress.get(key,0))+1
					if s.evolutionProgress[key]>=ShanhaiProgression.evolution_goal(w,first): _rewrite(s,key)
					total += 1
					break
			return E._ok("洗髓 · %d 部位精进"%total,22) if total else E._no("无可进化部位")
		"stake":
			if R.next_float(rng)<0.6:
				if not _usable(tail[-1]): _rewrite(tail[-1],"feather")
				tail[-1].enchant = "crimson_gold"
				tail[-1].permAttackBonus += 10
				return E._ok("赤金落印 · 永久攻 +10，受兽阶限制")
			_rewrite(tail[-1],"rock")
			return E._ok("签断 · 尾轴末槽化石")
		"forge":
			for i in 3:
				var r: Dictionary = w.reels[i]
				var pool := DataDB.part_order.filter(func(k):return DataDB.parts[k].tier=="rare" and DataDB.parts[k].axis==r.axis)
				_rewrite(r.slots[-1],R.pick(rng,pool))
			return E._ok("重铸 · 三轴末槽化珍稀",28)
		"sun":
			if w.hp<=8: return E._no("气运不足")
			w.hp -= 8
			_rewrite(tail[0],"phoenix")
			return E._ok("日落于尾 · 凤凰真羽")
		"fish":
			if w.deck.size()<=6: return E._no("须留六张牌")
			w.deck.pop_back()
			return E._ok("放流",-48)
		"forest","jadeWing","bolt":
			var axis := ["forest","bolt","jadeWing"].find(effect)
			var usable: Array = w.reels[axis].slots.filter(_usable)
			if not usable: return E._ok("无可用槽 · 改赠妖丹",-90)
			var slot: Dictionary = usable[0]
			if axis==2: slot.permShieldBonus += 8
			else: slot.permAttackBonus += 9 if axis==0 else 8
			if slot.enchant=="none": slot.enchant = ["taichu_ink","thunder_seal","azure_plume"][axis]
			return E._ok("旧缘得报 · "+DataDB.parts[slot.partId].name)
		"elixir":
			for i in w.deck.size():
				var up := DataDB.upgrade_card_id(w.deck[i])
				if up!=w.deck[i]:
					w.deck[i] = up
					return E._ok("丹成 · "+DataDB.cards[up].name)
			return E._ok("丹成 · 改赠妖丹",-80)
	return E._no("无效奇遇")

static func offerings(w: Dictionary) -> Array:
	var items := []
	var seen := {}
	for id in w.relics+w.bag.relics:
		if DataDB.relics[id].rarity!="common": continue
		# The existing ledger attaches upgraded stars to just the last owned copy.
		var stars := 1 if id in seen else int(w.get("relicStars",{}).get(id,1))
		items.append({"id":id,"stars":stars})
		seen[id] = true
	return items

static func _power(s: Dictionary) -> float:
	var p: Dictionary = DataDB.parts[s.partId]
	return p.baseAttack+p.baseShield+s.permAttackBonus+s.permShieldBonus+s.get("divineAttackBonus",0)+s.get("divineShieldBonus",0)+10*(p.addMult+s.permMultBonus+s.get("divineMultBonus",0))

static func best_three(reel: Dictionary) -> Array:
	var slots: Array = reel.slots.filter(_usable)
	slots.sort_custom(func(a,b):return _power(a)>_power(b))
	return slots.slice(0,3).map(func(s):return s.uid)

static func _contract(w: Dictionary, trade: String, a: Dictionary, rng: Dictionary) -> Dictionary:
	var ids: Array = a.get("slots",[])
	var slots := []
	var reels := []
	for uid in ids:
		for r in w.reels:
			if not r.unlocked: continue
			for slot in r.slots:
				if slot.uid==uid and _usable(slot) and slot not in slots:
					slots.append(slot)
					reels.append(r)
	if slots.size()!=ids.size(): return E._no("轮槽重复、不可用或已变更")
	match trade:
		"blood":
			if slots.size()!=3 or reels[0]!=reels[1] or reels[1]!=reels[2]: return E._no("请在同一轴精选三槽")
			var r: Dictionary = reels[0]
			if r.slots.size()<=3: return E._no("已至三槽下限")
			if not best_three(r).all(func(uid):return uid in ids): return E._no("须保留最强的三槽")
			w.severed = int(w.get("severed",0))+r.slots.size()-3
			r.slots = r.slots.filter(func(s):return s.uid in ids)
			r.currentIndex = 0
			for slot in slots: slot.permMultBonus = snappedf(slot.permMultBonus+0.35,0.000001)
			w.bloodPrice = int(w.get("bloodPrice",0))+8
			return E._ok("血祭成契 · 三槽各加 0.35 倍率")
		"pin":
			if slots.size()!=1 or slots[0].get("extraEnchant","") not in ["","none"]: return E._no("请选一个尚无双印的槽位")
			if DataDB.machines[w.machineId].locks<=w.get("pinDebt",0): return E._no("已无常备锁魂钉")
			var s: Dictionary = slots[0]
			if s.enchant=="none": s.enchant = "taichu_ink"
			s.extraEnchant = "crimson_gold" if s.enchant=="taichu_ink" else "taichu_ink"
			w.pinDebt = int(w.get("pinDebt",0))+1
			return E._ok("双印已成 · 每回合少一钉")
		"life":
			if w.maxHp<45: return E._no("气运不足 · 立契后上限须至少 30")
			var targets: Array = a.get("targets",[])
			if slots.size()!=2 or targets.size()!=2: return E._no("请选择两个可蜕变部位及分支")
			for i in 2:
				var branches: Array = DataDB.parts[slots[i].partId].get("evolutions",[])
				if not branches.any(func(branch):return branch.targetPartId==targets[i]): return E._no("分支不符")
				_rewrite(slots[i],targets[i])
			var prize := _rare(w,rng)
			if not prize: return E._no("稀有法宝已齐")
			_life(w,-15)
			return E._ok("两槽蜕变 · 得"+prize)
		"melt":
			var items := offerings(w)
			if items.size()<2 or "reliquary" in w.relics+w.bag.relics: return E._no("须持两件普通法宝，且未熔铸")
			var stars := 0
			for item in items:
				stars += item.stars
				if item.id in w.relics: w.relics.erase(item.id)
				else: w.bag.relics.erase(item.id)
				w.get("relicStars",{}).erase(item.id)
			w.melted = stars
			w.bag.relics.append("reliquary")
			W.equip_relic(w,"reliquary")
			return E._ok("熔成混沌百宝鉴 · 共 %d 星"%stars)
	return E._no("无此契约")
