extends RefCounted

const REQUIRED := {
	"overworld_sprite_stack": ["atlas_cell_uv", "time_sec", "wind_dir", "shadow_tint", "top_light_tint", "region_tint", "daylight_factor", "edge_ink"],
	"overworld_fog_mask": ["fog_mask", "wash_noise", "fog_tint", "time_sec", "octaves"],
	"overworld_water_ink": ["brush_map", "terrain_map", "wash_noise", "ground_tint", "water_tint", "forest_tint", "hazard_tint", "water_mode", "time_sec"],
}

static func verify(check: Callable) -> void:
	for id in REQUIRED:
		var shader := load("res://shaders/%s.gdshader" % id) as Shader
		var uniforms := shader.get_shader_uniform_list().map(func(u): return u.name) if shader else []
		for key in REQUIRED[id]: check.call(key in uniforms, "%s missing %s" % [id, key])
