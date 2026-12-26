class_name ShanhaiHighlights
extends RefCounted

static func resonances(s: Dictionary) -> Array:
	var elements: Dictionary = {}
	var genera: Dictionary = {}
	var reels: Array = s.get("reels", [])
	for i in range(reels.size()):
		var r: Dictionary = reels[i]
		if not ShanhaiEvaluator.is_valid(r) or bool(r.get("blinded", false)):
			continue
		var p := ShanhaiEvaluator.current_part(r)
		var el := str(p.get("element", ""))
		if el != "wild":
			if not elements.has(el):
				elements[el] = []
			elements[el].append(i)
		for g in [str(p.get("genus", "")), str(p.get("extraGenus", ""))]:
			if g != "" and g != "wild":
				if not genera.has(g):
					genera[g] = []
				genera[g].append(i)
	var matches: Array = []
	for el in elements.keys():
		var arr: Array = elements[el]
		if arr.size() > 1:
			matches.append({"kind": "element", "axes": arr, "element": str(el)})
	for g in genera.keys():
		var arr: Array = genera[g]
		if arr.size() > 1:
			var covered := false
			for m in matches:
				var all_in := true
				for a in arr:
					if not m["axes"].has(a):
						all_in = false
						break
				if all_in:
					covered = true
					break
			if not covered:
				matches.append({"kind": "genus", "axes": arr, "element": "metal"})
	matches.sort_custom(func(a, b): return a["axes"].size() > b["axes"].size())
	return matches

static func spin_highlights(s: Dictionary, p: Dictionary, landed: Array) -> Array:
	var out: Array = []
	for r in s.get("reels", []):
		if bool(r.get("blinded", false)):
			return out
	var f: Dictionary = p["formation"]
	var c: Dictionary = p["clash"]
	var shared := resonances(s)
	out.append_array(shared)
	var pure_match: Dictionary = {}
	for m in shared:
		if m["kind"] == "element" and m["axes"].size() >= 3:
			pure_match = m
			break
	if not c.get("advantage", []).is_empty():
		out.append({"kind": "break" if bool(c.get("interrupted", false)) else "counter", "axes": c["advantage"].duplicate(), "element": str(c["weakTo"])})
	if str(f["kind"]) == "cycle":
		out.append({"kind": "cycle", "axes": f["matched"].duplicate(), "element": "wood"})
	var seen: Dictionary = {}
	for i in landed:
		if seen.has(i):
			continue
		seen[i] = true
		var r: Dictionary = s["reels"][int(i)]
		if ShanhaiEvaluator.is_valid(r) and ["rare", "evolved"].has(str(ShanhaiEvaluator.current_part(r).get("tier", ""))):
			out.append({"kind": "rare", "axes": [int(i)], "element": "metal"})
	var text := ""
	if str(f["kind"]) == "spirit":
		text = "真灵降世·" + str(f["name"])
	elif str(f["kind"]) == "custom":
		text = "造化新种·" + str(f["name"])
	elif bool(c.get("interrupted", false)):
		text = "双克破招"
	elif not pure_match.is_empty():
		text = "纯血·" + str(DataDB.element_names.get(str(pure_match["element"]), ""))
	elif str(f["kind"]) == "pure" or str(f["kind"]) == "cycle":
		text = str(f["name"])
	if text != "":
		var el := str(pure_match.get("element", shared[0]["element"] if not shared.is_empty() else str(c["weakTo"])))
		out.append({"kind": "reveal", "text": text, "axes": f["matched"].duplicate(), "element": el})
	return out

static func grade(s: Dictionary, p: Dictionary) -> int:
	if p.is_empty():
		return 1
	var k := str(p["formation"]["kind"])
	if k == "spirit" or k == "custom":
		return 4
	if k == "pure" or k == "cycle":
		return 3
	for m in resonances(s):
		if m["kind"] == "element" and m["axes"].size() >= 3:
			return 3
	if k == "pair" or not p["clash"].get("advantage", []).is_empty():
		return 2
	for m in resonances(s):
		if m["kind"] == "element":
			return 2
	return 1
