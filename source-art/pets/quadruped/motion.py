"""Generate Canid 28 actions without a character mesh, groom or material."""
import sys
from pathlib import Path
from math import acos, atan2, cos, pi, radians, sin, sqrt, tau

import bpy
from mathutils import Matrix, Vector

HERE=Path(__file__).resolve().parent
sys.dont_write_bytecode=True
sys.path.insert(0,str(HERE))
from canid import layout, build, P

SOURCE=HERE/'CanidMotion.blend'
CATALOG='64c43122-84f5-4055-9b39-bb0069edc2c2'
bones,ends=layout()
body,neck,head,pelvis='Ribcage','Neck','Head','Pelvis'
T=Matrix.Translation
def rotate(axis,degrees):
    return Matrix.Rotation(radians(degrees),4,axis)
def pivot(node,r):
    o=bones[node][1]
    return T(o)@r@T(-o)
def pulse(t,center,span):
    return .5+.5*cos(pi*min(1,abs(t-center)/span))

def leg_targets(deltas,part,step,lift,tilt,bend):
    # Law of cosines, holding the planted paw in place during the stance.
    shin=part+'.Shin'
    foot=part+'.Foot'
    fore=part.startswith('Fore')
    a,b,c=[bones[name][1] for name in (part,shin,foot)]
    end=c+P(0,step,lift)
    distal=ends[shin]
    l1,l2=(b-a).length,(distal-b).length
    reach=l1+l2-.001
    if fore:
        # Scapula glides against the ribs. Follow the stride, then lower the
        # shoulder as needed to keep the grounded wrist from sliding upward.
        blade=bones[part][0]
        delta=deltas[body]@pivot(blade,rotate('X',-step*68))
        hip=delta@a
        slide=P(0,step*.22,-lift*.1)
        v=end-hip-slide
        slide+=v.normalized()*max(0,v.length-reach)
        deltas[blade]=T(slide)@delta
        hip+=slide
        target=end
    else:
        hip=deltas[pelvis]@a
        # Solve the hock around the planted pad. Clamp its angle inside
        # the reachable arc of the upper leg and tibia without stretching.
        hock=part+'.Hock'
        radius=(distal-c).length
        diff=hip-end
        angle=atan2(-diff.y,diff.z)
        arc=acos(max(-1,min(1,(diff.length_squared+radius**2-reach**2)/(2*radius*diff.length))))
        desired=-.29-1.42*step-1.52*lift
        roll=min(angle+arc,max(angle-arc,desired))
        target=end+P(0,radius*sin(roll),radius*cos(roll))
    length=(target-hip).length
    assert abs(l1-l2)<length<l1+l2+.0001,(part,length,l1+l2)
    v=(target-hip).normalized()
    u=Vector((0,v.z,-v.y)).normalized()
    along=(length**2+l1*l1-l2*l2)/(2*length)
    knee=hip+v*along+u*bend*sqrt(max(0,l1*l1-along**2))
    def aim(p,q,src,dst):
        return T(p)@(dst-src).rotation_difference(q-p).to_matrix().to_4x4()@T(-src)
    deltas[part]=aim(hip,knee,a,b)
    deltas[shin]=aim(knee,target,b,distal)
    if not fore:
        deltas[hock]=aim(target,end,distal,c)
    deltas[foot]=T(end)@rotate('X',tilt)@T(-c)

def pose(clip,t):
    idle,charge,run=clip=='idle',clip=='pounce',clip=='run'
    theta=t*tau
    preload=pulse(t,.19,.19) if charge else 0
    leap=pulse(t,.47,.24) if charge else 0
    land=pulse(t,.755,.218) if charge else 0
    rise=.009*sin(theta*2) if idle else .116*leap-.093*preload-.061*land if charge else .024*cos(theta*2+.9) if run else .015*cos(2*theta+.8)
    pitch=1.25*sin(theta*2) if idle else 12*preload-12*leap+9*land if charge else 7*sin(theta) if run else 2*sin(2*theta)
    drift=.22*leap-.055*preload+.08*land
    d={body:T(P(0,drift,rise))@pivot(body,rotate('X',pitch))}
    flex=.62*sin(theta*2) if idle else 9*preload-8*leap+5*land if charge else 9*sin(theta-.4) if run else 1.7*sin(theta*2-.24)
    d[pelvis]=d[body]@pivot(body,rotate('X',-flex))
    d[neck]=d[body]@pivot(neck,rotate('X',2*sin(2*theta+.4) if idle else 10*preload+6*leap if charge else -pitch*.64))
    look=14*sin(theta)+7*sin(2*theta) if idle else 0
    nod=4*sin(2*theta-.4)+2*sin(theta) if idle else 13*leap if charge else -.32*pitch
    d[head]=d[neck]@pivot(head,rotate('Z',look)@rotate('Y',-look*.31)@rotate('X',nod))
    for i in range(4):
        n='Tail'+str(i)
        phase=theta-.65*i
        wag=(13 if idle else 4 if run else 7)*sin(phase)
        curl=5*cos(phase*2)+(6*preload-6*leap+4*land if charge else 0)
        d[n]=d[bones[n][0]]@pivot(n,rotate('Z',wag)@rotate('X',curl))
    for side,label in ((1,'R'),(-1,'L')):
        ear,eye='Ear.'+label,'Eye.'+label
        swivel=21*pulse(t,.38+.08*side,.075) if idle else 18*leap if charge else 6*cos(2*theta)
        d[ear]=d[head]@pivot(ear,rotate('Y',side*swivel)@rotate('X',swivel*.72))
        blink=pulse(t,.678,.04) if idle else .7*land
        d[eye]=d[head]@pivot(eye,Matrix.Diagonal((1,1,1-.95*blink,1)))
        for fore in (True,False):
            part=('Fore' if fore else 'Hind')+'.'+label
            step=lift=tilt=0
            if charge:
                step=(.39 if fore else .1)*leap+(.09 if fore else 0)*land
                lift=(.21 if fore else .13)*leap
                tilt=-25*leap
            elif not idle:
                # Diagonal trot, transitioning to a leading forepaw at a gallop.
                phase=(t+(0 if fore else .5)+(0 if side>0 else .14 if run else .5))%1
                stance=.245 if run else .415
                distance=.221 if run else .228
                if phase<stance:
                    step=distance*(1-2*phase/stance)
                else:
                    q=(phase-stance)/(1-stance)
                    step=-distance*cos(pi*q)
                    lift=(.14 if run else .092)*sin(pi*q)**1.4
                    tilt=24*sin(2*pi*q)*sin(pi*q)
            leg_targets(d,part,step,lift,tilt,-1 if fore else 1)
    return d

lengths={'idle':72,'trot':16,'run':12,'pounce':16}


def bake(rig):
    rig.animation_data_create()
    rest={name:rig.data.bones[name].matrix_local.copy() for name in bones}
    actions={}
    for clip,frames in lengths.items():
        action=actions[clip]=bpy.data.actions.new(clip)
        action.use_fake_user=True
        rig.animation_data.action=action
        previous={}
        for frame in range(frames+1):
            transforms=pose(clip,frame/frames)
            for name,(parent,origin) in bones.items():
                posebone=rig.pose.bones[name]
                posebone.matrix_basis=rest[name].inverted()@transforms.get(parent,Matrix.Identity(4)).inverted()@transforms[name]@rest[name]
                if name in previous:
                    posebone.rotation_quaternion.make_compatible(previous[name])
                previous[name]=posebone.rotation_quaternion.copy()
                for prop in ('rotation_quaternion','location','scale'):
                    posebone.keyframe_insert(data_path=prop,frame=frame,group=name)
        for layer in action.layers:
            for strip in layer.strips:
                for bag in strip.channelbags:
                    for curve in bag.fcurves:
                        for point in curve.keyframe_points:point.interpolation='LINEAR'
    return actions


def save(previews=None):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene=bpy.context.scene
    scene.render.fps=24
    rig=build(scene.collection,'EmberRig','Canid28')
    actions=bake(rig)
    for name,action in actions.items():
        action.asset_mark()
        action.asset_data.catalog_id=CATALOG
        action.asset_data.description=f'Canid 28 · {name} · 24 fps'
        for tag in ('Canid','Canid 28','EmberRig'):
            action.asset_data.tags.new(tag)
        if previews:
            frame={'idle':1,'trot':3,'run':5,'pounce':7}[name]
            path=previews/f'{name}-{frame}.png'
            with bpy.context.temp_override(id=action):
                bpy.ops.ed.lib_id_load_custom_preview(filepath=str(path))
    # Serialize actions only. No mesh, materials, controls or character scene.
    bpy.data.libraries.write(str(SOURCE),set(actions.values()),fake_user=True,compress=True)
    with bpy.data.libraries.load(str(SOURCE)) as (src,_):
        assert not src.objects and not src.materials and not src.meshes
        assert set(src.actions)==set(lengths)
    print('Saved',SOURCE,list(actions))


if __name__=='__main__':
    if not bpy.app.background:
        raise RuntimeError("Build actions in an isolated background process.")
    save(Path(sys.argv[sys.argv.index('--previews')+1]) if '--previews' in sys.argv else None)
