shader_type canvas_item;
render_mode unshaded;
uniform float shield_alpha;
uniform float hit_pulse;
uniform float time_sec;
void fragment(){
	vec2 p=(UV-.5)*2.;
	float angle=atan(p.y,p.x)+time_sec*.094;
	float arc=fract(angle*1.2732395+.5)-.5;
	float sector=floor(angle*1.2732395+.5);
	float r=length(p)+.004*sin(angle*21.)+.002*sin(angle*49.);
	float wire=1.-smoothstep(.003,.009,min(abs(r-.936),abs(r-.861)));
	float row=floor((r-.878)/.017);
	float band=step(.878,r)*(1.-step(.929,r))*(1.-step(.008,mod(r-.878,.017)));
	float yao=band*(1.-step(.097,abs(arc)))*max(step(.018,abs(arc)),mod(floor(mod(sector,8.)/exp2(row)),2.));
	float gap=.19+.81*smoothstep(.1,.76,abs(p.y));
	float wave=(1.-smoothstep(.004,.055,abs(r-.72-.23*hit_pulse)))*hit_pulse;
	vec3 bronze=mix(vec3(.013,.085,.076),vec3(.94,.58,.18),max(yao,step(.91,r)));
	COLOR=vec4(mix(bronze,vec3(.74,1.,.85),wave),max(max(wire,yao)*gap*shield_alpha,wave*.88));
}
