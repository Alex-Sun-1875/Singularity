from math import radians
import numpy as np
from mathutils import Quaternion

def apply(g,arrays,ease,portrait=False):
    # Author FK offsets in global Blender axes. Conjugate by each parent's rotation
    # to keep the existing skin basis, hand sockets and original contact poses.
    parents={c:i for i,n in enumerate(g['nodes']) for c in n.get('children',[])}
    def rotation(x=0,y=0,z=0):
        return (Quaternion((1,0,0),radians(x)) @ Quaternion((0,0,-1),radians(y))
                @ Quaternion((0,1,0),radians(z)))
    def key_rotations(action,changes):
        anim=next(a for a in g['animations'] if a['name']==action)
        channels={c['target']['node']:anim['samplers'][c['sampler']] for c in anim['channels']
                  if c['target']['path']=='rotation'}
        time=max((s['input'] for s in channels.values()),key=lambda i:len(arrays[i]))
        frames=len(arrays[time])
        def original(index,f):
            if index in channels:
                q=arrays[channels[index]['output']]
                assert len(q) in (2,frames)
                x,y,z,w=q[f if len(q)==frames else 0]
            else:
                x,y,z,w=g['nodes'][index].get('rotation',[0,0,0,1])
            return Quaternion((w,x,y,z)).normalized()
        def basis(i,f):
            q=original(i,f)
            return basis(parents[i],f)@q if i in parents else q
        edited={}
        for f in range(frames):
            for bone,offset in changes(f).items():
                j=next(i for i in channels if g['nodes'][i]['name']==bone)
                b=basis(parents[j],f)
                q=(b.inverted()@offset@b@original(j,f)).normalized()
                curve=edited.setdefault(j,[])
                if curve and q.dot(curve[-1])<0:
                    q.negate()
                curve.append(q)
        for j,values in edited.items():
            channel=channels[j]
            assert len(values)==frames
            channel['input']=time
            arrays[channel['output']]=np.asarray([(q.x,q.y,q.z,q.w) for q in values],dtype='<f4')

    def cast(f):
        lift=ease(f/10)*(1-ease((f-10)/6))
        push=ease((f-9)/7)*(1-ease((f-16)/7))
        tail=ease((f-16)/9)*(1-ease((f-31)/13))
        return {
            'spine_02':rotation(2*lift-4*push,0,-4*lift+2*push),
            'Head':rotation(-2*lift+3*push,0,4*lift-2*push),
            'upperarm_r':rotation(0,-10*lift-10*push-8*tail,8*lift-6*push),
            'lowerarm_r':rotation(-6*lift,4*push,-8*lift+10*push),
            'hand_r':rotation(7*lift-10*push-7*tail,-10*lift-13*push-10*tail),
            'upperarm_l':rotation(10*lift+4*push,3*lift,6*lift),
            'lowerarm_l':rotation(4*lift+3*push,0,-7*lift),
            'hand_l':rotation(12*lift-10*push+3*tail)}
    def loose(f):
        drop=ease((f-29)/6)
        recoil=ease((f-26)/3)*(1-drop)
        return {'upperarm_l':rotation(17*drop,24*drop,-3*recoil),
                'upperarm_r':rotation(-3*recoil,-32*drop,8*drop),
                'lowerarm_r':rotation(9*drop,-14*drop,17*drop),
                'spine_03':rotation(2*recoil,0,-3*recoil)}
    key_rotations('attack_staff',cast)
    key_rotations('attack_bow',loose)

    if portrait:
        # A relaxed upright gaze in the opening and inventory poses. Keep
        # the arms, full-body actions and weapon sockets on their own tracks.
        for clip in ('idle','idle_staff'):
            key_rotations(clip,lambda f:{'neck_01':rotation(-3.5),'Head':rotation(-4)})
