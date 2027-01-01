"""Finish the Blender irradiance pass and generate tileable microtextures."""
from pathlib import Path
import numpy as np
from PIL import Image,ImageDraw,ImageFilter
import random,math
base=Path(__file__).resolve().parents[1]/'assets/daylight'
rng=np.random.default_rng(13)
random.seed(32)
def noise(w,h,n=1024):
    f=Image.fromarray(rng.normal(size=(h,w)).astype('float32'))
    return np.array(f.resize((n,n),Image.Resampling.BICUBIC))
def tex(name,v):
    Image.fromarray(np.clip(v,0,255).astype('uint8')).convert("RGB").save(base/(name+".webp"),quality=91)
im=Image.open(base/'bounce.png').convert("RGB")
im=im.filter(ImageFilter.GaussianBlur(1.48))
im.save(base/'bounce.webp',quality=95)
y,x=np.mgrid[:1024,:1024]
grain=4*noise(6,72)+9*noise(4,360)+6*noise(30,780)+3*noise(320,900)
dist=5*noise(4,6)+1.25*noise(13,18)
wood=grain[(y+dist).astype(int)%1024,x]+4*noise(9,68)
tex('oak',152+wood)
wool=146+noise(920,920)*14+noise(490,490)*12+noise(145,145)*6+noise(28,28)*3
tex('wool',wool)
turf=142+noise(8,8)*8+noise(30,30)*9+noise(170,180)*12+noise(800,800)*12
ground=Image.fromarray(np.clip(turf,0,255).astype('uint8'))
d=ImageDraw.Draw(ground)
for _ in range(120000):
    x0=random.randrange(1024);y0=random.randrange(1024)
    d.line((x0,y0,x0+random.uniform(-5,5),y0+random.uniform(-6,6)),random.randint(82,200),1)
ground.convert('RGB').save(base/'grass.webp',quality=88)
# Alpha-masked sprays of individual leaves, with branchlets and a lit midrib.
im=Image.new("RGBA",(1024,1024),(144,162,104,0))
d=ImageDraw.Draw(im)
def leaf(x,y,a,L,c):
    u,v=math.cos(a),math.sin(a)
    w=L*random.uniform(.21,.32)
    pts=[(x+u*L*t-v*w*k,y+v*L*t+u*w*k) for t,k in [(0,0),(.18,.7),(.48,1),(.78,.6),(1,0),(.7,-.74),(.36,-.93),(.14,-.48)]]
    d.polygon(pts,fill=(int(c*.89),c,int(c*.52),255))
    d.line((x,y,x+u*L*.8,y+v*L*.8),fill=(c,min(255,c+15),int(.65*c),255),width=2)
def twig(x,y,a,l,depth):
    u,v=math.cos(a),math.sin(a)
    d.line((x,y,x+u*l,y+v*l),fill=(111,95,57,255),width=depth*3+2)
    if depth:
        for s in [-1,1]:
            for k in [.29,.68]:
                twig(x+u*l*k,y+v*l*k,a+s*random.uniform(.48,1.03),l*.53,depth-1)
        twig(x+u*l,y+v*l,a+.13,l*.43,depth-1)
    else:
        for s in [-1,1]:
            for k in [.16,.54,.86]:
                leaf(x+u*l*k,y+v*l*k,a+s*random.uniform(.5,1.46),random.uniform(47,90),random.randrange(114,226))
        leaf(x+u*l,y+v*l,a,79,random.randrange(130,217))
twig(504,1000,-1.57,393,2)
im.resize((512,512),Image.Resampling.LANCZOS).save(base/'spray.webp',quality=94)
