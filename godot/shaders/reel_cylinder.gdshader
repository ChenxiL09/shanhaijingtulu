shader_type canvas_item;
render_mode unshaded;
uniform float offset;
uniform float velocity;
uniform float heat;
uniform float blind;
uniform vec3 blind_elem_hint = vec3(0.0);
uniform int blind_quality = 2;
uniform float fracture = 0.0;
uniform float time_sec;
uniform float sheen = -1.;
uniform vec2 view_offset = vec2(0.);
uniform float recess_strength = 0.;
uniform float cylinder_depth = 0.;
uniform float stop_kick = 0.;
uniform int blur_samples = 11;
float hash(vec2 p){return fract(sin(dot(p,vec2(37.3,73.1)))*4385.23);}

float wash(vec2 p) {
	vec2 i = floor(p);
	vec2 f = smoothstep(vec2(0.), vec2(1.), fract(p));
	return mix(mix(hash(i), hash(i+vec2(1.,0.)), f.x),
		mix(hash(i+vec2(0.,1.)), hash(i+vec2(1.)), f.x), f.y);
}

float cloud(vec2 p) {
	float n = wash(p);
	if (blind_quality > 1) {
		p = mat2(vec2(1.64,1.21),vec2(-1.21,1.64))*p;
		n = .58*n + .28*wash(p) + .14*wash(p*2.13);
	}
	return n;
}

// Full cover never samples the underlying glyphs. A torn edge retreats upwind on release.
vec3 veil(vec3 card, vec2 c, float grain, float t) {
	vec2 p = c*vec2(2.3,3.7) + view_offset*29. + vec2(-3.4,2.8)*(1.-blind);
	float tide = sin(p.y + sin(p.x*.9+t*.42) - t*.51);
	float n = .49 + .26*tide;
	float wisp = .5;
	if (blind_quality > 0) {
		float a = cloud(p + vec2(.25,-.19)*t + .38*tide);
		wisp = cloud(p*1.63 + vec2(-.37,.21)*t + vec2(a*1.7,tide*.55));
		n = a*.58 + wisp*.34 + .08*tide;
	}
	float fiber = sin(42.*n + 6.*p.y + 1.5*tide);
	vec3 fog = mix(vec3(.009,.013,.024),vec3(.135,.178,.189),smoothstep(.19,.76,n));
	fog += vec3(.062,.066,.061)*smoothstep(.53,.83,wisp)*(.7+.3*fiber);
	fog *= .84+.24*grain+.14*(1.-abs(c.y));
	if (blind_quality > 1) {
		// Broken concentric key-fret bands, dry where the ink pools.
		vec2 polar = vec2(atan(c.y,c.x)*3.81972, length(c*vec2(1.35,1.)) * 6.);
		vec2 cell = abs(fract(polar + .055*wisp + vec2(t*.058,0.))-.5);
		float cut = abs(max(cell.x,cell.y)-.31);
		float seam = 1.-smoothstep(.009,.064,cut);
		float gilt = seam * smoothstep(.41,.65,wisp) * step(.24,grain) * smoothstep(.32,.78,length(c));
		fog += vec3(.42,.222,.061)*gilt;
	}
	float edge = smoothstep(.69,1.,max(abs(c.x),c.y));
	fog += blind_elem_hint*edge*(.17+.05*sin(t*2.35+2.*p.x));
	float front = .5 + (c.y-c.x)*.15 + (wisp-.5)*.19;
	float mask = smoothstep(front-.065,front+.065,blind);
	float flare = (1.-abs(2.*mask-1.))*smoothstep(.01,.25,1.-blind);
	return mix(card,fog,mask)+vec3(.65,.49,.24)*flare;
}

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
	// Keep both neighbours legible at rest, including their inset stat seals.
	float shadow=mix(.28+.72*pow(barrel,1.65),pow(barrel,2.25)*.97+.026,smoothstep(.01,.42,velocity));
	ink*=shadow*(.65+.35*smoothstep(.0,.085,1.-abs(c.x)));
	ink*=1.-recess_strength*smoothstep(.79,1.,max(abs(c.x),abs(c.y)));
	float grain=hash(floor(FRAGCOORD.xy));
	ink*=1.+.04*(grain-.5);
	ink+=vec3(.18,.037,.006)*heat*(1.-barrel);
	float glint=UV.y+UV.x*.092+dot(view_offset,vec2(.35,1.))*cylinder_depth*.4;
	float window=smoothstep(.184,.192,glint)*(1.-smoothstep(.20,.31,glint));
	window+=.28*step(.152,glint)*(1.-step(.163,glint));
	ink+=vec3(1.,.92,.75)*(.22*window+.17*exp(-abs(glint-sheen)*28.));
	float line=1.-smoothstep(.002,.011,abs(c.y));
	ink=mix(ink,vec3(.78,.16,.013),line*(.035+.86*smoothstep(.83,.98,abs(c.x))));
	if (fracture > .001) {
		float smoke = wash(c*vec2(3.,4.)+vec2(.18,.31)*time_sec);
		ink = mix(ink, vec3(.027,.022,.025)+vec3(.091,.073,.057)*smoke, fracture*(.48+.36*smoke));
	}
	if (blind > .01) ink = veil(ink,c,grain,blind_quality > 0 ? time_sec : 0.);
	COLOR=vec4(ink,1.);
}
