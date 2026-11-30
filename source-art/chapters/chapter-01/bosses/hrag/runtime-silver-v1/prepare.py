"""Build the Hrag atlas and the silver-fur GLB from their original sources."""

from io import BytesIO
from pathlib import Path
import json
import struct

import numpy as np
from PIL import Image, ImageFilter

HERE = Path(__file__).resolve().parent
REPO = HERE.parents[5]
RUNTIME = REPO / "src/cocos/assets/resources/chapters/chapter-01/bosses/hrag"
MODEL = HERE.parent / "open-model-v1/hrag-base.glb"
SHEET = HERE / "flames-source.png"


def png_bytes(image):
    stream = BytesIO()
    image.save(stream, format="PNG", optimize=True)
    return stream.getvalue()


def fire_atlas(target=RUNTIME / "vfx/hrag-flames.png"):
    sheet = Image.open(SHEET).convert("RGBA")
    atlas = Image.new("RGBA", (1024, 512))
    crops = ((12, 151, 626, 501), (687, 194, 1109, 503),
             (186, 882, 391, 1037), (581, 811, 1241, 1085))
    for index, crop in enumerate(crops):
        tile = sheet.crop(crop)
        pixels = np.asarray(tile, dtype=np.float32)
        alpha = pixels[:, :, 3] / 255
        if index < 3:
            # Keep the filament and its root, and remove the broad, barely-lit red matte.
            bright = (pixels[:, :, 1] / 255).clip(0, 1)
            alpha *= (.30 + .70 * np.sqrt(bright))
            alpha = np.clip((alpha - .033) / .72, 0, 1)
            pixels[:, :, 0] = np.minimum(255, pixels[:, :, 0] * 1.06)
            pixels[:, :, 1] = np.minimum(255, pixels[:, :, 1] * 1.05)
        else:
            alpha = np.clip((alpha - .02) / .93, 0, 1)
            ys, xs = np.mgrid[:alpha.shape[0], :alpha.shape[1]]
            angle = np.arctan2(2*ys/alpha.shape[0]-1, 2*xs/alpha.shape[1]-1)
            alpha *= 1 - .62*gaussian(angle,-.66,.26) - .68*gaussian(angle,1.81,.24)
        pixels[:, :, 3] = 255 * alpha
        tile = Image.fromarray(np.rint(pixels).astype("uint8")).resize((496, 240), Image.Resampling.LANCZOS)
        atlas.paste(tile, ((index % 2) * 512 + 8, (index // 2) * 256 + 8))
    target.parent.mkdir(exist_ok=True)
    atlas.save(target, optimize=True)


def read_glb():
    raw = MODEL.read_bytes()
    length, _ = struct.unpack_from("<II", raw, 12)
    data = json.loads(raw[20:20 + length])
    blob = raw[28 + length:]
    buffers = [blob[v.get("byteOffset", 0):v.get("byteOffset", 0) + v["byteLength"]] for v in data["bufferViews"]]
    return data, buffers


def uv_positions(uvs, faces, positions, size):
    width, height = size
    uvs = uvs * (width - 1, height - 1)
    mapped = np.zeros((height, width, 3), dtype=np.float32)
    for face in faces:
        a, b, c = uvs[face]
        u, v = b-a, c-a
        determinant = u[0]*v[1] - u[1]*v[0]
        if abs(determinant) < 0.0001:
            continue
        lo = np.maximum(0, np.floor(np.minimum(np.minimum(a,b),c)).astype(int))
        hi = np.minimum((width-1, height-1), np.ceil(np.maximum(np.maximum(a,b),c)).astype(int))
        ys, xs = np.mgrid[lo[1]:hi[1]+1, lo[0]:hi[0]+1]
        dx, dy = xs-a[0], ys-a[1]
        s, t = (v[1]*dx-v[0]*dy)/determinant, (u[0]*dy-u[1]*dx)/determinant
        mask = (s >= -.018) & (t >= -.018) & (s+t <= 1.018)
        p, q, r = positions[face]
        mapped[ys[mask], xs[mask]] = p + s[mask, None]*(q-p) + t[mask, None]*(r-p)
    return mapped.transpose(2,0,1)


def gaussian(value, center, spread):
    return np.exp(-((value-center)/spread)**2)


def fur_maps(color, normals, roughness, mapped):
    x, y, z = mapped
    gray = np.asarray(color.convert("L"), dtype=np.float32) / 255
    normal = np.asarray(normals, dtype=np.float32)[:, :, :2]
    soft = np.asarray(normals.filter(ImageFilter.GaussianBlur(2.0)), dtype=np.float32)[:, :, :2]
    fiber = np.clip((normal-soft) @ np.array((.32, .50)), -16, 19)
    top = np.clip((y-.85)/1.7, 0, 1)
    ruff = gaussian(z, .7, .61) * gaussian(y, 2.41, .62)
    silver = 18 + 126 * (gray ** .73) + top*(43 + 38*ruff) + (1.25 + .42*top)*fiber
    silver -= 15 * gaussian(z, 1.77, .26) * gaussian(y, 2.49, .26)
    silver = np.where(gray < .12, 14 + gray*190, silver)

    # A scorched band crosses the shoulder blades. Texture coordinates on either flank
    # sample the same shallow broken scales so the mark stays attached through the gait.
    seam = gaussian(z, .42-.19*np.abs(x), .38) * gaussian(y, 2.27, .49)
    seam *= np.clip((y-1.56)/.55, 0, 1)
    ux, vy = z*20 + y*6, y*17 - x*8
    break_x = np.abs(np.sin(ux + .65*np.sin(vy*.8)))
    break_y = np.abs(np.sin(vy + .8*np.sin(ux*.5)))
    edges = np.clip((.15 - np.minimum(break_x,break_y))/.15, 0, 1)
    chips = (24 + 46*np.abs(np.sin(ux*.57+vy*.42)) + .65*fiber)*(1-.48*edges)
    coals = np.clip((seam-.24)/.66, 0, .94)
    brightness = silver*(1-coals) + chips*coals
    warm = edges * np.clip((seam-.62)/.36, 0, 1) * np.clip((np.sin(ux*.81+vy*.65)-.08)*1.25,0,1)
    coat = np.stack((brightness*.98+104*warm, brightness*1.015+41*warm, brightness*1.065-7*warm), axis=-1)

    py, px = np.mgrid[:gray.shape[0], :gray.shape[1]]
    # The existing iris islands are the two dark disks surrounded by pale eye whites.
    eye = np.zeros_like(gray)
    for u,v in ((.553,.245),(.659,.245)):
        iris = np.hypot(px/gray.shape[1]-u, py/gray.shape[0]-v)
        eye = np.maximum(eye, gaussian(iris,.011,.004) * np.clip((.026-iris)/.008,0,1))
    eye *= np.clip((.42-gray)/.24, 0, 1)
    coat = coat*(1-eye[:,:,None]) + np.array((255,130,36))*eye[:,:,None]
    color_image = Image.fromarray(np.rint(coat.clip(0,255)).astype("uint8"))
    emit = np.stack((230*eye + 188*warm, 82*eye + 62*warm, 12*eye + 14*warm), axis=-1)
    emission = Image.fromarray(np.rint(emit.clip(0,255)).astype("uint8")).resize((512,512), Image.Resampling.LANCZOS)

    rough = np.array(roughness.convert("RGB"), copy=True)
    r = rough[:,:,1].astype(np.float32)
    rough[:,:,1] = np.rint(np.clip(r*.49 + 32 + 54*coals - 18*top, 68, 185)).astype("uint8")
    return color_image, Image.fromarray(rough), emission


def silver_model():
    data, buffers = read_glb()
    prim = data["meshes"][0]["primitives"][0]
    props = prim["attributes"]
    indices = data["accessors"][prim["indices"]]
    faces = np.frombuffer(buffers[indices["bufferView"]], dtype="<u2").reshape(-1,3)
    pos = data["accessors"][props["POSITION"]]
    norm = data["accessors"][props["NORMAL"]]
    uv = data["accessors"][props["TEXCOORD_0"]]
    positions = np.frombuffer(buffers[pos["bufferView"]], dtype="<f4").reshape(-1,3)
    uvs = np.frombuffer(buffers[uv["bufferView"]], dtype="<f4").reshape(-1,2)
    normals = np.frombuffer(buffers[norm["bufferView"]], dtype="<f4").reshape(-1,3).copy()

    images = [Image.open(BytesIO(buffers[item["bufferView"]])).convert("RGB") for item in data["images"]]
    normal, color, rough = images
    mapped = uv_positions(uvs, faces, positions, color.size)
    color, rough, emission = fur_maps(color, normal, rough, mapped)
    color.save(HERE / "silver-coat.png", optimize=True)
    buffers[data["images"][1]["bufferView"]] = png_bytes(color)
    buffers[data["images"][2]["bufferView"]] = png_bytes(rough)

    x, y, z = positions.T
    shoulder = gaussian(z,.48,.77) * gaussian(y,2.03,.74)
    flank = gaussian(z,-.80,1.15) * gaussian(y,1.68,.77)
    tail = gaussian(z,-2.61,.84) * gaussian(y,1.86,.64)
    mane = gaussian(z,.81,.49) * gaussian(y,2.32,.55)
    width = 1 + .33*shoulder + .19*flank + .18*tail + .26*mane
    body = positions.copy()
    body[:,0] = x * width
    body[:,1] = y + (.16*shoulder + .09*mane)*np.clip((y-1.12)/1.30,0,1)
    normals[:,0] /= width
    normals /= np.maximum(.001, np.linalg.norm(normals, axis=1, keepdims=True))
    buffers[pos["bufferView"]] = body.tobytes()
    buffers[norm["bufferView"]] = normals.tobytes()
    pos.update(min=body.min(axis=0).tolist(), max=body.max(axis=0).tolist())

    buf, img = len(buffers), len(data["images"])
    buffers.append(png_bytes(emission))
    data["bufferViews"].append({"buffer":0})
    data["images"].append({"bufferView":buf,"mimeType":"image/png","name":"hrag-coals"})
    data["materials"][0]["emissiveTexture"] = {"index":len(data["textures"])}
    data["materials"][0]["emissiveFactor"] = [1.0,.77,.54]
    data["textures"].append({"source":img,"sampler":0})

    blob = bytearray()
    for view, new in zip(data["bufferViews"], buffers):
        view.update(byteOffset=len(blob), byteLength=len(new))
        blob.extend(new)
        blob.extend(bytes(-len(blob)%4))
    data["buffers"][0]["byteLength"] = len(blob)
    j = json.dumps(data,separators=(",",":")).encode("utf-8")
    j += b" " * (-len(j)%4)
    result = struct.pack("<4sII",b"glTF",2,28+len(j)+len(blob))
    result += struct.pack("<I4s",len(j),b"JSON") + j + struct.pack("<I4s",len(blob),b"BIN\x00") + blob
    (RUNTIME / "appearance/hrag-base.glb").write_bytes(result)


if __name__=="__main__":
    fire_atlas()
    silver_model()
