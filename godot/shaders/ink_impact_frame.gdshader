shader_type canvas_item;
render_mode unshaded;
uniform sampler2D screen_tex : hint_screen_texture, filter_nearest;
uniform vec2 center;
uniform vec2 canvas_size;
uniform float frame;
float hash(float n) {return fract(sin(n*27.467)*12618.13);}
void fragment(){
	vec2 p=(SCREEN_UV-center)*canvas_size;
	float r=length(p);
	float theta=atan(p.y,p.x)+3.14159265;
	float hair=hash(floor(theta*191.)+frame);
	float grain=hash(floor(FRAGCOORD.x*.8)+floor(FRAGCOORD.y)*221.);
	float a=theta*63.+.08*sin(r*.042)+frame*.46;
	float k=hash(floor(a));
	float dry=step(.18,grain+hair*.3);
	float speed=step(abs(fract(a)-.5),.012+.086*k+max(0.,r-160.)*.00009)*step(50.+(1.-k)*570.,r)*dry;
	float y=dot(texture(screen_tex,SCREEN_UV).rgb,vec3(.24,.68,.08));
	float black=max(speed,1.-step(.105+frame*.047+.055*grain,y));
	vec3 color=mix(vec3(.99,.95,.82)*(.96+.04*grain),vec3(.003,.002,.004),black);
	float blood=step(.968,hair)*step(.66,grain)*step(r,180.)+step(.965,k)*speed;
	COLOR=vec4(mix(color,vec3(.64,.023,.011),min(1.,blood)),1.);
}
