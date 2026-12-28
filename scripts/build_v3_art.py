#!/usr/bin/env python3
"""Replaceable v3 stand-ins from the project's own ink paintings."""
import math
import random
from pathlib import Path
from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageOps

ART = Path(__file__).resolve().parents[1]/"godot/assets/art"


def read(name):
    return Image.open(ART/(name+".webp")).convert("RGBA")


def mineral(src, mid, amount=.68):
    lum = ImageOps.grayscale(src)
    wash = ImageOps.colorize(lum, "#161412", "#E8DEC6", mid=mid, midpoint=125)
    ink = lum.filter(ImageFilter.FIND_EDGES).point(lambda p: p//3)
    wash = ImageChops.subtract(wash,ink.convert("RGB"))
    result = Image.blend(src.convert("RGB"),wash,amount)
    result.putalpha(src.getchannel("A").point(lambda a: 0 if a < 16 else a))
    return result


def write(name, im):
    path = ART/(name+".webp")
    im.save(path,quality=94,method=6)
    assert im.getbbox() and read(name).size == im.size
    print(path.relative_to(ART), im.size)


def thunder_drum():
    drum = Image.new("RGBA",(400,400))
    d = ImageDraw.Draw(drum)
    for radius, pigment in [(178,"#161412"),(168,"#9E6338"),(149,"#2E5955"),(126,"#C99E52"),
                            (120,"#161412"),(114,"#D6C5A3"),(87,"#B83423"),(80,"#E8DEC6")]:
        d.ellipse((200-radius,200-radius,200+radius,200+radius),pigment)
    for n in range(32):
        x,y = 200+157*math.cos(n*math.pi/16),200+157*math.sin(n*math.pi/16)
        d.ellipse((x-7,y-7,x+7,y+7),"#C99E52","#161412",2)
        d.ellipse((x-4,y-5,x+1,y-1),"#E8DEC6")
    # Bronze leiwen meander and the two stacked components of the thunder seal.
    for n in range(20):
        a = n*math.pi/10
        points = [(200+r*math.cos(a+t*.03),200+r*math.sin(a+t*.03))
                  for t,r in [(0,128),(0,145),(9,145),(9,132),(3,132),(3,140),(6,140)]]
        d.line(points,"#C99E52",3)
    for x,y,u,v in [(157,146,243,146),(200,146,200,203),(145,163,255,163),(145,163,145,189),
                    (255,163,255,189),(161,232,239,232),(200,210,200,253)]:
        d.line((x,y,u,v),"#38261B",8)
    for x in (169,229):
        for y in (178,195): d.line((x-6,y-2,x+6,y+2),"#38261B",6)
    d.rectangle((159,209,241,255),outline="#38261B",width=8)
    patina = random.Random(432)
    light = Image.new("L",drum.size)
    for y in range(400):
        for x in range(400):
            r = math.hypot(x-200,y-200)
            v = 205 - .24*(x+y-400) + patina.gauss(0,16) + 7*math.sin(.37*x+.6*y)
            if r > 114: v += 24*math.sin(r*.85)
            light.putpixel((x,y),round(v))
    rubbed = ImageChops.multiply(drum.convert("RGB"), light.convert("RGB"))
    rubbed.putalpha(drum.getchannel("A"))
    return rubbed


def travel_fittings():
    target = ART.parent/"overworld"
    target.mkdir(parents=True,exist_ok=True)
    ring = Image.new("RGBA",(256,256))
    d = ImageDraw.Draw(ring)
    for r, pigment in [(125,"#161412"),(121,"#C99E52"),(117,"#352F22"),(110,"#2E5955"),
                       (92,"#C99E52"),(89,"#161412"),(84,"#273C35")]:
        d.ellipse((128-r,128-r,128+r,128+r),pigment)
    for n in range(24):
        a = n*math.pi/12
        d.arc((22,22,234,234),15*n,15*n+10,"#C99E52",4)
        x,y = 128+100*math.cos(a),128+100*math.sin(a)
        d.ellipse((x-3,y-3,x+3,y+3),"#E8DEC6")
    rng = random.Random(847)
    for _ in range(125):
        x,y = rng.randrange(70,183),rng.randrange(70,183)
        d.line((x,y,x+7,y+1),"#39544B")
    ring.save(target/"bronze_halo.png")
    spot = Image.new("RGBA",(64,64))
    d = ImageDraw.Draw(spot)
    for r in range(31,0,-1):
        d.ellipse((32-r,32-r,32+r,32+r),(255,255,255,min(255,round((31-r)*12))))
    spot.save(target/"ink_dot.png")


def main():
    travel_fittings()
    dragon = mineral(ImageOps.mirror(read("spirits/yinglong")),"#2E5955")
    write("foes/yinglong_boss",dragon)
    bull = mineral(read("foes/fei"),"#2E5955",.86)
    # Fold the hindquarters into the storm, retaining one planted foreleg.
    mask = Image.new("L",bull.size,255)
    ImageDraw.Draw(mask).polygon([(0,412),(125,379),(228,401),(279,498),(434,477),
                                  (435,383),(512,333),(512,512),(0,512)],0)
    bull.putalpha(ImageChops.multiply(bull.getchannel("A"),mask.filter(ImageFilter.GaussianBlur(6))))
    drum = thunder_drum()
    bull.alpha_composite(drum.resize((167,167)),(294,115))
    d = ImageDraw.Draw(bull)
    rng = random.Random(417)
    for x,y in [(436,66),(485,182),(77,249),(274,428)]:
        for i in range(16):
            end = (x+rng.randint(-28,18),y+rng.randint(-9,14))
            d.line(((x,y),end),"#C99E52" if i<9 else "#E8DEC6",max(1,5-i//3))
            x,y = end
    write("foes/kuiniu_boss",bull)
    write("parts/kuiniuDrum",drum)
    maw = read("foes/taotie").crop((2,122,312,416))
    mask = Image.new("L",maw.size)
    ImageDraw.Draw(mask).polygon([(16,89),(26,57),(106,38),(224,7),(256,70),(297,111),
                                  (273,202),(219,253),(101,276),(63,243),(11,201)],255)
    maw.putalpha(ImageChops.multiply(maw.getchannel("A"),mask.filter(ImageFilter.GaussianBlur(5))))
    write("parts/taotieMaw",mineral(ImageOps.mirror(maw),"#4E7A6B",.46))
    for key,source,shade in [("feiHead","parts/fuzhuHead","#A09A85"),("qiongqiHide","parts/wolfPelt","#9E6338"),
            ("xiangliuCrown","parts/xiangliuHead","#4E7A6B"),
            ("yinglongWing","parts/wings","#9E6338"),("zhulongEye","parts/nightMask","#B83423")]:
        write("parts/"+key,mineral(read(source),shade,.8))


if __name__ == "__main__":
    main()
