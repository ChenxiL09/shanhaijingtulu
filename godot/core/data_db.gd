extends Node

## Central read-only database loaded from exported JSON tables (res://data/*.json).

var rules: Dictionary = {}
var element_names: Dictionary = {}
var genus_names: Dictionary = {}
var axis_names: Dictionary = {}
var tier_names: Dictionary = {}

var initial_slots: Dictionary = {}
var parts: Dictionary = {}
var part_order: Array = []
var world_boss_part_ids: Array = []
var late_part_ids: Array = []
var ascended_ids: Array = []
var inlays: Dictionary = {}
var molt_names: Dictionary = {}
var branches: Dictionary = {}

var recipes: Dictionary = {}
var recipe_order: Array = []
var world_recipe_order: Array = []

var initial_deck: Array = []
var cards: Dictionary = {}
var card_order: Array = []
var arcana_ids: Array = []
var upgradeable_cards: Array = []
var machine_cards: Dictionary = {}

var enemies: Dictionary = {}
var enemy_order: Array = []
var world_enemy_order: Array = []
var boss_rules: Dictionary = {}
var prologues: Array = []
var boss_verses: Dictionary = {}

var enchants: Dictionary = {}
var relics: Dictionary = {}
var relic_order: Array = []
var circulating_relics: Array = []
var machines: Dictionary = {}
var machine_order: Array = []
var trials: Array = []
var resonances: Array = []

var epithets: Dictionary = {}
var gazetteer: Dictionary = {}
var species_name_limit: int = 12
var spirit_goal: int = 3
var talent_bonus: Dictionary = {}
var talents: Dictionary = {}

var volume_names: Array = []
var chapters: Array = []
var wildlife: Array = []
var gauntlet: Array = []
var trail_names: Dictionary = {}
var path_rules: Dictionary = {}
var spoils: Dictionary = {}
var offerings: Dictionary = {}
var prices: Dictionary = {}
var blessings: Array = []
var chapter_blessings: Array = []
var stories: Array = []
var returning_stories: Dictionary = {}

var challenge_title: String = ""
var challenge_chapters: Array = []
var outer_rules: String = ""
var objective_text: Dictionary = {}
var challenges: Array = []
var feats: Dictionary = {}

var terraces: Array = []
var tower_rules: Dictionary = {}
var stairways: Dictionary = {}

var conquers: Dictionary = {}
var weakness: Dictionary = {}
var tactics: Dictionary = {}
var campaign_rules: Dictionary = {}
var patterns: Dictionary = {}
var warded_enemies: Array = []
var opening_armor: Dictionary = {}
var highland_enemies: Array = []

var skeletons: Dictionary = {}
var feet: Dictionary = {}
var joint_by_axis: Dictionary = {}
var depth_visuals: Dictionary = {}
var world_regions: Dictionary = {}
var world_economy: Dictionary = {}
var world_towns: Dictionary = {}
var world_quests: Dictionary = {}
var world_npcs: Dictionary = {}
var world_events: Dictionary = {}
var boss_ascensions: Dictionary = {}
var stack_atlases: Dictionary = {}
var stack_prototypes: Dictionary = {}

var _tex_cache: Dictionary = {}
var _stack_path := ""
var _loaded: bool = false

func _ready() -> void:
	ensure_loaded()

func ensure_loaded() -> void:
	if _loaded:
		return
	_loaded = true

	var r := _load_json("rules.json")
	rules = r.get("rules", {})
	element_names = r.get("elementNames", {})
	genus_names = r.get("genusNames", {})
	axis_names = r.get("axisNames", {})
	tier_names = r.get("tierNames", {})

	var p := _load_json("parts.json")
	initial_slots = p.get("initialSlots", {})
	parts = p.get("parts", {})
	part_order = p.get("partOrder", [])
	world_boss_part_ids = p.get("worldBossPartIds", [])
	late_part_ids = p.get("latePartIds", [])
	ascended_ids = p.get("ascendedIds", [])
	inlays = p.get("inlays", {})
	molt_names = p.get("moltNames", {})
	branches = p.get("branches", {})

	var rec := _load_json("recipes.json")
	recipes = rec.get("recipes", {})
	recipe_order = rec.get("order", [])
	world_recipe_order = rec.get("worldRecipeOrder", [])

	var c := _load_json("cards.json")
	initial_deck = c.get("initialDeck", [])
	cards = c.get("cards", {})
	card_order = c.get("cardOrder", [])
	arcana_ids = c.get("arcanaIds", [])
	upgradeable_cards = c.get("upgradeable", [])
	machine_cards = c.get("machineCards", {})

	var e := _load_json("enemies.json")
	enemies = e.get("enemies", {})
	enemy_order = e.get("enemyOrder", [])
	world_enemy_order = e.get("worldEnemyOrder", [])
	boss_rules = e.get("bossRules", {})
	prologues = e.get("prologues", [])
	boss_verses = e.get("bossVerses", {})

	var eq := _load_json("equipment.json")
	enchants = eq.get("enchants", {})
	relics = eq.get("relics", {})
	relic_order = eq.get("relicOrder", [])
	circulating_relics = eq.get("circulatingRelics", [])
	machines = eq.get("machines", {})
	machine_order = eq.get("machineOrder", [])
	trials = eq.get("trials", [])
	resonances = eq.get("resonances", [])

	var nm := _load_json("naming.json")
	epithets = nm.get("epithets", {})
	gazetteer = nm.get("gazetteer", {})
	species_name_limit = int(nm.get("speciesNameLimit", 12))
	spirit_goal = int(nm.get("spiritGoal", 3))
	talent_bonus = nm.get("talentBonus", {})
	talents = nm.get("talents", {})

	var j := _load_json("journey.json")
	volume_names = j.get("volumeNames", [])
	chapters = j.get("chapters", [])
	wildlife = j.get("wildlife", [])
	gauntlet = j.get("gauntlet", [])
	trail_names = j.get("trailNames", {})
	path_rules = j.get("pathRules", {})
	spoils = j.get("spoils", {})
	offerings = j.get("offerings", {})
	prices = j.get("prices", {})
	blessings = j.get("blessings", [])
	chapter_blessings = j.get("chapterBlessings", [])
	stories = j.get("stories", [])
	returning_stories = j.get("returningStories", {})

	var ch := _load_json("challenges.json")
	challenge_title = str(ch.get("challengeTitle", "问道三十六关"))
	challenge_chapters = ch.get("challengeChapters", [])
	outer_rules = str(ch.get("outerRules", ""))
	objective_text = ch.get("objectiveText", {})
	challenges = ch.get("challenges", [])
	feats = ch.get("feats", {})

	var tw := _load_json("tower.json")
	terraces = tw.get("terraces", [])
	tower_rules = tw.get("towerRules", {})
	stairways = tw.get("stairways", {})

	var dl := _load_json("duels.json")
	conquers = dl.get("conquers", {})
	weakness = dl.get("weakness", {})
	tactics = dl.get("tactics", {})
	campaign_rules = dl.get("campaignRules", {})
	patterns = dl.get("patterns", {})
	warded_enemies = dl.get("wardedEnemies", [])
	opening_armor = dl.get("openingArmor", {})
	highland_enemies = dl.get("highlandEnemies", [])

	var ps := _load_json("pose_spec.json")
	skeletons = ps.get("skeletons", {})
	feet = ps.get("feet", {})
	joint_by_axis = ps.get("jointByAxis", {})

	world_regions = _load_json("world_regions.json")
	world_economy = _load_json("world_economy.json")
	world_towns = _load_json("world_towns.json")
	world_quests = _load_json("world_quests.json")
	world_npcs = _load_json("world_npcs.json")
	world_events = _load_json("world_events.json")
	boss_ascensions = _load_json("boss_ascensions.json")
	var stacks := _load_json("stack_atlases.json")
	stack_atlases = _row(stacks, "regions")
	stack_prototypes = _row(stacks, "prototypes")
	for id in world_regions:
		for town in world_region(id).get("towns", []):
			if town is Dictionary and town.has("id"):
				world_town(town.id).merge(town)

	var path := "res://data/depth_visuals.json"
	if FileAccess.file_exists(path):
		var json := JSON.new()
		if json.parse(FileAccess.get_file_as_string(path)) == OK and json.data is Dictionary and json.data.get("version") == 1:
			depth_visuals = json.data

func _row(table: Dictionary, id: String) -> Dictionary:
	var row = table.get(id)
	return row if row is Dictionary else {}

func world_region(id: String) -> Dictionary:
	return _row(world_regions, id)

func world_town(id: String) -> Dictionary:
	return _row(world_towns, id)

func world_quest(id: String) -> Dictionary:
	return _row(world_quests, id)

func world_npc(id: String) -> Dictionary:
	return _row(world_npcs, id)

func boss_ascension(id: String) -> Dictionary:
	return _row(boss_ascensions, id)

func stack_atlas(id: String) -> Dictionary:
	return _row(stack_atlases, id)

func stack_texture(id: String) -> Texture2D:
	var path := str(stack_atlas(id).get("texture", ""))
	if not path.begins_with("res://assets/overworld/stacks/") or path.simplify_path() != path:
		return null
	if path!=_stack_path:
		_tex_cache.erase(_stack_path)
		_stack_path = path
	return _load_tex(path)

func release_stack(id: String) -> void:
	if _stack_path==stack_atlas(id).get("texture",""):
		_tex_cache.erase(_stack_path)
		_stack_path = ""

func depth_profile(group: String, id: String) -> Dictionary:
	var profiles = depth_visuals.get(group)
	if profiles is Dictionary and profiles.get(id) is Dictionary:
		return profiles[id]
	return {}

func depth_texture(path: String) -> Texture2D:
	if not path.simplify_path().begins_with("res://assets/depth/") or path != path.simplify_path():
		return null
	return _load_tex(path)

func _load_json(filename: String) -> Dictionary:
	var path := "res://data/" + filename
	if not FileAccess.file_exists(path):
		push_error("Missing data file: " + path)
		return {}
	var text := FileAccess.get_file_as_string(path)
	var parsed = JSON.parse_string(text)
	if typeof(parsed) != TYPE_DICTIONARY:
		push_error("Failed to parse JSON dictionary: " + path)
		return {}
	return parsed

func base_card_id(id: String) -> String:
	return id.substr(0, id.length() - 1) if id.ends_with("+") else id

func upgrade_card_id(id: String) -> String:
	return id + "+" if cards.has(id + "+") else id

func machine_card(machine_id: String) -> String:
	return str(machine_cards.get(machine_id, ""))

func has_enchant(slot: Dictionary, enchant_id: String) -> bool:
	return str(slot.get("enchant", "none")) == enchant_id or str(slot.get("extraEnchant", "")) == enchant_id

func slot_enchants(slot: Dictionary) -> Array:
	var e := str(slot.get("enchant", "none"))
	if e == "none" or e == "":
		return []
	var out: Array = []
	if enchants.has(e):
		out.append(enchants[e])
	var ex := str(slot.get("extraEnchant", ""))
	if ex != "" and ex != "none" and enchants.has(ex):
		out.append(enchants[ex])
	return out

func active_pair(owned: Array, relic_id: String) -> Dictionary:
	for r in resonances:
		var pair: Array = r.get("pair", [])
		if pair.has(relic_id):
			var all_have := true
			for p in pair:
				if not owned.has(p):
					all_have = false
					break
			if all_have:
				return r
	return {}

func resonates(owned: Array, key: String) -> bool:
	for r in resonances:
		if str(r.get("key", "")) == key:
			var pair: Array = r.get("pair", [])
			for p in pair:
				if not owned.has(p):
					return false
			return true
	return false

func relic_text(owned: Array, relic_id: String) -> String:
	var base := str(relics.get(relic_id, {}).get("description", ""))
	var r := active_pair(owned, relic_id)
	if r.is_empty():
		return base
	var other_id := ""
	for pid in r.get("pair", []):
		if str(pid) != relic_id:
			other_id = str(pid)
	var other_name := str(relics.get(other_id, {}).get("name", other_id))
	return base + "　与" + other_name + "共鸣「" + str(r.get("name", "")) + "」" + str(r.get("detail", ""))

func part_texture(part_id: String) -> Texture2D:
	if inlays.has(part_id):
		var inlay := _load_tex("res://assets/inlays/" + part_id + ".png")
		if inlay: return inlay
	return base_part_texture(part_id)

func is_foot_inlay(part_id: String) -> bool:
	var path := "res://assets/inlays/" + part_id + ".png"
	return inlays.get(part_id, {}).get("socket") == "forepaw" and _load_tex(path) != null

func base_part_texture(part_id: String) -> Texture2D:
	var p: Dictionary = parts.get(part_id, {})
	var asset_key := str(p.get("assetKey", part_id))
	return _load_tex("res://assets/art/parts/" + asset_key + ".webp")

func enemy_texture(enemy_id: String) -> Texture2D:
	var e: Dictionary = enemies.get(enemy_id, {})
	var asset_key := str(e.get("assetKey", enemy_id))
	return _load_tex("res://assets/art/foes/" + asset_key + ".webp")

func spirit_texture(spirit_id: String) -> Texture2D:
	if spirit_id=="zhuyin_true": return enemy_texture("zhulong_boss")
	var p := "res://assets/art/spirits/" + spirit_id + ".webp"
	if ResourceLoader.exists(p) or FileAccess.file_exists(p):
		return _load_tex(p)
	return null

func wheel_texture(machine_id: String) -> Texture2D:
	if machine_id == "bronze":
		return _load_tex("res://assets/art/wheel.webp")
	var p := "res://assets/art/wheels/" + machine_id + ".webp"
	if ResourceLoader.exists(p) or FileAccess.file_exists(p):
		return _load_tex(p)
	return _load_tex("res://assets/art/wheel.webp")

func item_texture(item_id: String) -> Texture2D:
	var p := "res://assets/art/items/" + item_id + ".webp"
	if ResourceLoader.exists(p) or FileAccess.file_exists(p):
		return _load_tex(p)
	return _load_tex("res://assets/art/items/pearl.webp")

func card_texture(card_id: String) -> Texture2D:
	var bid := base_card_id(card_id)
	return _load_tex("res://assets/cards/" + bid + ".png")

func _load_tex(path: String) -> Texture2D:
	if _tex_cache.has(path):
		return _tex_cache[path]
	if ResourceLoader.exists(path):
		var tex = load(path)
		if tex is Texture2D:
			_tex_cache[path] = tex
			return tex
	# Fallback runtime image load before import cache exists (helpful in headless / first run)
	var abs_path := ProjectSettings.globalize_path(path)
	if FileAccess.file_exists(abs_path):
		var img := Image.load_from_file(abs_path)
		if img != null and not img.is_empty():
			var itex := ImageTexture.create_from_image(img)
			_tex_cache[path] = itex
			return itex
	if path.begins_with("res://assets/inlays/"): _tex_cache[path] = null
	return null
