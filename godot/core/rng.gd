class_name ShanhaiRng
extends RefCounted

## Exact 32-bit Mulberry32 matching src/engine/rng.ts bit-for-bit.
## GDScript int is 64-bit signed, so every arithmetic step masks to 32 bits.

const MASK32: int = 0xFFFFFFFF

static func imul32(a: int, b: int) -> int:
	var ah: int = (a >> 16) & 0xFFFF
	var al: int = a & 0xFFFF
	var bh: int = (b >> 16) & 0xFFFF
	var bl: int = b & 0xFFFF
	var low: int = al * bl
	var mid: int = ((ah * bl + al * bh) & 0xFFFF) << 16
	return (low + mid) & MASK32

static func next_float(source: Dictionary) -> float:
	var seed_val: int = (int(source.get("seed", 0)) + 0x6D2B79F5) & MASK32
	source["seed"] = seed_val
	var t: int = seed_val
	t = imul32(t ^ ((t >> 15) & MASK32), (t | 1) & MASK32)
	var u: int = (t + imul32(t ^ ((t >> 7) & MASK32), (t | 61) & MASK32)) & MASK32
	t = (t ^ u) & MASK32
	var out: int = (t ^ ((t >> 14) & MASK32)) & MASK32
	return float(out) / 4294967296.0

static func rand_int(source: Dictionary, max_exclusive: int) -> int:
	if max_exclusive < 1:
		push_error("rand_int range must be >= 1")
		return 0
	return int(floor(next_float(source) * float(max_exclusive)))

static func pick(source: Dictionary, values: Array):
	return values[rand_int(source, values.size())]

static func shuffle(source: Dictionary, values: Array) -> Array:
	var result: Array = values.duplicate()
	var i: int = result.size() - 1
	while i >= 1:
		var j: int = rand_int(source, i + 1)
		var tmp = result[i]
		result[i] = result[j]
		result[j] = tmp
		i -= 1
	return result
