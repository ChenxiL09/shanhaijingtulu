#!/usr/bin/env python3
"""Bake horizontal sections of the seven miniature landscapes. Pillow + stdlib."""
import argparse
import json
import math
import random
from pathlib import Path
from PIL import Image, ImageColor, ImageDraw, ImageChops, ImageFilter

ROOT = Path(__file__).resolve().parents[1] / "godot"
REGIONS = json.loads((ROOT / "data/world_regions.json").read_text())
# slices, elevation step in logical pixels, wind, footprint
TYPES = {
    "peak_a": (20, 5, 0, 54), "peak_b": (20, 4.6, 0, 48),
    "tree_a": (12, 4.6, .9, 33), "tree_b": (12, 4, .68, 29),
    "town_major": (16, 5, 0, 56), "town_minor": (16, 4, 0, 47),
    "waypoint": (12, 4, 0, 25), "boss_altar": (20, 4, .08, 53),
    "chest_plain": (8, 3, 0, 25), "chest_hidden": (8, 3, 0, 23),
    "spring": (10, 3, .35, 38), "stele": (12, 4, 0, 22), "special_prop": (14, 4, 0, 40)
}
REGIONAL = {
    "guishan": {"verdict": (16, 5, .10, 51)},
    "gouwu": {"vein": (14, 5, 0, 47)},
    "liubo": {"stone_bridge": (12, 3, 0, 49), "stone": (10, 4, 0, 34)},
    "jiushan": {"head_seal": (16, 4, 0, 44)},
    "xiongli": {"spear": (19, 5, 0, 35)},
    "zhangwei": {"ice_bridge": (12, 3, 0, 50), "shrine": (16, 5, 0, 46)}
}
INK, PAPER, JADE, PINE, GOLD, RED, OCHRE = map(ImageColor.getrgb,
    ("#161412", "#E8DEC6", "#4E7A6B", "#2E5955", "#C99E52", "#B83423", "#9E6338"))


def mix(a, b, t):
    return tuple(round(x+(y-x)*t) for x, y in zip(a, b))


def crag(rng, palette, variant, region):
    """A fluted height field. Exposed slopes retain one continuous brush texture."""
    peaks = [(60, 67, 46, 1), (32, 55, 26, .62), (90, 77, 29, .73), (77, 34, 26, .56)]
    if variant:
        peaks = [(77, 53, 36, 1), (45, 73, 36, .81), (89, 80, 23, .44)]
    height = Image.new("L", (128, 128))
    wash = Image.new("RGB", height.size)
    phase = rng.uniform(0, math.tau)
    shade = mix(INK, palette["shadow"], .5)
    light = mix(palette["ground"], PAPER, .58)
    mid = mix(PINE, palette["tint"], .57)
    if region == "xiongli":
        mid = mix(OCHRE, INK, .3)
    if region in ("liubo","zhangwei"):
        light = PAPER
        mid = mix(PINE, palette["fog"], .5)
    steepness = (2.55 if variant else 1.33) + rng.uniform(-.2,.2)
    for y in range(6, 122):
        for x in range(6, 122):
            h = 0
            for cx, cy, rad, top in peaks:
                a = math.atan2(y-cy, x-cx) + phase
                d = math.hypot(x-cx, y-cy) / rad
                f = 1 + .12*math.sin(6*a) + .065*math.sin(13*a) + rng.uniform(-.035, .035)
                ridge = .035*math.sin(.39*x+.21*y) + .021*math.cos(.52*y-.15*x)
                z = top * (1 - (d*f)**steepness) + ridge*min(1,d*3)
                if z > h:
                    h, face = z, math.sin(a-phase-.8) + .25*math.sin(13*a)
            if h <= 0:
                continue
            grain = .085*math.sin(x*.79+y*.29+math.sin(y*.13)) + rng.gauss(0, .056)
            v = min(1, max(0, h*.44 + .26 - face*.24 + grain))
            wash.putpixel((x, y), mix(shade, mid, v*2) if v < .5 else mix(mid, light, 2*v-1))
            if region == "zhangwei" and h+grain > .59:
                wash.putpixel((x,y), mix(light,PAPER,.68))
            height.putpixel((x, y), min(255,round(h*255)))
    # Moss ledges and fine vertical fissures, clipped by the same continuous relief.
    strokes = ImageDraw.Draw(wash)
    for i in range(116):
        x, y = rng.randint(15,112), rng.randint(19,107)
        if height.getpixel((x,y)) < 48:
            continue
        if i % 5:
            strokes.line((x,y,x+2,y+rng.randint(3,11)), mix(mid,shade,rng.random()*.9))
        else:
            outline(strokes,(x,y),rng.randint(2,6),mix(mid,JADE,.32),rng,11,.53)
    for k in range(20):
        slab = wash.copy()
        slab.putalpha(height.point(lambda h: 255 if h > k*13 else 0))
        yield slab


def outline(draw, center, r, color, rng, sides=24, rough=.17):
    x, y = center
    points = []
    for i in range(sides):
        a = i*math.tau/sides
        d = r*rng.uniform(1-rough, 1+rough)
        points.append((x+math.cos(a)*d, y+math.sin(a)*d))
    draw.polygon(points, color)


def pavilion(d, x, y, k, s, tile):
    # Staggered hip roofs, rafters, vermilion pillars and gilded ridge ends.
    if k < 0:
        return
    tier, row = divmod(k, 5)
    w = (1-.18*tier)*s
    if row < 2:
        d.rectangle((x-w*.6, y-w*.46, x+w*.6, y+w*.46), INK)
        for i in range(-2, 3):
            d.rectangle((x+i*w*.26-1, y-w*.51, x+i*w*.26+1, y+w*.51), RED)
        d.line((x-w*.65, y+w*.46, x+w*.65, y+w*.46), GOLD, 2)
    else:
        w *= [1, .72, .46][row-2]
        h = w*.76
        d.polygon([(x+i*w, y+j*h) for i, j in [(-1,-1),(0,-.83),(1,-1),(.9,0),
                   (1,1),(0,.83),(-1,1),(-.9,0)]], mix(tile, PAPER, (row-2)*.13))
        for i in (-1, 1):
            for j in (-1, 1):
                d.line((x+i*w,y+j*h,x+i*w*.32,y), GOLD if j < 0 else OCHRE, 2)
        for i in range(-4, 5):
            d.line((x+w*.15*i, y, x+w*.17*i, y+h*.83), mix(tile, INK, .48))
        d.line((x-w*.5,y,x+w*.5,y), GOLD, 2)


def layers(name, count, region, rng, p):
    if name.startswith("peak"):
        yield from crag(rng, p, name.endswith("b"), region)
        return
    tile = mix(PINE, p["shadow"], .45)
    stone = mix(p["fog"], PAPER, .25)
    leaf = mix(JADE, p["tint"], .52)
    phase = rng.random()*math.tau
    for k in range(count):
        slab = Image.new("RGBA", (128, 128))
        d = ImageDraw.Draw(slab)
        t = k/(count-1)
        if name == "ice_bridge":
            # Jade strata under a translucent deck. Crystals grow clear of the path.
            blue = mix(PINE, (142, 178, 181), .38 + .58*t)
            if k <= 7:
                rim = 24 + k + (4 if k == 6 else 0)
                d.polygon([(15,64-rim),(53,60-rim),(113,64-rim),(113,64+rim),
                           (79,69+rim),(15,64+rim)],mix(blue,PAPER,.58 if k==7 else .12))
                for j in range(11):
                    x,y = rng.randrange(17,100),rng.randrange(40,87)
                    d.line((x,y,x+6,y-4,x+11,y-2),mix(blue,PAPER,rng.random()),1)
                if k==7:
                    d.line((15,65,64,65,113,65),GOLD,2)
                    d.polygon([(54,65),(64,56),(74,65),(64,74)],PINE,GOLD)
                    d.ellipse((61,62,67,68),RED)
            for x,y in [(22,31),(44,98),(85,28),(103,96)]:
                r = 12-k
                d.polygon([(x-r,y),(x,y-r),(x+r,y),(x,y+r)],blue,PAPER)
        elif name == "spear":
            if k < 5: outline(d,(64,64),36-3*k,mix(tile,stone,t),rng,8)
            d.ellipse((59,59,69,69),OCHRE,GOLD,2)
            if 9<k<14:
                a = (k-9)*.3
                d.line((64,64,64+30*math.cos(a),64+31*math.sin(a)),RED,5)
            if k>=12:
                w = (19-k)*2
                d.polygon([(64-w,64),(64,60),(64+w,64),(64,69)],JADE,GOLD)
        elif name in ("head_seal","shrine"):
            if k < 5:
                r = 46-2*k
                d.ellipse((64-r,64-r,64+r,64+r),[tile,stone,INK,GOLD,tile][k])
            if name=="head_seal":
                for i in range(9):
                    a = i*math.tau/9 + t*.6
                    outline(d,(64+29*math.sin(a),64+29*math.cos(a)),5 if k<13 else 7,JADE if k<13 else GOLD,rng,6)
                outline(d,(64,64),16-8*t,RED if k>11 else tile,rng,8)
            else:
                for x in (40,88):
                    d.rectangle((x-5,49,x+5,79),RED,GOLD if k in (5,12) else OCHRE)
                if k>=11:
                    r = 47-7*(k-11)
                    d.rectangle((64-r,64-r*.7,64+r,64+r*.7),PINE if k<14 else GOLD,PAPER,2)
        elif name == "stone_bridge":
            # Two faced masonry piers taper into a corbelled arch. Only the deck joins adjacent tiles.
            if k <= 5:
                span = (8, 9, 11, 16, 25, 49)[k]
                for x in (17,111):
                    d.rectangle((max(15,x-span),35,min(113,x+span),93),mix(tile,stone,.22+t*.75))
                    d.line((max(15,x-span),91,min(113,x+span),91),PINE,2)
            if k in (5,6,7):
                d.rectangle((15,32,113,96),tile)
                for j in range(4):
                    for x in range(4+(j%2)*12,113,24):
                        d.rectangle((max(x,15),34+j*15,min(x+22,113),47+j*15),mix(stone,PAPER,rng.uniform(.3,.85)))
                for y in (34,94):
                    d.line((15,y,113,y),GOLD,2)
            if k>=7:
                for y in (34,94):
                    if k in (8,10):
                        d.rectangle((15,y-2,113,y+2),RED if k==8 else OCHRE)
                    for x in (20,64,108):
                        r = 5 if k in (7,11) else 3
                        d.rectangle((x-r,y-r,x+r,y+r), GOLD if k==11 else mix(tile,RED,.7))
        elif name in ("vein","stone"):
            gems = [JADE,RED,GOLD,PAPER,INK] if name=="stone" else [PINE,JADE,mix(JADE,PAPER,.4),JADE,GOLD]
            if k<4:
                outline(d,(64,65), (42-k*2) if name=="vein" else 29-k, mix(tile,stone,t),rng)
            for i in range(5):
                h = (1.,.55,.78,.85,.66)[i]
                if t > h: continue
                a = i*math.tau/5+phase
                spread = (15 if name=="stone" else 20)*(1+t*.57)
                x,y = 64+math.cos(a)*spread,64+math.sin(a)*spread
                r = max(3,(12 if name=="stone" else 17)*(1-(t/h)**4))
                corners = [(x+r*math.cos(a+j*math.pi/3),y+r*math.sin(a+j*math.pi/3)) for j in range(6)]
                for j in range(6):
                    c = mix(gems[i],PAPER,.18+t*.45) if j in (0,1) else mix(INK,gems[i],.35+.65*t)
                    d.polygon([(x,y),corners[j],corners[(j+1)%6]],c)
                d.line((x,y,*corners[2]),PAPER if k>4 else GOLD,2)
        elif name == "verdict":
            if k<5:
                r = 51-2*k
                d.ellipse((64-r,64-r,64+r,64+r),tile if k%2==0 else GOLD)
                if k==4:
                    d.pieslice((24,24,104,104),90,270,PAPER)
                    for y,c,o in [(44,INK,PAPER),(84,PAPER,INK)]:
                        d.ellipse((44,y-20,84,y+20),c)
                        d.ellipse((59,y-5,69,y+5),o)
            for x in (29,99):
                r = 9 if k in (5,13,14) else 6
                d.rectangle((x-r,55,x+r,73),GOLD if k in (5,13,15) else tile)
                if k>=8: d.line((x,59,x+(-1 if x==29 else 1)*11,64),RED,7)
        elif name.startswith("tree"):
            spire = region in ("gouwu", "zhangwei", "liubo")
            autumn = name.endswith("b") and region in ("taishan", "guishan", "xiongli")
            foliage = mix(OCHRE, RED, .53) if autumn else leaf
            x = 64+int(6*math.sin(t*4+phase))
            outline(d, (x,64), 8-4*t, mix(INK, OCHRE, t*.52), rng)
            for i in range(7):
                a = i*2.4 + phase
                extent = 9+i*3
                dx, dy = math.cos(a)*extent, math.sin(a)*extent
                if spire:
                    h = 1.1-i*.1
                    if t < h:
                        col = mix(tile, PAPER, .18+.72*t)
                        outline(d, (64+dx,64+dy), 16*(1-t/h)+2, col, rng, 6)
                        d.line((64+dx,64+dy,66+dx,61+dy), PAPER, 2)
                else:
                    crown = 10-i*.72
                    if k < crown and k > crown-5:
                        d.line((x,64,64+dx,64+dy), mix(INK,OCHRE,.4), 4)
                    if abs(k-crown) < 2.5:
                        r = 16-abs(k-crown)*4
                        col = mix(INK, foliage, .34+.64*t)
                        outline(d, (64+dx,64+dy), r, col, rng, 36, .31)
                        for _ in range(15):
                            u,v = 64+dx+r*rng.uniform(-.8,.5), 64+dy+r*rng.uniform(-.75,.5)
                            d.line((u,v,u+3,v-1), mix(col, GOLD if autumn else PAPER, rng.random()*.55), 2)
        elif name.startswith("town"):
            major = name.endswith("major")
            if k < 3:
                w = (54 if major else 46)-k*2
                d.rounded_rectangle((64-w,69-w*.76,64+w,69+w*.76), 6, [tile,stone, OCHRE][k])
                for j in range(19,112,8):
                    d.rectangle((j,103,j+5,108), stone)
            else:
                pavilion(d, 64, 52, k-3, 34 if major else 27, tile)
                if k <= 8:
                    for x in (28,100):
                        pavilion(d, x, 80, k-3, 18, tile)
                    pavilion(d, 64, 99, k-3, 16, RED)
                if k == 15: d.rectangle((59,45,69,59), GOLD)
        elif name.startswith("chest"):
            w = 27 if k < 6 else 24
            d.rounded_rectangle((64-w,47,64+w,81),4, RED if name.endswith("plain") else PINE)
            for x in (44, 64, 84):
                d.rectangle((x-2,47,x+2,81), GOLD if k > 0 else OCHRE)
            if k == 7:
                d.rectangle((42,49,86,79),outline=OCHRE,width=2)
                d.polygon([(64,55),(74,64),(64,73),(54,64)],INK)
                d.polygon([(64,59),(70,64),(64,69),(58,64)],GOLD)
            d.rectangle((60,74,68,84), GOLD)
        elif name in ("stele", "waypoint"):
            w = 24-3*k if k < 3 else (16 if k == 10 else 11)
            d.rounded_rectangle((64-w,64-w*.58,64+w,64+w*.58), 3, stone if k in (1,10,11) else tile)
            d.line((64,64,64,64+w*.58), GOLD if name == "waypoint" else RED, 4)
            if k == 11:
                d.line((56,65,64,59,72,65,64,69,56,65), GOLD,2)
            if name == "waypoint" and k < 9:
                d.arc((38,38,90,90), k*33, k*33+65, GOLD, 3)
        elif name == "spring":
            if k < 4:
                outline(d,(64,64),43-2*k,stone,rng)
                d.ellipse((31,31,97,97), JADE)
                d.arc((37,37,91,91), 0, 260, PAPER, 2)
            else:
                for i in range(5):
                    a = i*1.26+t
                    outline(d,(64+17*math.cos(a),64+17*math.sin(a)), 7-5*t, PAPER,rng)
        else:
            altar = name == "boss_altar"
            if k < 5:
                outline(d,(64,64),(52 if altar else 39)-k*3,[tile,stone,INK,OCHRE,stone][k],rng,8,.015)
            if altar:
                for i in range(6):
                    a = i*math.pi/3
                    if k < 14:
                        outline(d,(64+38*math.cos(a),64+38*math.sin(a)), 7, GOLD if k==13 else tile,rng,5)
                outline(d,(64,64), 20-10*t, mix(p["accent"], RED, .49), rng, 8)
                if k > 16: outline(d,(64,64), 8, GOLD, rng, 5)
            elif region == "liubo":
                width = 37-round(abs(k-7)*3.3)
                d.rectangle((64-width,46,64+width,82),stone)
                for side in (46,82):
                    d.line((64-width,side,64+width,side),tile,3)
            elif region == "jiushan":
                for a in range(9):
                    angle = a*math.tau/9
                    outline(d,(64+30*math.sin(angle),64+30*math.cos(angle)),6,JADE if k<11 else GOLD,rng,6)
                outline(d,(64,64),14-6*t,tile,rng,7)
            else:
                for x in (42,86):
                    d.rectangle((x-4,56,x+4,72),OCHRE)
                if 4 < k < 12:
                    r = 19+k
                    d.ellipse((64-r,64-r,64+r,64+r), tile, GOLD if k in (6,11) else JADE, 3)
        yield slab


def bake(region):
    rng = random.Random("shanhai-v3:"+region)
    p = {k: ImageColor.getrgb(v) for k,v in REGIONS[region]["palette"].items()}
    atlas, frames, index = Image.new("RGBA", (2048,2048)), {}, 0
    for row, (name, (count, step, wind, radius)) in enumerate({**TYPES, **REGIONAL.get(region,{})}.items()):
        baked = Image.new("RGBA", (128,128))
        cells = []
        for k, slab in enumerate(layers(name,count,region,rng,p)):
            alpha = slab.getchannel("A")
            # Broken brush at the silhouette, never outline the individual strata.
            edge = ImageChops.subtract(alpha,alpha.filter(ImageFilter.MinFilter(3)))
            grain = Image.frombytes("L",alpha.size,rng.randbytes(128*128))
            alpha = ImageChops.subtract(alpha, ImageChops.multiply(edge,grain), scale=1, offset=0)
            alpha = ImageChops.multiply(alpha,grain.point(lambda x: 245+x//25))
            slab.putalpha(alpha)
            x,y = index%15,index//15
            bounds = slab.getbbox()
            assert x < 15 and y < 16 and bounds and min(bounds[:2])>=4 and max(bounds[2:])<=124, (region,name,k,bounds)
            cells.append([x,y])
            atlas.paste(slab,(x*128,y*128))
            baked.alpha_composite(slab.resize((118,70),Image.Resampling.LANCZOS),(5,51-round(k*step*.788)))
            index += 1
        baked = baked.crop((4,4,124,124))
        assert baked.getbbox() and len(cells)==count
        atlas.paste(baked,(15*128+4,row*128+4))
        frames[name] = dict(pivot=[64,64],stepPx=step,sliceCount=count,slices=cells,
                            baked=[15,row],windAmp=wind,footprintRadius=radius)
    assert 180 <= index <= 240 and len(frames) <= 16
    coverage = 1-atlas.getchannel("A").histogram()[0]/2048**2
    print(f"{region:10}  {index} slices, {coverage:.1%} coverage")
    return atlas, frames


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--region",choices=["all",*REGIONS],default="all")
    parser.add_argument("--out",type=Path,default=ROOT/"assets/overworld/stacks")
    parser.add_argument("--meta",type=Path,default=ROOT/"data/stack_atlases.json")
    args = parser.parse_args()
    args.out.mkdir(parents=True,exist_ok=True)
    args.meta.parent.mkdir(parents=True,exist_ok=True)
    data = dict(version=1,prototypes={k:v[0] for k,v in TYPES.items()},regions={})
    if args.region != "all" and args.meta.exists():
        data = json.loads(args.meta.read_text())
    for region in REGIONS if args.region=="all" else [args.region]:
        atlas,frames = bake(region)
        filename = region+"_atlas.png"
        atlas.save(args.out/filename)
        data["regions"][region] = dict(regionId=region,texture="res://assets/overworld/stacks/"+filename,
            size=[2048,2048],cellSize=128,padding=4,bakedColumn=15,frames=frames)
    # One prototype per line keeps UV tables reviewable without thousands of scalar rows.
    rows = json.dumps(data, ensure_ascii=False, separators=(",",":"))
    rows = rows.replace(',"regions":',',\n"regions":')
    for key in [*REGIONS,*TYPES,*(k for table in REGIONAL.values() for k in table)]:
        rows = rows.replace('"'+key+'":{','\n  "'+key+'":{')
    args.meta.write_text(rows+"\n")


if __name__ == "__main__":
    main()
