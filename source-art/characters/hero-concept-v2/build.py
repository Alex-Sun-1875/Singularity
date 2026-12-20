"""Blender 5.3, background. Preserve production GLB node/skin/material IDs and
all untouched curve bytes. Tailor the 2D design using the original mesh slots."""
from pathlib import Path
from math import sin, cos, pi, exp, radians
import json, struct, hashlib
import bpy
import numpy as np
from mathutils import Vector, Quaternion

HERE = Path(__file__).resolve().parent
V1 = HERE.parent / "hero-refinement-v1"
ACTORS = HERE.parents[2] / 'src/cocos/assets/resources/actors'
DST = ACTORS / 'raphael'
OUT = DST / 'raphael-polish.glb'
raw = (V1/'original.glb').read_bytes()
assert hashlib.sha256(raw).hexdigest() == 'de76d26d2aa02a5b57534f323b2a5d4769c5687240ccdc378057c69a06479ad1'
def unpack(raw):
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

    return g,arrays
g,arrays=unpack(raw)

def save(g,arrays,out):
    access=g["accessors"]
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
    out.write_bytes(struct.pack('<4sIII4s',b'glTF',2,28+len(desc)+len(contents),len(desc),b'JSON')
                    +desc+struct.pack('<I4s',len(contents),b'BIN\0')+contents)

def load(file):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.render.fps=30
    bpy.ops.import_scene.gltf(filepath=str(file),merge_vertices=False,bone_heuristic='BLENDER')
    return next(o for o in bpy.context.scene.objects if o.type=='ARMATURE')

rig = load(V1/'original.glb')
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


# Use original skin and material boundaries. Both belt meshes and the torso
# follow the same tailoring function so they stay layered when the spine bends.
def doublet(x,y,z):
    upper=ease((z-1.245)/.15)*ease((1.607-z)/.092)
    hem=ease((1.118-z)/.175)
    folds=.004*sin(41*x+6*y+10*z)*hem
    return Vector((x*(1+.075*upper+.082*hem-.048*exp(-((z-1.19)/.128)**2)),y*(1+.085*upper)+folds,z-.051*hem))

def head(x,y,z):
    cheek=exp(-((z-1.706)/.05)**2)
    jaw=exp(-((z-1.652)/.035)**2)
    nose=exp(-(x/.017)**2-((z-1.696)/.023)**2)*ease((-.08-y)/.02)
    # A firmer jaw, relaxed eyes and a subtle upward pull at the mouth corners.
    front=ease((.015-y)/.064)
    eye=exp(-((abs(x)-.033)/.028)**4-((z-1.735)/.014)**2)*front
    z-=(z-1.735)*.20*eye
    z+=.0018*exp(-((abs(x)-.024)/.012)**2-((z-1.665)/.012)**2)*front
    x*=1+(.047*cheek+.133*jaw)*front
    y-=.0025*exp(-((z-1.641)/.019)**2)*front
    y+=.006*nose-.0035*jaw*ease((-.04-y)/.043)
    z+=.004*jaw+.0015*cheek
    return Vector((x,y,z))

def tailor(i,p):
    x,y,z=p
    a=abs(x)
    if i in (2,3,4):
        return doublet(x,y,z)
    if i in (5,6,8):
        if i==5 and z>=1.744:
            t=clamp((a-.008)/.055)
            x*=.975-.035*t
            # Loosen the inner arch and taper the tail. Keep separate eyelids.
            z=1.752+.0052*sin(pi*t)-.002*t+(z-1.750-.010*t)*(.61-.36*t)
            y-=.0017
        return head(x,y,z)
    if i==0:
        sleeve=ease((a-.139)/.078)*ease((.53-a)/.12)
        r=1+sleeve*(.27+.042*sin(97*a+20*y))-.034*ease((.215-a)/.055)
        return Vector((x,.067+(y-.067)*r-.006*sleeve,1.488+(z-1.488)*r+.005*sleeve))
    if i==1:
        return Vector((x,.069+1.07*(y-.069),1.482+1.06*(z-1.482)))
    if i==11:
        return Vector((.199+(x-.222)*1.04,.052+(y-.065)*1.10,1.461+(z-1.47)*1.115))
    if i==10:
        wrinkle=.011*sin(71*z+28*x+13*y)*exp(-((z-.618)/.089)**2)
        taper=ease((.91-z)/.17)*ease((z-.45)/.09)
        center=.098 if x>0 else -.098
        return Vector((center+(x-center)*(1+taper*(.012+wrinkle*7)),
                       .05+(y-.05)*(1+taper*(.026+wrinkle*7)),z))
    if i==7:
        center=.098 if x>0 else -.098
        s=1-.112*ease((z-.07)/.25)+.025*sin(70*z)*exp(-((z-.22)/.15)**2)
        return Vector((center+(x-center)*s,.042+(y-.042)*s,z))
    return Vector(p)

uv_data=np.load(HERE.parents[3]/'Singularity-asset-archive/work/hero-refinement/panel-uv.npz')
for index in map(int,uv_data.files):
    ob=nodes[index]
    inv=ob.matrix_world.inverted()
    mesh=ob.data
    part=g['meshes'][index]['primitives'][0]
    attrs=part['attributes']
    pos=arrays[attrs['POSITION']]
    uv=arrays[attrs['TEXCOORD_0']]
    uv[:]=uv_data[str(index)]
    for j,s in enumerate(pos):
        point=ob.matrix_world@mesh.vertices[j].co
        assert (xyz(s)-point).length<.0001
        mesh.vertices[j].co=inv@tailor(index,point)
        pos[j]=gltf(ob.matrix_world@mesh.vertices[j].co)
    mesh.update()
    if index in (0,2,3,4,5,6,7,8,10,11):
        # Rotate the authored seam normals with the local deformation.
        normals=arrays[attrs['NORMAL']]
        for j,src in enumerate(normals):
            p=xyz(pos[j])
            n=xyz(src)
            u=n.orthogonal().normalized()*.0001
            v=n.cross(u)
            lifted=(tailor(index,p+u)-tailor(index,p-u)).cross(tailor(index,p+v)-tailor(index,p-v))
            if lifted.length>1e-11:normals[j]=gltf(lifted.normalized())

# Add a high standing collar with a rolled outer edge and a folded linen
# insert. The opening is wider at the jaw so the chin can turn freely.
body=g['meshes'][2]['primitives'][0]
attrs=body['attributes']
base=len(arrays[attrs['POSITION']])
verts,skin,coords,faces=[],[],[],[]
def patch(rings,weights,mat,reverse=False,span=1):
    offset=len(verts)
    nu=len(rings[0])
    for r,row in enumerate(rings):
        for c,pt in enumerate(row):
            verts.append(pt)
            skin.append(weights(pt) if callable(weights) else weights)
            u=min(1,c/(nu-1)*span)
            v=r/(len(rings)-1)
            if mat==9:v=1-v
            coords.append(((mat%4+.065+.87*u)/4,(mat//4+.065+.87*v)/4))
            if r and c:
                k=len(verts)-1
                q=[k-nu-1,k-nu,k,k-1]
                faces.append(q[::-1] if reverse else q)

def neck(p):
    x,y,z=p
    l=clamp(.5+4.5*x)
    w=.28+.46*ease((z-1.541)/.13)
    return {'neck_01':w,'spine_03':.18,'clavicle_l':(.82-w)*l,'clavicle_r':(.82-w)*(1-l)}
for side in [-1,1]:
    def stand(t,u,shrink=0):
        a=.072+t*.37+(pi-.072-t*.37)*u
        z=1.535+.016*u+t*(.061+.060*sin(a/2)**.75)-.015*exp(-(u/.15)**2)
        r=.118-.012*sin(t*pi)-.013*t
        q=.116-.005*sin(t*pi)+.002*t
        return (side*(r-shrink)*sin(a),.036-(q-shrink)*cos(a),z)
    for lo,hi,mat in [(0,.15,14),(.15,.91,9),(.91,.945,14),(.945,.978,5),(.978,1,6)]:
        patch([[stand(lo+(hi-lo)*k/4,j/20) for j in range(21)] for k in range(5)],neck,mat,side<0)
    patch([[stand(1,j/20,d) for j in range(21)] for d in [0,.006,.013]],neck,4,side<0)
    patch([[stand(t,j/20,.013) for j in range(21)] for t in [1,.75,.5,.25,0]],neck,14,side<0)
    patch([[stand(t,0,d) for d in [0,.006,.013]] for t in [0,.25,.5,.75,1]],neck,6,side>0)
    patch([[(side*(.002+.015*t+u*(.01+.025*t)),-.071+.012*u+.025*t+.009*u*t,
             1.54+t*(.058+.028*u)+u*.004) for u in (0,.18,.8,1)]
            for t in (0,.3,.7,1)],neck,10,side<0)
    # Back of lapel stays dark where the shirt overlaps the neck.
    patch([[(side*(.001+.027*u),-.065+.025*t,1.535+.035*t)
            for u in (0,.35,1)] for t in (0,.5,1)],neck,11,side<0)

# Relief buttons on the two leather frog closures, attached using the
# existing weights of the nearest clasp instead of a rigid torso parent.
def tack(x,f,z,r):
    center=doublet(x,-f,z)
    position=np.array(gltf(center))
    ix=np.argmin(np.linalg.norm(arrays[attrs['POSITION']]-position,axis=1))
    w={joint_names[j]:float(v) for j,v in zip(arrays[attrs['JOINTS_0']][ix],
        arrays[attrs['WEIGHTS_0']][ix]) if v>0}
    def ring(s,d):
        return [center+Vector((s*r*cos(i*pi/8),-r*d,s*r*sin(i*pi/8))) for i in range(17)]
    for (r1,d1),(r2,d2),m in [((1,-.3),(1,.12),11),((1,.12),(.84,.31),5),
                              ((.84,.31),(.72,.28),6),((.72,.28),(.42,.5),3),((.42,.5),(.012,.6),5)]:
        patch([ring(r1,d1),ring(r2,d2)],w,m)
for s in [-1,1]:
    tack(s*.032,.092,1.5,.014)
    tack(s*.032,.108,1.458,.014)
# The placket follows the breast rather than floating above the leather.
def fit(p):
    ix=np.argmin(np.linalg.norm(arrays[attrs['POSITION']]-np.array(gltf(Vector(p))),axis=1))
    return {joint_names[j]:float(v) for j,v in zip(arrays[attrs['JOINTS_0']][ix],
        arrays[attrs['WEIGHTS_0']][ix]) if v>0}
def edging(x,u,d):
    z=1.427+.116*u
    f=np.interp(z,[1.427,1.453,1.487,1.518,1.534,1.543],[.116,.11,.097,.083,.069,.064])
    return (x,-f-d,z)
for x in [-.009,.009]:
    patch([[edging(x+.0025*cos(a*pi/4),j/12,.004+.0025*sin(a*pi/4))
            for a in range(5)] for j in range(13)],fit,4)
patch([[edging(x,j/12,.0036) for x in [-.009,-.004,.004,.009]] for j in range(13)],fit,14)
for s in (-1,1):
    # Padded armscye, bound to the existing seam.
    def bind(u,t):
        a=2*pi*u
        return (s*(.16+.053*t+.008*cos(a)),.060-(.094-.012*t)*cos(a),1.488+(.083-.008*t)*sin(a)-.006*t)
    for a,b,m in [(0,.08,2),(.08,.79,14),(.79,.86,6),(.86,1,2)]:
        patch([[bind(j/24,t) for j in range(25)] for t in (a,b)],fit,m,s>0)
detail=bpy.data.meshes.new('Stand collar, lapels and frog closures')
detail.from_pydata(verts,[],faces)
detail.update()
assert not detail.validate()
detail.calc_loop_triangles()
extra={k:[] for k in attrs}
for i,v in enumerate(detail.vertices):
    extra['POSITION'].append(gltf(v.co))
    extra['NORMAL'].append(gltf(v.normal))
    extra['TEXCOORD_0'].append(coords[i])
    weights=sorted([(w,joint_names.index(b)) for b,w in skin[i].items() if w>0],reverse=True)
    total=sum(w for w,j in weights)
    assert abs(total-1)<.001 and len(weights)<=4
    weights+=[(0,0)]*(4-len(weights))
    extra['JOINTS_0'].append([j for w,j in weights])
    extra['WEIGHTS_0'].append([w/total for w,j in weights])
indices=[[base+j] for tri in detail.loop_triangles for j in tri.vertices]
for k,idx in [*attrs.items(),('indices',body['indices'])]:
    values=np.array(indices if k=='indices' else extra[k],dtype=arrays[idx].dtype)
    arrays[idx]=np.vstack((arrays[idx],values))

import sys
sys.dont_write_bytecode=True
sys.path.insert(0,str(V1))
from motion import apply
apply(g,arrays,ease,portrait=True)
save(g,arrays,OUT)

sys.path.insert(0,str(HERE))
from locks import comb
styles={}
for style in ('dante','curly'):
    hair_g,hair_arrays=unpack((HERE/'original'/f'hair-{style}.glb').read_bytes())
    styles[style]=comb(hair_g,hair_arrays,style=='curly')
    save(hair_g,hair_arrays,DST/f'hair-{style}.glb')
    load(DST/f'hair-{style}.glb')
    test=next(o for o in bpy.context.scene.objects if o.type=='MESH' and o.name.startswith('raphael_native_hair_'))
    assert len(test.data.loop_triangles)==styles[style][0] and test.find_armature()
    assert all(abs(sum(group.weight for group in v.groups)-1)<.001 for v in test.data.vertices)
print('Groom',styles)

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
print('Verified triangles',triangles,'vertices',sum(len(m.data.vertices) for m in meshes),'joints',len(rig.data.bones))
manifest_file=DST/'manifest.json'
manifest=json.loads(manifest_file.read_text('utf8'))
manifest.update(triangles=triangles,source='source-art/characters/hero-concept-v2/raphael.blend',
                appearanceRevision='silver-wave-v3',appearanceReview='source-art/characters/hero-concept-v2/README.md')
for h in manifest['hairstyles']:
    if h['id'] in styles:
        h['triangles'],h['edgeLocks']=styles[h['id']]
manifest['defaultHairstyle']=manifest['hairstyle']['default']='dante'
manifest['runtimeGeometry'].update(revision='silver-wave-v3',baseTriangles=triangles)
# The painted world uses a distant overhead camera without the fitting lights.
manifest['fieldAlbedoScale']={'cloth':3.1,'skin':2.3,'hair':4.8}
# One fitted atlas for all new garments. Reuse Cocos material IDs and shadow slots.
for slot in [0,2,4,5,8,11,12]:
    manifest['materials'][slot]['maps']=manifest['materials'][3]['maps'].copy()
manifest['materials'][6]['maps']={'albedo':'../appearance-v3/textures/cloth-burgundy.png'}
manifest['materials'][6]['sourcePBR']['effectiveFactors']={'roughness':.9,'metallic':0}
# Use the project's native JSON number formatting for unrelated motion samples.
import subprocess
subprocess.run(['node','-e',"""const fs=require('node:fs');
const text=fs.readFileSync(0,'utf8');
fs.writeFileSync(process.argv[1], JSON.stringify(JSON.parse(text),null,2)+String.fromCharCode(10))""",str(manifest_file)],
               input=json.dumps(manifest).encode(),check=True)

# Assemble the editable studio file with the separately streamed curly hair option.
before=set(bpy.data.objects)
portrait_style='dante' if '--dante' in sys.argv else 'curly'
bpy.ops.import_scene.gltf(filepath=str(DST/f'hair-{portrait_style}.glb'),merge_vertices=False,bone_heuristic='BLENDER')
added=set(bpy.data.objects)-before
hair=next(o for o in added if o.type=='MESH' and o.name.startswith('raphael_native_hair_'))
assert len(hair.data.loop_triangles)==styles[portrait_style][0]
hair.parent=rig
for modifier in hair.modifiers:
    if modifier.type=='ARMATURE':
        modifier.object=rig
for ob in added-{hair}:
    bpy.data.objects.remove(ob,do_unlink=True)
for ob in [*meshes,hair]:
    for mat in ob.data.materials:
        rec=next(r for r in manifest['materials'] if r['runtimeName']==mat.name)
        bsdf=next(n for n in mat.node_tree.nodes if n.type=='BSDF_PRINCIPLED')
        tex=mat.node_tree.nodes.new('ShaderNodeTexImage')
        tex.image=bpy.data.images.load(str((DST/rec['maps']['albedo']).resolve()),check_existing=True)
        tex.location=(-550,300)
        mat.node_tree.links.new(tex.outputs['Color'],bsdf.inputs['Base Color'])
        if rec.get('alphaClip'):
            mat.node_tree.links.new(tex.outputs['Alpha'],bsdf.inputs['Alpha'])
        tex.image.pack()
        bsdf.inputs['Roughness'].default_value=.62
for t in rig.animation_data.nla_tracks:
    t.mute=True
rig.animation_data.action=bpy.data.actions['idle']
rig.hide_set(True)
scene=bpy.context.scene
scene.frame_start=0
scene.frame_end=75
scene.frame_set(1)
for area in bpy.context.screen.areas:
    if area.type=='VIEW_3D':
        space=area.spaces.active
        space.shading.color_type='TEXTURE'
        space.overlay.show_overlays=False
        space.region_3d.view_rotation=Quaternion((1,0,0),radians(82))
        space.region_3d.view_location=(0,0,.98)
        space.region_3d.view_distance=3.2
        space.region_3d.view_perspective='ORTHO'
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(HERE/'raphael.blend'),compress=True)
