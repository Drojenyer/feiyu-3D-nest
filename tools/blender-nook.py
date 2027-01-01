"""Build in a separate Blender process: blender -b --factory-startup -P tools/blender-nook.py"""
import bpy, bmesh, math, pathlib
from mathutils import Vector
from math import pi, sin, cos

if not bpy.app.background:
    raise RuntimeError("Use a fresh background process")
out=pathlib.Path(__file__).resolve().parents[1]/"assets"
bpy.ops.wm.read_factory_settings(use_empty=True)
materials={}
def finish(o,name,color,bevel=0):
    o.name=name
    if color not in materials:
        m=bpy.data.materials.new(color)
        rgb=[(int(color[i:i+2],16)/255)**2.2 for i in (0,2,4)]
        m.diffuse_color=(*rgb,1)
        m.use_nodes=True
        next(n for n in m.node_tree.nodes if n.type=="BSDF_PRINCIPLED").inputs["Base Color"].default_value=(*rgb,1)
        materials[color]=m
    o.data.materials.append(materials[color])
    if bevel:
        mod=o.modifiers.new("Soft edges","BEVEL")
        mod.width=bevel;mod.segments=3
        mod.harden_normals=True
        o.modifiers.new("Panel normals","WEIGHTED_NORMAL")
    return o

def box(name,c,x,y,z,w,h,d,r=0,tilt=0,turn=0):
    bpy.ops.mesh.primitive_cube_add(size=1,location=(x,-z,y))
    o=bpy.context.object
    o.dimensions=(w,d,h)
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    o.rotation_euler=(0,-tilt,turn)
    return finish(o,name,c,r)
def lathe(name,c,x,z,profile,n=24,pleat=0):
    verts=[];faces=[]
    for h,r in profile:
        for i in range(n):
            a=i*2*pi/n
            rr=r+pleat*(i%2)
            verts.append((x+rr*cos(a),-z+rr*sin(a),h))
    for j in range(len(profile)-1):
        for i in range(n):
            k=j*n+i;l=j*n+(i+1)%n
            faces.append([k,l,l+n,k+n])
    faces.append(list(reversed(range(n))))
    faces.append(list(range(len(verts)-n,len(verts))))
    mesh=bpy.data.meshes.new(name);mesh.from_pydata(verts,[],faces)
    o=bpy.data.objects.new(name,mesh);bpy.context.collection.objects.link(o)
    for f in list(mesh.polygons)[:-2]: f.use_smooth=not pleat
    return finish(o,name,c)
def bead(name,c,x,y,z,w,h,d):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=12,ring_count=8,location=(x,-z,y))
    o=bpy.context.object;o.scale=(w,d,h)
    for f in o.data.polygons:f.use_smooth=True
    return finish(o,name,c)
wood="975c3b";honey="d29764";teal="367b76";cream="fff0c7";gold="edac50"
x=-4.7;z=-4.72
box("Walnut plinth",wood,x,.258,z,4.46,.19,1.45,.078)
box("Upholstered rail",teal,x,.411,z,4.51,.22,1.5,.092)
box("Back shell",teal,x,1.04,z-.59,4.48,1.4,.37,.165)
for s in [-1,1]:
    for k in [-1,1]:
        lathe("Turned foot",wood,x+s*1.95,z+.55*k,[(.01,.066),(.17,.107),(.24,.109)],12)
    box("Armrest",teal,x+2.067*s,.792,z+.025,.466,.914,1.58,.18)
    box("Arm welt","68a99b",x+2.067*s,1.108,z+.025,.47,.038,1.58,.018)
    box("Seat cushion","75b1a4",x+s*.911,.633,z+.155,1.818,.355,1.28,.158)
    box("Seat piping","a2cec0",x+s*.911,.649,z+.155,1.823,.024,1.287,.011)
    box("Back cushion","5a9b91",x+s*.911,1.221,z-.369,1.822,1.134,.371,.181)
    for i in [-1,1]:
        for j in [-1,1]:
            bead("Tuft","387f75",x+s*.911+i*.37,1.35+j*.193,z-.174,.045,.045,.019)
    pc=gold if s==1 else cream
    px=x+s*1.34
    box("Throw pillow",pc,px,1.16,z+.166,.747,.747,.34,.161,-s*.245)
    for k in range(8):
        a=k*pi/4
        o=bead("Embroidered petals",cream if s==1 else "ebad61",px+.127*cos(a),1.16+.127*sin(a),z+.333,.089,.041,.013)
        o.rotation_euler.y=-a
    bead("Daisy centre","ab662e",px,1.16,z+.345,.052,.052,.014)
# Pleated reading lamp with concentric brass rings.
lx=-7.32;lz=-3.1
lathe("Pedestal",wood,lx,lz,[(.012,.384),(.07,.39),(.113,.35),(.14,.16),(.23,.09),(.26,.05),(2.28,.045)])
for h in [.16,.25,1.87,2.01]:
    lathe("Brass collar",gold,lx,lz,[(h,.073),(h+.036,.073)])
lathe("Ivory shade","ffd99a",lx,lz,[(2.06,.62),(2.72,.37)],64,.046)
for y,r in [(2.042,.666),(2.71,.416)]:
    lathe("Shade binding","df954d",lx,lz,[(y,r),(y+.035,r)])
bead("Warm diffuser","fff7db",lx,2.07,lz,.324,.14,.324)
# Rounded two-tier table, books and cup.
z=-2.05
for s in [-1,1]:
    for k in [-1,1]:
        lathe("Table leg",wood,x+s*1.015,z+k*.359,[(.01,.052),(.485,.081),(.551,.081)],12)
box("Lower shelf",wood,x,.207,z,2.25,.068,.93,.032)
box("Table edge",wood,x,.541,z,2.59,.136,1.134,.066)
box("Maple top",honey,x,.616,z,2.6,.059,1.14,.029)
for j,c in enumerate([teal,"d96c49"]):
    for k in [-1,1]:
        box("Book cover",c,-5.18,.702+j*.125+k*.05,z,.666,.021,.461,.009,0,j*.158)
    box("Pages",cream,-5.18,.702+j*.125,z,.648,.086,.439,.01,0,j*.158)
lathe("Saucer",teal,-4.16,z,[(.65,.185),(.68,.236),(.695,.231)],24)
lathe("Cup",cream,-4.16,z,[(.69,.095),(.72,.122),(.905,.14),(.918,.136),(.91,.12),(.87,.117)],24)
lathe("Tea","a55c2c",-4.16,z,[(.871,.117),(.881,.117)])
bpy.ops.mesh.primitive_torus_add(major_radius=.067,minor_radius=.017,major_segments=16,minor_segments=8,location=(-4.003,-z,.808),rotation=(pi/2,0,0))
finish(bpy.context.object,"Handle",cream)
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(out/"lounge-nook.blend"))
# Bake material colours into a single indexed mesh for the WebGL version.
deps=bpy.context.evaluated_depsgraph_get()
verts=[];faces=[];colors=[];normals=[]
for obj in list(bpy.context.scene.objects):
    ev=obj.evaluated_get(deps); mesh=ev.to_mesh()
    matrix=obj.matrix_world;normal=matrix.to_3x3().inverted().transposed()
    offset=len(verts)
    verts.extend(matrix@v.co for v in mesh.vertices)
    colors.extend([tuple(obj.data.materials[0].diffuse_color)]*len(mesh.vertices))
    faces.extend(tuple(offset+i for i in f.vertices) for f in mesh.polygons)
    normals.extend((normal@n.vector).normalized() for n in mesh.corner_normals)
    ev.to_mesh_clear()
merged=bpy.data.meshes.new("Reading corner")
merged.from_pydata(verts,[],faces)
merged.normals_split_custom_set(normals)
layer=merged.color_attributes.new(name="Color",type="FLOAT_COLOR",domain="POINT")
for i,c in enumerate(colors):layer.data[i].color=c
mesh_obj=bpy.data.objects.new("Lounge",merged)
bpy.context.collection.objects.link(mesh_obj)
bpy.ops.object.select_all(action="DESELECT")
mesh_obj.select_set(True)
bpy.context.view_layer.objects.active=mesh_obj
bpy.ops.export_scene.gltf(filepath=str(out/"lounge-nook.glb"),use_selection=True,export_materials="NONE",export_vertex_color="ACTIVE",export_normals=True)
