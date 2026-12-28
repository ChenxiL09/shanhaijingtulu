shader_type canvas_item;
render_mode unshaded;
// Map channels are water, woodland, hazard and elevation. The same UV spans all chunks.
uniform sampler2D brush_map : filter_linear, repeat_disable;
uniform sampler2D terrain_map : filter_linear, repeat_disable;
uniform sampler2D wash_noise : filter_linear, repeat_enable;
uniform vec3 ground_tint : source_color;
uniform vec3 water_tint : source_color;
uniform vec3 forest_tint : source_color;
uniform vec3 hazard_tint : source_color;
uniform int water_mode = 0; // river, sea, venom, vermilion current, frozen
uniform float time_sec;
void fragment() {
	vec2 p = UV * 48.0;
	float wash = texture(wash_noise, p * 0.16).r;
	float dry = texture(wash_noise, p * 0.74).r;
	float fiber = fract(52.982 * fract(dot(FRAGCOORD.xy, vec2(0.06711, 0.00584))));
	vec4 land = texture(terrain_map, UV + (wash - 0.5) * vec2(0.012, 0.009) + (dry - 0.5) * 0.004);
	vec3 color = mix(ground_tint, forest_tint, 0.48 * smoothstep(0.1,0.83,land.g) + land.a * 0.29);
	color = mix(color, hazard_tint, smoothstep(0.2, 0.9,land.b) * 0.52);
	color *= 0.68 + wash*0.42 + dry*0.18;
	float coast = land.r + (dry-0.5)*0.12;
	if (coast > 0.23) {
		vec3 sea = water_tint;
		float wave = sin(p.y*23.0 + wash*13.0 + time_sec*1.8);
		float glint = smoothstep(0.87, 1.0, wave) * smoothstep(0.47,0.85,dry);
		if (water_mode == 1) { glint += smoothstep(0.69, 0.86, wash + wave * 0.09); }
		if (water_mode == 2) {
			sea = mix(sea, vec3(0.13,0.18,0.062),wash);
			float radius = fract(time_sec*0.42+wash)*0.32;
			glint += 1.0-smoothstep(0.01,0.04,abs(length(fract(p*2.0)-0.5)-radius));
		}
		if (water_mode == 3) { sea = mix(sea, vec3(0.46,0.072,0.026),0.45+0.3*wave); }
		if (water_mode == 4) {
			sea = mix(vec3(0.075,0.044,0.054),vec3(0.21,0.053,0.054),wash+wave*.15);
			glint = 0.35 * (1.0 - smoothstep(0.0,0.028,abs(wash-0.42)));
		}
		sea *= 0.79 + dry*0.36;
		sea += vec3(0.28,0.28,0.19)*(glint*0.58 + 1.0-smoothstep(0.48,0.62,coast));
		color *= 1.0-0.31*smoothstep(0.23,0.34,coast);
		color = mix(color, sea, smoothstep(0.36,0.44,coast));
	}
	vec2 brush = texture(brush_map, UV + vec2(dry - 0.5, wash - 0.5) * 0.0014).rg;
	color = mix(color, vec3(0.235,0.12,0.052), smoothstep(0.04,0.46,brush.r)*0.76);
	color = mix(color, vec3(0.83,0.66,0.40), smoothstep(0.5,1.0,brush.r)*0.87);
	color *= 1.0 - 0.58*brush.g;
	COLOR = vec4(color*(0.92+fiber*0.16),1.0);
}
