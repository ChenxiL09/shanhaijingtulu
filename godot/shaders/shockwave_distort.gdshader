shader_type canvas_item;
render_mode unshaded;
uniform sampler2D screen_tex : hint_screen_texture, filter_linear;
uniform float phase;
uniform float reach;
uniform vec2 center;
uniform vec2 canvas_size;
void fragment(){
	vec2 diff=(SCREEN_UV-center)*canvas_size;
	float dist=length(diff);
	float band=1.-smoothstep(0.,39.+phase*29.,abs(dist-reach*phase));
	vec2 direction=diff/max(dist,1.);
	vec2 refracted=SCREEN_UV-direction/canvas_size*band*16.*(1.-phase);
	COLOR=vec4(texture(screen_tex,refracted).rgb,band*(1.-phase));
}
