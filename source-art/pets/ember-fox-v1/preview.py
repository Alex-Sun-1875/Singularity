"""Run after loading EmberFox.blend. Save a separate loop reel with timeline markers."""
import bpy
from mathutils import Matrix
from pathlib import Path

root=Path(__file__).resolve().parents[3]
target=root.parent/'Singularity-asset-archive/work/ember-fox-groom/EmberFox-Plume.blend'
target.parent.mkdir(parents=True,exist_ok=True)
source=Path(__file__).resolve().with_name('EmberFox.blend')
assert Path(bpy.data.filepath).resolve()==source and bpy.app.background
bpy.context.preferences.filepaths.save_version=0
# Standalone reference collection, kept out of the skinned model and GLB.
study_name='Ember Fox - Paint Study'
study=bpy.data.collections.get(study_name)
if study is None:
    study=bpy.data.collections.new(study_name)
    study.asset_mark()
    study.asset_data.catalog_id='a5041fde-ae59-4c3e-b897-b69511d91053'
    study.asset_data.description='赤狐侧视、脸颊、躯干和四种带透明度的毛发贴片。右视图查看。'
    for tag in ('Ember Fox','Coat','Reference'):
        study.asset_data.tags.new(tag)
    for file,name,size,y,z in [('coat-concept.png','Side and fur study',2.64,.19,.232),
                               ('coat-fringes.png','Fur cards',1.58,2.38,.235)]:
        ref=bpy.data.objects.new(name,None)
        ref.empty_display_type='IMAGE'
        ref.data=bpy.data.images.load(str(source.with_name(file)),check_existing=True)
        ref.data.filepath='//'+file
        ref.empty_display_size=size
        ref.empty_image_depth='BACK'
        ref.hide_render=True
        ref.rotation_euler=Matrix(((0,0,1),(1,0,0),(0,1,0))).to_euler()
        ref.location=(-.42,y,z)
        study.objects.link(ref)
with bpy.context.temp_override(id=study):
    bpy.ops.ed.lib_id_load_custom_preview(filepath=str(source.with_name('coat-concept.png')))
# Embed review thumbnails rather than duplicating the asset in a library file.
for item,pose in [(bpy.data.collections['Ember Fox'],'idle-1'),(bpy.data.materials['EmberCoat'],'idle-1')]:
    still=target.with_name(pose+'.png')
    assert still.is_file() and item.asset_data
    with bpy.context.temp_override(id=item):
        bpy.ops.ed.lib_id_load_custom_preview(filepath=str(still))
    assert item.preview and item.preview.image_size[0]>0
bpy.ops.wm.save_as_mainfile(filepath=str(source),compress=True)
scene=bpy.context.scene
rig=bpy.data.objects['EmberRig']
rig.animation_data.action=None
track=rig.animation_data.nla_tracks.new()
track.name='Companion showcase'
start=0
for name,count in [('idle',1),('trot',4),('run',5),('pounce',2)]:
    action=bpy.data.actions[name]
    scene.timeline_markers.new(name,frame=start)
    strip=track.strips.new(name,start,action)
    strip.repeat=count
    start=int(strip.frame_end)
scene.frame_start=0
scene.frame_end=start-1
scene.frame_set(0)
bpy.ops.wm.save_as_mainfile(filepath=str(target),compress=True)
print('Preview',target,start)
with bpy.data.libraries.load(str(source),assets_only=True) as (assets,imported):
    assert set(assets.collections)=={'Ember Fox',study_name} and assets.materials==['EmberCoat']
    assert not assets.actions  # Action assets are in CanidMotion.blend
    print('Catalog',assets.collections,assets.materials,assets.actions)
    imported.collections=[study_name]
assert len(imported.collections[0].objects)==2
for ref in imported.collections[0].objects:
    assert ref.type=='EMPTY' and ref.data.size[0]>0 and ref.hide_render,ref.name
