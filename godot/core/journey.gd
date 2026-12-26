class_name ShanhaiJourney
extends RefCounted

## Complete run manager covering campaign (4 acts, map, forge, altar, ghost market, events),
## sandbox (3-battle trial), challenge (问道 36 levels), tower (无尽天梯), and daily (每日残卷).

static func create_journey(config: Dictionary) -> Dictionary:
	var mode := str(config.get("mode", "campaign"))
	var seed_val := int(config.get("seed", 2026))
	var machine_id := str(config.get("machineId", "bronze"))
	var trial := int(config.get("trial", 0))
	var level := int(config.get("level", 1))
	var rng := {"seed": seed_val & ShanhaiRng.MASK32}

	var first_enemy := "xingxing"
	var act := 1
	var map_nodes: Array = []
	var scene := "battle"
	var campaign := (mode == "campaign")
	var tower := (mode == "tower")

	if mode == "sandbox":
		var g: Array = DataDB.gauntlet
		first_enemy = str(g[0])
		for i in range(g.size()):
			map_nodes.append({"id": "s-" + str(i), "kind": "boss" if i == g.size() - 1 else "battle", "enemyId": str(g[i]), "cleared": false})
	elif mode == "challenge":
		var ch: Dictionary = DataDB.challenges[clampi(level - 1, 0, DataDB.challenges.size() - 1)]
		first_enemy = str(ch["enemyId"])
		machine_id = str(ch.get("machineId", machine_id))
		map_nodes.append({"id": "c-0", "kind": "boss", "enemyId": first_enemy, "cleared": false})
	elif mode == "tower":
		first_enemy = str(ShanhaiRng.pick(rng, ["xingxing", "lushu", "yulu", "gudiao"]))
		map_nodes.append({"id": "t-1", "kind": "battle", "enemyId": first_enemy, "cleared": false})
	else:
		map_nodes = generate_act_map(seed_val, act)
		first_enemy = str(map_nodes[0].get("enemyId", "xingxing"))
		scene = "map"

	var b_cfg := {
		"seed": seed_val,
		"enemyId": first_enemy,
		"machineId": machine_id,
		"trial": trial,
		"campaign": campaign,
		"tower": tower,
	}
	if mode == "challenge":
		var ch: Dictionary = DataDB.challenges[clampi(level - 1, 0, DataDB.challenges.size() - 1)]
		b_cfg["deck"] = ch.get("deck", DataDB.initial_deck).duplicate()
		var custom_reels: Array = []
		var axes := ["head", "body", "tail", "wing", "aura"]
		var raw_r: Array = ch.get("reels", [])
		for i in range(raw_r.size()):
			custom_reels.append(ShanhaiSetup.start_reel(axes[i], raw_r[i]))
		if not custom_reels.is_empty():
			b_cfg["reels"] = custom_reels
		b_cfg["hp"] = int(ch.get("maxHp", 75))
		b_cfg["maxHp"] = int(ch.get("maxHp", 75))
		var b := ShanhaiSetup.create_battle(b_cfg)
		b["enemyHp"] = int(ch.get("hp", b["enemyHp"]))
		b["enemyMaxHp"] = int(ch.get("hp", b["enemyMaxHp"]))
		b["enemyShield"] = int(ch.get("shield", 0))
		return {
			"mode": mode, "initialSeed": seed_val, "act": 1, "step": 1, "gold": 50, "wins": 0,
			"floor": 1, "level": level, "stars": 0, "seals": {"war": false, "craft": false, "altar": false},
			"map": map_nodes, "scene": "battle", "battle": b, "rewards": {},
		}

	var battle := ShanhaiSetup.create_battle(b_cfg)
	return {
		"mode": mode,
		"initialSeed": seed_val,
		"act": act,
		"step": 0 if scene == "map" else 1,
		"gold": int(DataDB.rules.get("coins", 50)),
		"wins": 0,
		"floor": 1,
		"level": level,
		"stars": 0,
		"seals": {"war": false, "craft": false, "altar": false},
		"map": map_nodes,
		"scene": scene,
		"battle": battle,
		"rewards": {},
	}

static func generate_act_map(seed_val: int, act: int) -> Array:
	var rng := {"seed": (seed_val ^ (act * 7919)) & ShanhaiRng.MASK32}
	var normals: Array = ["xingxing", "lushu", "yulu", "gudiao"]
	var elites: Array = ["qiongqi", "baihu", "zheng", "dijiang"]
	var boss := "xingtian"
	if act == 2:
		normals = ["baihu", "zheng", "cangfeng", "zhuyan"]
		elites = ["dijiang", "zhujian", "fei"]
		boss = "taotie"
	elif act == 3:
		normals = ["xuanwu", "qitu", "xiangliu", "fei"]
		elites = ["luwu", "zhuyin"]
		boss = "gonggong"
	elif act == 4:
		return [
			{"id": "a4-0", "kind": "altar", "label": "大荒造物坛", "cleared": false},
			{"id": "a4-1", "kind": "boss", "enemyId": "chaos", "label": "混沌", "cleared": false},
		]
	var kinds := ["battle", "event", "forge", "battle", "altar", "market", "elite", "rest", "battle", "boss"]
	var out: Array = []
	for i in range(kinds.size()):
		var k := str(kinds[i])
		var node := {"id": "a%d-%d" % [act, i], "kind": k, "cleared": false, "row": i, "lane": (i % 3) - 1}
		if k == "battle":
			node["enemyId"] = str(ShanhaiRng.pick(rng, normals))
			node["label"] = str(DataDB.enemies[node["enemyId"]]["name"])
		elif k == "elite":
			node["enemyId"] = str(ShanhaiRng.pick(rng, elites))
			node["label"] = str(DataDB.enemies[node["enemyId"]]["name"])
		elif k == "boss":
			node["enemyId"] = boss
			node["label"] = str(DataDB.enemies[boss]["name"])
		elif k == "forge": node["label"] = "天工铸炉"
		elif k == "altar": node["label"] = "造物坛"
		elif k == "market": node["label"] = "鬼市"
		elif k == "event": node["label"] = "山海奇遇"
		elif k == "rest": node["label"] = "松崖歇息"
		out.append(node)
	return out

static func roll_rewards(j: Dictionary) -> Dictionary:
	var rng := {"seed": (int(j["initialSeed"]) ^ (int(j["wins"]) * 31337 + int(j["act"]) * 101)) & ShanhaiRng.MASK32}
	var all_cards: Array = DataDB.card_order.filter(func(c): return not str(c).ends_with("+") and str(DataDB.cards[c]["rarity"]) != "special")
	var card_picks: Array = ShanhaiRng.shuffle(rng, all_cards).slice(0, 3)
	var all_parts: Array = DataDB.part_order.filter(func(p):
		var d: Dictionary = DataDB.parts[p]
		return str(d.get("tier", "")) != "junk" and int(d.get("act", 1)) <= int(j["act"]) + 1
	)
	var part_picks: Array = ShanhaiRng.shuffle(rng, all_parts).slice(0, 3)
	var relic_pool: Array = DataDB.circulating_relics.filter(func(r): return not j["battle"]["relics"].has(r))
	var relic_pick := str(ShanhaiRng.pick(rng, relic_pool)) if not relic_pool.is_empty() else ""
	var gold_gain := 24 + int(j["act"]) * 10 + ShanhaiRng.rand_int(rng, 18)
	return {"cards": card_picks, "parts": part_picks, "relic": relic_pick, "gold": gold_gain}
