"""Register Hrag's painted poses to one ground point in eight directions."""

import argparse
import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageOps
from scipy.ndimage import distance_transform_edt, gaussian_filter, label, map_coordinates, zoom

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

# Separate the five painted views at the actual transparent gutters. Anchors
# are in sheet pixels and get scaled to the wolf's existing ground projection.
CLAW_STRIKE_SHEETS = {
    "right": ((0, 512, 1024, 1536), ((248, 395), (762, 389), (1260, 395), (238, 897), (768, 904))),
    "left": ((0, 512, 1024, 1536), ((248, 397), (751, 392), (1260, 395), (238, 897), (768, 904))),
}
CLAW_SCALES = (.48, .46, .45, .47, .48)
CLAW_OPEN_SHEETS = {
    "right": (((249, 409), (752, 393), (1259, 386), (247, 900), (768, 912)), (.46, .45, .45, .45, .45)),
    "left": (((249, 410), (754, 394), (1259, 391), (237, 901), (768, 912)), (.46, .45, .45, .45, .45)),
}
# Lifted paws only, in registered pose pixels. Planted paws retain their original placement.
WALK_PAW_DROPS = {
    (0, 1): ((95, 185, 7),), (0, 3): ((142, 179, 10),),
    (1, 1): ((154, 171, 8),), (1, 2): ((110, 175, 6),), (1, 3): ((114, 168, 10),),
    (2, 1): ((139, 168, 6),), (2, 3): ((142, 157, 10),),
    (3, 0): ((200, 152, 6),), (3, 1): ((134, 159, 7),),
    (3, 2): ((202, 130, 14),), (3, 3): ((166, 139, 12),),
    (4, 1): ((158, 160, 7),), (4, 2): ((96, 161, 10),), (4, 3): ((87, 176, 9),),
}
TRANSFER_ANCHORS = ((251, 381), (232, 366), (255, 359), (242, 376), (260, 391))
TRANSFER_SCALES = (.47, .48, .45, .46, .47)
CLAW_PIXELS = 176
# Screen-space forequarter anchors in the registered 176px views.
CLAW_SHOULDERS = ((88, 83), (105, 87), (124, 87), (117, 75), (89, 70))
CLAW_FORWARD = ((0, 1), (1, .5), (1, 0), (1, -.55), (0, -1))
# Wrist positions in the registered frame, before the swing and at contact.
# The side and diagonal profiles are ordered by near/far forepaw.
CLAW_WRIST_PATHS = (
    (((49, 36), (124, 117)), ((132, 39), (53, 116))),
    (((94, 72), (145, 134)), ((112, 101), (150, 115))),
    (((96, 87), (155, 118)), ((118, 110), (155, 108))),
    (((120, 53), (150, 73)), ((130, 68), (153, 54))),
    (((120, 28), (42, 64)), ((51, 30), (128, 77))),
)
CLAW_TAILS = ((88, 27), (48, 40), (39, 65), (37, 102), (88, 101))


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
            if y == 264:
                # Boost the glowing ridges against warm ground; keep ash dark.
                rgb = pixels[..., :3].astype(np.float32)
                red, green, blue = rgb.transpose(2, 0, 1)
                heat = np.clip((red-blue-18)/115, 0, 1)*np.clip((green-18)/65, 0, 1)
                orange = np.stack((255*np.ones_like(red), 118+.37*green, 42+.32*green), axis=-1)
                pixels[..., :3] = np.rint(rgb+(orange-rgb)*heat[..., None]*.77).astype(np.uint8)
            pixels[pixels[:, :, 3]==0,:3] = 0
            tile = Image.fromarray(pixels).resize((496,116), Image.Resampling.LANCZOS)
            atlas.paste(tile, (520,y))
    atlas.save(target, optimize=True)


def registered_poses(poses, diagonal_edits=None):
    tiles_by_pose = {pose: source_tiles(pose, diagonal_edits) for pose in poses}
    hind_tiles = {pose: source_tiles(source, None) for pose, (source, _) in HIND_LEG_SOURCES.items() if pose in poses}
    for _, index, mirror in FACINGS:
        for pose, tiles in tiles_by_pose.items():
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
            yield frame


def pack_poses(poses, path):
    atlas = Image.new("RGBA", (FRAME*len(poses), FRAME*len(FACINGS)))
    bounds = []
    for index, frame in enumerate(registered_poses(poses)):
        row, col = divmod(index, len(poses))
        atlas.paste(frame, (col*FRAME,row*FRAME))
        bounds.append(frame.getchannel("A").point(lambda value: 255 if value>42 else 0).getbbox())
    atlas.save(path, optimize=True)
    return bounds


def pose_pixels(frame):
    rgba = np.asarray(frame, dtype=np.float32) / 255
    rgba[..., :3] *= rgba[..., 3:]
    # The matte contributes to tracking so the two warped shapes meet at the edges.
    guide = rgba[..., 3] * .55 + rgba[..., :3].mean(axis=-1) * .45
    return rgba, guide


def track_pose(start, end):
    # Coarse-to-fine local least-squares tracking on the registered whole poses.
    flow = None
    for resolution in (31, 61, 122, FRAME):
        size = resolution / FRAME
        a, b = (zoom(gaussian_filter(image, .45 / size), size, order=1) for image in (start, end))
        y, x = np.indices(a.shape, dtype=np.float32)
        shape = a.shape
        if flow is None:
            flow = np.zeros((2, *shape), dtype=np.float32)
        else:
            ratio = resolution / flow.shape[1]
            flow = zoom(flow, (1, ratio, ratio), order=1) * ratio
        for _ in range(6):
            moved = map_coordinates(b, (y + flow[0], x + flow[1]), order=1)
            dy, dx = np.gradient((a + moved) * .5)
            diff = a - moved
            yy = gaussian_filter(dy * dy, 2.1) + .00045
            xx = gaussian_filter(dx * dx, 2.1) + .00045
            yx = gaussian_filter(dy * dx, 2.1)
            ey = gaussian_filter(diff * dy, 2.1)
            ex = gaussian_filter(diff * dx, 2.1)
            determinant = yy * xx - yx * yx
            change = np.stack(((xx * ey - yx * ex) / determinant, (yy * ex - yx * ey) / determinant))
            flow += gaussian_filter(np.clip(change, -2.4, 2.4), (0, .9, .9))
    return flow


def interpolate_poses(start, end, fractions):
    a, guide_a = pose_pixels(start)
    b, guide_b = pose_pixels(end)
    ab, ba = track_pose(guide_a, guide_b), track_pose(guide_b, guide_a)
    coords = np.indices((FRAME, FRAME), dtype=np.float32)

    def matte(pixels):
        opaque = pixels[..., 3] > .48
        return np.clip(distance_transform_edt(opaque) - distance_transform_edt(~opaque), -10, 10)

    def warp(pixels, distance, flow, fraction):
        sample = coords - flow * fraction
        for _ in range(2):
            inverse = np.stack([map_coordinates(axis, sample, order=1) for axis in flow])
            sample = coords - inverse * fraction
        color = np.stack([map_coordinates(channel, sample, order=1) for channel in pixels.transpose(2, 0, 1)], axis=-1)
        return color, map_coordinates(distance, sample, order=1, cval=-10)

    frames = []
    matte_a, matte_b = matte(a), matte(b)
    for t in fractions:
        from_pose, from_edge = warp(a, matte_a, ab, t)
        to_pose, to_edge = warp(b, matte_b, ba, 1-t)
        rgba = from_pose*(1-t) + to_pose*t
        rgba[..., :3] /= np.maximum(rgba[..., 3:], .001)
        # Interpolate the silhouette as a contour to avoid two translucent paws.
        coverage = np.clip((from_edge*(1-t) + to_edge*t + .8)/1.6, 0, 1)
        rgba[..., 3] = np.minimum(coverage, rgba[..., 3]*1.26)
        frames.append(Image.fromarray(np.uint8(np.clip(rgba*255+.5, 0, 255)), 'RGBA'))
    return frames


def pack_pose_tiles(frames, path):
    # Crop alpha margins so the extra motion frames fit one mobile-sized atlas.
    tiles = []
    origins = []
    bounds = []
    scale = CLAW_PIXELS / FRAME
    ox, oy = (value * scale for value in ORIGIN)
    for frame in frames:
        frame = frame.resize((CLAW_PIXELS,CLAW_PIXELS), Image.Resampling.LANCZOS)
        alpha = frame.getchannel('A')
        x0, y0, x1, y1 = alpha.point(lambda value: 255 if value>4 else 0).getbbox()
        tile = frame.crop((max(0,x0-2), max(0,y0-2), min(CLAW_PIXELS,x1+2), min(CLAW_PIXELS,y1+2)))
        origins.append([round(ox-max(0,x0-2),3), round(oy-max(0,y0-2),3)])
        bounds.append(tile.getchannel('A').point(lambda value: 255 if value>42 else 0).getbbox())
        tiles.append(tile)
    atlas_width = 2048
    rects = [None]*len(tiles)
    x = y = row_height = 0
    for i in sorted(range(len(tiles)), key=lambda index: -tiles[index].height):
        w, h = tiles[i].size
        if x+w > atlas_width:
            y += row_height+2
            x = row_height = 0
        rects[i] = [x, y, w, h]
        x += w+2
        row_height = max(row_height, h)
    height = y+row_height
    if height>4096:
        raise ValueError(f'Pose atlas exceeds the mobile texture limit: {height}')
    atlas = Image.new('RGBA', (atlas_width,height))
    for tile, rect in zip(tiles, rects):
        atlas.paste(tile, tuple(rect[:2]))
    packed = path.with_name(path.name + '.packing')
    atlas.quantize(colors=256, method=Image.Quantize.FASTOCTREE).save(packed, format='PNG', optimize=True)
    packed.replace(path)
    return rects, origins, bounds


def load_claw_sheet(name, anchors, scales, top_edges=(0, 512, 1024, 1536)):
    with Image.open(HERE / f"claw-{name}-source.png") as source:
        sheet = source.convert("RGBA")
    frames = []
    for index, (anchor, scale) in enumerate(zip(anchors, scales)):
        row, col = divmod(index, 3)
        edges = top_edges if row == 0 else (0, 512, 1024, 1536)
        left, right = edges[col:col+2]
        tile = clean_alpha(sheet.crop((left, row*512, right, (row+1)*512)), True, True)
        frames.append(match_silver_coat(registered(tile, (anchor[0]-left, anchor[1]-row*512), scale)))
    return frames


def lower_walk_paws(frame, adjustments, mirrored):
    if not adjustments:
        return frame
    y, x = np.indices((FRAME, FRAME), dtype=np.float32)
    displacement = np.zeros_like(y)
    for px, py, drop in adjustments:
        if mirrored:
            px = FRAME-1-px
        radius = ((x-px)/21)**2+((y-py-drop*.5)/28)**2
        displacement += drop*np.clip(1-radius, 0, 1)**2
    rgba, _ = pose_pixels(frame)
    warped = np.stack([map_coordinates(channel, (y-displacement, x), order=1)
                       for channel in rgba.transpose(2, 0, 1)], axis=-1)
    warped[..., :3] /= np.maximum(warped[..., 3:], .001)
    return Image.fromarray(np.uint8(np.clip(warped*255+.5, 0, 255)), "RGBA")


def walk_key_poses():
    with Image.open(HERE / "walk-diagonal-source.png") as edits:
        keys = registered_poses(WALK_POSES, edits.convert("RGBA"))
        return [lower_walk_paws(next(keys), WALK_PAW_DROPS.get((facing, column)), mirrored)
                for _, facing, mirrored in FACINGS for column in range(len(WALK_POSES))]


def pack_walk(manifest, keys):
    frames = []
    columns = len(WALK_POSES)*3
    for row in range(len(FACINGS)):
        direction = keys[row*len(WALK_POSES):(row+1)*len(WALK_POSES)]
        for index, pose in enumerate(direction):
            frames.append(pose)
            frames.extend(interpolate_poses(pose,direction[(index+1)%len(direction)],[1/3,2/3]))
    rects, origins, bounds = pack_pose_tiles(frames, RUNTIME / "walk.png")
    clip = {"image":"walk.png","columns":columns,"frames":columns,"alphaBounds":bounds,
            "perFrameRects":rects,"perFrameOrigins":origins,"loop":True,
            "worldUnitsPerPixel":manifest["camera"]["worldUnitsPerPixel"]*FRAME/CLAW_PIXELS}
    manifest["actions"]["walk"] = {**clip,"strideMetres":1.54}
    manifest["actions"]["run"] = {**clip,"strideMetres":1.9}


def shape_claw_pose(frame, facing, reach, drop, tail, wrist=None, arc=0):
    """Shift weight through the shoulder, then let the wrist and tail follow."""
    x0, y0 = CLAW_SHOULDERS[facing]
    forward_x, forward_y = CLAW_FORWARD[facing]
    scale = FRAME / CLAW_PIXELS
    y, x = np.indices((FRAME, FRAME), dtype=np.float32)
    u, v = x/scale, y/scale
    shoulder = np.clip(1-((u-x0)/58)**2-((v-y0)/43)**2, 0, 1)**2
    dx, dy = shoulder*forward_x*reach, shoulder*(drop+forward_y*reach)
    tx, ty = CLAW_TAILS[facing]
    sway = np.clip(1-((u-tx)/37)**2-((v-ty)/27)**2, 0, 1)**2
    dy += sway*tail
    if wrist is not None:
        opening, contact = wrist
        # Pull the extended paw back along its own arc, with a smooth falloff
        # into the forearm. Take opaque pixels from one drawing through occlusion.
        cx, cy = contact
        foreleg = np.exp(-.5*(((u-cx)/24)**2+((v-cy)/16)**2))
        dx += foreleg*(opening[0]-cx)*arc
        dy += foreleg*((opening[1]-cy)*arc-14*arc*(1-arc))
    rgba, _ = pose_pixels(frame)
    samples = (y-scale*dy, x-scale*dx)
    shifted = np.stack([map_coordinates(channel, samples, order=1)
                        for channel in rgba.transpose(2, 0, 1)], axis=-1)
    shifted[..., :3] /= np.maximum(shifted[..., 3:], .001)
    return Image.fromarray(np.uint8(np.clip(shifted*255+.5, 0, 255)), "RGBA")


def claw_arc(opening, contact, facing, paw, spread=None):
    wrist = CLAW_WRIST_PATHS[facing][paw]
    chamber = shape_claw_pose(opening, facing, -4, 4, 3)
    unwind = (shape_claw_pose(contact, facing, -6, -2, 1, wrist, .34) if spread is None
              else shape_claw_pose(spread, facing, -3, 2, 1))
    rake = shape_claw_pose(contact, facing, -2, 2, -2, wrist, .14)
    return [chamber, unwind, rake, contact]


def heavy_claw_sequence(poses, idle, step, landing, facing, mirrored):
    # When the wolf faces right, its right foreleg is nearest to the camera.
    near, far = poses
    first, second = (far, near) if mirrored else (near, far)
    right_open, right, transfer = first
    left_open, left, settled = second

    if mirrored:
        # Step, landing and idle were already registered for this facing.
        # Work in the common profile so the planted-paw registration mirrors exactly.
        idle, step, landing = (ImageOps.mirror(frame) for frame in (idle, step, landing))
    sequence = [idle, *interpolate_poses(idle, step, [.52]), step]
    sequence += interpolate_poses(step, right_open, [.65]) + [right_open]
    sequence += claw_arc(right_open, right, facing, int(mirrored))
    sequence += [shape_claw_pose(right, facing, 2, 4, -3)]
    sequence += interpolate_poses(right, transfer, [.59, .88]) + [transfer]
    sequence += interpolate_poses(transfer, left_open, [.25, .68]) + [left_open]
    sequence += claw_arc(left_open, left, facing, int(not mirrored))
    sequence += [shape_claw_pose(left, facing, 2, 3, -2)]
    sequence += interpolate_poses(left, settled, [.70]) + [settled]
    sequence += interpolate_poses(settled, idle, [.48, .84])
    sequence += interpolate_poses(transfer, idle, [.35, .68])
    sequence += [landing] + interpolate_poses(landing, right_open, [.37, .72])
    return [ImageOps.mirror(frame) for frame in sequence] if mirrored else sequence


# Reference positions of the supporting hind paw in each authored panel.
# Side-on reaches cross two grid lines; crop on the transparent gutter.
HEAVY_CLAW_PANELS = {
    1: (.400, (51, 169), ((81, 373), (591, 373), (1102, 373),
                         (79, 375), (592, 383), (1103, 376))),
    2: (.394, (28, 193), ((79, 428), (543, 428), (1070, 414),
                         (62, 392), (499, 398), (1084, 391))),
    3: (.425, (76, 210), ((162, 458), (646, 455), (1166, 450),
                         (154, 450), (647, 448), (1164, 450))),
}


def load_heavy_claw_poses(facing):
    with Image.open(HERE / f"claw-heavy-{facing}-source.png") as source:
        sheet = source.convert("RGBA")
    if sheet.size != (1536, 1024):
        raise ValueError("Expected three columns and two rows of 512px claw poses")
    scale, ground, pins = HEAVY_CLAW_PANELS[facing]
    poses = []
    for index, pin in enumerate(pins):
        row, column = divmod(index, 3)
        gutters = (0, 512, 1024, 1536)
        if facing == 2:
            gutters = (0, 496, 1024, 1536) if row == 0 else (0, 464, 1024, 1536)
        left, right = gutters[column:column+2]
        shared_edge = facing == 2 and row == 1 and column > 0
        if shared_edge:
            left = 1013 if column == 2 else left
            right = 1038 if column == 1 else right
        tile = sheet.crop((left, row*512, right, (row+1)*512))
        if shared_edge or facing == 1:
            rgba = np.array(tile)
            if shared_edge:
                y, x = np.indices(rgba.shape[:2])
                gutter = np.interp(y, (0, 205, 273, 512), (1016, 1016, 1038, 1038))
                own_side = x+left < gutter
                rgba[..., 3] *= own_side if column == 1 else ~own_side
            if facing == 1:
                # Remove the diffuse pale matte in this generated sheet before
                # edge cleanup. Keep the dense coat and warm fire silhouette.
                alpha = rgba[..., 3].astype(np.float32)
                brightness = rgba[..., :3].min(axis=-1).astype(np.float32)
                coverage = np.clip((alpha-209)/32, 0, 1) * np.clip((248-brightness)/21, 0, 1)
                rgba[..., 3] = np.rint(255*coverage).astype(np.uint8)
            tile = Image.fromarray(rgba)
        tile = clean_alpha(tile, facing != 1, True)
        anchor = (pin[0]-left+(ORIGIN[0]-ground[0])/scale, pin[1]+(ORIGIN[1]-ground[1])/scale)
        poses.append(match_silver_coat(registered(tile, anchor, scale)))
    return poses[:3], poses[3:]


def pack_claws(manifest, walk_keys):
    strikes = {hand: load_claw_sheet(hand, anchors, CLAW_SCALES, edges)
               for hand, (edges, anchors) in CLAW_STRIKE_SHEETS.items()}
    spread = {hand: load_claw_sheet(f"horizontal-{hand}", anchors, scales)
              for hand, (anchors, scales) in CLAW_OPEN_SHEETS.items()}
    # A broad fully painted reach reads best when the paw crosses the body head-on.
    spread["left"][4] = ImageOps.mirror(spread["right"][4])
    transfer_anchors = [(x + index%3*512, y + index//3*512)
                        for index, (x,y) in enumerate(TRANSFER_ANCHORS)]
    transfers = load_claw_sheet("transfer", transfer_anchors, TRANSFER_SCALES)
    heavy_poses = {facing: load_heavy_claw_poses(facing) for facing in HEAVY_CLAW_PANELS}
    raised_right = load_claw_sheet("raise-right-v2", [(246, 421), (760, 410), (1273, 414), (258, 918), (768, 929)], (.44,)*5)
    raised_left = load_claw_sheet("raise-left-v2", [(269, 419), (760, 410), (1273, 414), (258, 918), (768, 929)], (.44,)*5)

    with Image.open(RUNTIME / "whole-body.png") as source:
        body = source.convert("RGBA")
    frames = []
    for row, (_, facing, mirrored) in enumerate(FACINGS):
        y = row*FRAME
        idle = body.crop((0,y,FRAME,y+FRAME))
        step = walk_keys[row*len(WALK_POSES)+(2 if mirrored else 0)]
        landing = body.crop((7*FRAME,y,8*FRAME,y+FRAME))
        if facing in heavy_poses:
            frames.extend(heavy_claw_sequence(heavy_poses[facing], idle, step, landing, facing, mirrored))
            continue
        right = ImageOps.mirror(strikes["left"][facing]) if mirrored else strikes["right"][facing]
        left = ImageOps.mirror(strikes["right"][facing]) if mirrored else strikes["left"][facing]
        transfer = transfers[facing]
        sequence = [idle]
        # The opposing forepaw lands before the right claw opens outward.
        sequence += interpolate_poses(idle, step, [.52]) + [step]
        sequence += interpolate_poses(step, raised_right[facing], [.70]) + [raised_right[facing]]
        sequence += claw_arc(raised_right[facing], right, facing, 0, spread['right'][facing])
        sequence += [shape_claw_pose(right, facing, 2, 3, -3)]
        sequence += interpolate_poses(right, transfer, [.73,.90]) + [transfer]
        sequence += interpolate_poses(transfer, raised_left[facing], [.18, .75]) + [raised_left[facing]]
        sequence += claw_arc(raised_left[facing], left, facing, 1, spread['left'][facing])
        sequence += interpolate_poses(left, idle, [.13,.31,.69,.82,.93])
        sequence += interpolate_poses(transfer, idle, [.35,.68])
        pounce_entry = len(sequence)
        sequence += [landing] + interpolate_poses(landing, raised_right[facing], [.32, .67])
        frames.extend(sequence)
    columns = len(sequence)
    rects, origins, bounds = pack_pose_tiles(frames, RUNTIME / "claw-combo.png")

    def claw_clip(indices, times):
        return {"image":"claw-combo.png","columns":columns,"alphaBounds":bounds,
                "perFrameRects":rects,"perFrameOrigins":origins,"bossHoldFacingOnRecovery":True,
                "worldUnitsPerPixel":manifest["camera"]["worldUnitsPerPixel"]*FRAME/CLAW_PIXELS,
                **timeline(indices,times),"bossPhaseAnchors":[.5,.82]}

    manifest["actions"].pop("claw_swipe", None)
    manifest["actions"]["claw_right"] = claw_clip(
        [0,1,2,3,4,5,6,7,8,9,10,11,12,25,26,0],
        [0,.040,.082,.148,.210,.327,.413,.462,.5,.545,.612,.711,.82,.86,.91,.96])
    manifest["actions"]["pounce_claw_right"] = claw_clip(
        [pounce_entry,pounce_entry+1,pounce_entry+2,4,5,6,7,8,9,10,11,12,25,26,0],
        [0,.046,.095,.157,.279,.396,.453,.5,.545,.612,.711,.82,.86,.91,.96])
    manifest["actions"]["claw_left"] = claw_clip(
        [12,13,14,15,16,17,18,19,20,21,22,23,24,0],
        [0,.048,.106,.169,.240,.329,.421,.5,.545,.619,.717,.82,.875,.945])


def main():
    bounds = pack_poses(ANCHORS, RUNTIME / "whole-body.png")
    ready = [0,.08,.20,.49,.79]
    manifest = {
        "revision":"hrag-directional-2d-v13",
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
            "hit":timeline([1,0],[0,.47]),
            "attack_sword":{**timeline([0,1,2,2,1,0],[0,.09,.50,.76,.84,.96]),"bossPhaseAnchors":[.50,.76],"bossContinuationFrame":1},
            "attack_sword_step0":timeline([1,6,3,7],[0,.5,.635,.95]),
            "attack_sword_pounce_recover":timeline([7,1,0],[0,.26,.76]),
            "attack_sword_step1":{**timeline([0,1,4,5,1,0],[0,.09,.28,.54,.81,.96]),"bossPhaseAnchors":[.54,.81]},
            "attack_sword_step2":{**timeline([0,1,2,2,1,0],[0,.12,.55,.79,.86,.96]),"bossPhaseAnchors":[.55,.79],"bossContinuationFrame":1},
            "attack_sword_step3":timeline([7,1,1,2,0],ready),
        },
    }
    walk_keys = walk_key_poses()
    pack_walk(manifest, walk_keys)
    pack_claws(manifest, walk_keys)
    write_manifest(manifest)


def write_manifest(manifest):
    path = RUNTIME / "manifest.json"
    pending = path.with_name(path.name + ".packing")
    pending.write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    pending.replace(path)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--fire-atlas-only", type=Path)
    parser.add_argument("--claws-only", action="store_true")
    parser.add_argument("--footwork-only", action="store_true")
    args = parser.parse_args()
    if args.fire_atlas_only:
        pack_sweep_fire(args.fire_atlas_only)
    elif args.claws_only or args.footwork_only:
        manifest = json.loads((RUNTIME / "manifest.json").read_text(encoding="utf-8"))
        manifest["revision"] = "hrag-directional-2d-v13"
        walk_keys = walk_key_poses()
        if args.footwork_only:
            pack_walk(manifest, walk_keys)
        pack_claws(manifest, walk_keys)
        write_manifest(manifest)
    else:
        main()
        pack_sweep_fire(RUNTIME.parent / "vfx/hrag-flames.png")
