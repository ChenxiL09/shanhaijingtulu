shader_type canvas_item;
render_mode unshaded;
uniform float depth_strength = 0.0;
uniform vec2 view_offset = vec2(0.0);
float hash(vec2 p) {
	vec3 q=fract(p.xyx*.1031);
	q+=dot(q,q.yzx+33.33);
	return fract((q.x+q.y)*q.z);
}
void fragment(){
	vec2 p=UV*vec2(1860.,342.);
	vec2 q=min(UV,1.-UV)*vec2(1860.,342.);
	float edge=min(min(q.x,q.y),q.x+q.y-24.);
	float grain=hash(floor(p))-.5;
	float scratch=hash(floor(p*vec2(.032,1.)))-.5;
	float polish=.56+.19*cos(UV.y*22.)+.22*sin(UV.x*19.+UV.y*6.);
	vec3 bronze=vec3(.31,.173,.067), brass=vec3(.84,.53,.22);
	vec3 steel=vec3(.044,.080,.073);
	vec3 c=mix(steel,bronze,.11+.11*sin(p.x*.014+p.y*.021))*(.72+polish);
	float pillar=min(abs(q.x-247.),abs(q.x-17.));
	if(pillar<12.) c=mix(bronze,steel,smoothstep(1.,12.,pillar))*(.5+polish)+brass*exp(-abs(pillar-5.)*1.8)*.53;
	if(edge<11.) c=mix(steel,bronze,step(5.,edge))*(.3+polish);
	if(abs(edge-8.)<1.1||abs(edge-2.)<.9) c=brass*(.52+.37*sin(p.x*.023)+.4*polish);
	if (depth_strength > 0.) {
		vec2 rim = abs(p - vec2(930.,164.) - view_offset) - vec2(665.,107.);
		float recess = max(rim.x, rim.y);
		float occlusion = 1. - smoothstep(1.,18.,abs(recess));
		c *= 1. - depth_strength * (.68*occlusion + .32*(1.-smoothstep(0.,6.,edge)));
		c += depth_strength * vec3(.012,.048,.037) * step(.28,grain) * smoothstep(10.,18.,edge);
	}
	c*=1.+.29*scratch+.22*grain;
	COLOR=vec4(c,smoothstep(.0,1.,edge));
}
