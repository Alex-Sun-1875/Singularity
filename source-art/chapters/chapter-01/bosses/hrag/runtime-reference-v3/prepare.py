"""Fit the rigged pelt to the Hrag orthographic model sheet and project its painted fur."""

import importlib.util
from io import BytesIO
import json
from pathlib import Path
import struct
import subprocess
import sys
from tempfile import TemporaryDirectory

import numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt, gaussian_filter1d, map_coordinates
from scipy.interpolate import PchipInterpolator
from scipy.spatial import cKDTree

HERE = Path(__file__).resolve().parent
SPEC = importlib.util.spec_from_file_location("hrag_coat", HERE.parent/"runtime-coat-v2/prepare.py")
coat = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(coat)
MODEL = coat.RUNTIME/"appearance/hrag-base.glb"
FIRE_ATLAS = coat.RUNTIME/"vfx/hrag-flames.png"

# Registration in the model sheet: side-view ground line and world-space origin.
PIXELS_PER_UNIT = 216
FLOOR_ROW = 740
SIDE_ORIGIN = 695
FRONT_ORIGIN = 1522
# Reference changes smoothly over the tail instead of retaining the block profile.
TAIL_Z = [-3.28,-3.00,-2.78,-2.53,-2.30,-2.07,-1.86,-1.60,-1.42]
TAIL_TOP = [1.80,1.84,2.17,2.31,2.27,2.23,2.16,1.96,1.99]
TAIL_BOTTOM = [1.58,1.56,1.60,1.64,1.60,1.60,1.53,1.47,1.44]
TAIL_NEW_TOP = [1.81,2.06,2.19,2.18,2.13,2.10,2.11,2.17,2.20]
TAIL_NEW_BOTTOM = [1.73,1.61,1.51,1.44,1.39,1.41,1.45,1.48,1.49]


def read(path):
    raw=path.read_bytes()
    size,=struct.unpack_from("<I",raw,12)
    spec=json.loads(raw[20:20+size])
    blob=raw[28+size:]
    blocks=[blob[v.get("byteOffset",0):v.get("byteOffset",0)+v["byteLength"]] for v in spec["bufferViews"]]
    return spec,blocks


def write(path, spec, blocks):
    blob=bytearray()
    for view,block in zip(spec["bufferViews"],blocks):
        view.update(byteOffset=len(blob),byteLength=len(block))
        blob.extend(block)
        blob.extend(bytes(-len(blob)%4))
    spec["buffers"][0]["byteLength"]=len(blob)
    body=json.dumps(spec,separators=(",",":")).encode()
    body+=b" " * (-len(body)%4)
    header=struct.pack("<4sII",b"glTF",2,28+len(body)+len(blob))
    path.write_bytes(header+struct.pack("<I4s",len(body),b"JSON")+body+struct.pack("<I4s",len(blob),b"BIN\x00")+blob)


def smooth(value):
    return coat.smooth(value)


def gauss(value, center, width):
    return coat.gauss(value,center,width)


def load_reference():
    with Image.open(HERE/"orthographic-proportions-26.png") as img:
        return np.asarray(img.convert("RGBA")).copy()


def profile_from_reference(reference):
    # Stable hand-registered samples bypass isolated wisps and the ear tip, which
    # is distinct from the relative height of the skull and shoulder.
    columns=np.array([390,470,540,620,690,755,820,880,950,1015,1072,1105,1128,1150,1170,1210,1232])
    top=[]
    for col in columns:
        weights=reference[:,col-3:col+4,3]>144
        rows=np.flatnonzero(np.count_nonzero(weights,axis=1)>=3)
        top.append(rows[0])
    sampled=(FLOOR_ROW-np.asarray(top))/PIXELS_PER_UNIT
    return PchipInterpolator((columns-SIDE_ORIGIN)/PIXELS_PER_UNIT,gaussian_filter1d(sampled,.75))


def shape(points, target):
    x,y,z=np.asarray(points,dtype=np.float64).T
    # Reposition the muzzle and stifle without pitching the whole skeleton.
    head=smooth((z-.92)/.68)*smooth((y-.74)/.55)
    extension=.40*head*(1-.39*smooth((z-2.00)/.36))
    mantle=gauss(z,.57,1.04)*smooth((y-.76)/.94)
    throat=gauss(z,.68,.64)*gauss(y,1.23,.44)
    lower=1-smooth((y-.08)/1.03)
    front=smooth((z+.42)/.69)
    side=np.tanh(x*18)
    swing=lower*(front*(.37-.06*side)+(1-front)*(-.19-.17*side))
    tail=smooth((-z-1.43)/.54)*smooth((y-1.08)/.31)
    zz=z+extension+swing+.12*tail*smooth((-z-2.70)/.59)

    old_top=np.interp(z,[-1.55,-1.10,-.7,-.40,-.12,.20,.51,.81,1.10,1.42,1.67,1.92,2.13,2.34],
                         [2.04,2.09,2.12,2.06,2.14,2.08,2.19,2.24,2.18,2.27,2.10,1.85,1.70,1.56])
    high=target(np.clip(zz,-1.41,2.59))
    lift=np.clip(high-old_top,-.30,.5)*smooth((y-1.02)/1.10)*smooth((z+1.53)/.77)
    yy=y+lift-.15*throat
    fraction=(y-np.interp(z,TAIL_Z,TAIL_BOTTOM))/np.maximum(.17,np.interp(z,TAIL_Z,TAIL_TOP)-np.interp(z,TAIL_Z,TAIL_BOTTOM))
    new_bottom=np.interp(z,TAIL_Z,TAIL_NEW_BOTTOM)
    tail_y=new_bottom+fraction*(np.interp(z,TAIL_Z,TAIL_NEW_TOP)-new_bottom)
    yy=yy*(1-tail)+tail*tail_y

    xx=x*(1+.34*mantle+.18*throat+.06*head-.17*head*smooth((z-1.72)/.39)-.15*tail)
    xx+=side*lower*(.195+.079*front)*smooth((abs(x)-.10)/.22)
    return np.column_stack((xx,yy,zz))


def balance_head_and_trunk(points):
    x,y,z=np.asarray(points,dtype=np.float64).T
    head=smooth((z-1.18)/.53)*smooth((y-.93)/.48)
    neck=gauss(z,1.19,.36)*smooth((y-1.12)/.49)
    muzzle=smooth((z-2.20)/.37)
    ear=gauss(z,1.85,.32)*smooth((y-1.89)/.31)*smooth((abs(x)-.08)/.15)
    ribs=gauss(z,-.31,.93)*smooth((y-.82)/.66)
    rump=gauss(z,-1.19,.70)*smooth((y-.66)/.66)
    brush=smooth((-z-2.09)/.92)*smooth((y-1.15)/.32)

    # Keep the muzzle forward. Narrow the skull and drop its crown beneath
    # the shoulder ridge; carry the larger volume in the ribcage and haunches.
    xx=x*(1-.265*head*(1-.48*muzzle)-.15*neck+.097*ribs-.24*brush-.08*muzzle)
    yy=y-.10*(y-1.62)*head-.13*neck*smooth((y-1.60)/.59)
    yy+=.15*ear-.10*head*smooth((y-1.67)/.63)
    # Bring the jaws together toward the nose and taper the tail at its tip.
    yy+=(1.53-y)*(.28*muzzle)+brush*((1.79-y)*.42+.024)
    zz=z+.115*gauss(z,1.67,.47)*head+.045*muzzle**2-.142*rump-.042*brush
    return np.column_stack((xx,yy,zz))


def fit_volume_and_head_pose(points):
    x,y,z=points.T
    ribs=gauss(z,-.41,1.42)*smooth((y-.72)/.59)
    haunch=gauss(z,-1.29,.58)*smooth((y-.70)/.70)
    tail=smooth((-z-1.36)/.61)*smooth((y-1.06)/.40)
    brush=gauss(z,-2.55,.77)*tail

    # Add width and depth around the ribcage, hip and tail brush. The lower
    # legs stay outside these masks, preserving the existing ground contacts.
    xx=x*(1+.27*ribs+.11*haunch+.21*tail+.41*brush)
    yy=y+(y-1.58)*(.25*ribs+.12*haunch)
    yy+=(y-1.81)*(.16*tail+.42*brush)+.076*brush

    # Rotate the skull and muzzle about the upper neck. Fade the turn across
    # the ruff so the silhouette flows into the raised head from either view.
    neck_y,neck_z=1.73,1.15
    lift=.205*smooth((z-1.10)/.74)*smooth((y-.88)/.49)
    neck_h=yy-neck_y
    neck_d=z-neck_z
    return np.column_stack((xx,neck_y+neck_h*np.cos(lift)+neck_d*np.sin(lift),
                            neck_z+neck_d*np.cos(lift)-neck_h*np.sin(lift)))


def fit_face_and_stance(points):
    x,y,z=points.T
    side=np.tanh(x*18)
    front=smooth((z+.13)/.60)
    lower_leg=1-smooth((y-.15)/.87)
    paw=1-smooth((y-.055)/.35)

    # Reduce the fore-aft offset visible head-on while keeping an offset in
    # profile. Adjust the wrist and toes together without lifting the soles.
    zz=z+side*lower_leg*(.205*(1-front)-.275*front)
    paw_center=side*(.58+.065*front)
    xx=x+paw*(paw_center+.79*(x-.54*side)-x)

    # Separate the near shoulder from the outer foreleg and the cheek from
    # the ruff. Leave the deeper part of the ribcage full in profile.
    shoulder=gauss(z,.80,.54)*gauss(y,1.51,.49)*smooth((abs(x)-.34)/.44)
    throat=gauss(z,1.18,.62)*gauss(y,1.23,.40)*smooth((y-.74)/.31)
    cheek=gauss(z,1.78,.46)*gauss(y,1.63,.32)*smooth((abs(x)-.21)/.24)
    xx*=1-.19*shoulder-.14*cheek-.13*throat
    yy=y+.27*throat
    zz-=.14*throat

    brow=gauss(z,2.14,.31)*gauss(y,1.99,.29)*smooth((.43-abs(x))/.28)
    ear=gauss(z,1.76,.25)*smooth((y-2.15)/.34)*smooth((abs(x)-.13)/.19)
    muzzle=smooth((z-2.20)/.47)*smooth((y-1.24)/.28)
    xx*=1+.23*brow+.15*ear
    yy+=.083*brow+.20*ear-.064*muzzle
    zz+=.17*muzzle
    return np.column_stack((xx,yy,zz))


def fit_jaw_and_throat(points):
    x,y,z=points.T
    underside=smooth((y-.83)/.40)*(1-smooth((y-1.38)/.60))
    behind_mouth=smooth((z-1.36)/.45)*(1-smooth((z-1.93)/.31))
    notch=behind_mouth*underside*(1-.55*smooth((abs(x)-.16)/.29))
    chin=gauss(z,2.17,.32)*gauss(y,1.46,.22)*(1-.58*smooth((abs(x)-.10)/.20))
    chin*=1-.68*behind_mouth
    ruff=gauss(z,1.42,.25)*gauss(y,1.01,.31)*smooth((.48-abs(x))/.33)
    ruff*=smooth((y-.67)/.21)

    # Lift the turn behind the mouth corner and set the beard farther back.
    # Leave the nose and upper cheek clear of the lower contour correction.
    xx=x*(1-.20*notch-.13*chin)
    yy=y+.31*notch+.10*chin+.10*ruff
    zz=z-.095*notch-.165*ruff
    return np.column_stack((xx,yy,zz))


def fit_reference_shape(points):
    fitted=fit_face_and_stance(fit_volume_and_head_pose(balance_head_and_trunk(points)))
    return fit_jaw_and_throat(fitted)


def rebind(spec,blocks,target):
    skin=spec["skins"][0]
    index=spec["accessors"][skin["inverseBindMatrices"]]["bufferView"]
    inverse=np.frombuffer(blocks[index],dtype="<f4").reshape(-1,4,4).transpose(0,2,1)
    rest=np.linalg.inv(inverse).astype(np.float64)
    rest[:,:3,3]=fit_reference_shape(shape(rest[:,:3,3],target))
    rest[0,:3,3]=0
    slots={joint:local for local,joint in enumerate(skin["joints"])}
    nodes=spec["nodes"]
    for parent,slot in slots.items():
        frame=rest[slot]
        for child in nodes[parent].get("children",()):
            if child in slots:
                offset=rest[slots[child],:3,3]-frame[:3,3]
                nodes[child]["translation"]=np.linalg.solve(frame[:3,:3],offset).tolist()
    blocks[index]=np.linalg.inv(rest).transpose(0,2,1).astype("<f4").tobytes()


def sample_plane(source,cols,rows):
    solid=source[:,:,3]>136
    distances,nearest=distance_transform_edt(~solid,return_indices=True)
    colors=source[nearest[0],nearest[1],:3]
    coordinates=(rows,cols)
    sampled=np.stack([map_coordinates(colors[:,:,channel],coordinates,order=1,mode="nearest") for channel in range(3)],axis=-1)
    distance=map_coordinates(distances,coordinates,order=1,mode="nearest")
    valid=(rows>=0)&(rows<source.shape[0])&(cols>=0)&(cols<source.shape[1])
    return sampled,(1-smooth((distance-3)/39))*valid


def texture_projection(base, mapped, normals, front_mapped, front_normals, reference):
    _,y,z=mapped
    nx,_,_=normals
    fx,fy,fz=front_mapped
    jaw=gauss(fz,1.91,.50)*gauss(fy,1.50,.29)*smooth((fy-1.14)/.23)
    # Align the short jaw and the recess behind it to the painted profile.
    # The muzzle was extended during modelling, so compress its projected depth.
    side_y=y+(.86*jaw)*(fy-.058-y)
    side_z=z+(.86*jaw)*(1.22+.85*(fz-1.32)-z)
    rows=FLOOR_ROW-PIXELS_PER_UNIT*side_y
    side,side_mask=sample_plane(reference[:,:1274], SIDE_ORIGIN+PIXELS_PER_UNIT*side_z, rows)
    _,fy_normal,fz_normal=front_normals
    front_rows=FLOOR_ROW-PIXELS_PER_UNIT*fy
    frontal,front_mask=sample_plane(reference[:,1282:], FRONT_ORIGIN-1282-282*fx,front_rows)
    # Keep the side registration under the deformed UVs. Register the frontal
    # fur again on the corrected brow, ruff and forepaws so their features align.
    coverage=np.any(mapped!=0,axis=0)
    shell=coverage*side_mask*(.69+.21*smooth((abs(nx)-.20)/.65))
    forward=smooth((fz_normal+.08)/.79)
    face=smooth((fz-1.09)/.57)*smooth((fy-1.14)/.48)
    chest=.64*gauss(fz,1.02,.48)*gauss(fy,1.37,.55)*smooth((.65-abs(fx))/.34)
    forepaw=.93*(1-smooth((fy-.76)/.51))*smooth((fz-.40)/.52)
    forehead=gauss(fz,1.91,.51)*gauss(fy,2.33,.39)*smooth((.42-abs(fx))/.29)
    crown=.85*forehead*smooth((fy_normal-.11)/.65)
    front_weight=coverage*front_mask*np.maximum(crown,forward*np.maximum(face,np.maximum(chest,forepaw)))
    mix=base*(1-shell[:,:,None])+side*shell[:,:,None]
    mix=mix*(1-front_weight[:,:,None])+frontal*front_weight[:,:,None]
    # Put the cool guard-hair highlights back into the albedo so the silver
    # reads at the battle camera distance with the existing scene lighting.
    mantle=gauss(z,.61,1.33)*smooth((y-1.23)/.93)
    brushed=smooth((mix.mean(axis=-1)-30)/66)*mantle*shell*(1-.58*forehead)
    mix+=brushed[:,:,None]*np.array([9,11,14])
    return Image.fromarray(np.uint8(np.clip(mix*.96+4,0,255)))


def smooth_outline(source, fitted, faces):
    # Work on welded positions so UV-island seams stay closed. The paws and
    # nose stay registered while the large forms of the neck and tail round off.
    _, representatives, weld=np.unique(np.round(source,4),axis=0,return_index=True,return_inverse=True)
    region=source[representatives]
    _,y,z=region.T
    tail=smooth((-z-1.57)/.38)*smooth((y-1.17)/.25)
    mane=gauss(z,.59,.97)*smooth((y-1.01)/.56)
    cheek=gauss(z,1.39,.48)*gauss(y,1.73,.54)
    strength=np.maximum(tail*.63,np.maximum(mane*.40,cheek*.28))
    neighbors=weld[faces]
    a=neighbors.reshape(-1)
    b=neighbors[:,[1,2,0]].reshape(-1)
    edges=np.unique(np.concatenate((np.column_stack((a,b)),np.column_stack((b,a)))),axis=0)
    start,end=edges.T
    points=fitted[representatives].copy()
    counts=np.bincount(start,minlength=len(points)).clip(1)
    for step in (.85,-.48,.81,-.39,.70):
        avg=np.column_stack([np.bincount(start,weights=points[end,axis],minlength=len(points))/counts for axis in range(3)])
        points+=(avg-points)*(strength*step)[:,None]
    return points[weld].astype("<f4")


def trim_card_overlay(spec,blocks,primitive,normals):
    # The baked image carries hair across the broad sides of the body.
    # Keep secondary cutouts where they affect the fringe rather than as a
    # second reflective layer on the game-facing side of the wolf.
    mean=normals.reshape(-1,9,3).mean(axis=1)
    mask=(abs(mean[:,0])<.59)|(mean[:,1]<-.42)
    accessor=spec["accessors"][primitive["indices"]]
    indices=np.frombuffer(blocks[accessor["bufferView"]],dtype="<u2").reshape(-1,24)
    visible=indices[mask].ravel()
    accessor["count"]=len(visible)
    blocks[accessor["bufferView"]]=visible.tobytes()
    return int(mask.sum())


def pack(source,out):
    reference=load_reference()
    target=profile_from_reference(reference)
    spec,blocks=read(source)
    primitives=spec["meshes"][0]["primitives"]
    normals=[]
    projection=None
    idx=spec["accessors"][primitives[0]["indices"]]["bufferView"]
    faces=np.frombuffer(blocks[idx],dtype="<u2").reshape(-1,3)
    follow_tree=None
    delta=None
    for primitive in primitives:
        pos,nrm=[spec["accessors"][primitive["attributes"][key]] for key in ("POSITION","NORMAL")]
        initial=np.frombuffer(blocks[pos["bufferView"]],dtype="<f4").reshape(-1,3)
        initial_norm=np.frombuffer(blocks[nrm["bufferView"]],dtype="<f4").reshape(-1,3)
        reshaped=shape(initial,target).astype("<f4")
        axes=.001*np.eye(3)
        jac=np.stack([(shape(initial+axis,target)-shape(initial-axis,target))/.002 for axis in axes],axis=-1)
        normal=coat.unit((np.linalg.pinv(jac).transpose(0,2,1)@initial_norm[:,:,None])[:,:,0]).astype("<f4")
        if follow_tree is None:
            smooth_body=smooth_outline(initial,reshaped,faces)
            follow_tree=cKDTree(reshaped)
            delta=smooth_body-reshaped
            reshaped=smooth_body
        else:
            distance,closest=follow_tree.query(reshaped,k=5)
            influence=1/(distance+.018)**2
            influence/=influence.sum(axis=1,keepdims=True)
            reshaped+=np.sum(delta[closest]*influence[:,:,None],axis=1)
        balanced=fit_reference_shape(reshaped).astype("<f4")
        adjustment=np.stack([(fit_reference_shape(reshaped+axis)-fit_reference_shape(reshaped-axis))/.002
                             for axis in axes],axis=-1)
        adjusted_normals=coat.unit((np.linalg.pinv(adjustment).transpose(0,2,1)@normal[:,:,None])[:,:,0])
        pos.update(min=balanced.min(axis=0).tolist(),max=balanced.max(axis=0).tolist())
        blocks[pos["bufferView"]]=balanced.tobytes()
        blocks[nrm["bufferView"]]=adjusted_normals.astype("<f4").tobytes()
        if projection is None:
            # Sample the painted eyes and fur in the model-sheet pose. Keep
            # those features in place as the muzzle rotates away from the sheet.
            reference_jac=np.stack([(balance_head_and_trunk(reshaped+axis)-balance_head_and_trunk(reshaped-axis))/.002
                                     for axis in axes],axis=-1)
            reference_normals=coat.unit((np.linalg.pinv(reference_jac).transpose(0,2,1)@normal[:,:,None])[:,:,0])
            projection=(balance_head_and_trunk(reshaped).astype("<f4"),reference_normals.astype("<f4"),balanced)
        normals.append(adjusted_normals)
    rebind(spec,blocks,target)

    prim=primitives[0]
    uv=spec["accessors"][prim["attributes"]["TEXCOORD_0"]]["bufferView"]
    uv=np.frombuffer(blocks[uv],dtype="<f4").reshape(-1,2)
    material=spec["materials"][prim["material"]]
    color_id=spec["textures"][material["pbrMetallicRoughness"]["baseColorTexture"]["index"]]["source"]
    color_index=spec["images"][color_id]["bufferView"]
    with Image.open(BytesIO(blocks[color_index])) as old:
        base=np.asarray(old.convert("RGB"),dtype=np.float32)
    size=(base.shape[1],base.shape[0])
    mapped=coat.previous.uv_positions(uv,faces,projection[0],size)
    direction=coat.previous.uv_positions(uv,faces,projection[1],size)
    front_mapped=coat.previous.uv_positions(uv,faces,projection[2],size)
    front_direction=coat.previous.uv_positions(uv,faces,normals[0],size)
    blocks[color_index]=coat.previous.png_bytes(texture_projection(base,mapped,direction,front_mapped,front_direction,reference))
    material["normalTexture"]["scale"]=.40
    material["pbrMetallicRoughness"].pop("metallicRoughnessTexture",None)
    material["pbrMetallicRoughness"]["roughnessFactor"]=.87
    guard=spec["materials"][primitives[1]["material"]]
    guard.pop("emissiveTexture",None)
    guard.pop("emissiveFactor",None)
    guard["pbrMetallicRoughness"].update(baseColorFactor=[.64,.66,.69,1],roughnessFactor=1.0)
    visible=trim_card_overlay(spec,blocks,primitives[1],normals[1])
    write(out,spec,blocks)
    print("Reference registration",len(projection[0]),"body vertices and",visible,"longer guard-hair patches")


def pack_body_fire(previous_atlas, target):
    # Replace the three body plumes, then append the directional sweep tiles.
    coat.previous.fire_atlas(previous_atlas)
    with Image.open(previous_atlas) as image:
        atlas=image.convert("RGBA")
    crops=((60,4,688,663),(1016,104,1398,662),(1742,234,1978,662))
    with Image.open(HERE/"body-fire-source-26.png") as source:
        for index,crop in enumerate(crops):
            pixels=np.asarray(source.crop(crop),dtype=np.float32)
            heat=smooth((pixels[:,:,1]-41)/133)
            ember=smooth((pixels[:,:,0]-122)/105)
            # Retain a red-orange flame body as well as the hot fine cores.
            # The dim diffuse edges still fade over both grass and black fur.
            pixels[:,:,3]*=.24+.45*ember+.31*heat
            pixels[:,:,0]=255*(pixels[:,:,0]/255)**.72
            pixels[:,:,1]*=.91+.09*heat
            pixels[:,:,2]*=.82
            flame=Image.fromarray(np.rint(pixels).astype("uint8"))
            tile=flame.resize((496,240),Image.Resampling.LANCZOS)
            atlas.paste(tile,((index%2)*512+8,(index//2)*256+8))
    atlas.save(target,optimize=True)
    subprocess.run([sys.executable, str(HERE.parent/"directional-2d-v1/prepare.py"),
                    "--fire-atlas-only", str(target)], check=True)


if __name__=="__main__":
    import argparse
    args=argparse.ArgumentParser()
    args.add_argument("--output",type=Path,default=MODEL)
    args.add_argument("--fire-atlas",type=Path,nargs="?",const=FIRE_ATLAS)
    options=args.parse_args()
    with TemporaryDirectory() as scratch:
        base=Path(scratch)/"base.glb"
        coat.pack(base,fur_length=1.47)
        pack(base, options.output)
        if options.fire_atlas is not None:
            pack_body_fire(Path(scratch)/"previous-atlas.png",options.fire_atlas)
