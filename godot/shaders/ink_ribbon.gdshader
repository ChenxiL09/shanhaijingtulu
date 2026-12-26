shader_type canvas_item;
render_mode unshaded;
uniform vec4 col_base : source_color;
uniform vec4 col_bright : source_color;
uniform vec4 col_core : source_color;
uniform vec4 col_ink : source_color = vec4(.04314,.03922,.05490,1.);
uniform float time_sec;
uniform float progress;
uniform float fade_out;
uniform float dry_brush = .53;
uniform vec2 start_shift = vec2(0.);
uniform vec2 end_shift = vec2(0.);
void vertex(){
	VERTEX+=mix(start_shift,end_shift,UV.x);
}
float hash(vec2 p){
	vec3 n=fract(p.xyx*.1031);
	n+=dot(n,n.yzx+33.33);
	return fract((n.x+n.y)*n.z);
}
float noise(vec2 p){
	vec2 i=floor(p), f=fract(p);
	f=f*f*(3.-2.*f);
	return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1)),f.x),f.y);
}
void fragment(){
	float st = floor(time_sec * 14.0) / 14.0;
	float u=UV.x;
	float v=UV.y*2.-1.;
	float bristle=noise(vec2(14.*u-st*2.,floor(v*34.)+st*21.));
	float fray=noise(vec2(u*64.+st*9.,v*4.));
	float edge=abs(v+.079*sin(u*17.+st*9.)+.035*sin(u*51.-st*5.));
	float ink=1.-step(.925-dry_brush*(.27*fray+.16*bristle),edge);
	float scratch=step(.34,edge)*step(.86-.33*fade_out,bristle);
	float body=step(edge,.69-.22*fray+.073*sin(21.*u+st*4.));
	float flank=v+.11*sin(u*11.+st*5.)+.047*sin(u*32.)+.13*(fray-.5);
	float light=step(abs(flank+.16),.225-.09*bristle);
	float knife=step(abs(flank+.294),.057+.028*fray)*step(.26,bristle)*step(.08,u);
	vec3 paint=mix(col_ink.rgb,col_base.rgb,body);
	paint=mix(paint,col_bright.rgb,light*body);
	paint=mix(paint,col_core.rgb*1.18,knife);
	float cut=step(u,progress-.06*fray)*step(fade_out*.98,u+.04*bristle);
	float alpha=ink*cut*(1.-scratch)*step(fade_out*.96,bristle*.48+.52);
	COLOR=vec4(paint,alpha);
}
