"""Add a self-contained portrait studio to the editable production file."""
import bpy,json,sys
from math import sin, cos, pi
from pathlib import Path
from mathutils import Vector
HERE=Path(__file__).resolve().parent
DST=HERE.parents[2]/'src/cocos/assets/resources/actors/raphael'
manifest=json.loads((DST/'manifest.json').read_text('utf8'))

style=next((a for a in ('curly','vergil','nero') if '--'+a in sys.argv),'dante')
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.scene.render.fps=30
def add(name):
    orig=set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=str(DST/name),merge_vertices=False,bone_heuristic='BLENDER')
    return set(bpy.data.objects)-orig
base=add('raphael-polish.glb')
rig=next(o for o in base if o.type=='ARMATURE')
assert len(rig.data.bones)==67 and len(bpy.data.actions)==16
added=add('hair-'+style+'.glb')
hair=next(o for o in added if o.type=='MESH' and o.name.startswith('raphael_native_hair_'))
hair.parent=rig
for modifier in hair.modifiers:
    if modifier.type=='ARMATURE':modifier.object=rig
for ob in added-{hair}:bpy.data.objects.remove(ob,do_unlink=True)
meshes=[o for o in (base|{hair}) if o.type=='MESH' and o.name.startswith('raphael_native_')]
assert len(meshes)==13
for ob in meshes:
    assert ob.find_armature()==rig and ob.data.uv_layers
    assert all(abs(sum(g.weight for g in v.groups)-1)<.001 for v in ob.data.vertices)
    if '_hood_' in ob.name:ob.hide_set(True);ob.hide_render=True
    for mat in ob.data.materials:
        rec=next(r for r in manifest['materials'] if r['runtimeName']==mat.name)
        graph=mat.node_tree
        bsdf=next(n for n in graph.nodes if n.type=='BSDF_PRINCIPLED')
        tex=graph.nodes.new('ShaderNodeTexImage')
        tex.image=bpy.data.images.load(str((DST/rec['maps']['albedo']).resolve()),check_existing=True)
        tex.location=(-550,300)
        graph.links.new(tex.outputs['Color'],bsdf.inputs['Base Color'])
        if rec.get('alphaClip'):graph.links.new(tex.outputs['Alpha'],bsdf.inputs['Alpha'])
        if not tex.image.packed_file:tex.image.pack()
        bsdf.inputs['Roughness'].default_value=rec['sourcePBR']['effectiveFactors']['roughness']
for t in rig.animation_data.nla_tracks:t.mute=True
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
        space.region_3d.view_rotation=__import__('mathutils').Quaternion((1,0,0),1.46)
        space.region_3d.view_location=(0,0,.98)
        space.region_3d.view_distance=3.2
        space.region_3d.view_perspective='ORTHO'
scene.render.engine='CYCLES'
scene.cycles.samples=6 if '--quick' in sys.argv else 28
scene.cycles.use_denoising=True
scene.cycles.max_bounces=5
scene.render.resolution_percentage=100
scene.render.resolution_x=640
scene.render.resolution_y=1024
scene.render.image_settings.file_format='PNG'
scene.render.film_transparent=False
scene.world=bpy.data.worlds.new('Slate')
scene.world.color=(.037,.051,.066)
scene.view_settings.look='AgX - Very High Contrast'
scene.view_settings.exposure=-.35
if 'Full length' in scene.objects:
    for key in ['Full length','Window','Warm edge','Cool fill','Eye light','Studio floor']:
        if key in scene.objects:bpy.data.objects.remove(scene.objects[key],do_unlink=True)
# Seamless sweep behind the subject keeps the floor edge out of the portrait.
path=[(-8,-.003)]+[(.8+1.6*sin(i*pi/48),1.597-1.6*cos(i*pi/48)) for i in range(25)]+[(2.4,10)]
mesh=bpy.data.meshes.new('Studio sweep')
mesh.from_pydata([(x,y,z) for y,z in path for x in (-12,12)],[],
                 [(i,i+1,i+3,i+2) for i in range(0,len(path)*2-2,2)])
mesh.update()
for poly in mesh.polygons:poly.use_smooth=True
floor=bpy.data.objects.new('Studio floor',mesh)
scene.collection.objects.link(floor)
mat=bpy.data.materials.new('Graphite')
if not mat.node_tree:mat.use_nodes=True
surface=next(n for n in mat.node_tree.nodes if n.type=='BSDF_PRINCIPLED')
surface.inputs['Base Color'].default_value=(.028,.047,.057,1)
surface.inputs['Roughness'].default_value=.86
floor.data.materials.append(mat)
floor.hide_set(True)
def light(name,p,color,power,width):
    data=bpy.data.lights.new(name,type='AREA')
    data.energy=power
    data.color=color
    data.shape='DISK'
    data.size=width
    lamp=bpy.data.objects.new(name,data)
    scene.collection.objects.link(lamp)
    lamp.location=p
    lamp.rotation_euler=(Vector((0,0,1.23))-lamp.location).to_track_quat('-Z','Y').to_euler()
    lamp.hide_set(True)
light('Window',(-2,-3.2,3.9),(1,.82,.69),350,2.3)
light('Warm edge',(.8,1.7,3.1),(1,.77,.58),375,1.65)
light('Cool fill',(2.4,-1.6,2.1),(.72,.83,1),146,2.1)
light('Eye light',(.1,-2.4,1.58),(1,.94,.88),41,1.1)
camera=bpy.data.objects.new('Full length',bpy.data.cameras.new('Fitting camera'))
scene.collection.objects.link(camera)
scene.camera=camera
def pose(x,h,target,scale):
    camera.location=(x,-4,h)
    camera.rotation_euler=(Vector((0,0,target))-camera.location).to_track_quat('-Z','Y').to_euler()
    camera.data.type='ORTHO'
    camera.data.ortho_scale=scale
pose(1.04,1.35,.96,2.07)
camera.hide_set(True)

for mat in bpy.data.materials:
    rec=next((r for r in manifest['materials'] if r['runtimeName']==mat.name),None)
    if not rec or not mat.node_tree:continue
    if any(n.type=='NORMAL_MAP' for n in mat.node_tree.nodes):continue
    graph=mat.node_tree
    bsdf=next(n for n in graph.nodes if n.type=='BSDF_PRINCIPLED')
    def linear(key,offset):
        tex=graph.nodes.new('ShaderNodeTexImage')
        tex.image=bpy.data.images.load(str((DST/rec['maps'][key]).resolve()),check_existing=True)
        tex.image.colorspace_settings.name='Non-Color'
        if not tex.image.packed_file:tex.image.pack()
        tex.location=(-850,offset)
        return tex.outputs['Color']
    bsdf.inputs['Metallic'].default_value=0
    if 'normal' in rec['maps']:
        normal=graph.nodes.new('ShaderNodeNormalMap')
        normal.location=(-460,-460)
        normal.inputs['Strength'].default_value=.64
        graph.links.new(linear('normal',-530),normal.inputs['Color'])
        graph.links.new(normal.outputs['Normal'],bsdf.inputs['Normal'])
    if 'orm' in rec['maps']:
        split=graph.nodes.new('ShaderNodeSeparateColor')
        split.location=(-475,-115)
        graph.links.new(linear('orm',-120),split.inputs[0])
        graph.links.new(split.outputs[1],bsdf.inputs['Roughness'])
        graph.links.new(split.outputs[2],bsdf.inputs['Metallic'])
    if 'roughness' in rec['maps']:
        graph.links.new(linear('roughness',-130),bsdf.inputs['Roughness'])
    if 'hair' in rec['parts']:
        bsdf.inputs['Roughness'].default_value=.73
    if 'eyes' in rec['parts']:
        bsdf.inputs['Roughness'].default_value=.26
for image in bpy.data.images:
    if image.source=='FILE' and image.users:
        assert image.packed_file, image.name
        image.filepath_raw=bpy.path.relpath(bpy.path.abspath(image.filepath),start=str(HERE))
bpy.context.preferences.filepaths.save_version=0
review='//../../../../Singularity-asset-archive/work/casting-stride/review/'
out=HERE.parents[3]/'Singularity-asset-archive/work/casting-stride/review'
if '--output' in sys.argv:out=Path(sys.argv[sys.argv.index('--output')+1]).resolve()
out.mkdir(parents=True,exist_ok=True)
scene.render.filepath=(str(out)+'/' if '--quick' in sys.argv else review)+'studio.png'
if '--quick' not in sys.argv and '--panels' not in sys.argv:bpy.ops.wm.save_as_mainfile(filepath=str(HERE/'raphael.blend'),compress=True)
if '--portrait' in sys.argv:
    if '--bust' not in sys.argv:bpy.ops.render.render(write_still=True)
    scene.render.resolution_y=720
    scene.render.resolution_x=720
    pose(1.15,1.74,1.64,.59)
    scene.render.filepath=(str(out)+'/' if '--quick' in sys.argv else review)+'portrait.png'
    bpy.ops.render.render(write_still=True)


if '--panels' in sys.argv:
    # Static menu artwork uses the same mesh, current hair and idle pose.
    scene.cycles.samples=6 if '--quick' in sys.argv else 17
    scene.render.film_transparent=True
    floor.hide_render=True
    scene.render.resolution_y=1350
    scene.render.resolution_x=664
    pose(-.42,1.33,.958,2.05)
    scene.render.filepath=str(out/(style+'-figure.png'))
    bpy.ops.render.render(write_still=True)
    pose(1.24,1.735,1.706,.432)
    scene.render.resolution_y=640
    scene.render.resolution_x=640
    scene.render.filepath=str(out/(style+'-bust.png'))
    bpy.ops.render.render(write_still=True)
