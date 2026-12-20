"""Build the original Ember Fox with Blender 5.3. Local axes X right, -Y forward, Z up."""
import bpy, bmesh, json, struct, sys
from pathlib import Path
from math import sin, cos, pi
from mathutils import Vector

if not bpy.app.background:
    raise RuntimeError("Run in a separate background Blender process to protect the open scene.")

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
# Review builds stay outside Creator. Game assets are updated separately after approval.
OUT = ROOT.parent / "Singularity-asset-archive/work/ember-fox-groom/ember-fox.glb"
OUT.parent.mkdir(exist_ok=True, parents=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0
scene = bpy.context.scene
scene.render.fps = 24

sys.dont_write_bytecode = True
sys.path.insert(0, str(HERE))
sys.path.insert(0, str(HERE.parent/'quadruped'))
from coat import build, GROOM, TAIL_GROOM, sweep, SIZE as S
import canid
from canid import P
from surface import Skin, weight

mat, islands = build(HERE)

verts,faces,weights,uvs=[],[],[],[]
coat_normals={}
cards=[]
def strip_faces(base,coords):
    for i in range(3):
        for j in range(2):
            k=3*i+j
            inds=(k,k+3,k+4,k+1)
            faces.append(tuple(base+idx for idx in inds))
            uvs.append([coords[idx] for idx in inds])


skin=Skin(verts,weights,faces,uvs,islands)
bones,_=canid.layout()

# Four linked tail sections with a swept silhouette and irregular cream tip.
brush=[(-.38,.55,.086,.102,0),(-.50,.53,.095,.107,.38),(-.60,.504,.107,.112,.8),
       (-.717,.486,.13,.139,1.1),(-.831,.495,.16,.174,1.55),
       (-.947,.538,.176,.194,1.94),(-1.053,.588,.176,.199,2.3),
       (-1.16,.659,.149,.163,2.73),(-1.246,.746,.114,.12,3),
       (-1.315,.846,.068,.078,3),(-1.367,.955,.006,.006,3)]
def tail_skin(t):
    if t>=3: return 'Tail3'
    i=int(t)
    return weight('Tail'+str(i),'Tail'+str(i+1),t-i)
# The brush and its curving fur cards share the same deformation weights.
def tail_point(t,a):
    u=min(9.9999,max(0,t*10))
    i=int(u)
    q=u-i
    f,z,x,h,k=[b+.5*q*(c-a0+q*(2*a0-5*b+4*c-d+q*(3*(b-c)+d-a0)))
               for a0,b,c,d in zip(brush[max(i-1,0)],brush[i],brush[i+1],brush[min(i+2,10)])]
    tilt=.13-.81*t
    r=1+.16*sin(pi*t)+.029*sin(6*a+9*t)+.021*sin(9*a-7*t)
    return P(x*r*sin(a),f-h*r*sin(tilt)*cos(a),z+h*r*cos(tilt)*cos(a)),k


skin.tail(tail_point,tail_skin)
# The entire base must remain one connected, closed shell before adding
# the animated eyelids and cutout fringes.
base_count=len(verts)
shell=bmesh.new()
for p in verts:shell.verts.new(p)
shell.verts.ensure_lookup_table()
for f in faces:shell.faces.new([shell.verts[i] for i in f])
bmesh.ops.recalc_face_normals(shell,faces=list(shell.faces))
shell.normal_update()
skin_normals=[v.normal.copy() for v in shell.verts]
shell.free()

# Smooth shading across the lip folds. Retain the natural shape under
# the jaw; illuminate just the rolled edge like the pale muzzle study.
for (i,j),(idx,_) in skin.grid.items():
    if 18<=i<=29 and 9<=abs(j)<=14:
        factor=sin(pi*(abs(j)-8)/7)**2*sin(pi*(i-17)/13)
        direction=P(1 if j>0 else -1,.63,.18).normalized()
        coat_normals[idx]=(direction,.59*factor)

def eyelid(sign,eye):
    # Follow the muzzle's changing radius. A shallow arc keeps the iris
    # flush from three-quarter and side views even during a blink.
    x,y,w,h=islands['eyes']
    base=len(verts)
    coords=[]
    for i in range(7):
        v=i/6
        for j in range(11):
            u=j/10
            f=.665-.119*(u-.5)-.006*(v-.5)
            z=.803+.108*(v-.5)-.003*(u-.5)
            point=skin.eye(f,z,sign)
            n=P(sign,.88,.22).normalized()
            coat_normals[len(verts)]=(n,1)
            verts.append(point+n*(.004+.005*sin(pi*u)*sin(pi*v)))
            weights.append({eye:1})
            coords.append(((x+w*u)/S,(y+h*v)/S))
    for i in range(6):
        for j in range(10):
            a=i*11+j
            indices=(a,a+1,a+12,a+11)
            if sign<0:indices=indices[::-1]
            faces.append(tuple(base+k for k in indices))
            uvs.append([coords[k] for k in indices])

for sign,label in ((1,'R'),(-1,'L')):
    eyelid(sign,'Eye.'+label)
    # All roots and the middle row inherit their positions, normals,
    # colours and bone weights from the same locations on the pelt.
    def lock(tex,rows,offset):
        start=len(verts)
        coords=[]
        cards.append(tex)
        for i,(ring,arc) in enumerate(rows):
            for j in (-1,0,1):
                v=skin.node(ring,sign*(arc+j))[0]
                n=skin_normals[v].normalized()
                delta=P(sign*offset[0],offset[1],offset[2])
                lift=(-.007,.001,.003,.006)[i] if tex!='crest' else (-.004,.001,.002,.004)[i]
                if tex in ('bib','breast','ruff','collar','tippet','throat'):lift=(-.008,.0,.005,.006)[i]
                travel=(0.,.054,.43,1.)[i]
                # Return lateral edges into the pelt. The centre keeps
                # the volume while the roots stay tucked into the body.
                if tex in ('whisker','cheek','sideburn'):
                    lift=(-.004,.0015,.001,.002)[i]
                lift-=j*j*(.004+.016*travel)
                p=verts[v]+n*lift+delta*(travel*(1-.17*j*j))
                if tex in ('cheek','whisker','sideburn'):
                    # A fan curves over the cheekbone then turns away.
                    bow={'cheek':-.018,'whisker':.012,'sideburn':-.011}[tex]
                    p.z+=bow*(0.,.28,1.,.27)[i]-.009*j*travel
                    # Follow the turn of the cheek instead of standing
                    # perpendicular to it and shadowing the surrounding hair.
                    p.x-=sign*(.004,.0,.006,.006)[i]
                    n=n.lerp(P(sign,.27,.05).normalized(),travel*.66).normalized()
                if tex=='bib':
                    # Cross the centreline slightly towards the chest tip.
                    p.x-=sign*(.0,.009,.019,.026)[i]
                coat_normals[len(verts)]=(n,1)
                verts.append(p)
                weights.append(weights[v])
                coords.append(skin.tile(tex,(j+1)*.5,i/3))
        strip_faces(start,coords)
    for name,(_,rows,offset) in GROOM.items():
        lock(name,rows,offset)


# A tip follows the tail section under it, not a rigid offset from its
# root. Transfer the rolled surface normal to each vertex. This prevents
# a separate highlight on the top when seen from the game camera.
def plume(index,tuft,sign):
    name='brush'+str(index)
    lift=tuft[5]
    base=len(verts)
    coords=[]
    cards.append(name)
    for i,v in enumerate((0.,.35,.69,1.)):
        for side in (-1,0,1):
            t,a=sweep(tuft,side,v)
            t,a=float(t),sign*float(a)
            p,k=tail_point(t,a)
            axial=tail_point(t+.002,a)[0]-tail_point(t-.002,a)[0]
            arc=tail_point(t,a+.004)[0]-tail_point(t,a-.004)[0]
            n=arc.cross(axial).normalized()
            if n.dot(P(sin(a),0,cos(a)))<0:n.negate()
            # Tilt each strip across the local contour. One margin stays
            # inside the coat, leaving only a tapered spray of guard hairs.
            if tuft[0]<.8 or tuft[0]>2.35:
                margin=side*(-1 if tuft[0]<.8 else 1)
                distance=lift*((-.23,-.04,.27,.71)[i]+margin*(.1,.27,.4,.51)[i])*(.83 if sign<0 else 1.)
            else:
                distance=(-.012,-.006,-.001,.007)[i]-(.004+.017*v)*side**2
            coat_normals[len(verts)]=(n,1)
            verts.append(p+n*distance)
            sw=tail_skin(k)
            weights.append({sw:1} if isinstance(sw,str) else sw)
            coords.append(skin.tile(name,(side+1)*.5,v))
    strip_faces(base,coords)


for index,tuft in enumerate(TAIL_GROOM):
    for sign in (-1,1):plume(index,tuft,sign)

mesh=bpy.data.meshes.new("EmberFox")
mesh.from_pydata(verts,[],faces)
mesh.update()
uv=mesh.uv_layers.new(name="CoatUV")
for face,coords in zip(mesh.polygons,uvs):
    for idx,coord in zip(face.loop_indices,coords):
        uv.data[idx].uv=coord
bm=bmesh.new()
bm.from_mesh(mesh)
bm.verts.ensure_lookup_table()
shell=set(bm.verts[:base_count])
assert all(v.is_manifold and len(v.link_faces)>2 for v in shell)
seen=set()
stack=[bm.verts[0]]
while stack:
    v=stack.pop()
    if v not in seen:
        seen.add(v)
        stack.extend(e.other_vert(v) for e in v.link_edges)
assert seen==shell
print("Skin",base_count,"welded vertices")

bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
bmesh.ops.triangulate(bm,faces=list(bm.faces),quad_method='BEAUTY')
# Blender may orient loose cards toward the inside during recalculation.
# Point every cutout triangle toward its transferred shading normals.
bm.normal_update()
for face in bm.faces:
    if face.verts[0].index>=base_count:
        outward=sum((coat_normals[v.index][0] for v in face.verts),Vector())
        if face.normal.dot(outward)<0:face.normal_flip()
bm.to_mesh(mesh)
bm.free()
for poly in mesh.polygons: poly.use_smooth=True
# Blend the shading into the undercoat, especially at the base of the locks.
mesh.update()
custom=[]
for vtx in mesh.vertices:
    normal=vtx.normal.copy()
    if vtx.index in coat_normals:
        outer,blend=coat_normals[vtx.index]
        normal=normal.lerp(outer,blend).normalized()
    custom.append(normal)
mesh.normals_split_custom_set_from_vertices(custom)
mesh.materials.append(mat)
fox=bpy.data.objects.new("EmberFox",mesh)
collection=bpy.data.collections.new('Ember Fox')
scene.collection.children.link(collection)
collection.objects.link(fox)
rig=canid.build(collection,'EmberRig','FoxSkeleton')
arm=rig.data
groups={key:fox.vertex_groups.new(name=key) for key in bones}
for idx,weights_for_vertex in enumerate(weights):
    for name,w in weights_for_vertex.items():
        if w>0:groups[name].add([idx],w,'REPLACE')
mod=fox.modifiers.new("FoxSkeleton",'ARMATURE')
mod.object=rig
fox.parent=rig
arm.display_type='STICK'
# Append a local copy for export. The reusable assets live in CanidMotion.blend.
with bpy.data.libraries.load(str(HERE.parent/'quadruped'/'CanidMotion.blend'),assets_only=True) as (src,dst):
    dst.actions=list(src.actions)
actions={a.name:a for a in dst.actions}
assert set(actions)=={'idle','trot','run','pounce'}
for action in actions.values():
    action.asset_clear()
    action.use_fake_user=True
rig.animation_data_create()
rig.animation_data.action=actions['idle']
rig.animation_data.action_slot=actions['idle'].slots[0]
scene.frame_start=0
scene.frame_end=int(actions['idle'].frame_range[1])-1
scene.frame_set(0)
fox.select_set(True)
rig.select_set(False)
bpy.context.view_layer.objects.active=fox
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type=='VIEW_3D':
            space=area.spaces.active
            space.overlay.show_overlays=False
            space.shading.type='MATERIAL'
            space.shading.studiolight_background_alpha=0.0
            space.shading.show_cavity=False
            space.region_3d.view_location=(0,.15,.56)
            space.region_3d.view_distance=3.1
            space.region_3d.view_rotation=Vector((-3,2,-1)).to_track_quat('-Z','Y')
            space.region_3d.view_perspective='ORTHO'
# Keep reusable data-blocks in the original source, never a duplicate game pack.
def mark_asset(block,catalog,description,*tags):
    block.asset_mark()
    block.asset_data.catalog_id=catalog
    block.asset_data.description=description
    for tag in ('Ember Fox','Canid',*tags):block.asset_data.tags.new(tag)
mark_asset(collection,'727eec65-0125-40ab-a6fd-8974d1d2531d','赤狐 · 四足骨架，带待机动作','Companion')
mark_asset(mat,'65c170cb-e6ee-417d-8f96-c854067feb84','赤狐 · 手绘毛色、透明毛束与毛流法线，配套 CoatUV','CoatUV')
bpy.ops.wm.save_as_mainfile(filepath=str(HERE/'EmberFox.blend'),compress=True)
bpy.ops.export_scene.gltf(filepath=str(OUT),export_format='GLB',export_yup=True,
    export_animations=True,export_animation_mode='ACTIONS',export_force_sampling=True,
    export_optimize_animation_size=True,export_skins=True,export_tangents=True,export_image_format='AUTO')
glb=OUT.read_bytes()
data=json.loads(glb[20:20+struct.unpack_from('<I',glb,12)[0]])
assert data['materials'][0].get('alphaMode')=='MASK'
print('Fur cards',len(cards),data['materials'][0].get('alphaMode'),data['materials'][0].get('alphaCutoff'))
print('EXPORTED',len(glb),'bytes',len(faces),'faces',len(mesh.polygons),'triangles',
      len(bones),'bones',[a['name'] for a in data['animations']])
