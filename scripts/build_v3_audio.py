"""Bake the seven seamless soundscapes and four dry UI cues as mono 48 kHz PCM."""
from array import array
from math import cos, exp, pi, sin, sqrt, tau
from pathlib import Path
from random import Random
import sys
import wave

ROOT = Path(__file__).resolve().parents[1] / "godot/assets/audio"
RATE = 48000
# Bandwidth, wind speed, surge depth, number and pitch range of local details.
REGIONS = {
    "taishan": (1700, .32, .19, 43, (970, 2900)),    # creek, droplets
    "guishan": (540, .83, .58, 10, (195, 480)),       # gusts through a notch
    "gouwu": (230, .21, .23, 17, (1600, 3300)),      # distant jade fragments
    "liubo": (2500, .23, .77, 130, (590, 1550)),      # surf and foam
    "jiushan": (680, .18, .29, 35, (130, 470)),       # shallow bubbling mud
    "xiongli": (3600, .31, .34, 340, (1250, 3000)),  # dust and pattering rain
    "zhangwei": (420, .17, .38, 21, (670, 1810)),     # slow wind, ice cracks
}

def resonance(samples, at, hz, decay, gain, bend=0.):
    for i in range(min(len(samples)-at, int(RATE*decay*7))):
        t = i/RATE
        env = min(1., t/.003) * exp(-t/decay)
        samples[at+i] += gain*env*sin(tau*hz*t*(1.+bend*t))

def ambience(key, spec):
    rng = Random(key)
    cutoff, swell, depth, count, pitch = spec
    n, overlap = RATE*10, RATE
    x = array("f", [0.])*(n+overlap)
    low = mid = air = 0.
    k = 1.-exp(-tau*cutoff/RATE)
    for i in range(len(x)):
        t = i/RATE
        noise = rng.uniform(-1., 1.)
        air += k*(noise-air)
        mid += .019*(noise-mid)
        low += .004*(mid-low)
        wavelet = .73*sin(tau*t*swell)+.27*sin(tau*t*swell*.43+1.)
        x[i] = ((mid-low)*1.25+(air-mid)*.44)*(1+depth*wavelet)
    for _ in range(count):
        hz = rng.uniform(*pitch)
        at = rng.randrange(len(x))
        decay = {"guishan":.39,"gouwu":.19,"zhangwei":.096}.get(key,.024)
        gain = rng.uniform(.035,.09)
        resonance(x, at, hz, decay, gain, 4.7 if key=="jiushan" else .041)
        if key in ("gouwu","zhangwei"):
            resonance(x, at, hz*2.31, decay*.43, gain*.44)
    # Equal-power splice. The final frame is now adjacent to the first in the source.
    for i in range(overlap):
        angle = i*pi/(2*overlap)
        x[i] = x[n+i]*cos(angle)+x[i]*sin(angle)
    for i in range(64):
        weight = .5+.5*cos(pi*i/63)
        x[n-1-i] += weight*(x[0]-x[n-1-i])
    return x[:n]

def cue(key):
    rng = Random(key)
    length = {"geomancy":1.15,"teleport":1.34,"ascension":1.96,"gavel":.52}[key]
    x = array("f", [0.])*round(RATE*length)
    if key=="gavel":
        for start, gain in [(0,.85),(.081,.23)]:
            for freq in [114,305,671,1290]:
                resonance(x, round(start*RATE),freq,7./freq,gain,-1.4)
    else:
        center = {"geomancy":1035,"teleport":248,"ascension":472}[key]
        for ratio, gain in [(1.,.49),(2.48,.19),(4.13,.09),(6.71,.03)]:
            resonance(x, int(.075*RATE),center*ratio,length*.173,gain,
                      .83 if key=="teleport" else .0004)
    pole = 0.
    for i in range(len(x)):
        t = i/len(x)
        pole += (.08+.34*t)*(rng.uniform(-1.,1.)-pole)
        env = exp(-98*t) if key=="gavel" else sin(pi*t)**2*exp(-2*t)
        x[i] = (x[i]+pole*env)*min(1.,t*500,(1.-t)*40)
    x[-1] = 0
    return x

def write(name, samples, peak):
    path = ROOT/(name+".wav")
    path.parent.mkdir(exist_ok=True)
    gain = min(peak/max(map(abs,samples)), .085/sqrt(sum(v*v for v in samples)/len(samples)))
    pcm = array("h",(round(v*gain*32767) for v in samples))
    assert pcm[0] == pcm[-1] and max(map(abs,pcm)) < 30000
    print(name, len(pcm), "peak", max(map(abs,pcm)), "seam", abs(pcm[0]-pcm[-1]))
    if sys.byteorder=="big":
        pcm.byteswap()
    with wave.open(str(path),"wb") as out:
        out.setparams((1,2,RATE,len(pcm),"NONE","not compressed"))
        out.writeframes(pcm.tobytes())

if __name__=="__main__":
    for key, spec in REGIONS.items():
        write("ambient/"+key, ambience(key,spec), .28)
    for key in ("geomancy","teleport","ascension","gavel"):
        write("sfx/"+key,cue(key), .70)

