shader_type canvas_item;
render_mode unshaded;
uniform vec4 base : source_color = vec4(.125,.17,.17,1.);
uniform vec4 trim : source_color = vec4(.84,.67,.39,1.);
uniform vec2 extent = vec2(1920.,650.);
uniform bool border = true;
uniform float grain_amount = 1.;
float hash(vec2 p) {
	vec3 a=fract(p.xyx*.1031);
	a+=dot(a,a.yzx+33.33);
	return fract((a.x+a.y)*a.z);
}
void fragment(){
	vec2 p=UV*extent;
	vec2 d=min(UV,1.-UV)*extent;
	float grain=hash(floor(p))-.5;
	float wood=hash(vec2(floor(p.x*.023),floor(p.y*.62+sin(p.x*.017)*1.6)))-.5;
	float ripple=sin(p.x*.008+sin(p.y*.02))*sin(p.y*.016);
	float edge=min(min(d.x,d.y),d.x+d.y-12.)+.62*grain;
	vec3 c=base.rgb*(1.12-.33*UV.y+.14*ripple+grain_amount*(.18*grain+.12*wood));
	c+=vec3(.009,.005,.002)*grain_amount*(.6+grain+wood);
	if(border) {
		c*=.66+.34*smoothstep(0.,13.,edge);
		if(abs(edge-1.8)<1.26||abs(edge-5.8)<.55|| (d.x<30.&&d.y<30.&&abs(d.x+d.y-33.)<1.1)) c=trim.rgb*(.74+.36*grain+.33*(1.-UV.y));
	}
	COLOR=vec4(c,base.a*(border?smoothstep(-.6,.8,edge):1.));
}
