shader_type canvas_item;

// Ink brush-wipe scene transition (0 -> 1 covers screen, 1 -> 2 reveals next scene)
uniform float progress = 0.0;
uniform vec4 ink_col : source_color = vec4(0.06, 0.065, 0.085, 1.0);
uniform vec4 edge_col : source_color = vec4(0.88, 0.30, 0.20, 1.0);

float hash(vec2 p) {
	p = fract(p * vec2(127.1, 311.7));
	p += dot(p, p + 34.5);
	return fract(p.x * p.y);
}
float noise(vec2 p) {
	vec2 i = floor(p);
	vec2 f = fract(p);
	f = f * f * (3.0 - 2.0 * f);
	return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}

void fragment() {
	float n = noise(UV * vec2(6.0, 14.0)) * 0.22;
	float edge = UV.x + (UV.y - 0.5) * 0.14 - n;
	float a = 0.0;
	float rim = 0.0;
	if (progress <= 1.0) {
		float cut = progress * 1.38 - 0.18;
		a = 1.0 - smoothstep(cut - 0.04, cut + 0.02, edge);
		rim = smoothstep(cut - 0.08, cut - 0.03, edge) * (1.0 - smoothstep(cut - 0.03, cut + 0.02, edge));
	} else {
		float cut = (progress - 1.0) * 1.38 - 0.18;
		a = smoothstep(cut - 0.02, cut + 0.04, edge);
		rim = smoothstep(cut - 0.02, cut + 0.03, edge) * (1.0 - smoothstep(cut + 0.03, cut + 0.09, edge));
	}
	vec3 col = mix(ink_col.rgb, edge_col.rgb, rim * 0.85);
	COLOR = vec4(col, clamp(a + rim * 0.4, 0.0, 1.0));
}
