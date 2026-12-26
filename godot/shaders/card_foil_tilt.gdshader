shader_type canvas_item;
render_mode unshaded;

uniform vec2 tilt = vec2(0.);
uniform vec2 ambient_tilt = vec2(0.);
uniform vec2 card_size = vec2(150.,210.);
uniform float foil;
uniform float time_sec;
uniform vec4 foil_color : source_color;
uniform float inset;
uniform float thickness = 5.;
uniform int edge_layers : hint_range(0,3) = 3;
uniform vec4 edge_color : source_color = vec4(.46,.34,.18,1.);
uniform float parallax_depth = .028;
uniform float bevel_strength = .45;
varying vec3 projection;
varying vec2 total_tilt;
varying vec4 tint;

void vertex(){
	tint = COLOR;
	total_tilt = clamp(tilt + ambient_tilt, vec2(-1.), vec2(1.));
	// Pad the rendered plane, leaving the Control hit rectangle untouched.
	vec2 uv = UV + (UV*2.-1.) * (thickness+1.) / card_size;
	vec2 p = (uv-.5)*card_size;
	vec2 a = total_tilt * radians(vec2(12.,-9.));
	vec3 r = vec3(cos(a.x)*p.x,p.y,-sin(a.x)*p.x);
	r.yz = mat2(vec2(cos(a.y),sin(a.y)),vec2(-sin(a.y),cos(a.y)))*r.yz;
	float lens = card_size.y*2.24;
	float inv_z = lens/(lens+r.z);
	VERTEX += r.xy*inv_z - (UV-.5)*card_size;
	projection = vec3(uv*inv_z,inv_z);
}

void fragment(){
	vec2 uv = projection.xy/projection.z;
	vec2 d = min(uv,1.-uv)-vec2(inset,0.);
	float bezel = 1.-smoothstep(.023,.053,min(d.x,d.y));
	vec2 art = abs((uv-vec2(.5,.226))/vec2(.43-inset,.18));
	float window = (1.-smoothstep(.80,1.,max(art.x,art.y)))*smoothstep(.18,.30,uv.x+uv.y-inset);
	// Paper and typography stay fixed. Only the illustration and raised tooling move.
	vec2 relief = total_tilt*parallax_depth*vec2(1.,.714);
	vec2 sample_uv = uv - relief*window + relief*.19*bezel*smoothstep(.008,.026,min(d.x,d.y));
	vec4 col = texture(TEXTURE,clamp(sample_uv,vec2(0.),vec2(1.)));
	if(edge_layers>0){
		if(col.a < .999){
			vec2 side = clamp(vec2(.24,.82)-total_tilt*vec2(.90,.57),vec2(-1.),vec2(1.))*thickness/card_size;
			for(int i=1; i<=edge_layers; i++){
				float z = float(i)/float(edge_layers);
				float alpha = texture(TEXTURE,clamp(uv-side*z,vec2(0.),vec2(1.))).a;
				float coverage = alpha*(1.-col.a);
				vec3 metal = edge_color.rgb * (i==1 ? 1.36 : (i==edge_layers ? .34 : .78));
				col.rgb = (col.rgb*col.a+metal*coverage)/max(.0001,col.a+coverage);
				col.a += coverage;
			}
		}
		vec2 edge = min(uv+relief*.16,1.-uv-relief*.16)-vec2(inset,0.);
		float bevel = 1.-smoothstep(.001,.008,abs(min(edge.x,edge.y)-.028));
		float sweep = abs(fract(uv.x*.63+uv.y*.37+total_tilt.x*.29-total_tilt.y*.22+time_sec*.092)-.5);
		float fibre = fract(sin(floor(uv.y*620.+uv.x*20.)*.861)*1258.);
		float shine = (1.-smoothstep(.005,.074,sweep))*(.72+.28*fibre);
		col.rgb *= 1.-.26*window*smoothstep(.54,.96,max(art.x,art.y)) + (fibre-.5)*.018;
		col.rgb += foil_color.rgb*(foil*shine*(bezel*.72+window*.085)+bevel*bevel_strength*(.55+.4*cos(time_sec+uv.y*3.)));
	}
	COLOR = col*tint;
}
