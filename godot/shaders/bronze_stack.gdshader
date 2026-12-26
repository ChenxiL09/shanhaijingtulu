shader_type canvas_item;
render_mode unshaded;

uniform float warmth = 0.0;
uniform float flash_amount = 0.0;
uniform vec3 bronze_light : source_color = vec3(1.0, 0.76, 0.39);

void fragment() {
	// CanvasItem already combined the atlas texel with the slice tint.
	vec4 c = COLOR;
	c.rgb *= vec3(1.0 + warmth * 0.08, 1.0, 1.0 - warmth * 0.06);
	c.rgb = mix(c.rgb, bronze_light, flash_amount * 0.32);
	COLOR = c;
}
