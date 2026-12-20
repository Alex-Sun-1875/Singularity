"""Build a reusable FK/IK template, then check it after a real library append."""
import bpy
import sys
from mathutils import Vector
from pathlib import Path

if not bpy.app.background:
    raise RuntimeError("Use background Blender to protect the open scene.")
HERE = Path(__file__).resolve().parent
sys.dont_write_bytecode = True
sys.path.insert(0,str(HERE))
from canid import build, layout, P

SOURCE = HERE/'Quadruped.blend'
MOTION = HERE/'CanidMotion.blend'
FOX = HERE.parent/'ember-fox-v1'/'EmberFox.blend'
STILL = HERE.parents[3]/'Singularity-asset-archive/work/ember-fox-skin/Quadruped.png'
STILL.parent.mkdir(parents=True,exist_ok=True)
CATALOG = '2c24dd74-4241-48dd-82a0-c17c09bb87e1'
NAME = 'Quadruped - Canid 28'


def render_template():
    # Preview geometry exists only in this temporary scene.
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = 4
    scene.cycles.use_denoising = True
    scene.render.resolution_percentage = 100
    scene.render.resolution_x,scene.render.resolution_y = 800,520
    scene.world = bpy.data.worlds.new('Studio')
    scene.world.color = (.022,.032,.049)
    palette = [(.99,.42,.085),(.14,.71,.86),(.21,.36,.57),(.42,.96,.49),(.9,.82,.63)]
    materials=[]
    for color in palette:
        m = bpy.data.materials.new('Bone')
        bsdf = m.node_tree.nodes.get('Principled BSDF')
        bsdf.inputs['Base Color'].default_value = (*color,1)
        bsdf.inputs['Emission Color'].default_value = (*color,1)
        bsdf.inputs['Emission Strength'].default_value = .25
        materials.append(m)

    def sphere(pos,r,index):
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2,radius=r,location=pos)
        bpy.context.object.data.materials.append(materials[index])

    def tube(a,b,ra,rb,index):
        bpy.ops.mesh.primitive_cone_add(vertices=8,radius1=ra,radius2=rb,depth=(a-b).length,
                                       location=(a+b)/2)
        obj=bpy.context.object
        obj.rotation_euler=(b-a).to_track_quat('Z','Y').to_euler()
        obj.data.materials.append(materials[index])

    starts,ends = layout()
    for name,(parent,start) in starts.items():
        end=ends[name]
        limb=name.startswith(('Hind','Fore','Scapula'))
        index=(1 if '.R' in name else 2) if limb else 0
        radius=min(.038,(start-end).length*.155)
        peak=start.lerp(end,.23)
        tube(start,peak,.002,radius,index)
        tube(peak,end,radius,.002,index)
        sphere(start,min(.018,radius),4)
        if parent and (starts[parent][1]-start).length>.001 and (ends[parent]-start).length>.001:
            line=ends[parent]-starts[parent][1]
            t=(start-starts[parent][1]).dot(line)/line.length_squared
            base=starts[parent][1]+line*max(0,min(1,t))
            tube(base,start,.003,.003,2)
        if name.endswith('.Foot'):
            bpy.ops.mesh.primitive_torus_add(major_radius=.079,minor_radius=.008,location=start)
            bpy.context.object.data.materials.append(materials[3])
        if name.startswith('Ear') or name in ('Tail3','Head'):
            sphere(end,.011,4)
    for pos,power in [((3,-2,4),460),((-1,2,3),160)]:
        bpy.ops.object.light_add(type='AREA',location=pos)
        light=bpy.context.object
        light.data.energy=power
        light.data.size=3.6
        light.rotation_euler=(-light.location).to_track_quat('-Z','Y').to_euler()
    bpy.ops.object.camera_add(location=(4,-1.62,1.84))
    cam=scene.camera=bpy.context.object
    cam.data.type='ORTHO'
    cam.data.ortho_scale=2.59
    cam.rotation_euler=(Vector((0,.21,.55))-cam.location).to_track_quat('-Z','Y').to_euler()
    scene.render.filepath=str(STILL)
    bpy.ops.render.render(write_still=True)


def save_template():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.filepaths.save_version=0
    scene=bpy.context.scene
    scene.render.fps=24
    collection=bpy.data.collections.new(NAME)
    scene.collection.children.link(collection)
    rig=build(collection,'EmberRig','Canid28',controls=True)
    collection.asset_mark()
    collection.asset_data.catalog_id=CATALOG
    collection.asset_data.description='犬科四足基础骨架 · 28 根变形骨，4 个足端目标。Paw IK 设为 0 使用烘焙动作。'
    for tag in ('Quadruped','Canid 28','Rig','Paw IK'):
        collection.asset_data.tags.new(tag)
    with bpy.context.temp_override(id=collection):
        bpy.ops.ed.lib_id_load_custom_preview(filepath=str(STILL))
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type=='VIEW_3D':
                space=area.spaces.active
                space.overlay.show_floor=False
                space.overlay.show_axis_x=space.overlay.show_axis_y=False
                space.region_3d.view_location=(0,.19,.56)
                space.region_3d.view_distance=2.65
                space.region_3d.view_rotation=Vector((-4,1.8,-1.25)).to_track_quat('-Z','Y')
                space.region_3d.view_perspective='ORTHO'
    bpy.ops.object.mode_set(mode='POSE')
    bpy.ops.pose.select_all(action='DESELECT')
    rig.data.bones.active=rig.data.bones['Goal.Fore.R']
    rig.pose.bones['Goal.Fore.R'].select=True
    bpy.ops.wm.save_as_mainfile(filepath=str(SOURCE),compress=True)


def verify_append():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    with bpy.data.libraries.load(str(SOURCE),assets_only=True) as (assets,dst):
        assert assets.collections==[NAME]
        dst.collections=[NAME]
    col=dst.collections[0]
    bpy.context.scene.collection.children.link(col)
    rig,=col.objects
    deform={b.name for b in rig.data.bones if b.use_deform}
    assert len(deform)==28 and len(rig.data.bones)==32
    for part in ('Fore.L','Fore.R','Hind.L','Hind.R'):
        goal=rig.pose.bones['Goal.'+part]
        joint=rig.pose.bones[part+'.Foot']
        assert goal.custom_shape is not None
        goal.location.z=.061
        bpy.context.view_layer.update()
        error=(joint.head-goal.head).length
        print('IK',part,round(error,6))
        assert error<.002,(part,error)
        goal.location.zero()
    rig['Paw IK']=0.
    rig.update_tag()
    bpy.context.view_layer.update()
    assert all(c.influence<.0001 for b in rig.pose.bones for c in b.constraints)
    with bpy.data.libraries.load(str(MOTION),assets_only=True) as (assets,dst):
        assert set(assets.actions)=={'idle','trot','run','pounce'}
        names=list(assets.actions)
        dst.actions=list(names)
    motions=dict(zip(names,dst.actions))
    with bpy.data.libraries.load(str(FOX)) as (assets,dst):
        assert set(assets.actions)==set(names)
        dst.actions=list(names)
        dst.collections=['Ember Fox']
    bpy.context.scene.collection.children.link(dst.collections[0])
    other=next(o for o in dst.collections[0].objects if o.type=='ARMATURE')
    assert deform==set(other.data.bones.keys())
    assert all((rig.data.bones[n].matrix_local==other.data.bones[n].matrix_local) for n in deform)
    rig.animation_data_create()
    assert len(dst.actions)==4
    for name,local in zip(names,dst.actions):
        for obj,clip in ((rig,motions[name]),(other,local)):
            obj.animation_data.action=clip
            if obj.animation_data.action_slot is None:
                print('Assigning action slot',clip.name,obj.name,clip.slots[0].identifier)
                obj.animation_data.action_slot=clip.slots[0]
        assert local.frame_range==motions[name].frame_range
        for frame in range(0,int(local.frame_range[1])+1):
            bpy.context.scene.frame_set(frame)
            error=max((rig.pose.bones[n].tail-other.pose.bones[n].tail).length for n in deform)
            assert error<.0001,(clip.name,frame,error)
    print('Verified both collection assets and all four compatible actions')


if '--verify-only' not in sys.argv:
    render_template()
    save_template()
verify_append()
