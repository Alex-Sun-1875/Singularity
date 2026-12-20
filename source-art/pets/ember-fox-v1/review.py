"""Round-trip the staged asset and render a review pose from its actual animation."""
import bpy, sys, json, struct, hashlib
from mathutils import Vector
from pathlib import Path

if not bpy.app.background:
    raise RuntimeError("Review requires an isolated background Blender process.")

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
TEMP = ROOT.parent / 'Singularity-asset-archive/work/ember-fox-groom'
OUT = TEMP/'ember-fox.glb'
TEMP.mkdir(exist_ok=True, parents=True)
raw=OUT.read_bytes()
doc=json.loads(raw[20:20+struct.unpack_from('<I',raw,12)[0]])
assert len(doc['meshes'])==len(doc['meshes'][0]['primitives'])==len(doc['materials'])==1
assert len(doc['skins'])==1 and len(doc['images'])==len(doc['textures'])==2
mat=doc['materials'][0]
assert mat.get('alphaMode')=='MASK' and mat.get('doubleSided')
assert .4<mat['alphaCutoff']<.5
assert mat['pbrMetallicRoughness']['roughnessFactor']>=.95
prim=doc['meshes'][0]['primitives'][0]
assert 'TANGENT' in prim['attributes']
def png_size(slot):
    image=doc['images'][doc['textures'][slot['index']]['source']]
    assert image['mimeType']=='image/png'
    view=doc['bufferViews'][image['bufferView']]
    start=28+struct.unpack_from('<I',raw,12)[0]+view.get('byteOffset',0)
    return list(struct.unpack_from('>II',raw,start+16))
colour=png_size(mat['pbrMetallicRoughness']['baseColorTexture'])
normal=png_size(mat['normalTexture'])
assert colour==[1024,1024] and normal==[512,512]
clips={a['name']:round(doc['accessors'][a['samplers'][0]['input']]['max'][0],4) for a in doc['animations']}
assert set(clips)=={'idle','trot','run','pounce'} and min(clips.values())>0
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.render.fps=24
bpy.ops.import_scene.gltf(filepath=str(OUT))
arm,=[ob for ob in scene.objects if ob.type=='ARMATURE']
model,=[ob for ob in scene.objects if ob.type=='MESH' and ob.data.materials]
assert len(arm.data.bones)==len(doc['skins'][0]['joints'])
actions={a.name.split('_')[0]:a for a in bpy.data.actions}
assert set(clips)==set(actions),list(actions)
for track in arm.animation_data.nla_tracks:track.mute=True
def pose(clip,frame):
    arm.animation_data.action=actions[clip]
    scene.frame_set(frame)
    bpy.context.view_layer.update()
    return [arm.matrix_world@b.head for b in arm.pose.bones]
# Verify the exported, reimported transforms, not the authoring controls.
assert not any(b.name.startswith('Goal.') for b in arm.data.bones)
assert {'Pelvis','Ribcage','Scapula.L','Scapula.R','Hind.L.Hock','Hind.R.Hock'} <= {b.name for b in arm.data.bones}
paws=[b for b in arm.pose.bones if b.name.endswith('.Foot')]
assert len(paws)==4
pose('idle',0)
def paw(b):
    return arm.matrix_world@b.head
rest_height={b.name:paw(b).z for b in paws}
# UV seams in glTF split vertices. Rebuild adjacency in rest position
# without merging the actual mesh. Only the lashes and fur cards are open.
from collections import defaultdict, Counter
points=defaultdict(list)
# Distinct cutout roots can sit on the same spot without sharing UVs.
uv=model.data.uv_layers.active.data
fringe={loop.vertex_index for loop in model.data.loops if uv[loop.index].uv.y>.75}
for v in model.data.vertices:
    points[v.index if v.index in fringe else tuple(v.co)].append(v.index)
canonical={j:ids[0] for ids in points.values() for j in ids}
adj=defaultdict(set)
edges=Counter()
for f in model.data.polygons:
    ids=[canonical[j] for j in f.vertices]
    for a,b in zip(ids,ids[1:]+ids[:1]):
        adj[a].add(b)
        adj[b].add(a)
        edges[min(a,b),max(a,b)]+=1
pending=set(adj)
parts=[]
while pending:
    start=pending.pop()
    component={start}
    stack=[start]
    while stack:
        j=stack.pop()
        new=adj[j]&pending
        pending-=new
        component|=new
        stack.extend(new)
    parts.append(component)
shell=max(parts,key=len)
shared=[ids for ids in points.values() if len(ids)>1 and ids[0] in shell]
assert all(count==2 for (i,j),count in edges.items() if i in shell)
influences={model.vertex_groups[g.group].name for j in shell for g in model.data.vertices[j].groups if g.weight>.01}
assert {b.name for b in arm.data.bones if not b.name.startswith('Eye.')}<=influences
assert all(len(part)<=77 for part in parts if part is not shell)
assert sum(len(part)==77 for part in parts)==2
assert all(len(part) in (12,77) for part in parts if part is not shell)
cards=sum(len(part)==12 for part in parts)
max_split=0.
contact={}
for clip,secs in clips.items():
    first=pose(clip,0)
    delta,drift=0,0
    samples=round(secs*24)
    min_z=1
    error=separation=0
    planted=0
    support={}
    max_slip=0.
    for frame in range(samples+1):
        current=pose(clip,frame)
        drift=max((a-b).length for a,b in zip(first,current))
        delta=max(delta,drift)
        # Deformed vertices also catch a tilted toe clipping through the floor.
        deformed=model.evaluated_get(bpy.context.evaluated_depsgraph_get())
        vv=deformed.data.vertices
        for group in shared:
            for j in group[1:]:
                max_split=max(max_split,(vv[group[0]].co-vv[j].co).length)
        min_z=min(min_z,min((deformed.matrix_world@v.co).z for v in deformed.data.vertices))
        for b in paws:
            fore=b.name.startswith('Fore')
            side=b.name.split('.')[1]
            run=clip=='run'
            stance=.245 if run else .415
            phase=(frame/samples+(0 if fore else .5)+(0 if side=='R' else .14 if run else .5))%1
            if clip=='idle' or (clip=='pounce' and (frame/samples<.23 or frame/samples>.71)) or (clip in ('trot','run') and phase<stance):
                planted+=1
                error=max(error,abs(paw(b).z-rest_height[b.name]))
            # In-place clips slide backward to cancel the companion's
            # translation. Reconstruct a straight stride at the nominal speed.
            if clip in ('trot','run') and phase<stance:
                position=paw(b)
                position.y-=(3.6 if run else 1.65)*frame/24
                if b.name not in support:
                    support[b.name]=position
                max_slip=max(max_slip,(position-support[b.name]).length)
            else:
                support.pop(b.name,None)
            chain=b
            while chain.parent and chain.parent.name not in ('Pelvis','Ribcage'):
                separation=max(separation,(chain.head-chain.parent.tail).length)
                chain=chain.parent
    contact[clip]={'minZ':round(min_z,5),'plantSamples':planted,'plantHeightError':round(error,6),
                   'jointGap':round(separation,6)}
    if clip in ('trot','run'):
        contact[clip]['nominalSlip']=round(max_slip,6)
        assert max_slip<.002,(clip,max_slip)
    print('Ground',clip,contact[clip])
    assert min_z>=-.001 and error<.001 and separation<.001,contact[clip]
    assert delta>.005 and drift<.002,(clip,delta,drift)
assert max_split<.00001,max_split
summary={'blender':bpy.app.version_string,'mesh':model.name,'material':model.data.materials[0].name,
         'vertices':doc['accessors'][prim['attributes']['POSITION']]['count'],'triangles':len(model.data.polygons),
         'joints':len(arm.data.bones),'seconds':clips,'bytes':len(raw),'sha256':hashlib.sha256(raw).hexdigest(),
         'shell':{'vertices':len(shell),'seamGroups':len(shared),'maxGap':round(max_split,8),
                  'furCards':cards,'poseSamples':sum(round(v*24)+1 for v in clips.values())},
         'contact':contact,'alphaMode':mat['alphaMode'],'cutoff':round(mat['alphaCutoff'],3),
         'texture':colour,'normalTexture':normal}
print('Verified',summary)
(TEMP/'verification.json').write_text(json.dumps(summary,indent=2)+'\n',encoding='utf-8')
args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
if not args:sys.exit(0)
scene.render.engine='CYCLES'
scene.cycles.samples=6
scene.cycles.use_denoising=True
scene.render.resolution_percentage=100
scene.render.resolution_x=800
scene.render.resolution_y=560
scene.view_settings.view_transform='AgX'
scene.view_settings.look='AgX - Medium High Contrast'
scene.world=bpy.data.worlds.new('Twilight')
scene.world.color=(.35,.4,.52)
bpy.ops.mesh.primitive_plane_add(size=200,location=(0,0,0))
ground=bpy.context.object
m=bpy.data.materials.new('Slate')
m.node_tree.nodes.get('Principled BSDF').inputs['Base Color'].default_value=(.042,.063,.085,1)
ground.data.materials.append(m)
center=Vector((0,.17,.55))
def point(o):
    o.rotation_euler=(center-o.location).to_track_quat('-Z','Y').to_euler()
for xyz,w,c in [((3,-4,5),500,(1,.83,.62)),((-1,3,3),530,(1,.68,.42)),((-3,-3,3),250,(.76,.87,1))]:
    bpy.ops.object.light_add(type='AREA',location=xyz)
    light=bpy.context.object
    light.data.energy=w
    light.data.color=c
    light.data.shape='DISK'
    light.data.size=3.7
    point(light)
bpy.ops.object.camera_add(location=(3,-3,1.97))
camera=scene.camera=bpy.context.object
camera.data.type='ORTHO'
camera.data.ortho_scale=2.5
point(camera)
if args==['reel']:
    # Review the exported clips at half sample rate, retaining real-time cadence.
    scene.render.resolution_percentage=60
    scene.cycles.samples=4
    camera.data.ortho_scale=2.66
    sequence=[('idle',1),('trot',3),('run',4),('pounce',2)]
    playlist=[]
    for clip,repeats in sequence:
        frames=[]
        for frame in range(0,round(clips[clip]*24),2):
            dst=TEMP/'frames'/f'{clip}-{frame:02d}.png'
            pose(clip,frame)
            scene.render.filepath=str(dst)
            bpy.ops.render.render(write_still=True)
            frames.append(dst.name)
        playlist.extend(frames*repeats)
    (TEMP/'frames'/'playlist.json').write_text(json.dumps(playlist),encoding='utf-8')
    print('Reel frames',len(playlist))
    args=[]
for arg in args:
    view=arg.split('_')[0]
    camera.data.ortho_scale={'portrait':1.01,'tail':1.24,'above':3.15,'feet':1.23,'audit':2.44}.get(view,2.75 if view=='side' else 2.5)
    center=Vector((0,.955,.616) if view=='tail' else (0,-.53,.855) if view=='portrait' else (0,0,.281) if view=='feet' else (0,.17,.55))
    camera.location={'tail':(4,.955,1.55),'above':(3,-2,5.92),'study':(4,-.79,.98),'audit':(3.7,-2.16,2.88),'portrait':(2.74,-3.55,1.49),'feet':(4,-1.14,.935),'side':(4,.17,.65),'front':(.58,-4,.93),'back':(-3,2,2)}.get(arg.split('_')[0],(3,-3,1.97))
    point(camera)
    clip,frame=arg.split('_')[-1].split('-')
    pose(clip,int(frame))
    scene.render.filepath=str(TEMP/(arg+'.png'))
    bpy.ops.render.render(write_still=True)
