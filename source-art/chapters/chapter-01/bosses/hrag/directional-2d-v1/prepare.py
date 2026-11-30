"""Register Hrag's painted poses to one ground point in eight directions."""

import argparse
import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageOps
from scipy.ndimage import distance_transform_edt, label

HERE = Path(__file__).resolve().parent
RUNTIME = HERE.parents[5] / "src/cocos/assets/resources/chapters/chapter-01/bosses/hrag/appearance"
FRAME = 244
ORIGIN = (122, 190)
SOURCE_SCALE = .45

# Source order is down, down-right, right, up-right, up. These are the
# projected ground points between the shoulder and hindquarter contacts.
ANCHORS = {
    "idle": ((262, 400), (258, 398), (258, 397), (266, 413), (256, 412)),
    "brace": ((248, 406), (258, 404), (264, 396), (268, 417), (253, 415)),
    "bite": ((251, 400), (258, 393), (262, 397), (264, 408), (255, 416)),
    "pounce-flight-open": ((253, 417), (286, 403), (301, 400), (259, 404), (201, 400)),
    "sweep-raise": ((254, 467), (235, 440), (252, 416), (280, 421), (250, 405)),
    "sweep-contact": ((246, 388), (235, 403), (215, 396), (263, 408), (244, 401)),
    "pounce-drive-open": ((249, 411), (267, 391), (296, 385), (259, 392), (209, 406)),
    "pounce-land": ((256, 398), (238, 394), (251, 396), (258, 391), (254, 409)),
}
POSE_SCALES = {("sweep-raise", 0): .40, ("sweep-contact", 2): .43,
               ("pounce-drive-open", 2): .41, ("pounce-flight-open", 2): .41}
OPEN_POUNCE_POSES = {"pounce-drive-open", "pounce-flight-open"}
HIND_LEG_SOURCES = {
    "pounce-drive-open": ("pounce-drive", ((249, 385), (267, 383), (296, 385), (259, 388), (255, 396))),
    "pounce-flight-open": ("pounce-flight", ((253, 417), (286, 403), (301, 400), (259, 404), (247, 400))),
}
EARLIER_POUNCE_POSES = {source for source, _ in HIND_LEG_SOURCES.values()}
POUNCE_POSES = OPEN_POUNCE_POSES | EARLIER_POUNCE_POSES | {"pounce-land"}
# Extended paws and tails may use the empty space next to their nominal source cell.
OPEN_POUNCE_EDGES = ((0, 428, 940, 1536), (0, 558, 1024))
# Outlines in registered frame pixels, stopping at the rear flank and leaving
# a gap for the tail in the rear view. Feather the join inside the coat.
HIND_LEG_MASKS = {
    "pounce-drive-open": (
        (((0, 90), (77, 92), (90, 104), (83, 136), (82, 149), (0, 154)),),
        (((0, 113), (50, 112), (77, 103), (107, 111), (111, 130), (103, 145), (105, 213), (0, 215)),),
        (((0, 151), (32, 140), (60, 125), (97, 119), (124, 132), (124, 222), (0, 222)),),
        (((0, 162), (41, 153), (69, 137), (91, 119), (113, 115), (135, 129), (128, 149), (113, 163), (112, 225), (0, 228)),),
        (((56, 145), (88, 137), (100, 121), (107, 132), (104, 153), (110, 177), (117, 190), (117, 234), (56, 234)),
         ((143, 120), (157, 134), (172, 148), (170, 234), (114, 234), (114, 195), (119, 165), (128, 146))),
    ),
    "pounce-flight-open": (
        (((0, 93), (78, 90), (89, 103), (85, 144), (80, 154), (0, 160)),),
        (((0, 99), (24, 97), (45, 88), (77, 94), (104, 103), (113, 133), (123, 150), (124, 214), (0, 215)),),
        (((0, 137), (24, 132), (42, 123), (58, 116), (72, 113), (97, 113), (113, 117), (128, 137), (129, 221), (0, 221)),),
        (((0, 149), (28, 142), (42, 133), (59, 126), (78, 126), (104, 117), (123, 128), (124, 143), (117, 158), (113, 225), (0, 229)),),
        (((55, 145), (89, 139), (100, 123), (108, 137), (106, 148), (104, 157), (110, 177), (110, 232), (55, 232)),
         ((143, 121), (157, 134), (172, 149), (170, 236), (112, 236), (113, 191), (120, 169), (129, 150))),
    ),
}
WALK_POSES = ("walk-contact-a", "walk-pass-a", "walk-contact-b", "walk-pass-b")
DIAGONAL_EDITS = {
    ("walk-contact-a", 1): (0, 0), ("walk-pass-b", 1): (1, 0),
    ("walk-contact-b", 3): (0, 1), ("walk-pass-b", 3): (1, 1),
}
# Feather only over the thighs and forelegs. Keep the original head, tail and crest.
LEG_SEAMS = {
    1: ((0, 207), (115, 214), (180, 241), (250, 277), (325, 330), (512, 326)),
    3: ((0, 368), (123, 365), (203, 365), (288, 342), (355, 283), (430, 248), (512, 241)),
}
FACINGS = (
    ("down", 0, False), ("downright", 1, False), ("right", 2, False),
    ("upright", 3, False), ("up", 4, False), ("upleft", 3, True),
    ("left", 2, True), ("downleft", 1, True),
)


def flame_matte_mask(r, g, b, a):
    """Select the pale matte outside the fur and close to saturated fire."""
    fire = (a>126) & (r>170) & (r-b>132) & (g-b>20)
    fur = (a>225) & (r<155) & (r-b<110)
    near_fire = np.clip((27-distance_transform_edt(~fire))/11, 0, 1)
    outside_fur = np.clip((distance_transform_edt(~fur)-3)/5, 0, 1)
    pale = 1-np.clip((r-b-83)/62, 0, 1)
    light = np.clip((r-164)/45, 0, 1)
    translucent = np.clip((251-a)/25, 0, 1)
    return near_fire*outside_fur*pale*light*translucent


def clean_alpha(cell, painted_haze, flame_matte=False):
    pixels = np.array(cell, dtype=np.uint8)
    r, g, b, a = pixels.astype(np.float32).transpose(2, 0, 1)
    heat = (r-b>67) & (r-g>31) & (r>119)
    # Some sheets contain opaque narrow cell separators. Register the wolf's
    # connected silhouette and reject pixels detached from the body and fire.
    components, count = label(a>(205 if painted_haze else 162))
    if not count:
        raise ValueError("Missing opaque sprite core")
    core = components == np.bincount(components.ravel())[1:].argmax()+1
    dist = distance_transform_edt(~core)
    floor = np.where(heat, 52 if painted_haze else 4, 155 if painted_haze else 13)
    limit = np.where(heat, 18, 8 if painted_haze else 12)
    edge = np.clip((limit-dist)/6, 0, 1)
    alpha = np.clip((a-floor)/(255-floor), 0, 1)*edge
    if flame_matte:
        matte = flame_matte_mask(r, g, b, a)
        alpha *= 1-.98*matte
        pixels[:,:,1] = np.rint(g*(1-.23*matte)).astype(np.uint8)
        pixels[:,:,2] = np.rint(b*(1-.58*matte)).astype(np.uint8)
    pixels[:,:,3] = np.rint(alpha*255).astype(np.uint8)
    pixels[pixels[:,:,3]==0,:3] = 0
    return Image.fromarray(pixels)


def diagonal_legs(tile, edits, facing, slot):
    col, row = slot
    size = edits.width//2
    crop = edits.crop((col*size, row*size, (col+1)*size, (row+1)*size))
    legs = clean_alpha(crop.resize(tile.size, Image.Resampling.LANCZOS), True, True)
    x, y = np.array(LEG_SEAMS[facing]).T
    seam = np.interp(np.arange(tile.width), x, y)
    weight = np.clip(.5+(np.arange(tile.height)[:, None]-seam)/28, 0, 1)
    mask = Image.fromarray(np.rint(weight*255).astype(np.uint8))
    return Image.composite(legs, tile, mask)


def source_tiles(pose, diagonal_edits):
    with Image.open(HERE / f"{pose}-source.png") as source:
        sheet = source.convert("RGBA")
    width, height = sheet.width//3, sheet.height//2
    if (width*3, height*2) != sheet.size:
        raise ValueError(f"Unexpected uneven sprite grid: {pose}")
    tiles = []
    for index in range(5):
        col, row = index%3, index//3
        left, right = col*width, (col+1)*width
        if pose in OPEN_POUNCE_POSES or (row == 0 and pose in EARLIER_POUNCE_POSES):
            left, right = OPEN_POUNCE_EDGES[row][col:col+2]
        walk = pose in WALK_POSES
        crop = sheet.crop((left, row*height, right, (row+1)*height))
        tile = clean_alpha(crop, walk or pose in POUNCE_POSES or pose in {"idle","brace"}, walk or pose in POUNCE_POSES or pose=="idle")
        if (pose, index) in DIAGONAL_EDITS:
            tile = diagonal_legs(tile, diagonal_edits, index, DIAGONAL_EDITS[(pose, index)])
        if pose == "brace" and index == 1:
            tile = ImageOps.mirror(tile)
        tiles.append(tile)
    return tiles


def registered(tile, anchor, scale):
    scaled = tile.resize(tuple(round(length*scale) for length in tile.size), Image.Resampling.LANCZOS)
    x, y = (round(p-a*scale) for p, a in zip(ORIGIN, anchor))
    box = scaled.getchannel("A").point(lambda value: 255 if value>18 else 0).getbbox()
    if not box:
        raise ValueError("Missing body artwork")
    if min(x+box[0],y+box[1],FRAME-x-box[2],FRAME-y-box[3])<2:
        raise ValueError(f"Registered silhouette exceeds cell: {box}, placement {(x,y)}")
    result = Image.new("RGBA", (FRAME, FRAME))
    result.paste(scaled,(x,y))
    return result


def match_silver_coat(frame):
    """Grade each painted pose to the same silver hair values, with a warm-light mask."""
    pixels = np.array(frame, dtype=np.uint8)
    r, g, b, a = pixels.astype(np.float32).transpose(2, 0, 1)
    value = .2126*r+.7152*g+.0722*b
    neutral = (a>236) & (r-b<22+.16*value)
    source = np.percentile(value[neutral], [20, 55, 83, 96])
    silver = np.interp(value, (0, *source, 255), (0, 32, 66, 122, 183, 255))
    # Orange flames, eyes and nearby warm bounce light retain their original RGB.
    heat = np.minimum(np.clip((r-g-13)/20, 0, 1), np.clip((r-b-32)/37, 0, 1))
    strength = (1-heat)*np.clip(a/72, 0, 1)
    cool = np.clip(silver/90, 0, 1)
    for channel, offset in enumerate((-3, 1, 5)):
        original = pixels[:,:,channel].astype(np.float32)
        pixels[:,:,channel] = np.rint(np.clip(original+strength*(silver+offset*cool-original), 0, 255))
    return Image.fromarray(pixels)


def remove_white_matte(frame):
    """Remove pale source backing from translucent, neutral edges only."""
    pixels = np.array(frame, dtype=np.float32)
    r, g, b, a = pixels.transpose(2, 0, 1)
    body = pixels[:, :, :3]
    value = body.mean(axis=2)
    inner = distance_transform_edt(a < 239, return_distances=False, return_indices=True)
    nearby = body[tuple(inner)]
    excess = np.clip((value-nearby.mean(axis=2)-24)/95, 0, 1)
    pale = np.clip((np.minimum(np.minimum(r,g),b)-124)/66, 0, 1)
    edge = np.clip((241-a)/62, 0, 1)*np.clip((44-np.abs(r-b))/18, 0, 1)
    matte = excess*pale*edge
    body += (nearby-body)*matte[:,:,None]
    a *= 1-.72*matte
    return Image.fromarray(np.rint(pixels).astype(np.uint8))


def timeline(indices, times):
    return {"frames":len(indices),"frameIndices":indices,"phaseStarts":times,"loop":False}


def pack_sweep_fire(target):
    with Image.open(target) as image:
        atlas = image.convert("RGBA")
    with Image.open(HERE / "sweep-fire-source.png") as image:
        rgba = image.convert("RGBA")
        for limits, y in (((0, 48, 1774, 425), 264), ((0, 600, 1774, 805), 388)):
            pixels = np.asarray(rgba.crop(limits)).copy()
            alpha = np.clip((pixels[:, :, 3].astype(np.float32)-12)/243, 0, 1)
            pixels[:, :, 3] = np.rint(alpha*255).astype(np.uint8)
            pixels[pixels[:, :, 3]==0,:3] = 0
            tile = Image.fromarray(pixels).resize((496,116), Image.Resampling.LANCZOS)
            atlas.paste(tile, (520,y))
    atlas.save(target, optimize=True)


def pack_poses(poses, path, diagonal_edits=None):
    tiles_by_pose = {pose: source_tiles(pose, diagonal_edits) for pose in poses}
    hind_tiles = {pose: source_tiles(source, None) for pose, (source, _) in HIND_LEG_SOURCES.items() if pose in poses}
    atlas = Image.new("RGBA", (FRAME*len(poses), FRAME*len(FACINGS)))
    bounds = []
    for row, (_, index, mirror) in enumerate(FACINGS):
        for col, (pose, tiles) in enumerate(tiles_by_pose.items()):
            # Walking poses retain the torso and camera of their idle source.
            anchor = ANCHORS.get(pose, ANCHORS["idle"])[index]
            frame = registered(tiles[index], anchor, POSE_SCALES.get((pose,index),SOURCE_SCALE))
            if pose in {"pounce-flight-open", "pounce-land"}:
                frame = remove_white_matte(frame)
            frame = match_silver_coat(frame)
            if pose in hind_tiles:
                old = match_silver_coat(registered(hind_tiles[pose][index], HIND_LEG_SOURCES[pose][1][index],
                                                  POSE_SCALES.get((pose,index),SOURCE_SCALE)))
                mask = Image.new("L", frame.size)
                painter = ImageDraw.Draw(mask)
                for polygon in HIND_LEG_MASKS[pose][index]:
                    painter.polygon(polygon, fill=255)
                frame = Image.composite(old, frame, mask.filter(ImageFilter.GaussianBlur(1.8)))
            if mirror:
                frame = ImageOps.mirror(frame)
            atlas.paste(frame, (col*FRAME,row*FRAME))
            bounds.append(frame.getchannel("A").point(lambda value: 255 if value>42 else 0).getbbox())
    atlas.save(path, optimize=True)
    return bounds


def main():
    bounds = pack_poses(ANCHORS, RUNTIME / "whole-body.png")
    with Image.open(HERE / "walk-diagonal-source.png") as edits:
        walk_bounds = pack_poses(WALK_POSES, RUNTIME / "walk.png", edits.convert("RGBA"))
    walk = {"image":"walk.png","columns":len(WALK_POSES),"frames":len(WALK_POSES),
            "strideMetres":1.54,"alphaBounds":walk_bounds}
    ready = [0,.08,.20,.49,.79]
    manifest = {
        "revision":"hrag-directional-2d-v8",
        "image":"whole-body.png",
        "frameWidth":FRAME,
        "frameHeight":FRAME,
        "columns":len(ANCHORS),
        "directions":[name for name,_,_ in FACINGS],
        "origin":ORIGIN,
        "steadyFrames":True,
        "alphaThreshold":.028,
        "alphaBounds":bounds,
        "camera":{"worldUnitsPerPixel":.0181,"projectedFootprint":True},
        "actions":{
            "idle":{"frames":1,"frameIndices":[0]},
            "walk":walk,
            "run":{**walk,"strideMetres":1.9},
            "hit":timeline([1,0],[0,.47]),
            "attack_sword":timeline([0,1,1,2,0],ready),
            "attack_sword_step0":timeline([1,6,3,7],[0,.5,.635,.95]),
            "attack_sword_pounce_recover":timeline([7,1,0],[0,.26,.76]),
            "attack_sword_step1":timeline([0,1,4,5,1],[0,.10,.23,.54,.85]),
            "attack_sword_step2":timeline([0,0,1,2,0],[0,.12,.32,.58,.88]),
            "attack_sword_step3":timeline([7,1,1,2,0],ready),
        },
    }
    (RUNTIME / "manifest.json").write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--fire-atlas-only", type=Path)
    args = parser.parse_args()
    if args.fire_atlas_only:
        pack_sweep_fire(args.fire_atlas_only)
    else:
        main()
        pack_sweep_fire(RUNTIME.parent / "vfx/hrag-flames.png")
