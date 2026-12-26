shader_type canvas_item;
render_mode blend_mix;

// 《雾山五行》水墨国漫角色统一着色器
// Vertex: 双足严格锚定地面(UV.y >= 0.88零位移)，胸腹体积守恒呼吸，脊柱摇摆，末梢滞后风浪
// Fragment: 8方向变量粗细浓焦墨轮廓 #100F14 + 3阶赛璐璐矿彩色块 + 冷松烟靛暗部 + Rim迎光高光
//           + 受击锋闪 + HDR墨火溶解 + 诡异/盲转水墨涟漪扭曲 + 万象虹彩边

uniform float time_sec = 0.0;
uniform float breath_phase = 0.0;
uniform float breath_amp = 0.022;
uniform float breath_speed = 2.0;
uniform float sway_amp = 0.0;        // horizontal extremity wind/mane wave
uniform float sway_freq = 3.2;
uniform float lean_x = 0.0;          // attack/recoil lean shear
uniform float squash_x = 1.0;        // dynamic squash & stretch around ground pivot
uniform float squash_y = 1.0;
uniform float bob_y = 0.0;
uniform float anchor_y = 0.90;       // UV.y >= anchor_y stays planted on stone!
uniform float part_mode = 0.0;       // 0 = full grounded creature, 1 = floating/attached socket part
uniform float flutter_amp = 0.0;     // wing/tail edge ripple

// 0 original, 1 pinned limb, 2 torso, 3 free layer, 4 rigid inlay.
uniform int depth_mode = 0;
uniform vec2 depth_shift_local = vec2(0.0);
uniform vec2 joint_local = vec2(0.0);
uniform vec2 rest_scale = vec2(1.0);
uniform vec2 joint_inverse = vec2(1.0, 0.0);
uniform float joint_fixed_radius = 40.0;
uniform float joint_free_radius = 120.0;
uniform vec4 neck_joint;
uniform vec4 tail_joint;
uniform vec4 wing_joint;
uniform vec4 feet_local;
uniform vec2 foot_radii = vec2(20.0, 90.0);
uniform vec2 motion_pin = vec2(10000.0);
uniform float depth_strength = 1.0;
uniform float depth_tone = 0.0;
uniform int outline_mode = 0;
uniform int outline_samples = 8;
uniform float outline_strength = 1.0;
uniform float seam_fade_px = 0.0;
uniform bool simple_ink = false;
varying float layer_alpha;
varying float seam_distance;
varying float motion_weight;

uniform vec4 ink_color : source_color = vec4(0.06275, 0.05882, 0.07843, 1.0);
uniform float outline_width = 3.2;
uniform float cel_strength = 0.62;
uniform float saturation_boost = 1.24;

uniform vec3 shadow_tint : source_color = vec3(0.11, 0.14, 0.21); // 冷松烟靛
uniform vec3 rim_color : source_color = vec3(1.0, 0.95, 0.84);
uniform float rim_strength = 0.68;

uniform float flash_amount = 0.0;
uniform vec4 flash_color : source_color = vec4(1.0, 0.98, 0.92, 1.0);
uniform vec4 parent_uv_rect = vec4(0.0, 0.0, 1.0, 1.0);
uniform float dissolve_amount = 0.0;
uniform vec4 dissolve_edge : source_color = vec4(2.4, 0.9, 0.35, 1.0);
uniform float ink_wobble = 0.0;
uniform float wild_iridescence = 0.0;
uniform float spirit_glow = 0.0;
uniform vec4 aura_color : source_color = vec4(1.8, 1.25, 0.45, 1.0);
uniform float is_blinded = 0.0;

uniform float facing = 1.0;          // 1 = right, -1 = left

const vec2 DIRS[8] = {
	vec2(1.0, 0.0), vec2(-1.0, 0.0), vec2(0.0, 1.0), vec2(0.0, -1.0),
	vec2(0.707, 0.707), vec2(-0.707, 0.707), vec2(0.707, -0.707), vec2(-0.707, -0.707)
};

float hash21(vec2 p) {
	p = fract(p * vec2(123.34, 456.21));
	p += dot(p, p + 45.32);
	return fract(p.x * p.y);
}

float noise(vec2 p) {
	vec2 i = floor(p);
	vec2 f = fract(p);
	f = f * f * (3.0 - 2.0 * f);
	float a = hash21(i);
	float b = hash21(i + vec2(1.0, 0.0));
	float c = hash21(i + vec2(0.0, 1.0));
	float d = hash21(i + vec2(1.0, 1.0));
	return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

float fbm(vec2 p) {
	float v = 0.0;
	float a = 0.5;
	for (int i = 0; i < 3; i++) {
		v += a * noise(p);
		p *= 2.07;
		a *= 0.5;
	}
	return v;
}

float joint_weight(vec2 p, vec4 joint) {
	float d = length((p - joint.xy) * rest_scale);
	float t = clamp((d - joint.z) / max(0.001, joint.w - joint.z), 0.0, 1.0);
	return t*t*(3.0 - 2.0*t);
}

void vertex() {
	layer_alpha = depth_mode == 0 ? 1.0 : COLOR.a;
	vec2 uv = UV;
	float weight = 1.0;
	if (part_mode < 0.5) {
		weight = clamp((anchor_y - uv.y) / max(0.05, anchor_y), 0.0, 1.0);
		weight = weight * weight * (3.0 - 2.0 * weight);
	} else {
		// Attached part: pin slightly near socket edge, let tips breathe and flutter
		weight = 0.2 + 0.8 * clamp(abs(uv.x - 0.5) * 1.8 + (1.0 - uv.y) * 0.5, 0.0, 1.0);
	}
	float breath = sin(time_sec * breath_speed + breath_phase);
	vec2 pos = VERTEX;
	// Squash/stretch around lower center pivot
	if (part_mode < 0.5) {
		pos.x *= mix(1.0, squash_x, weight * 0.85 + 0.15);
		pos.y *= mix(1.0, squash_y, weight);
	}
	// Chest breathing (volume preserving)
	float chest_band = exp(-pow(abs(uv.y - 0.48) * 3.1, 2.0)) * weight;
	pos.y += breath * breath_amp * 140.0 * weight * -1.0;
	pos.x += breath * breath_amp * 65.0 * chest_band * (uv.x - 0.5) * 2.0;
	// Dynamic lean for dash / recoil / anticipation
	pos.x += lean_x * weight * 80.0;
	pos.y += bob_y * weight;
	// Organic extremity wind & serpentine/mane wave
	float wave = sin(time_sec * sway_freq + uv.y * 5.2 + uv.x * 3.1 + breath_phase) * sway_amp;
	float flutter = sin(time_sec * (sway_freq * 2.3) + uv.x * 9.0 + uv.y * 4.0) * flutter_amp;
	pos.x += (wave + flutter * 0.5) * weight * 26.0 * facing;
	pos.y += flutter * weight * 14.0;
	vec2 original = VERTEX;
	vec2 locked = original;
	motion_weight = 1.0;
	seam_distance = 10000.0;
	if (depth_mode == 1) {
		motion_weight = joint_weight(original, vec4(joint_local, joint_fixed_radius, joint_free_radius));
		seam_distance = length((original - joint_local) * rest_scale);
		// Undo the holder's rotation and assembly spring inside the fixed zone.
		locked = joint_local + mat2(joint_inverse, vec2(-joint_inverse.y, joint_inverse.x)) * (original - joint_local);
	} else if (depth_mode == 2) {
		motion_weight = min(joint_weight(original, neck_joint), joint_weight(original, tail_joint));
		motion_weight = min(motion_weight, joint_weight(original, wing_joint));
		motion_weight = min(motion_weight, joint_weight(original, vec4(feet_local.xy, foot_radii)));
		motion_weight = min(motion_weight, joint_weight(original, vec4(feet_local.zw, foot_radii)));
		motion_weight = min(motion_weight, 1.0 - smoothstep(.78, .90, uv.y));
		seam_distance = min(length((original - neck_joint.xy) * rest_scale),
			min(length((original - tail_joint.xy) * rest_scale), length((original - wing_joint.xy) * rest_scale)));
	}
	if (depth_mode == 0) {
		VERTEX = pos;
	} else if (depth_mode == 4) {
		motion_weight = 0.0;
		VERTEX = original;
	} else {
		// Secondary flutter fades at CPU-tracked sockets, but parallax still reaches them.
		vec2 motion = (pos - original) * smoothstep(0.0, 24.0, length((original - motion_pin) * rest_scale));
		VERTEX = mix(locked, original + motion + depth_shift_local * depth_strength, motion_weight);
	}
}

void fragment() {
	vec2 uv = UV;
	if (ink_wobble > 0.001) {
		float wx = (noise(uv * 9.0 + vec2(time_sec * 3.2, 0.0)) - 0.5) * 0.025 * ink_wobble;
		float wy = (noise(uv * 11.0 - vec2(0.0, time_sec * 2.7)) - 0.5) * 0.020 * ink_wobble;
		uv += vec2(wx, wy) * motion_weight;
	}
	vec2 px = max(TEXTURE_PIXEL_SIZE, fwidth(uv)*.62) * outline_width;
	vec4 tex = texture(TEXTURE, uv);
	// Soft-edged brush outline thickness variation (heavier on lower/shadow side!)
	float brush_mod = 0.64 + 0.83 * noise(uv * 47.0 + vec2(1.7, 3.1));
	float max_a = 0.0;
	float rim_a = 0.0;
	if (outline_mode != 2) {
		for (int i = 0; i < outline_samples; i++) {
			float weight_dir = DIRS[i].y < -0.2 ? 1.25 : 0.92;
			float a = texture(TEXTURE, uv + DIRS[i] * px * brush_mod * weight_dir).a;
			max_a = max(max_a, a);
		}
		if (outline_mode == 1 && seam_fade_px > 0.0) {
			max_a *= mix(.22, 1.0, smoothstep(0.0, seam_fade_px, seam_distance));
		}
	}
	// Rim check (up-left key light)
	float eroded = tex.a;
	if (!simple_ink) { eroded = texture(TEXTURE, uv + px*vec2(.74*facing,-.82)).a; }
	rim_a = clamp(tex.a - eroded, 0.0, 1.0);

	// Preserve fine painted hatching while separating the three value groups in perceptual space.
	vec3 pigment = sqrt(max(vec3(0.),tex.rgb));
	vec3 weights = vec3(.25,.64,.11);
	float lum = dot(pigment,weights);
	float tone = .206 + .30*step(.31,lum) + .31*step(.64,lum);
	float density = mix(lum,tone,cel_strength);
	vec3 graded = mix(vec3(lum),pigment,saturation_boost)*(density/max(.065,lum));
	graded = mix(graded*graded,shadow_tint,.21*(1.-step(.31,lum)));
	float adj = lum;
	if (!simple_ink) { adj = dot(sqrt(max(vec3(0.),texture(TEXTURE,uv+px*vec2(.44,.38)).rgb)),weights); }
	float crease = (1.-smoothstep(.08,.19,lum))*.68 + step(.28,adj-lum)*.53;
	graded = mix(graded,ink_color.rgb,clamp(crease,0.,.92));
	graded *= .93 + .12*hash21(floor(uv/TEXTURE_PIXEL_SIZE))+.05*noise(uv*128.);
	vec3 key = mix(rim_color,min(aura_color.rgb,vec3(1.)),.48+spirit_glow*.34);
	graded = mix(graded,key,step(.34,rim_a)*rim_strength*(.65+.35*brush_mod));

	graded *= 1.0 + depth_tone;

	// Wild card iridescent shimmer
	if (wild_iridescence > 0.001) {
		float band = sin((uv.x + uv.y) * 14.0 - time_sec * 4.2) * 0.5 + 0.5;
		vec3 iri = mix(vec3(0.62, 0.30, 0.96), vec3(0.32, 0.92, 1.0), band);
		graded = mix(graded, iri * 1.15, wild_iridescence * (0.22 + rim_a * 0.65));
	}

	// Blinded dark indigo mist veil
	if (is_blinded > 0.001) {
		vec3 veil = vec3(0.07, 0.09, 0.14);
		float n = fbm(uv * 5.0 + vec2(time_sec * 0.6, -time_sec * 0.4));
		graded = mix(graded, veil, is_blinded * (0.72 + 0.25 * n));
	}

	// Hit flash (anime white/element silhouette flash!)
	graded = mix(graded, flash_color.rgb, clamp(flash_amount, 0.0, .74));

	// Combine interior + outer calligraphic ink outline
	float outline_mask = smoothstep(0.18, 0.62, max_a) * (1.0 - smoothstep(0.42, 0.86, tex.a));
	vec3 final_col = mix(ink_color.rgb, graded, smoothstep(0.22, 0.72, tex.a));
	float final_a = max(tex.a, outline_mask * 0.96 * outline_strength);

	// Subtle spirit outer aura glow (HDR > 1.0 feeds selective bloom)
	if (spirit_glow > 0.001) {
		float aura_ring = smoothstep(0.08, 0.5, max_a) * (1.0 - tex.a);
		final_col = mix(final_col, aura_color.rgb, aura_ring * spirit_glow * 0.06);
		final_a = max(final_a, aura_ring * spirit_glow * 0.55);
	}

	// Ink-fire FBM dissolve (for merge, molt, capture-into-scroll!)
	if (dissolve_amount > 0.001) {
		vec2 parent_uv = parent_uv_rect.xy + uv * parent_uv_rect.zw;
		float dn = fbm(parent_uv * 6.5 + vec2(0.0, time_sec * 0.35));
		float cut = smoothstep(dissolve_amount - 0.06, dissolve_amount + 0.04, dn);
		float edge = smoothstep(dissolve_amount - 0.13, dissolve_amount - 0.02, dn) * (1.0 - cut);
		final_col = mix(final_col, dissolve_edge.rgb, edge * 1.2);
		final_a *= max(cut, edge);
	}

	COLOR = vec4(clamp(final_col,vec3(0.),vec3(1.16)),final_a * layer_alpha);
}
