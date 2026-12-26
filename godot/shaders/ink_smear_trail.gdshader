shader_type canvas_item;
render_mode unshaded;
uniform float age;
uniform float direction = 1.;
uniform vec4 streak_color : source_color;
uniform int quality = 0;
float rand(float n){return fract(sin(n*17.123)*3154.16);}
void fragment(){
	float y=floor(FRAGCOORD.y*.67);
	float ink=rand(y);
	float sil=texture(TEXTURE,UV).a;
	float rim=smoothstep(.05,.44,fwidth(sil));
	float paint=step(.32,sil);
	if(quality!=1){
		float drag=rand(floor(y*.24))*.12+ink*.11;
		float tail=texture(TEXTURE,UV+vec2(direction*drag,0.)).a;
		paint=step(.32,max(sil,tail*step(.55,ink)));
		rim=max(rim,abs(sil-tail)*.65);
	}
	paint*=step(.10+.76*age,ink+rand(floor(FRAGCOORD.x*.014)+y)*.15);
	float gold=step(.957,ink)*.63;
	if(quality>0){
		paint=max(paint*(quality==1?.27:.66),rim*(1.-age));
		gold=max(gold,rim*.86);
	}
	vec3 c=mix(vec3(.0034,.003,.0044),streak_color.rgb,gold);
	COLOR=vec4(c,paint*(1.-smoothstep(.8,1.,age)));
}
