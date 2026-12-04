"""Bake opaque projections of the existing Raphael rig and W01. No runtime rig or lighting.
Run with the project Blender: blender -b -P tools/model-pipeline/bake-assault-echo.py
The host Python interpreter needs Pillow and NumPy for deterministic packing.
"""
from pathlib import Path
import math
import sys
import tempfile
import subprocess
import shutil

import numpy as np

ROOT = Path(__file__).resolve().parents[2]
RES = ROOT / 'src/cocos/assets/resources'
OUT = RES / 'vfx/production/assault-echo-v1.png'
SIZE, DIRECTIONS, PHASES = 96, 16, 4
SPAN, SOLE, PITCH = 4.40, .33, math.radians(34)


def pack(folder):
    from PIL import Image, ImageDraw
    atlas = Image.new('RGBA', (SIZE*DIRECTIONS, SIZE*PHASES), (252, 253, 255, 0))
    for phase in range(PHASES):
        frame = np.load(folder / f'{phase}.npz')
        xyz, faces = frame['xyz'], frame['faces']
        for i in range(DIRECTIONS):
            yaw = 2*math.pi*i/DIRECTIONS
            c, s = math.cos(yaw), math.sin(yaw)
            forward, right, z = -xyz[:, 1], -xyz[:, 0], xyz[:, 2]
            px = (forward*c-right*s)/SPAN + .5
            py = 1-SOLE + ((forward*s+right*c)*math.sin(PITCH)-z*math.cos(PITCH))/SPAN
            scale = SIZE*4
            coords = np.rint(np.stack((px, py), axis=1)*scale).astype('int32')
            mask = Image.new('L', (scale, scale))
            ink = ImageDraw.Draw(mask)
            points = list(zip(coords[:, 0].tolist(), coords[:, 1].tolist()))
            for a,b,d in faces.tolist():
                ink.polygon((points[a],points[b],points[d]), fill=228)
            bounds=mask.getbbox()
            assert min(bounds[0], bounds[1], scale-bounds[2], scale-bounds[3])>=3,(phase,i,bounds)
            im=Image.new('RGBA',(SIZE,SIZE),(252,253,255))
            im.putalpha(mask.resize((SIZE,SIZE), Image.Resampling.BOX))
            atlas.paste(im,(i*SIZE,phase*SIZE))
    atlas.save(OUT,optimize=True)


def bake():
    import bpy
    from mathutils import Matrix, Vector
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(RES/'actors/raphael/raphael-polish.glb'))
    rig=next(o for o in bpy.context.scene.objects if o.type=='ARMATURE')
    body=[o for o in bpy.context.scene.objects if o.type=='MESH' and o.name.startswith('raphael_native_')
          and ('hair' not in o.name or 'Vergil' in o.name)]
    bpy.ops.import_scene.fbx(filepath=str(RES/'actors/props-native/design-w01/design-w01.fbx'))
    blade=next(o for o in bpy.context.scene.objects if o.name.startswith('Design_W01') and o.type=='MESH')
    rig.animation_data.action=next(a for a in bpy.data.actions if a.name=='attack_sword')
    for tr in rig.animation_data.nla_tracks: tr.mute=True
    bones=rig.pose.bones
    def aim(name,child,direction):
        b=bones[name]
        end=bones[child].head-b.head
        d=rig.matrix_world.to_3x3().inverted() @ Vector(direction)
        rot=end.rotation_difference(d.normalized()).to_matrix().to_4x4()
        b.matrix=Matrix.Translation(b.head)@rot@Matrix.Translation(-b.head)@b.matrix
        bpy.context.view_layer.update()
    def mesh(o):
        obj=o.evaluated_get(bpy.context.evaluated_depsgraph_get());m=obj.to_mesh()
        m.calc_loop_triangles()
        v=np.empty(len(m.vertices)*3,dtype=np.float32);m.vertices.foreach_get('co',v)
        t=np.empty(len(m.loop_triangles)*3,dtype=np.int32);m.loop_triangles.foreach_get('vertices',t)
        mat=np.asarray(obj.matrix_world);v=v.reshape(-1,3)@mat[:3,:3].T+mat[:3,3]
        obj.to_mesh_clear()
        return v,t.reshape(-1,3)
    weapon,wt=mesh(blade)
    with tempfile.TemporaryDirectory() as tmp:
        folder=Path(tmp)
        # Loaded guard, drive forward, extended point, then a short controlled withdrawal.
        for k,(frame,upper,lower) in enumerate([
            (1.5,(-.41,.34,-.72),(.12,-.87,.30)),
            (1.9,(-.38,-.44,-.61),(.13,-.99,.15)),
            (2.5,(-.21,-.94,-.23),(.09,-1,.06)),
            (3.1,(-.33,-.67,-.42),(.10,-.97,.13))]):
            bpy.context.scene.frame_set(int(frame),subframe=frame%1)
            aim('upperarm_r','lowerarm_r',upper);aim('lowerarm_r','hand_r',lower)
            aim('hand_r','middle_01_r',(.02,-.93,-.20))
            grip=rig.matrix_world @ bones['middle_01_r'].head
            # Existing W01 grows along local +Z. All four phases keep its point on the attack bearing.
            w=weapon.copy()
            w[:,0]=weapon[:,0]+grip.x
            w[:,1]=-(weapon[:,2]+.065)+grip.y
            w[:,2]=weapon[:,1]+grip.z
            chunks=[mesh(o) for o in body]+[(w,wt)]
            vs=[];ts=[];offset=0
            for v,tr in chunks:
                vs.append(v);ts.append(tr+offset);offset+=len(v)
            np.savez(folder/f'{k}.npz',xyz=np.concatenate(vs),faces=np.concatenate(ts))
        subprocess.run([shutil.which('python'),__file__,'--pack',tmp],check=True)


if __name__=='__main__':
    if '--pack' in sys.argv: pack(Path(sys.argv[-1]))
    else: bake()
