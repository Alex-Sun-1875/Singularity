"""Retarget verified CC0 Mesh2Motion directional clips onto the production hero.
Uses the existing BVH Retargeter and animation-carrier workflow. No rig/mesh is replaced.
Run using the installed Blender 4.5, with Node and the existing Meshopt decoder installed.
"""
from pathlib import Path
import bpy,json,sys,math,copy,subprocess
from mathutils import Vector
ROOT=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(ROOT/'tools/model-pipeline'))
import cocos_native_motions as native
import cocos_mocap_retarget as bridge
from bpy.props import EnumProperty
ART=ROOT/'source-art/characters/player-strafe-v1'
OUT=ROOT/'src/cocos/assets/resources/actors/player-melee-combo'
ART.mkdir(parents=True,exist_ok=True)
# Originals and license are source assets; decoded intermediates stay outside runtime.
subprocess.run(['node',str(ROOT/'tools/model-pipeline/decode-player-strafe.cjs')],check=True)
manifest=json.loads((ROOT/'src/cocos/assets/resources/actors/raphael/manifest.json').read_text(encoding='utf-8'))
hero_source=ROOT/manifest['source'];bpy.ops.wm.open_mainfile(filepath=str(hero_source));bpy.context.scene.render.fps=60
rig=next(o for o in bpy.data.objects if o.type=='ARMATURE')
original_name=rig.name;scale=rig.scale.copy();original_actions=list(bpy.data.actions)
feet=[o for o in bpy.data.objects if o.type=='MESH'and o.get('nativePart')=='feet'];assert feet
bind_hash=native.sha(hero_source)
# Read the existing walk contact timing before creating new clips.
walk=bpy.data.actions['walk'];walk_end=float(walk.frame_range[1]);walk_start=float(walk.frame_range[0]);reference=[]
for i in range(60):
 native.assign(rig,walk);native.time(walk_start+(walk_end-walk_start)*i/60)
 reference.append([float((rig.matrix_world@rig.pose.bones['foot_'+s].head).z)for s in ['l','r']])
bridge.register()
from retarget_bvh.utils import BD
from retarget_bvh.source import CSourceInfo
from retarget_bvh.target import CTargetInfo
base=json.loads((ROOT/'src/.tools/retarget_bvh-version_4_4_0/known_rigs/unreal.json').read_text())
def setup_map(source):
 source_map=copy.deepcopy(base);target_map=copy.deepcopy(base)
 for mapping,arm,name in [(source_map,source,'Native65 Strafe Source'),(target_map,rig,'Raphael Strafe Target')]:
  mapping['name']=name
  if 'Head'in arm.data.bones:mapping['bones']['Head']=mapping['bones'].pop('head')
  p=ART/(name.lower().replace(' ','-')+'.json');p.write_text(json.dumps(mapping,indent=2),encoding='utf-8')
 si=CSourceInfo(bpy.context.scene,'');si.readFile(str(ART/'native65-strafe-source.json'));BD.sourceInfos[si.name]=si
 ti=CTargetInfo(bpy.context.scene,'');ti.readFile(str(ART/'raphael-strafe-target.json'));BD.targetInfos[ti.name]=ti
 bpy.types.Scene.McpSourceRig=EnumProperty(items=[(k,k,k)for k in BD.sourceInfos]);bpy.types.Scene.McpTargetRig=EnumProperty(items=[(k,k,k)for k in BD.targetInfos]);scn=bpy.context.scene;scn.McpSourceRig=si.name;scn.McpTargetRig=ti.name;scn.McpSourceTPose='Default';scn.McpTargetTPose='Default'
def sole_height():
 deps=bpy.context.evaluated_depsgraph_get();return min((o.matrix_world@v.co).z for obj in feet for o in [obj.evaluated_get(deps)] for v in o.data.vertices)
source_records=[];sampled={};metadata={};measure={}
rest={b.name:b.matrix_local.copy()for b in rig.data.bones}
for direction in ['left','right']:
 path=ROOT/'src/.tools/mesh2motion-reference'/('strafe-'+direction+'-decoded.glb')
 objects,actions=native.imported(path);source=next(o for o in objects if o.type=='ARMATURE');setup_map(source)
 action=actions[0];native.assign(source,action);end=float(action.frame_range[1]);source_duration=end/60
 # Imports follow the current Blender frame rate (60), preserving the GLB's seconds.
 for fc in action.fcurves:
  for k in fc.keyframe_points:k.co.x+=1;k.handle_left.x+=1;k.handle_right.x+=1
 rig.scale=(1,1,1);native.reset(rig)
 bpy.ops.object.select_all(action='DESELECT');source.select_set(True);rig.select_set(True);bpy.context.view_layer.objects.active=rig
 result=bpy.ops.mcp.retarget_selected_to_active(useAutoSource=False,useAutoTarget=False,useAutoScale=True,useCenterAnimation=False,useAllFrames=False,startFrame=1,endFrame=math.ceil(end)+1)
 assert result=={'FINISHED'};rig.scale=scale;retargeted=rig.animation_data.action;retargeted.use_fake_user=True
 rows=[];motion=[]
 for i in range(60):
  native.assign(rig,retargeted);native.time(1+end*i/60);values=native.pose(rig)
  # Native root travel is controlled by GameSession. Keep every authored hip,
  # knee, ankle and toe rotation, and only align the evaluated soles vertically.
  loc,rot,s=values['root'];loc.x=0;loc.y=0;values['root']=(loc,rot,s)
  root_bone=rig.pose.bones['root'];up=(rig.matrix_world.to_3x3()@root_bone.bone.matrix_local.to_3x3()).inverted()@Vector((0,0,1))
  values['root']=(loc+up*(.003-sole_height()),rot,s)
  rows.append(values)
  motion.append([list(rig.matrix_world@rig.pose.bones['foot_'+side].head)for side in ['l','r']])
 sampled[direction]=rows;measure[direction]=motion
 metadata[direction]={'sourceClip':action.name,'sourceDurationSeconds':source_duration,'durationSeconds':1.,'retargeter':'Unmodified BVH Retargeter 4.4.0','floor':'Actual production boot geometry, root Z only, sole at 0.003m; no footstep planner or runtime IK'}
 for obj in objects:bpy.data.objects.remove(obj,do_unlink=True)
 assert max(abs(a-b)for name,m in rest.items()for r1,r2 in zip(m,rig.data.bones[name].matrix_local)for a,b in zip(r1,r2))<1e-6
# Align each leg's lift with the same leg of the existing walk, so blending
# preserves which foot supports the body. Do not reset phase on an attack.
def normalized(rows):
 result=[]
 for leg in range(2):
  values=[r[leg]for r in rows];lo=min(values);span=max(values)-lo;result.append([(v-lo)/max(.001,span)for v in values])
 return result
ref=normalized(reference);offsets={}
for direction in ['left','right']:
 heights=normalized([[r[j][2]for j in range(2)]for r in measure[direction]])
 offsets[direction]=min(range(60),key=lambda k:sum((ref[j][i]-heights[j][(i+k)%60])**2 for j in range(2)for i in range(60)))
 print('[PHASE]',direction,offsets[direction],flush=True)
# Existing calibrated hero bindings are retained; export only the two new actions.
retained=[]
for direction in ['left','right']:
 rows=sampled[direction];offset=offsets[direction];values=[rows[(i+offset)%60]for i in range(60)];values.append(values[0])
 samples=[(i,p)for i,p in enumerate(values)];clip=native.bake(rig,'strafe_'+direction,samples);retained.append(clip);metadata[direction]['walkPhaseOffsetFrames']=offset
 # Estimate authored lateral travel from the low ankle's stance interval.
 trajectory=measure[direction];velocities=[]
 for j in range(2):
  low=min(p[j][2]for p in trajectory)
  for i in range(59):
   if max(trajectory[i][j][2],trajectory[i+1][j][2])<low+.025:velocities.append(abs(trajectory[i+1][j][0]-trajectory[i][j][0])*60)
 velocities.sort();metadata[direction]['nominalSpeedMetresPerSecond']=velocities[len(velocities)//2]if velocities else 1.2
for action in list(bpy.data.actions):
 if action not in retained:bpy.data.actions.remove(action)
for obj in list(bpy.data.objects):
 if obj.type=='MESH':bpy.data.objects.remove(obj,do_unlink=True)
mesh=bpy.data.meshes.new('StrafeMotionCarrier');mesh.from_pydata([(0,0,0),(.001,0,0),(0,.001,0)],[],[(0,1,2)]);mesh.update();carrier=bpy.data.objects.new('StrafeMotionCarrier',mesh);bpy.context.collection.objects.link(carrier)
group=carrier.vertex_groups.new(name='root');group.add([0,1,2],1,'REPLACE');mod=carrier.modifiers.new('Native65','ARMATURE');mod.object=rig;carrier.parent=rig
native.assign(rig,retained[0]);native.time(0);bpy.ops.object.select_all(action='DESELECT');rig.select_set(True);carrier.select_set(True);bpy.context.view_layer.objects.active=rig
OUT.mkdir(parents=True,exist_ok=True);target=OUT/'strafe-native.glb'
bpy.ops.export_scene.gltf(filepath=str(target),export_format='GLB',use_selection=True,export_yup=True,export_animations=True,export_animation_mode='ACTIONS',export_force_sampling=True,export_frame_step=1,export_def_bones=False,export_skins=True,export_all_influences=False,export_vertex_color='NONE',export_all_vertex_colors=False,export_active_vertex_color_when_no_material=False)
report={'generator':'tools/model-pipeline/build-player-strafe.py','source':'https://github.com/Mesh2Motion/mesh2motion-app','license':'CC0-1.0','heroSource':str(hero_source.relative_to(ROOT)),'heroSourceSHA256':native.sha(hero_source),'heroBindPreserved':True,'clips':metadata,'bytes':target.stat().st_size,'sha256':native.sha(target),'acceptance':'Authored animation retarget; game visual review required separately.'}
(ART/'provenance.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
(ART/'contact-trajectories.json').write_text(json.dumps({'nativeWalk':reference,'authored':measure}),encoding='utf-8')
print('[STRAFE EXPORTED]',json.dumps(report),flush=True)
