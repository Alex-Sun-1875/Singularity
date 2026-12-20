"""Add a self-contained portrait studio to the editable production file."""
import bpy,json,sys
from math import sin, cos, pi
from pathlib import Path
from mathutils import Vector
HERE=Path(__file__).resolve().parent
DST=HERE.parents[2]/'src/cocos/assets/resources/actors/raphael'
manifest=json.loads((DST/'manifest.json').read_text('utf8'))
scene=bpy.context.scene
scene.render.engine='CYCLES'
scene.cycles.samples=30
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
review='//../../../../Singularity-asset-archive/work/hero-sable/review/'
scene.render.filepath=review+'studio.png'
bpy.ops.wm.save_as_mainfile(filepath=str(HERE/'raphael.blend'),compress=True)
if '--portrait' in sys.argv:
    bpy.ops.render.render(write_still=True)
    scene.render.resolution_y=720
    scene.render.resolution_x=720
    pose(.82,1.71,1.59,.72)
    scene.render.filepath=review+'portrait.png'
    bpy.ops.render.render(write_still=True)
