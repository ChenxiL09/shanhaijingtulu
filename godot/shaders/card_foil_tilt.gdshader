shader_type canvas_item;
render_mode unshaded;
uniform vec2 tilt;
uniform float foil;
uniform float time_sec;
uniform vec4 foil_color : source_color;
uniform float inset;
varying vec3 projection;
void vertex(){
	// Rotate a 150 x 210 plane, then interpolate UV / z and 1 / z across both triangles.
	vec2 p=(UV-.5)*vec2(150.,210.);
	vec2 a=tilt*vec2(.235,-.195);
	vec3 r=vec3(cos(a.x)*p.x,p.y,-sin(a.x)*p.x);
	r.yz=mat2(vec2(cos(a.y),sin(a.y)),vec2(-sin(a.y),cos(a.y)))*r.yz;
	float inv_z=435./(435.+r.z);
	VERTEX+=r.xy*inv_z-p;
	projection=vec3(UV*inv_z,inv_z);
}
void fragment(){
	vec2 uv=projection.xy/projection.z;
	vec2 d=min(uv,1.-uv)-vec2(inset,0.);
	float bezel=1.-smoothstep(.023,.053,min(d.x,d.y));
	vec2 art=(uv-vec2(.5,.245))/vec2(.434-inset,.19);
	float mask=(1.-smoothstep(.87,1.,max(abs(art.x),abs(art.y))))*smoothstep(.18,.27,uv.x+uv.y-inset);
	vec4 col=texture(TEXTURE,uv+tilt*vec2(.017,.012)*mask);
	col.rgb*=1.-.42*mask*smoothstep(.54,.92,max(abs(art.x),abs(art.y)));
	float sweep=abs(fract(uv.x*.63+uv.y*.37+tilt.x*.29-tilt.y*.22+time_sec*.092)-.5);
	float brush=fract(sin(floor(uv.y*620.+uv.x*20.)*.861)*1258.);
	float shine=(1.-smoothstep(.005,.074,sweep))*(.72+.28*brush);
	col.rgb+=foil_color.rgb*foil*shine*(bezel*.72+mask*.085);
	COLOR=col;
}
