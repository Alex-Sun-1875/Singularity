"""Shared digitigrade quadruped rig, in metres (-Y forward)."""
import bpy
from math import tau, sin, cos
from mathutils import Vector


def P(x, forward, height):
    return Vector((x, -forward, height))


def layout():
    """Rest pivots and ends. The root is the pelvis, not a foot or shoulder."""
    bones = {}
    ends = {}

    def add(name, parent, start, end):
        bones[name] = parent, P(*start)
        ends[name] = P(*end)

    add('Pelvis', None, (0,-.286,.52), (0,0,.52))
    add('Ribcage', 'Pelvis', (0,0,.52), (0,.259,.556))
    add('Neck', 'Ribcage', (0,.259,.556), (0,.417,.756))
    add('Head', 'Neck', (0,.417,.756), (0,.86,.714))
    tail = [(-.38,.55),(-.642,.49),(-.956,.52),(-1.203,.635),(-1.38,.814)]
    for i in range(4):
        add(f'Tail{i}', 'Pelvis' if not i else f'Tail{i-1}', (0,*tail[i]), (0,*tail[i+1]))
    for side,label in ((1,'R'),(-1,'L')):
        add('Ear.'+label, 'Head', (side*.14,.465,.892), (side*.208,.407,1.164))
        add('Eye.'+label, 'Head', (side*.13,.67,.80), (side*.13,.67,.843))
        x = side*.118
        fore = 'Fore.'+label
        add('Scapula.'+label, 'Ribcage', (x,.173,.677), (x,.273,.529))
        add(fore, 'Scapula.'+label, (x,.273,.529), (x,.197,.319))
        add(fore+'.Shin', fore, (x,.197,.319), (x,.314,.09))
        add(fore+'.Foot', fore+'.Shin', (x,.314,.09), (x,.425,.032))
        x = side*.122
        hind = 'Hind.'+label
        add(hind, 'Pelvis', (x,-.286,.52), (x,-.172,.318))
        add(hind+'.Shin', hind, (x,-.172,.318), (x,-.352,.175))
        add(hind+'.Hock', hind+'.Shin', (x,-.352,.175), (x,-.325,.084))
        add(hind+'.Foot', hind+'.Hock', (x,-.325,.084), (x,-.214,.032))
    return bones, ends


def build(collection, name, data_name, controls=False):
    """Share joint frames between the editable template and the baked character."""
    bones, ends = layout()
    arm = bpy.data.armatures.new(data_name)
    rig = bpy.data.objects.new(name,arm)
    collection.objects.link(rig)
    bpy.context.view_layer.objects.active = rig
    rig.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT')
    groups = {key:arm.collections.new(key) for key in
              ('Trunk','Forelimbs','Hindlimbs','Face','Tail')}
    if controls:
        groups['Paw IK'] = arm.collections.new('Paw IK')
    for key,(parent,origin) in bones.items():
        joint = arm.edit_bones.new(key)
        joint.head, joint.tail = origin, ends[key]
        if parent:
            joint.parent = arm.edit_bones[parent]
            joint.use_connect = (joint.head-joint.parent.tail).length < .00001
        # Keep local X on the lateral axis for sagittal flexion and extension.
        if key.startswith(('Fore','Hind','Scapula')):
            joint.align_roll(Vector((1,0,0)).cross(joint.tail-joint.head))
        group = ('Forelimbs' if key.startswith(('Fore','Scapula')) else
                 'Hindlimbs' if key.startswith('Hind') else 'Tail' if key.startswith('Tail')
                 else 'Face' if key.startswith(('Eye','Ear')) else 'Trunk')
        groups[group].assign(joint)
        if controls and key.endswith('.Foot'):
            ctrl = arm.edit_bones.new('Goal.'+key[:-5])
            ctrl.head, ctrl.tail = origin, origin+P(0,.145,0)
            ctrl.use_deform = False
            groups['Paw IK'].assign(ctrl)
    bpy.ops.object.mode_set(mode='OBJECT')
    if controls:
        # An unlinked wire widget stays with the rig when appended and never
        # becomes a visible object in the source scene or the game.
        widget = bpy.data.meshes.new('Paw goal circle')
        widget.from_pydata([(.079*cos(tau*i/32),.079*sin(tau*i/32),0) for i in range(32)],
                           [(i,(i+1)%32) for i in range(32)],[])
        ring = bpy.data.objects.new('Paw control',widget)
        rig.show_in_front = True
        rig['Paw IK'] = 1.0
        rig.id_properties_ui('Paw IK').update(min=0.,max=1.,description='1 = pose by goals, 0 = FK / baked actions')
        for side in ('L','R'):
            for leg in ('Fore.','Hind.'):
                part = leg+side
                goal = 'Goal.'+part
                arm.bones[goal].color.palette = 'THEME03'
                control = rig.pose.bones[goal]
                control.custom_shape = ring
                control.use_custom_shape_bone_size = False
                tip = rig.pose.bones[part+('.Shin' if leg=='Fore.' else '.Hock')]
                ik = tip.constraints.new('IK')
                ik.name = 'Paw plant'
                ik.target, ik.subtarget = rig, goal
                ik.chain_count = 2 if leg=='Fore.' else 3
                ik.use_stretch = False
                for link in [tip]+list(tip.parent_recursive[:ik.chain_count-1]):
                    link.lock_ik_y = link.lock_ik_z = True
                # Use a native average driver with one property. No script evaluation.
                for constraint in (ik, rig.pose.bones[part+'.Foot'].constraints.new('COPY_ROTATION')):
                    if constraint != ik:
                        constraint.target, constraint.subtarget = rig, goal
                        constraint.target_space = constraint.owner_space = 'LOCAL'
                    driver = constraint.driver_add('influence').driver
                    driver.type = 'AVERAGE'
                    source = driver.variables.new()
                    source.type = 'SINGLE_PROP'
                    source.targets[0].id = rig
                    source.targets[0].data_path = '["Paw IK"]'
    return rig
