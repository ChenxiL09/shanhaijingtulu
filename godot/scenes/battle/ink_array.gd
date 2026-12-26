class_name InkArray
extends Node2D

var radius := 230.0
var accent := InkTheme.GILT
var angle := 0.0
var flatten := .22
var half := 0

func _process(delta: float) -> void:
	angle += delta*.32
	queue_redraw()

func _draw() -> void:
	draw_set_transform(Vector2.ZERO,0,Vector2(radius/220.,radius/220.*flatten))
	var ink := Color("#120F12")
	for arc in 3:
		var r := [214.,195.,135.][arc] as float
		for j in 120:
			var a := j*TAU/120.+angle
			if half and half*sin(a+.03)<0: continue
			var f := sin(j*16.83+arc)
			var v := Vector2.from_angle(a)
			var n := Vector2.from_angle(a+.061)
			if j%31 == 0: continue
			draw_line(v*(r+f*2.),n*(r+1.),ink,12.+f*6.,true)
			if j%11:
				draw_line(v*r,n*r,InkTheme.GILT if arc!=1 else accent,3.+f*1.7,true)
			if j%3 == 0:
				draw_line(v*(r+9+f*7),n*(r+10),ink,1.5,true)
	for i in 8:
		var dir := Vector2.from_angle(angle+i*PI*.25)
		var bead := Vector2.from_angle(angle+(i+.5)*PI*.25)
		if not half or half*bead.y>=0: draw_circle(bead*185,6,accent)
		if half and half*dir.y<0: continue
		var side := dir.orthogonal()
		for j in 3:
			var p := dir*(152.+13.*j)
			for k in [-1,1]:
				var gap := 0. if (i & (1<<j)) != 0 else 6.
				draw_line(p+side*gap*k,p+side*32*k,ink,12.)
				draw_line(p+side*(gap+2)*k,p+side*30*k,InkTheme.GILT,5.)
		var v := dir*116.
		draw_polyline(PackedVector2Array([v,v-dir*29.+side*10.,v-dir*24.-side*17.,v-dir*60.]),ink,6.,true)
		draw_line(v,v-dir*25.+side*9.,accent,2.,true)

