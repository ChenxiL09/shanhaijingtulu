shader_type canvas_item;

// Flowing atmospheric mountain ink-mist layer (multi-octave FBM cloud bands)
uniform float depth_factor = 1.;
uniform float wind_direction = 1.;
uniform float layer_opacity = 1.;
uniform int noise_octaves = 4;
uniform float speed = 0.025;
uniform float density = 0.52;
uniform float scale = 3.6;
uniform vec4 mist_color : source_color = vec4(0.84, 0.90, 0.86, 1.0);
uniform float time_sec = 0.0;

float hash21(vec2 p) {
	p = fract(p * vec2(127.1, 311.7));
	p += dot(p, p + 41.9);
	return fract(p.x * p.y);
}
float noise(vec2 p) {
	vec2 i = floor(p);
	vec2 f = fract(p);
	f = f * f * (3.0 - 2.0 * f);
	return mix(mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x), mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x), f.y);
}
float fbm(vec2 p) {
	float v = 0.0;
	float a = 0.5;
	for (int i = 0; i < noise_octaves; i++) {
		v += a * noise(p);
		p *= 2.05;
		a *= 0.5;
	}
	return v;
}

void fragment() {
	vec2 uv = vec2(UV.x * scale * depth_factor + time_sec * speed * wind_direction, UV.y * 2.2);
	float bend = 0.;
	if (noise_octaves >= 3) bend = fbm(uv * 0.7 - vec2(0.0, time_sec * speed * 0.6)) * 1.1;
	float n = fbm(uv + vec2(bend, 0.0));
	float band = sin(clamp(UV.y, 0.0, 1.0) * 3.14159265);
	float a = smoothstep(0.32, 0.78, n) * band * density * layer_opacity;
	COLOR = vec4(mist_color.rgb, a);
}
