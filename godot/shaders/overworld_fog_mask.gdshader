shader_type canvas_item;
render_mode unshaded;
uniform sampler2D fog_mask : filter_linear, repeat_disable;
uniform sampler2D wash_noise : filter_linear, repeat_enable;
uniform vec3 fog_tint : source_color;
uniform int octaves = 4;
uniform float time_sec;
varying vec2 tile_uv;
void vertex() { tile_uv = VERTEX / 48.0; }
void fragment() {
	vec2 p = tile_uv * vec2(5.0, 8.0);
	float cloud = octaves == 0 ? 0.5 : 0.0;
	float weight = 0.56;
	for (int j = 0; j < 4; j++) {
		if (j >= octaves) { break; }
		cloud += weight * texture(wash_noise, p + vec2(time_sec*0.008, 0.0)).r;
		p = mat2(vec2(1.61, 1.23), vec2(-1.23, 1.61)) * p;
		weight *= 0.5;
	}
	float v = texture(fog_mask, tile_uv + (cloud - 0.5) * vec2(0.023, 0.015)).r;
	float edge = min(min(tile_uv.x, tile_uv.y), 1.0-max(tile_uv.x, tile_uv.y));
	v *= smoothstep(0.0, 0.023+0.024*cloud, edge);
	float opaque = 1.0 - smoothstep(0.01, 0.49, v);
	float mist = 1.0 - smoothstep(0.51, 0.98, v);
	vec3 dark = vec3(0.009,0.016,0.018);
	vec3 ink = mix(dark, fog_tint, smoothstep(0.18,0.93,cloud) * 0.61);
	ink = mix(fog_tint, ink, opaque);
	COLOR = vec4(ink, 0.34 * mist + 0.66 * opaque);
}
