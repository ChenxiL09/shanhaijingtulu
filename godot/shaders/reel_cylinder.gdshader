shader_type canvas_item;
render_mode unshaded;
uniform float offset;
uniform float velocity;
uniform float heat;
uniform float blind;
uniform float time_sec;
uniform float sheen = -1.;
uniform vec2 view_offset = vec2(0.);
uniform float recess_strength = 0.;
uniform float cylinder_depth = 0.;
uniform float stop_kick = 0.;
uniform int blur_samples = 11;
float hash(vec2 p){return fract(sin(dot(p,vec2(37.3,73.1)))*4385.23);}
void fragment(){
	vec2 c=2.*UV-1.;
	if (cylinder_depth > 0.) {
		float surface_depth = 1. - cos(asin(clamp(c.y*.993,-.999,.999)));
		vec2 shift = view_offset*cylinder_depth + vec2(0.,stop_kick*.008);
		c = clamp(c + 2.*shift*surface_depth,vec2(-1.),vec2(1.));
	}
	float a=asin(c.y*.993);
	float barrel=cos(a);
	// Five rows centered on the nearest integer stop. One unit is one full symbol.
	float reel_y=2.5+offset+a*(.91+.11*c.y*c.y);
	vec2 uv=vec2(.5+.5*c.x*(1.+.032*c.y*c.y),reel_y*.2);
	if (cylinder_depth > 0.) {
		uv = clamp(uv, TEXTURE_PIXEL_SIZE*.5, vec2(1.)-TEXTURE_PIXEL_SIZE*.5);
	}
	vec3 ink=texture(TEXTURE,uv).rgb;
	if(velocity>.01){
		int radius = blur_samples > 0 ? min(blur_samples/2, 5) : 5;
		vec3 acc=vec3(0.);
		float weight=0.;
		for(int i=-radius;i<=radius;i++){
			float u=float(i)/float(max(radius,1));
			float w=1.-.42*abs(u);
			if (i==0) {
				acc+=ink;
			} else {
				acc+=texture(TEXTURE,vec2(uv.x,clamp(uv.y+u*velocity*.063,.001,.999))).rgb*w;
			}
			weight+=w;
		}
		ink=mix(ink,acc/weight,smoothstep(.0,.52,velocity)*.95);
		float streak=hash(vec2(floor(UV.x*155.),floor(UV.y*2.-time_sec*21.)));
		ink+=vec3(.21,.15,.08)*step(.92,streak)*velocity;
	}
	float shadow=pow(barrel,2.25)*.97+.026;
	ink*=shadow*(.65+.35*smoothstep(.0,.085,1.-abs(c.x)));
	ink*=1.-recess_strength*smoothstep(.79,1.,max(abs(c.x),abs(c.y)));
	float grain=hash(floor(FRAGCOORD.xy));
	ink*=1.+.04*(grain-.5);
	ink+=vec3(.18,.037,.006)*heat*(1.-barrel);
	if(blind>.01) ink=mix(ink,vec3(.026,.033,.044)*(.8+grain*.4+barrel),blind);
	float glint=UV.y+UV.x*.092+dot(view_offset,vec2(.35,1.))*cylinder_depth*.4;
	float window=smoothstep(.184,.192,glint)*(1.-smoothstep(.20,.31,glint));
	window+=.28*step(.152,glint)*(1.-step(.163,glint));
	ink+=vec3(1.,.92,.75)*(.22*window+.17*exp(-abs(glint-sheen)*28.));
	float line=1.-smoothstep(.002,.011,abs(c.y));
	ink=mix(ink,vec3(.78,.16,.013),line*(.085+.86*smoothstep(.68,.98,abs(c.x))));
	COLOR=vec4(ink,1.);
}
