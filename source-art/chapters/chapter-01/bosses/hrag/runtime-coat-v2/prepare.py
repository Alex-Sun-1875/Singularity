"""Reshape Hrag's bind pose and skin layered fur to the existing quadruped rig."""

import importlib.util
import json
import struct
from io import BytesIO
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter
from scipy.spatial import cKDTree

HERE = Path(__file__).resolve().parent
PREVIOUS = HERE.parent / "runtime-silver-v1/prepare.py"
module_spec = importlib.util.spec_from_file_location("hrag_silver", PREVIOUS)
previous = importlib.util.module_from_spec(module_spec)
module_spec.loader.exec_module(previous)
RUNTIME = previous.RUNTIME

FLOAT = 5126
BYTE = 5121
USHORT = 5123


def smooth(value):
    value = np.clip(value, 0, 1)
    return value**2 * (3 - 2*value)


def gauss(value, center, width):
    return np.exp(-((value-center)/width)**2)


def shape(points):
    """A wider shoulder silhouette and weight over a staggered four-paw support."""
    x,y,z = np.asarray(points, dtype=np.float64).T
    planted = 1 - smooth((y-.09)/1.48)
    body = smooth((y-.15)/1.58)
    front = smooth((z+.16)/.67)
    neck = gauss(z,.74,.66)*gauss(y,2.07,.85)
    shoulder = gauss(z,.36,.81)*gauss(y,1.81,.85)
    rump = gauss(z,-1.08,.72)*gauss(y,1.81,.76)
    mask = smooth((z-.50)/.93) * smooth((y-.81)/.89)
    head = smooth((z-.97)/.72) * smooth((y-1.16)/1.13)
    pawSide = np.tanh(x*14)
    tail = smooth((-z-1.56)/.39)
    muzzle = gauss(y,2.46,.61)*smooth((z-1.13)/.73)
    feet = np.column_stack((
        x * (1 + .17*planted + .45*shoulder + .24*neck + .19*rump - .08*muzzle),
        y - body*(.19 + .19*front) - .61*mask - .10*smooth((y-2.94)/.44)
          + .12*shoulder + tail*(.33 - .18*gauss(z,-3.76,.55)),
        z + planted*(front*(.34+.50*pawSide) + (1-front)*(-.05-.31*pawSide))
          + .21*head + .19*muzzle + tail*(-z-1.45)*.19,
    ))
    return feet


def unit(vector):
    return vector / np.maximum(1e-8, np.linalg.norm(vector, axis=-1, keepdims=True))


def fur_normals(positions, normals):
    # Transform authored surface normals by the transpose of the inverse warp.
    axes = np.eye(3) * .001
    jacobian = np.stack([(shape(positions+axis)-shape(positions-axis))/.002 for axis in axes],axis=-1)
    return unit((np.linalg.inv(jacobian).transpose(0,2,1) @ normals[:,:,None])[:,:,0])


def rebind(data, blocks):
    skin = data["skins"][0]
    index = data["accessors"][skin["inverseBindMatrices"]]["bufferView"]
    inverse = np.frombuffer(blocks[index],dtype="<f4").reshape(-1,4,4).transpose(0,2,1)
    rest = np.linalg.inv(inverse).astype(np.float64)
    rest[:,:3,3] = shape(rest[:,:3,3])
    rest[0,:3,3] = 0
    nodes = data["nodes"]
    slots = {joint:local for local,joint in enumerate(skin["joints"])}
    for parent_index, parent in enumerate(nodes):
        if parent_index not in slots:
            continue
        parent_world = rest[slots[parent_index]]
        for child in parent.get("children",()):
            if child not in slots:
                continue
            point = rest[slots[child],:3,3] - parent_world[:3,3]
            nodes[child]["translation"] = np.linalg.solve(parent_world[:3,:3],point).tolist()
    blocks[index] = np.linalg.inv(rest).transpose(0,2,1).astype("<f4").tobytes()


def make_atlas():
    source = Image.open(HERE / "guard-fur-source.png").convert("RGBA")
    width,height = source.size
    atlas = Image.new("RGBA",(768,768))
    for tile in range(4):
        x,y = tile%2,tile//2
        sample = source.crop((x*width//2,y*height//2,(x+1)*width//2,(y+1)*height//2))
        area=sample.getchannel("A").point(lambda v:255 if v>40 else 0).getbbox()
        sample=sample.crop(area).resize((294,362),Image.Resampling.LANCZOS)
        pixels = np.array(sample,copy=True)
        tone = np.array((.87,.90,.94))
        pixels[:,:,:3] = np.uint8(np.clip(pixels[:,:,:3]*tone,0,255))
        # Lower the contrast of the wisps at the very tip before the real-time
        # alpha cutout. Their density is expressed by the continuous undercoat.
        row,column=np.mgrid[:362,:294]
        feather=smooth(row/46) * smooth((.98 - abs(column/146.5-1))/.17)
        luma=pixels[:,:,:3] @ np.array((.22,.70,.08))
        # Lift only the individual guard hairs above the base mesh. The dense
        # dark root is already baked into the opaque coat and would look spotted here.
        fibers=smooth((luma-49)/49)
        pixels[:,:,3]=np.rint(pixels[:,:,3]*feather*fibers).astype("uint8")
        atlas.paste(Image.fromarray(pixels),(384*x+45,384*y+9))
    atlas.save(HERE/"guard-fur-atlas.png",optimize=True)
    return atlas


def directional_texture(texture, mapped):
    x,y,z=mapped
    ruff=gauss(z,.71,.62)*gauss(y,2.11,.77)
    # Project uninterrupted fine fur over the existing UVs. Blend the flow
    # toward the belly and legs so it follows the animal's anatomy.
    with Image.open(HERE/"continuous-coat-source.png") as source:
        sample=source.convert("L").resize((640,640),Image.Resampling.LANCZOS)
    soft=np.asarray(sample.filter(ImageFilter.GaussianBlur(8)),dtype=np.float32)
    strands=np.asarray(sample,dtype=np.float32)-soft
    def project(u,v):
        # Mirrored repeat keeps the fur continuous across the tile edge.
        i=(np.abs((u%2)-1)*(strands.shape[1]-1)).astype(int)
        j=(np.abs((v%2)-1)*(strands.shape[0]-1)).astype(int)
        return strands[j,i]
    along_back=project(.92*(y+.32*abs(x)) + z*.14, .48*z-.12*y)
    down_leg=project(.99*(z+.67*abs(x)) + y*.17, .56*y+.13*z)
    drape=np.maximum(ruff,1-smooth((y-.48)/1.02))
    detail=np.clip(along_back*(1-drape)+down_leg*drape,-14,23)
    upper=gauss(z,.68,.93)*smooth((y-1.23)/1.05)
    coat=texture*(.64+.17*upper)[:,:,None]
    coat+= (detail*(.91+.21*ruff))[:,:,None]*np.array((.96,1.,1.055))
    return Image.fromarray(np.rint(coat.clip(0,255)).astype("uint8"))


def choose_anchors(source,surface,faces):
    edge_a=surface[:,1]-surface[:,0]
    edge_b=surface[:,2]-surface[:,0]
    areas=np.linalg.norm(np.cross(edge_a,edge_b),axis=1)
    rng=np.random.default_rng(804170)
    # Sample by area and keep one root per local patch rather than choosing
    # authored vertices, whose spacing varies sharply between body regions.
    cell_size=.125
    occupied={}
    accepted=0
    for face in rng.choice(len(faces),size=7500,p=areas/areas.sum()):
        s,t=rng.random(2)
        if s+t>1:
            s,t=1-s,1-t
        blend=np.array((1-s-t,s,t))
        x,y,z=blend@source[faces[face]]
        if y<.12 or z>1.54 or (y>2.93 and z>.84):
            continue
        ruff=float(gauss(z,.68,.66)*gauss(y,2.06,.71))
        root=blend@surface[face]
        cell=tuple(np.floor(root/cell_size).astype(int))
        gap=.121-.036*ruff
        overlap=False
        for a in range(cell[0]-1,cell[0]+2):
            for b in range(cell[1]-1,cell[1]+2):
                for c in range(cell[2]-1,cell[2]+2):
                    if any(np.dot(root-old,root-old)<gap**2 for old in occupied.get((a,b,c),())):
                        overlap=True
        if overlap:
            continue
        occupied.setdefault(cell,[]).append(root)
        accepted+=1
        yield face,blend,root,ruff,(x,y,z)
        if accepted>=650:
            return


def build_fur(source, points, normals, joints, weights, faces, length_scale=1):
    positions,directions,uv,bone,influence,triangles=[],[],[],[],[],[]
    rng=np.random.default_rng(80417)
    surface=points[faces]
    normal_mesh=normals[faces]
    a=surface[:,0]
    b=surface[:,1]-a
    c=surface[:,2]-a
    bb=np.einsum("ij,ij->i",b,b)
    bc=np.einsum("ij,ij->i",b,c)
    cc=np.einsum("ij,ij->i",c,c)
    tree=cKDTree(surface.mean(axis=1))
    for face,blend,root,ruff,(_,_,z) in choose_anchors(source,surface,faces):
        outward=unit(blend@normal_mesh[face])
        tail=z<-1.60
        flow=np.array((0,-.12 if tail else -.28-.30*ruff,-1))
        tangent=flow-outward*np.dot(flow,outward)
        if np.linalg.norm(tangent)<.2:
            continue
        tangent=unit(tangent)
        side=unit(np.cross(tangent,outward))
        length=(.135+.13*ruff)*rng.uniform(.89,1.11)*length_scale
        width=(.103+.071*ruff)*rng.uniform(.90,1.10)
        tile=int(rng.choice((0,1,1,3) if ruff>.47 else (1,2,2,3)))
        start=len(positions)
        trial=[]
        for fraction,half in ((0,.46),(.5,.58),(1,.48)):
            for column in range(3):
                trial.append(root+tangent*(fraction*length)+side*((column-1)*width*half))
        trial=np.array(trial)
        _,near=tree.query(trial,k=20)
        a_near,b_near,c_near=a[near],b[near],c[near]
        offset=trial[:,None,:]-a_near
        ds=np.einsum("ijk,ijk->ij",offset,b_near)
        dt=np.einsum("ijk,ijk->ij",offset,c_near)
        det=np.maximum(1e-15,bb[near]*cc[near]-bc[near]**2)
        s=(cc[near]*ds-bc[near]*dt)/det
        t=(bb[near]*dt-bc[near]*ds)/det
        mix=np.clip(np.stack((1-s-t,s,t),axis=-1),0,1)
        mix/=np.maximum(1e-8,mix.sum(axis=-1,keepdims=True))
        projections=np.einsum("ijk,ijkl->ijl",mix,surface[near])
        cont_normal=unit(np.einsum("ijk,ijkl->ijl",mix,normal_mesh[near]))
        penalty=(1-cont_normal@outward)*.022
        hit=np.argmin(np.sum((projections-trial[:,None,:])**2,axis=-1)+penalty,axis=1)
        row=np.arange(9)
        chosen=near[row,hit]
        close=projections[row,hit]
        body_normals=cont_normal[row,hit]
        weights_uv=mix[row,hit]
        for i in range(9):
            fraction=(i//3)/2
            u=(i%3)/2
            normal=body_normals[i]
            # Skin-conforming cards sit just above the cloth-like undercoat.
            # Tiny lift lets the edge read without projecting long spikes.
            lift=.012+(.014+.041*ruff)*fraction
            positions.append(close[i]+normal*lift)
            directions.append(normal)
            uv.append(((tile%2*384+45.5+u*293)/768,(tile//2*384+9.5+(1-fraction)*361)/768))
            vertices=faces[chosen[i]]
            share=np.bincount(joints[vertices].ravel(),weights=(weights[vertices]*weights_uv[i,:,None]).ravel(),minlength=36)
            dominant=np.argsort(-share)[:4]
            bone.append(dominant)
            influence.append(share[dominant]/max(1e-8,share[dominant].sum()))
        for i in range(2):
            for j in range(2):
                first=start+3*i+j
                triangles.extend((first,first+1,first+4,first,first+4,first+3))
    return (np.asarray(positions,dtype="<f4"),np.asarray(directions,dtype="<f4"),np.asarray(uv,dtype="<f4"),
            np.asarray(bone,dtype="u1"),np.asarray(influence,dtype="<f4"),np.asarray(triangles,dtype="<u2"))


def pack(output=RUNTIME/"appearance/hrag-base.glb",fur_length=1):
    data, blocks = previous.read_glb()
    base = data["meshes"][0]["primitives"][0]
    attr = base["attributes"]
    def array(key, dtype, dimensions):
        acc=data["accessors"][attr[key]]
        return np.frombuffer(blocks[acc["bufferView"]],dtype=dtype).reshape(-1,dimensions)
    def append(content,target=None):
        idx=len(blocks)
        blocks.append(content)
        view={"buffer":0}
        if target:
            view["target"]=target
        data["bufferViews"].append(view)
        return idx
    def accessor(content,size_type,dtype,target=34962,limits=False):
        result=len(data["accessors"])
        item={"bufferView":append(content.tobytes(),target),"type":size_type,"componentType":dtype,"count":len(content)}
        if limits:
            item.update(min=content.min(axis=0).tolist(),max=content.max(axis=0).tolist())
        data["accessors"].append(item)
        return result
    def image(texture,name):
        index=len(data["images"])
        data["images"].append({"bufferView":append(previous.png_bytes(texture)),"mimeType":"image/png","name":name})
        result=len(data["textures"])
        data["textures"].append({"source":index,"sampler":0})
        return result

    source=array("POSITION","<f4",3)
    normal=array("NORMAL","<f4",3)
    uv=array("TEXCOORD_0","<f4",2)
    joints=array("JOINTS_0","u1",4)
    weights=array("WEIGHTS_0","<f4",4)
    index=data["accessors"][base["indices"]]["bufferView"]
    faces=np.frombuffer(blocks[index],dtype="<u2").reshape(-1,3)
    points=shape(source).astype("<f4")
    norms=fur_normals(source,normal).astype("<f4")
    for key, content in (("POSITION",points),("NORMAL",norms)):
        item=data["accessors"][attr[key]]
        blocks[item["bufferView"]]=content.tobytes()
        if key=="POSITION":
            item.update(min=content.min(axis=0).tolist(),max=content.max(axis=0).tolist())
    rebind(data,blocks)

    bitmaps=[Image.open(BytesIO(blocks[item["bufferView"]])).convert("RGB") for item in data["images"]]
    normal_map, source_coat, source_roughness=bitmaps
    mapped=previous.uv_positions(uv,faces,source,source_coat.size)
    color, rough, emission=previous.fur_maps(source_coat,normal_map,source_roughness,mapped)
    atlas=make_atlas()
    color=directional_texture(np.asarray(color,dtype=np.float32),mapped)
    matte=np.array(rough,copy=True)
    matte[:,:,1]=np.rint(148+.33*matte[:,:,1]).astype("uint8")
    blocks[data["images"][1]["bufferView"]]=previous.png_bytes(color)
    blocks[data["images"][2]["bufferView"]]=previous.png_bytes(Image.fromarray(matte))
    main=data["materials"][0]
    main["normalTexture"]["scale"]=.47
    main["emissiveTexture"]={"index":image(emission,"hrag-coals")}
    main["emissiveFactor"]=[.95,.76,.52]

    fur_pos,fur_main,fur_uv,fur_joint,fur_weights,fur_tris=build_fur(source,points,norms,joints,weights,faces,fur_length)
    material=len(data["materials"])
    coat_texture=image(atlas,"hrag-guard-fur")
    data["materials"].append({"name":"Hrag layered guard fur","doubleSided":True,
        "alphaMode":"MASK","alphaCutoff":.38,
        "emissiveTexture":{"index":coat_texture},"emissiveFactor":[.16,.18,.2],
        "pbrMetallicRoughness":{"baseColorTexture":{"index":coat_texture},"metallicFactor":0,"roughnessFactor":.82}})
    data["meshes"][0]["primitives"].append({"attributes":{
        "POSITION":accessor(fur_pos,"VEC3",FLOAT,limits=True),
        "NORMAL":accessor(fur_main,"VEC3",FLOAT),
        "TEXCOORD_0":accessor(fur_uv,"VEC2",FLOAT),
        "JOINTS_0":accessor(fur_joint,"VEC4",BYTE),
        "WEIGHTS_0":accessor(fur_weights,"VEC4",FLOAT),
    },"indices":accessor(fur_tris,"SCALAR",USHORT,34963),"material":material})

    blob=bytearray()
    for view, block in zip(data["bufferViews"],blocks):
        view.update(byteOffset=len(blob),byteLength=len(block))
        blob.extend(block)
        blob.extend(bytes(-len(blob)%4))
    data["buffers"][0]["byteLength"]=len(blob)
    spec=json.dumps(data,separators=(",",":")).encode()
    spec+=b" " * (-len(spec)%4)
    header=struct.pack("<4sII",b"glTF",2,28+len(spec)+len(blob))
    result=header+struct.pack("<I4s",len(spec),b"JSON")+spec+struct.pack("<I4s",len(blob),b"BIN\x00")+blob
    output.write_bytes(result)
    print(f"{len(points)} body vertices, {len(fur_pos)//9} fur clumps, {len(fur_tris)//3} fur triangles")


if __name__=="__main__":
    pack()
