shader_type canvas_item;
render_mode unshaded;
uniform vec2 atlas_cell_uv = vec2(0.0625);
uniform float time_sec;
uniform vec2 wind_dir = vec2(1.0, 0.2);
uniform vec3 shadow_tint : source_color = vec3(0.086, 0.106, 0.149);
uniform vec3 top_light_tint : source_color = vec3(0.957, 0.914, 0.824);
uniform vec3 region_tint : source_color = vec3(0.62, 0.49, 0.32);
uniform float daylight_factor = 1.0;
uniform float edge_ink = 0.0;
varying vec3 layer;

void vertex() {
	float hl = step(0.5, INSTANCE_CUSTOM.a);
	float wind = clamp((INSTANCE_CUSTOM.a - hl * 0.5) / 0.49, 0.0, 1.0);
	float t = INSTANCE_CUSTOM.b;
	layer = vec3(t, wind, hl);
	VERTEX += wind_dir * sin(time_sec * 1.6 + MODEL_MATRIX[3].x * 0.03) * (wind * 4.0 * t * t);
	UV = INSTANCE_CUSTOM.rg + UV * atlas_cell_uv;
}

void fragment() {
	vec4 tex = texture(TEXTURE, UV);
	float t = layer.x;
	float fiber = fract(52.982 * fract(dot(floor(UV * 2048.0), vec2(0.06711, 0.00584))));
	vec3 ink = mix(shadow_tint, tex.rgb, 0.46 + 0.54 * smoothstep(0.0, 0.91, t));
	ink = mix(ink, top_light_tint, t*t * (0.076 + layer.y * 0.024));
	// Only the crown and base carry a broken, single-texel ink edge.
	if (edge_ink > 0.0 && (t < 0.001 || t > 0.999)) {
		vec2 d = TEXTURE_PIXEL_SIZE * 1.25;
		float edge = 1.0 - min(texture(TEXTURE,UV+d).a, texture(TEXTURE,UV-d).a);
		ink = mix(ink,shadow_tint,edge * edge_ink * (0.5 + fiber * 0.5));
	}
	ink *= (0.96 + fiber * 0.08) * daylight_factor;
	ink += region_tint * 0.045 + layer.z * vec3(0.23, 0.12, 0.025);
	COLOR = vec4(ink, tex.a);
}
