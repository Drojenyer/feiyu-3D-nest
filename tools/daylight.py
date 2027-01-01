"""Run with Blender --background --factory-startup --python-exit-code 1 -P tools/daylight.py"""
import bpy, math, random, pathlib, numpy as np
from mathutils import Vector
from math import pi,sin,cos
if not bpy.app.background: raise RuntimeError("Use a new background process")
bpy.ops.wm.read_factory_settings(use_empty=True)
out=pathlib.Path(__file__).resolve().parents[1]/"assets"/"daylight"
out.mkdir(exist_ok=True)
random.seed(21)
S=bpy.context.scene
S.render.engine="CYCLES"
S.cycles.samples=192
S.cycles.max_bounces=4
S.cycles.diffuse_bounces=3
S.cycles.sample_clamp_indirect=3
pref=bpy.context.preferences.addons["cycles"].preferences
try:
    pref.compute_device_type="OPTIX";pref.refresh_devices()
    for d in pref.devices:d.use=d.type=="OPTIX"
    if any(d.use for d in pref.devices): S.cycles.device="GPU"
except Exception as e:print(e)
S.world=bpy.data.worlds.new("Day")
S.world.use_nodes=True
sky=next(n for n in S.world.node_tree.nodes if n.type=="BACKGROUND")
sky.inputs[0].default_value=(.79,.89,1,1);sky.inputs[1].default_value=1.35
palette={}
def style(o,key):
    if key not in palette:
        kind,c=key.split(":")
        m=bpy.data.materials.new(key);m.use_nodes=True
        m.diffuse_color=tuple((int(c[i:i+2],16)/255)**2.2 for i in (0,2,4))+(1,)
        bs=next(n for n in m.node_tree.nodes if n.type=="BSDF_PRINCIPLED")
        bs.inputs["Base Color"].default_value=m.diffuse_color
        bs.inputs["Roughness"].default_value=.73
        palette[key]=m
    o.data.materials.append(palette[key])
    return o
def box(n,c,x,h,z,w,y,d,r=0,tilt=0):
    bpy.ops.mesh.primitive_cube_add(size=1,location=(x,-z,h))
    o=bpy.context.object;o.name=n;o.scale=(w,d,y)
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    o.rotation_euler[1]=-tilt
    if r:
        m=o.modifiers.new("Rolled edge","BEVEL");m.width=r;m.segments=3;m.harden_normals=True
        o.modifiers.new("Normals","WEIGHTED_NORMAL")
    return style(o,c)
def cyl(n,c,x,y,z,r,h,top=None,N=28):
    bpy.ops.mesh.primitive_cone_add(vertices=N,radius1=r,radius2=r if top is None else top,depth=h,location=(x,-z,y))
    o=bpy.context.object;o.name=n
    for f in o.data.polygons:f.use_smooth=len(f.vertices)==4
    return style(o,c)
def soft(n,c,x,h,z,w,y,d,p=.45,tilt=0):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=44,ring_count=24,location=(x,-z,h))
    o=bpy.context.object;o.name=n
    for v in o.data.vertices:
        a,b,k=[0 if abs(t)<.00001 else math.copysign(abs(t)**p,t) for t in v.co]
        wr=.006*sin(a*29+b*4)*sin(b*17+k*4)
        v.co=(a*w/2,(b+wr)*d/2,(k+wr)*y/2)
    for f in o.data.polygons:f.use_smooth=True
    o.rotation_euler[1]=-tilt
    return style(o,c)
def light(n,x,h,z,target,power,size,color=(1,.84,.67),sun=False):
    data=bpy.data.lights.new(n,"SUN" if sun else "AREA");data.energy=power;data.color=color
    if sun:data.angle=size
    else:data.shape="DISK";data.size=size
    o=bpy.data.objects.new(n,data);S.collection.objects.link(o);o.location=(x,-z,h)
    o.rotation_euler=(Vector((target[0],-target[2],target[1]))-o.location).to_track_quat("-Z","Y").to_euler()
white="plaster:f5ede2";cream="linen:fff6e7";wood="oak:d5ac7d";oak="oak:b68961";ivory="linen:ede2ce";sage="linen:999f84";brass="metal:bb925d";dark="metal:554739"
# 24 by 18 metre shell. Main garden portal and the long south window remain open.
box("Oak boards","floor:dfc29f",0,-.065,2,24,.13,18)
box("Limewash",white,0,5.55,2,24,.12,18)
for s in [-1,1]:
    box("End wall",white,s*12.07,2.75,2,.14,5.5,18)
    box("Baseboard",cream,s*11.96,.104,2,.07,.208,18)
    box("Garden wall",white,s*6.9,2.75,11,10.2,5.5,.25)
    box("Reveal",wood,s*1.82,1.79,11,.15,3.58,.38)
    box("Garden skirting",cream,s*6.94,.09,10.83,10.12,.18,.07)
    box("South wall",white,s*9.9,2.75,-7.08,4.2,5.5,.16)
    box("Window casing",wood,s*7.78,2.55,-6.96,.12,4.58,.24)
    box("Cove",cream,s*10.9,5.26,2,2.22,.48,18,.045)
    box("Cove",cream,0,5.26,2+s*8.25,19.58,.48,1.53,.045)
    for j in range(4):
        cyl("Recessed light","light:fff3d7",s*10.7,5.01,-4.6+j*4.3,.13,.034)
box("Portal",white,0,4.55,11,3.6,1.92,.25)
box("Lintel",wood,0,3.59,11,3.78,.15,.39)
box("Sill",white,0,.155,-7.08,15.6,.31,.16)
box("Window head",white,0,5.13,-7.08,15.6,.74,.16)
for h in [.33,4.72]:box("Frame",wood,0,h,-6.94,15.61,.09,.26)
for i in range(-2,3):box("Mullion",oak,2.63*i,2.53,-6.94,.072,4.37,.13)
for x,w in [(-7.24,1.44),(-2.68,.75),(2.6,.78),(7.18,1.5)]:
    verts=[];faces=[];N=round(w*34)
    for row in range(6):
        for i in range(N+1):
            u=i/N;wave=sin(u*w*29+row*.12)
            verts.append((x+(u-.5)*w*(1.14-.03*row),6.62+.112*wave+.021*sin(i*3.4),.043+row*.95+.028*wave))
            k=row*(N+1)+i
            if row*i:faces.append((k-N-2,k-N-1,k,k-1))
    m=bpy.data.meshes.new("Pleats");m.from_pydata(verts,[],faces)
    for f in m.polygons:f.use_smooth=True
    o=bpy.data.objects.new("Linen curtains",m);S.collection.objects.link(o);style(o,cream)
# Quiet low furniture, rounded joinery, relaxed upholstery
box("Wool rug","wool:d6cbbd",-1.35,.017,-.42,11.4,.038,10.44,.018)
for x in [-6.64,-2.76]:
    for z in [-5.23,-4.19]:cyl("Oak foot",oak,x,.123,z,.097,.235,.12)
soft("Divan",ivory,-4.7,.4,-4.72,4.52,.52,1.61,.29)
soft("Back rail",ivory,-4.7,1.08,-5.27,4.53,1.43,.48,.33)
for s in [-1,1]:
    soft("Arm cushion",cream,-4.7+2.02*s,.81,-4.69,.55,1.22,1.66,.48)
    soft("Seat",cream,-4.7+.89*s,.642,-4.51,1.81,.36,1.23,.36)
    soft("Back",cream,-4.7+.88*s,1.28,-5,1.83,1.16,.48,.39).rotation_euler.x=-.12
    soft("Pillow",sage if s<0 else "linen:e5c6a0",-4.7+s*1.37,1.14,-4.59,.78,.78,.35,.43,-s*.24)
soft("Lumbar",ivory,-5.58,1.006,-4.36,.84,.41,.32,.47,.08)
for s in [-1,1]:
    cyl("Pedestal",wood,-4.7+s*.72,.325,-2.05,.329,.53,.273,44)
soft("Oak pebble table","oak:e2bf91",-4.7,.559,-2.05,2.64,.189,1.24,.52)
cyl("Coaster",oak,-4.26,.668,-2,.215,.026)
cyl("Celadon cup","glaze:88927b",-4.26,.784,-2,.128,.23,.148,44)
cyl("Espresso","glaze:523526",-4.26,.9,-2,.132,.006)
for i in range(2):box("Art books",ivory if i else sage,-5.18,.689+i*.075,-2,.65,.072,.43,.012).rotation_euler.z=i*.14
cyl("Lamp base",brass,-7.32,.095,-3.1,.35,.1)
cyl("Lamp stem",brass,-7.32,1.18,-3.1,.026,2.12)
soft("Paper light","light:ffdfad",-7.32,2.12,-3.1,.94,1.31,.94,.78)
for j in range(-8,9):
    v=j/9
    cyl("Bamboo rib",wood,-7.32,2.12+v*.64,-3.1,.493*(1-abs(v*.977)**2.56)**.39,.009)
for z in [-1.4,1.3]:
    soft("Lounge chair",ivory,7.83,.5,z,1.65,.94,1.92,.45)
    soft("Backrest",cream,8.36,1.13,z,.61,1.36,1.98,.46)
    for s in [-1,1]:soft("Arm",cream,7.82,.77,z+s*.83,1.54,.87,.4,.52)
    soft("Pillow",sage,8,1.29,z,.36,.74,.9,.51,-.18)
box("TV frame",dark,11.86,2.57,.17,.13,2.86,5.06,.06)
box("Screen","glass:38414b",11.78,2.57,.17,.045,2.79,4.99)
box("Media cabinet",wood,11.45,.57,.17,1,.81,6.34,.052)
for i in range(6):box("Cabinet front",wood,10.93,.57,-2.45+1.05*i,.051,.756,1.027,.018)
box("Window bench",wood,6.4,.435,-6.46,3.35,.84,.75,.045)
soft("Bench pad",cream,6.4,.924,-6.46,3.31,.16,.71,.32)
for x,z in [(-6.92,-5.99),(3.5,-5.85),(6.8,3.85),(-7.9,3.9),(7.7,-2.7)]:
    cyl("Planter","glaze:e3d4be",x,.386,z,.335,.76,.468,40)
    cyl("Rim",cream,x,.76,z,.483,.052)
    cyl("Soil","soil:554738",x,.797,z,.436,.024)
soft("Floor cushion","linen:e2c6a0",-3.25,.148,6.65,1.65,.29,1.65,.59)
box("Bed",wood,-9.48,.385,8.2,2.7,.59,4.05,.092)
soft("Headboard",ivory,-9.48,1.07,10.1,2.75,1.76,.28,.38)
soft("Bedding",cream,-9.48,.706,8.2,2.68,.386,3.95,.255)
soft("Throw",sage,-9.48,.868,7.18,2.69,.25,1.93,.32)
soft("Pillow",cream,-9.48,.961,9.46,1.94,.28,.87,.42)
soft("Bench",sage,4.8,.4,6.8,1.14,.2,.76,.31)
box("Dining table",wood,4.8,.67,7.96,3.1,.11,1.54,.053)
for s in [-1,1]:
    for t in [-1,1]:
        cyl("Seat leg",oak,4.8+s*.42,.17,6.8+t*.28,.042,.34,.06,12)
        cyl("Leg",wood,4.8+s*1.34,.32,7.96+t*.58,.062,.64,.086,16)
box("Placemat",ivory,4.8,.737,7.76,1.7,.018,1)
cyl("Stoneware",cream,4.75,.813,7.39,.087,.137,.159)
cyl("Rim",sage,4.75,.862,7.39,.16,.021)
soft("Pendant","light:ffebc8",4.8,2.88,7.96,1.28,.63,1.28,.67)
cyl("Pendant cord",oak,4.8,4.22,7.96,.016,2.48)
for s in [-1,1]:
    box("Gallery frame",oak,s*6.18,2.93,10.815,2.38,2.19,.071,.02)
    box("Mat board",cream,s*6.18,2.93,10.757,2.3,2.11,.05)
    box("Canvas","art:c8b59c",s*6.18,2.93,10.713,1.91,1.73,.043)
light("Winter sun",7,6,-10,(-1,0,1),4.6,.045,(1,.844,.65),True)
light("South bounce",0,4.1,-6.24,(0,1,2),950,9,(.93,.96,1))
light("Cove light",0,5.1,3,(0,0,3),840,10)
light("Dining",4.8,2.49,7.96,(4.8,0,7.96),59,1.15)
light("Reading",-7.32,1.44,-3.1,(-7.32,0,-3.1),35,.83)
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(out.parent/"daylight.blend"))

bpy.ops.object.select_all(action="DESELECT")
for o in S.objects:
    if o.type=="MESH":o.select_set(True);bpy.context.view_layer.objects.active=o
bpy.ops.object.convert(target="MESH")
bpy.ops.object.join()
obj=bpy.context.object;obj.name="Daylight"
bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
mesh=obj.data
while mesh.uv_layers:mesh.uv_layers.remove(mesh.uv_layers[0])
mesh.uv_layers.new(name="Baked")
bpy.ops.object.mode_set(mode="EDIT")
bpy.ops.mesh.select_all(action="SELECT")
bpy.ops.uv.smart_project(angle_limit=1.23,island_margin=.0017,margin_method="ADD",rotate_method="AXIS_ALIGNED_Y")
bpy.ops.object.mode_set(mode="OBJECT")
print("Unwrapped",len(mesh.vertices),flush=True)
bpy.ops.export_scene.gltf(filepath=str(out/"room.glb"),use_selection=True,export_normals=True,export_texcoords=True)
im=bpy.data.images.new("Bounce",width=3072,height=3072,float_buffer=True)
im.colorspace_settings.name="Non-Color"
for mat in palette.values():
    nodes=mat.node_tree.nodes
    tex=nodes.new("ShaderNodeTexImage");tex.image=im;nodes.active=tex
S.render.bake.margin=6;S.render.bake.margin_type="EXTEND"
bpy.ops.object.bake(type="DIFFUSE",pass_filter={"DIRECT","INDIRECT"})
a=np.empty(len(im.pixels),dtype=np.float32);im.pixels.foreach_get(a)
a=a.reshape(-1,4);a[:,:3]=np.sqrt(np.clip(a[:,:3]/5,0,1));a[:,3]=1
im.pixels.foreach_set(a.ravel())
im.filepath_raw=str(out/"bounce.png");im.file_format="PNG";im.save()
print("Done",flush=True)
