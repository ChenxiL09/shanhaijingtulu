shader_type canvas_item;
render_mode unshaded;
uniform float time_sec;
uniform bool landscape;
uniform bool depth_layer = false;
uniform vec4 sample_rect = vec4(0.,0.,1.,1.);
uniform vec2 vertical_range = vec2(0.,1.);
uniform float chapter;
uniform vec4 sky_top : source_color;
uniform vec4 sky_mid : source_color;
uniform vec4 sky_low : source_color;
uniform float eclipse;
uniform float scroll;
uniform float aspect;
float grain(vec2 p){
	vec3 h=fract(p.xyx*vec3(.1031,.1030,.0973));
	h+=dot(h,h.yzx+33.33);
	return fract((h.x+h.y)*h.z);
}
void fragment(){
	vec2 p=UV;
	if(landscape){
		float x=(p.x-.5)*min(1.,aspect/4.)+.5+scroll;
		vec2 atlas=vec2(x,(chapter+.009+p.y*.981)*.25);
		if(depth_layer){
			vec2 tile=sample_rect.xy+UV*sample_rect.zw;
			// Reflect only the overscan. Never sample the adjacent chapter.
			atlas=1.-abs(mod(tile,2.)-1.);
			x=tile.x;
			p.y=vertical_range.x+tile.y*vertical_range.y;
		}
		vec4 paint=texture(TEXTURE,atlas);
		vec3 base=paint.rgb;
		vec3 wash=mix(mix(sky_top.rgb,sky_mid.rgb,smoothstep(0.,.48,p.y)),sky_low.rgb,smoothstep(.48,.89,p.y));
		float tint=.43*(1.-smoothstep(.0,.78,p.y))*(1.-smoothstep(.15,.32,base.r-base.g));
		base=mix(base,base*wash*1.26+wash*.28,tint);
		float ray=x-p.y*.152+.009*sin(time_sec*.31);
		float shafts=pow(max(0.,sin(ray*41.+.44*sin(ray*113.))),10.)+.35*pow(max(0.,sin(ray*116.+time_sec*.12)),18.);
		base+=vec3(1.,.83,.50)*shafts*.105*(1.-smoothstep(.08,.86,p.y));
		base*=mix(vec3(1.),vec3(.48,.57,.76),eclipse);
		COLOR=vec4(base,depth_layer ? paint.a : 1.);
	}else{
		vec2 pixel=FRAGCOORD.xy;
		float g=grain(floor(pixel))*.64+grain(floor(pixel*vec2(.15,1.)+sin(pixel.y*.11)))*.24+grain(floor(pixel*vec2(1.,.1)))*.12;
		float vignette=smoothstep(.30,.78,length((p-.5)*vec2(1.32,.82)));
		COLOR=vec4(mix(vec3(.008,.009,.012),vec3(1.,.94,.77),step(.5,g)*(1.-vignette)),abs(g-.5)*.071+.38*vignette);
	}
}
