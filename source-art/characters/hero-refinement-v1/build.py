"""Blender 5.3, background. Preserve production GLB node/skin/material IDs and
all untouched curve bytes. Only pack the edited vertices and FK channels."""
from pathlib import Path
from math import sin, cos, pi, exp
import json, struct, hashlib
import bpy, bmesh
import numpy as np
from mathutils import Vector

HERE = Path(__file__).resolve().parent
ACTORS = HERE.parents[2] / 'src/cocos/assets/resources/actors'
DST = ACTORS / 'raphael'
OUT = DST / 'raphael-polish.glb'
raw = (HERE/'original.glb').read_bytes()
assert hashlib.sha256(raw).hexdigest() == 'de76d26d2aa02a5b57534f323b2a5d4769c5687240ccdc378057c69a06479ad1'
size = struct.unpack_from('<I', raw, 12)[0]
g = json.loads(raw[20:20+size])
access = g['accessors']
arrays = []
for a in access:
    view = g['bufferViews'][a['bufferView']]
    assert 'byteStride' not in view and not a.get('byteOffset')
    dtype = {5126:'<f4',5121:'u1',5123:'<u2',5125:'<u4'}[a['componentType']]
    arrays.append(np.frombuffer(raw, dtype, offset=28+size+view['byteOffset'],
                     count=view['byteLength']//np.dtype(dtype).itemsize).reshape(a['count'],-1).copy())

def save():
    contents = bytearray()
    for a,vals in zip(access,arrays):
        assert np.all(np.isfinite(vals))
        contents.extend(bytes(-len(contents)%4))
        a['count'] = len(vals)
        for key in ('min','max'):
            if key in a:
                a[key] = getattr(vals,key)(axis=0).tolist()
        view = g['bufferViews'][a['bufferView']]
        view.update(byteOffset=len(contents),byteLength=vals.nbytes)
        contents.extend(vals.tobytes())
    g['buffers'][0]['byteLength'] = len(contents)
    contents.extend(bytes(-len(contents)%4))
    desc = json.dumps(g,separators=(',',':'),ensure_ascii=False).encode()
    desc += b' '*(-len(desc)%4)
    OUT.write_bytes(struct.pack('<4sIII4s',b'glTF',2,28+len(desc)+len(contents),len(desc),b'JSON')
                    +desc+struct.pack('<I4s',len(contents),b'BIN\0')+contents)

def load(file):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.render.fps=30
    bpy.ops.import_scene.gltf(filepath=str(file),merge_vertices=False,bone_heuristic='BLENDER')
    return next(o for o in bpy.context.scene.objects if o.type=='ARMATURE')

rig = load(HERE/'original.glb')
nodes = {n['mesh']:bpy.data.objects[n['name']] for n in g['nodes'] if 'mesh' in n}
joint_names = [g['nodes'][j]['name'] for j in g['skins'][0]['joints']]
def xyz(v):
    return Vector((v[0],-v[2],v[1]))
def gltf(v):
    return (v.x,v.z,-v.y)
def clamp(v):
    return min(1,max(0,v))
def ease(v):
    v=clamp(v)
    return v*v*(3-2*v)

def sculpt(index):
    ob=nodes[index]
    m=ob.data
    inv=ob.matrix_world.inverted()
    offset=0
    for p in g['meshes'][index]['primitives']:
        pos=arrays[p['attributes']['POSITION']]
        for j,original in enumerate(pos):
            v=m.vertices[j+offset]
            x,y,z=ob.matrix_world @ v.co
            assert (Vector((x,y,z))-xyz(original)).length<.0001,(index,j,x,y,z,original)
            if index==0:
                fullness=.19*ease((abs(x)-.175)/.09)*ease((.53-abs(x))/.14)
                y+=(y-.064)*fullness
                z+=(z-1.49)*fullness
            elif index==5:
                # Keep the eyelashes. Lift the inner brow, slim the arch and taper its tail.
                u=clamp((abs(x)-.009)/.055)
                if z>1.744:
                    z=1.753+.005*sin(pi*u)+.002*u+(z-1.750-.009*u)*(.65-.28*u)
                    y-=.0005
            elif index==8:
                jaw=exp(-((z-1.672)/.038)**2)*ease((.04-y)/.08)
                x*=1-.095*jaw
                y+=.004*jaw
                z+=.002*jaw
            elif index==2:
                x*=1+.035*ease((z-1.31)/.13)*ease((1.6-z)/.10)
                under=ease((1.105-z)/.13)*ease((.09-y)/.08)
                x*=1-.062*under
                y+=.025*under
                z+=.018*under
            elif index==11:
                x+=(x-.219)*.08
                z+=(z-1.47)*.09
            v.co=inv@Vector((x,y,z))
            pos[j]=gltf(ob.matrix_world@v.co)
        offset+=len(pos)
    m.update()
for idx in (0,2,5,8,11):
    sculpt(idx)


# Pattern pieces are authored in Blender world space, front along -Y.
# A small remapped island of the existing brocade material serves each panel.
# Use the original body primitive to preserve batch and mobile shadow grouping.
verts,faces,paints,skin=[],[],[],[]
def point(p,weights):
    verts.append(tuple(p))
    skin.append(weights)
    return len(verts)-1

def patch(rows,paints_per_band,weights,reverse=False,closed=False):
    grid=[[point(p,weights(p) if callable(weights) else weights) for p in row] for row in rows]
    for b,(a,c) in enumerate(zip(grid,grid[1:])):
        for j in range(len(a) if closed else len(a)-1):
            k=(j+1)%len(a)
            quad=[a[j],a[k],c[k],c[j]]
            faces.append(quad[::-1] if reverse else quad)
            paints.append(paints_per_band[b])

def chest(p):
    x,y,z=p
    side=clamp(.5+3*x)
    s=ease((z-1.30)/.24)
    clav=(.43+.23*ease((abs(x)-.055)/.13))*s
    neck=.36*ease((z-1.535)/.105)
    return {'spine_03':1-clav-neck,'clavicle_l':clav*side,'clavicle_r':clav*(1-side),'neck_01':neck}

# Draped cowl. A high, darker lining, overlapping folds and a turned gold hem.
rings=[]
for rx,ry,h,dip,slope in [
    (.214,.159,1.540,.122,.019),(.220,.165,1.546,.122,.019),
    (.222,.166,1.554,.122,.019),(.216,.163,1.560,.119,.018),
    (.199,.151,1.576,.098,.013),(.170,.132,1.583,.084,.004),
    (.182,.142,1.593,.092,-.014),(.164,.134,1.601,.070,-.012),
    (.129,.113,1.610,.065,-.007),(.128,.112,1.616,.059,.006),
    (.114,.106,1.646,.055,.006),(.109,.102,1.652,.055,.006),
    (.099,.092,1.65,.056,.006),(.087,.081,1.603,.052,0)]:
    row=[]
    for j in range(32):
        a=j*pi/16
        wave=.004*sin(5*a+.7)+.003*cos(3*a)
        row.append(((rx+wave)*sin(a),.028-(ry+wave)*cos(a),
                    h-dip*abs(cos(a))**2+slope*sin(a)+.008*cos(3*a)-.014*sin(a)**2))
    rings.append(row)
patch(rings,[4,3,2,0,1,2,1,0,2,0,1,0,2],chest,closed=True)

def jewel(center,width,height,depth,weights):
    c=Vector(center)
    rings=[]
    for s,d in [(1,0),(.94,.25),(.69,.39),(.61,.31),(.51,.6),(.20,1)]:
        rings.append([c+Vector((x*s*width,-d*depth,z*s*height)) for x,z in
                      [(0,1),(.72,.45),(1,0),(.64,-.40),(0,-1),(-.64,-.40),(-1,0),(-.72,.45)]])
    patch(rings,[4,3,5,6,9],weights,reverse=True,closed=True)
    faces.append(list(range(len(verts)-8,len(verts)))[::-1])
    paints.append(10)
jewel((.044,-.139,1.487),.034,.052,.018,chest((.044,-.139,1.487)))

# Split riding coat. Each front panel follows its own leg below the belt.
for sign in [-1,1]:
    def hem(p):
        x,y,z=p
        thigh=.22+.77*ease((1.079-z)/.154)
        belt=.51*ease((z-.94)/.18)
        return {'thigh_'+('l' if x>0 else 'r'):thigh,'pelvis':1-thigh-belt,'spine_01':belt}
    def tab(t,u):
        angle=.065+u*1.55+.18*t
        sweep=.011*sin(3*pi*u)*t
        return (sign*(.163+.046*t+sweep)*sin(angle),
                .015+t*.035-(.151+.070*t+sweep)*cos(angle),
                1.116-t*(.23+.043*(sign>0)+.080*(1-abs(2*u-1))))
    cols=[0,.050,.1,.28,.5,.72,.92,.968,1]
    rows=[[tab(t,u) for u in cols] for t in (0,.24,.52,.79,.88,.90,.947,.98,1)]
    start=len(paints)
    patch(rows,[2,0,0,0,3,0,3,4],hem,reverse=sign>0)
    for i in range(6):
        for j in (0,len(cols)-2):
            paints[start+i*(len(cols)-1)+j]=4 if i==0 else 3
    # Inlaid split spear and two swept leaves on each riding panel.
    def inlay(points,ink):
        def follow(t,u):
            x,y,z=tab(t,u)
            return x*1.021,y-.004,z
        bands=[[follow(t,left),follow(t,right)] for t,left,right in points]
        patch(bands,[ink]*(len(points)-1),hem,reverse=sign>0)
    inlay([(.52,.495,.505),(.68,.453,.547),(.79,.495,.505)],3)
    for turn in [-1,1]:
        leaf=[(.58,.19,.195),(.626,.25,.312),(.655,.325,.385),(.72,.445,.455)]
        inlay(leaf if turn==1 else [(t,1-b,1-a) for t,a,b in leaf],3)
    # A deep lining closes the silhouette where the legs separate.
    lining=[[(x*.98,y+.003,z+.002) for x,y,z in row] for row in rows]
    patch(lining,[2]*8,hem,reverse=sign<0)

# Scalloped back panel with contrasting double edging and a central point.
rows=[]
for t in (0,.35,.72,.85,.87,.95,.98,1):
    row=[]
    for j in range(17):
        u=j/8-1
        row.append(((.197-.025*t)*u,.181-.053*u*u+.006*cos(3*pi*u)+.005*t,
                    1.568-.024*u*u-t*(.31-.10*abs(u))))
    rows.append(row)
patch(rows,[0,0,0,3,2,3,4],chest)
patch([[(x*.99,y-.005,z+.003) for x,y,z in row] for row in rows],[2]*7,chest,reverse=True)

# Poly Haven, Sofia Pahaoja. Use the sheathed silhouette only, with the grip
# raked forward on the left hip. Remove the concealed blade before decimation.
ph=HERE/'polyhaven'
source=json.loads((ph/'ornate_medieval_dagger_1k.gltf').read_text())
buf=(ph/'ornate_medieval_dagger.bin').read_bytes()
def read_part(index,dt):
    v=source['bufferViews'][index]
    return np.frombuffer(buf[v['byteOffset']:v['byteOffset']+v['byteLength']],dt).reshape(-1,3)
dagger_start=len(faces)
for part in (0,4):
    mesh=bpy.data.meshes.new('Dagger' if part==0 else 'Scabbard')
    pts=read_part(part,'<f4')
    tris=read_part(part+3,'<u2')
    if part==0:
        tris=tris[pts[tris,1].mean(1)<.061]
    mesh.from_pydata(pts.tolist(),[],tris.tolist())
    bm=bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.remove_doubles(bm,verts=list(bm.verts),dist=.00004)
    bmesh.ops.delete(bm,geom=[v for v in bm.verts if not v.link_faces],context='VERTS')
    bm.to_mesh(mesh)
    bm.free()
    obj=bpy.data.objects.new(mesh.name,mesh)
    bpy.context.collection.objects.link(obj)
    dec=obj.modifiers.new('Hip accessory LOD','DECIMATE')
    dec.ratio=.11 if part==0 else .095
    dec.use_collapse_triangulate=True
    result=obj.evaluated_get(bpy.context.evaluated_depsgraph_get()).data
    start=len(verts)
    for v in result.vertices:
        x,y,z=v.co
        h=(y+(.127 if part else 0)-.051)*1.13
        point((.182+.22*h-z*1.55,-.053+.48*h+1.21*x,1.074-.84*h+.67*x),{'pelvis':.85,'spine_01':.15})
    for f in result.polygons:
        faces.append([start+i for i in f.vertices])
        y=f.center.y
        paints.append((6 if -.042<y<.089 else 3) if part else (8 if -.052<y<.036 else 3))
    bpy.data.objects.remove(obj,do_unlink=True)
print('Equipment faces',len(faces),'dagger',len(faces)-dagger_start)
detail=bpy.data.meshes.new('Mantle, brooch, tails and sidearm')
detail.from_pydata(verts,[],faces)
detail.update()
assert not detail.validate()
detail.calc_loop_triangles()
body=g['meshes'][2]['primitives'][0]
attrs=body['attributes']
base=len(arrays[attrs['POSITION']])
# Split islands only along material changes, keeping the folds smooth.
extra={k:[] for k in attrs}
indices=[]
remap={}
for tri in detail.loop_triangles:
    paint=paints[tri.polygon_index]
    for i in tri.vertices:
        key=(i,paint)
        if key not in remap:
            remap[key]=base+len(remap)
            v=detail.vertices[i]
            x,y,z=v.co
            extra['POSITION'].append(gltf(v.co))
            extra['NORMAL'].append(gltf(v.normal))
            extra['TEXCOORD_0'].append(((1+paint%3+.26*sin(18*x+9*y))/16,
                                      (10.5+paint//3+.25*cos(17*z+4*x))/16))
            weights=sorted([(w,joint_names.index(b)) for b,w in skin[i].items() if w>0], reverse=True)
            total=sum(w for w,j in weights)
            assert abs(total-1)<.0001 and len(weights)<=4,(v.co,weights)
            weights+=[(0,0)]*(4-len(weights))
            extra['JOINTS_0'].append([j for w,j in weights])
            extra['WEIGHTS_0'].append([w/total for w,j in weights])
        indices.append([remap[key]])
for k,idx in [*attrs.items(),('indices',body['indices'])]:
    values=np.array(indices if k=='indices' else extra[k],dtype=arrays[idx].dtype)
    arrays[idx]=np.vstack((arrays[idx],values))


import sys
sys.dont_write_bytecode=True
sys.path.insert(0,str(HERE))
from motion import apply
apply(g,arrays,ease,portrait=True)
save()

# A round trip through Blender, including matching UV sets, skin and action names.
rig=load(OUT)
meshes=[o for o in bpy.context.scene.objects if o.type=='MESH' and o.name.startswith('raphael_native_')]
assert len(meshes)==len(g['meshes']) and len(rig.data.bones)==len(joint_names)
assert {a.name for a in bpy.data.actions}=={a['name'] for a in g['animations']}
for ob in meshes:
    assert ob.find_armature()==rig and ob.data.uv_layers
    assert all(abs(sum(group.weight for group in v.groups)-1)<.001 for v in ob.data.vertices)
    if '_hood_' in ob.name:
        ob.hide_set(True)
        ob.hide_render=True
triangles=sum(len(o.data.loop_triangles) for o in meshes)
print('Verified triangles',triangles,'extra',len(indices)//3,'joints',len(rig.data.bones))
manifest_file=DST/'manifest.json'
manifest=json.loads(manifest_file.read_text('utf8'))
manifest.update(triangles=triangles,source='source-art/characters/hero-refinement-v1/raphael.blend',
                appearanceRevision='mantle-v1',appearanceReview='source-art/characters/hero-refinement-v1/README.md')
manifest['runtimeGeometry'].update(revision='mantle-v1',baseTriangles=triangles)
# Use the project's native JSON number formatting for unrelated motion samples.
import subprocess
subprocess.run(['node','-e',"""const fs=require('node:fs');
const text=fs.readFileSync(0,'utf8');
fs.writeFileSync(process.argv[1], JSON.stringify(JSON.parse(text),null,2)+String.fromCharCode(10))""",str(manifest_file)],
               input=json.dumps(manifest).encode(),check=True)

# Publish one packed Blender file with the same materials as the review renders.
import runpy
runpy.run_path(str(HERE/'studio.py'),run_name='__main__')
