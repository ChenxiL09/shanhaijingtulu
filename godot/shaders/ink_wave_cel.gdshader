shader_type canvas_item;
render_mode unshaded;
uniform float time_sec;
uniform float progress;
uniform float decay;
uniform bool fire;
float hash(vec2 p){
	vec3 n=fract(p.xyx*.1031);
	n+=dot(n,n.yzx+33.33);
	return fract((n.x+n.y)*n.z);
}
void fragment(){
	float t=floor(time_sec*14.)/14.;
	vec2 uv=UV;
	float ink=hash(floor(uv*vec2(51.,97.)+vec2(3.*t,0.)));
	float hatch=hash(floor(uv*vec2(17.,159.)-vec2(12.*t,0.)));
	vec4 tex=texture(TEXTURE,uv);
	float a=step(.28+ink*.19,tex.a);
	a*=step(uv.x,progress-.042*hatch)*step(decay,uv.x*.58+ink*.24+hatch*.18);
	vec3 p=tex.rgb;
	if(fire){
		p=mix(p,vec3(.008,.006,.010),1.-step(.095,p.r));
		p=mix(p,vec3(1.08,.69,.17),step(.54,p.g)*.45);
	}else{
		p=mix(p,vec3(.95,.97,.86),step(.53,p.g)*.77);
		p=mix(p,vec3(.007,.019,.04),1.-step(.021,p.g));
	}
	COLOR=vec4(p,a);
}
